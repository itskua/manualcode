import type { LocalProject } from '$lib/types';

/**
 * Project export: bundles files + assets into a single .zip and downloads it
 * to the user's machine. Dependency-free — entries are stored (no compression)
 * with a hand-rolled CRC32, which is all unzip tools need.
 */

const crcTable = (() => {
	const table = new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		table[n] = c >>> 0;
	}
	return table;
})();

function crc32(bytes: Uint8Array): number {
	let c = 0xffffffff;
	for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date): { time: number; date: number } {
	return {
		time:
			((date.getHours() & 31) << 11) |
			((date.getMinutes() & 63) << 5) |
			((Math.floor(date.getSeconds() / 2) & 31) << 0),
		date:
			(((date.getFullYear() - 1980) & 127) << 9) |
			(((date.getMonth() + 1) & 15) << 5) |
			((date.getDate() & 31) << 0)
	};
}

function u16(v: number): [number, number] {
	return [v & 0xff, (v >>> 8) & 0xff];
}

function u32(v: number): [number, number, number, number] {
	return [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff];
}

interface ZipEntry {
	name: Uint8Array<ArrayBuffer>;
	data: Uint8Array<ArrayBuffer>;
	time: number;
	date: number;
}

/**
 * Second-layer Zip Slip guard (F7): `normalizePath` rejects `..` at creation,
 * but projects stored before the fix may already contain hostile paths.
 * Sanitize every entry so the archive can never escape the extraction dir.
 */
export function sanitizeZipEntry(raw: string): string | null {
	let p = raw.trim().replace(/\\/g, '/').replace(/^\/+/, '').replace(/^[A-Za-z]:\//, '');
	try {
		p = decodeURIComponent(p);
	} catch {
		return null;
	}
	p = p.replace(/^\/+/, '');
	const segs = p.split('/').filter((s) => s && s !== '.');
	const clean: string[] = [];
	for (const s of segs) {
		if (s === '..') {
			if (clean.length === 0) return null; // escapes root → drop entry
			clean.pop();
			continue;
		}
		if (/[\0-\x1f\x7f]/.test(s) || s.length > 96) return null;
		clean.push(s);
	}
	if (clean.length === 0 || clean.length > 16) return null;
	const out = clean.join('/');
	return out.length > 256 ? null : out;
}

export async function buildProjectZip(project: LocalProject): Promise<Blob> {
	const encoder = new TextEncoder();
	const stamp = dosDateTime(new Date());
	const entries: ZipEntry[] = [];
	for (const f of project.files) {
		const safe = sanitizeZipEntry(f.path);
		if (!safe) continue; // drop hostile/legacy paths rather than emitting `../`
		entries.push({
			name: new Uint8Array(encoder.encode(safe)),
			data: new Uint8Array(encoder.encode(f.content)),
			...stamp
		});
	}
	for (const a of project.assets) {
		const safe = sanitizeZipEntry(a.path);
		if (!safe) continue;
		entries.push({
			name: new Uint8Array(encoder.encode(safe)),
			data: new Uint8Array(await a.blob.arrayBuffer()),
			...stamp
		});
	}

	const chunks: BlobPart[] = [];
	const central: number[] = [];
	let offset = 0;

	for (const e of entries) {
		const crc = crc32(e.data);
		const header = [
			...u32(0x04034b50), // local file header signature
			...u16(20), // version needed (2.0)
			...u16(0x0800), // UTF-8 filenames
			...u16(0), // method: stored
			...u16(e.time),
			...u16(e.date),
			...u32(crc),
			...u32(e.data.length),
			...u32(e.data.length),
			...u16(e.name.length),
			...u16(0) // extra length
		];
		chunks.push(new Uint8Array(header), e.name, e.data);
		central.push(
			...u32(0x02014b50), // central directory signature
			...u16(20), // version made by
			...u16(20), // version needed
			...u16(0x0800),
			...u16(0),
			...u16(e.time),
			...u16(e.date),
			...u32(crc),
			...u32(e.data.length),
			...u32(e.data.length),
			...u16(e.name.length),
			...u16(0),
			...u16(0),
			...u16(0),
			...u16(0),
			...u32(0),
			...u32(offset)
		);
		central.push(...e.name);
		offset += header.length + e.name.length + e.data.length;
	}

	const centralStart = offset;
	const centralBytes = new Uint8Array(central);
	chunks.push(centralBytes);
	offset += centralBytes.length;

	const end = [
		...u32(0x06054b50), // end of central directory
		...u16(0),
		...u16(0),
		...u16(entries.length),
		...u16(entries.length),
		...u32(centralBytes.length),
		...u32(centralStart),
		...u16(0)
	];
	chunks.push(new Uint8Array(end));

	return new Blob(chunks, { type: 'application/zip' });
}

function slug(name: string): string {
	const s = name
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	return s || 'manualcode-project';
}

/** Builds the .zip and triggers a download in the browser. */
export async function downloadProjectZip(project: LocalProject): Promise<string> {
	const blob = await buildProjectZip(project);
	const filename = `${slug(project.name)}.zip`;
	const url = URL.createObjectURL(blob);
	try {
		const a = document.createElement('a');
		a.href = url;
		a.download = filename;
		document.body.appendChild(a);
		a.click();
		a.remove();
	} finally {
		setTimeout(() => URL.revokeObjectURL(url), 60_000);
	}
	return filename;
}
