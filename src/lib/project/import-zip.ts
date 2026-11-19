import type { LocalProject, ProjectAsset, ProjectFile } from '$lib/types';
import {
	MAX_ASSETS,
	MAX_ASSET_SIZE,
	normalizePath,
	saveImportedProject
} from '$lib/project/local-project';
import { newId } from '$lib/project/template';
import { categorizeAsset, MAX_VIEW_TEXT_BYTES } from '$lib/files/asset-view';

const MAX_ZIP_ENTRIES = 300;
const MAX_ENTRY_BYTES = 15 * 1024 * 1024;
const MAX_TOTAL_BYTES = 50 * 1024 * 1024;

const SIG_LOCAL = 0x04034b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_EOCD = 0x06054b50;

export interface RawZipEntry {
	rawPath: string;
	bytes: Uint8Array;
}

async function inflateRawBounded(compressed: Uint8Array, maxBytes: number): Promise<Uint8Array> {
	if (typeof DecompressionStream === 'undefined') {
		throw new Error('Browser does not support DecompressionStream for compressed .zip entries.');
	}
	const ds = new DecompressionStream('deflate-raw');
	const writer = ds.writable.getWriter();
	const copy = new Uint8Array(compressed.byteLength);
	copy.set(compressed);
	const writeDone = writer.write(copy).then(() => writer.close());

	const reader = ds.readable.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;

	try {
		while (true) {
			const { value, done } = await reader.read();
			if (done) break;
			if (!value) continue;
			total += value.byteLength;
			if (total > maxBytes) {
				await reader.cancel();
				throw new Error('Archive entry exceeds decompression size limit.');
			}
			chunks.push(value);
		}
		await writeDone;
	} finally {
		reader.releaseLock();
	}

	const out = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		out.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return out;
}

function findEocd(view: DataView): number {
	const minOffset = Math.max(0, view.byteLength - 65557);
	for (let i = view.byteLength - 22; i >= minOffset; i--) {
		if (view.getUint32(i, true) === SIG_EOCD) return i;
	}
	return -1;
}

export async function extractZipEntries(buffer: ArrayBuffer): Promise<RawZipEntry[]> {
	const bytes = new Uint8Array(buffer);
	const view = new DataView(buffer);
	const eocdOffset = findEocd(view);
	if (eocdOffset === -1) {
		throw new Error('Not a valid .zip archive.');
	}

	const totalEntries = view.getUint16(eocdOffset + 10, true);
	const centralSize = view.getUint32(eocdOffset + 12, true);
	const centralOffset = view.getUint32(eocdOffset + 16, true);
	if (centralOffset + centralSize > bytes.byteLength) {
		throw new Error('Corrupt .zip central directory.');
	}

	const decoder = new TextDecoder('utf-8');
	const entries: RawZipEntry[] = [];
	let ptr = centralOffset;
	let totalUncompressed = 0;

	for (let i = 0; i < totalEntries && ptr < centralOffset + centralSize; i++) {
		if (entries.length >= MAX_ZIP_ENTRIES) break;
		if (view.getUint32(ptr, true) !== SIG_CENTRAL) break;

		const flags = view.getUint16(ptr + 8, true);
		const method = view.getUint16(ptr + 10, true);
		const compSize = view.getUint32(ptr + 20, true);
		const uncompSize = view.getUint32(ptr + 24, true);
		const nameLen = view.getUint16(ptr + 28, true);
		const extraLen = view.getUint16(ptr + 30, true);
		const commentLen = view.getUint16(ptr + 32, true);
		const localHeaderOffset = view.getUint32(ptr + 42, true);

		const nameBytes = bytes.subarray(ptr + 46, ptr + 46 + nameLen);
		const rawPath = decoder.decode(nameBytes);
		ptr += 46 + nameLen + extraLen + commentLen;

		if (flags & 1) continue; // skip encrypted entries
		if (rawPath.endsWith('/')) continue;
		if (rawPath.startsWith('__MACOSX/') || rawPath.endsWith('/.DS_Store') || rawPath === '.DS_Store') {
			continue;
		}
		if (uncompSize > MAX_ENTRY_BYTES || totalUncompressed + uncompSize > MAX_TOTAL_BYTES) {
			continue;
		}
		if (localHeaderOffset + 30 > bytes.byteLength) continue;
		if (view.getUint32(localHeaderOffset, true) !== SIG_LOCAL) continue;

		const localNameLen = view.getUint16(localHeaderOffset + 26, true);
		const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
		const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
		const dataEnd = dataStart + compSize;
		if (dataEnd > bytes.byteLength) continue;

		const slice = bytes.subarray(dataStart, dataEnd);
		let payload: Uint8Array;
		if (method === 0) {
			payload = slice.slice();
		} else if (method === 8) {
			const remaining = Math.min(MAX_ENTRY_BYTES, MAX_TOTAL_BYTES - totalUncompressed);
			payload = await inflateRawBounded(slice, remaining);
		} else {
			continue;
		}

		totalUncompressed += payload.byteLength;
		entries.push({ rawPath, bytes: payload });
	}

	return entries;
}

function stripSharedRoot(entries: RawZipEntry[]): RawZipEntry[] {
	if (entries.length === 0) return entries;
	const firstSlash = entries[0].rawPath.indexOf('/');
	if (firstSlash <= 0) return entries;
	const prefix = entries[0].rawPath.slice(0, firstSlash + 1);
	if (!entries.every((e) => e.rawPath.startsWith(prefix) && e.rawPath.length > prefix.length)) {
		return entries;
	}
	return entries.map((e) => ({ rawPath: e.rawPath.slice(prefix.length), bytes: e.bytes }));
}

function looksBinary(bytes: Uint8Array): boolean {
	const end = Math.min(bytes.byteLength, 8000);
	for (let i = 0; i < end; i++) {
		if (bytes[i] === 0) return true;
	}
	return false;
}

export interface ZipImportOutcome {
	project: LocalProject;
	skipped: number;
}

export async function parseZipToProject(
	buffer: ArrayBuffer,
	archiveName: string
): Promise<ZipImportOutcome> {
	const raw = stripSharedRoot(await extractZipEntries(buffer));
	const now = Date.now();
	const decoder = new TextDecoder('utf-8');
	const files: ProjectFile[] = [];
	const assets: ProjectAsset[] = [];
	const seenPaths = new Set<string>();
	let skipped = 0;

	for (const entry of raw) {
		const path = normalizePath(entry.rawPath);
		if (!path || seenPaths.has(path)) {
			skipped += 1;
			continue;
		}
		seenPaths.add(path);

		const isText =
			categorizeAsset('', path) === 'text' &&
			entry.bytes.byteLength <= MAX_VIEW_TEXT_BYTES &&
			!looksBinary(entry.bytes);

		if (isText) {
			files.push({
				id: newId('f'),
				path,
				content: decoder.decode(entry.bytes),
				updatedAt: now
			});
		} else if (entry.bytes.byteLength <= MAX_ASSET_SIZE && assets.length < MAX_ASSETS) {
			const copy = new Uint8Array(entry.bytes.byteLength);
			copy.set(entry.bytes);
			assets.push({
				id: newId('a'),
				path,
				mime: 'application/octet-stream',
				size: entry.bytes.byteLength,
				blob: new Blob([copy], { type: 'application/octet-stream' }),
				updatedAt: now
			});
		} else {
			skipped += 1;
		}
	}

	if (files.length === 0) {
		throw new Error('Archive contained no valid editable files.');
	}

	const cleanName =
		archiveName
			.replace(/\.zip$/i, '')
			.replace(/[-_]+/g, ' ')
			.trim() || 'Imported project';

	return {
		project: {
			id: newId('proj'),
			name: cleanName,
			files,
			assets,
			savedAt: now,
			rev: 1
		},
		skipped
	};
}

export async function importZipFile(file: File): Promise<ZipImportOutcome> {
	const buffer = await file.arrayBuffer();
	const outcome = await parseZipToProject(buffer, file.name);
	await saveImportedProject(outcome.project);
	return outcome;
}
