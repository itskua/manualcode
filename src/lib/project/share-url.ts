import type { LocalProject, ProjectFile } from '$lib/types';
import { normalizePath } from '$lib/project/local-project';
import { newId } from '$lib/project/template';

export const SHARE_HASH_PREFIX = '#mc=';
export const MAX_SHARE_HASH_CHARS = 32_000;
const MAX_DECOMPRESSED_BYTES = 2 * 1024 * 1024;

interface SharePayloadV1 {
	v: 1;
	n: string;
	f: Array<[string, string]>;
}

function toBase64Url(bytes: Uint8Array): string {
	let binary = '';
	const chunk = 0x8000;
	for (let i = 0; i < bytes.length; i += chunk) {
		binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
	}
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): Uint8Array {
	const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (encoded.length % 4)) % 4);
	const binary = atob(padded);
	const out = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
	return out;
}

async function compressDeflateRaw(data: Uint8Array): Promise<Uint8Array> {
	const cs = new CompressionStream('deflate-raw');
	const writer = cs.writable.getWriter();
	const copy = new Uint8Array(data.byteLength);
	copy.set(data);
	const done = writer.write(copy).then(() => writer.close());

	const reader = cs.readable.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;
	while (true) {
		const { value, done: ended } = await reader.read();
		if (ended) break;
		if (!value) continue;
		chunks.push(value);
		total += value.byteLength;
	}
	await done;
	const out = new Uint8Array(total);
	let offset = 0;
	for (const c of chunks) {
		out.set(c, offset);
		offset += c.byteLength;
	}
	return out;
}

async function decompressDeflateRaw(data: Uint8Array, maxBytes: number): Promise<Uint8Array> {
	const ds = new DecompressionStream('deflate-raw');
	const writer = ds.writable.getWriter();
	const copy = new Uint8Array(data.byteLength);
	copy.set(data);
	const done = writer.write(copy).then(() => writer.close());

	const reader = ds.readable.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;
	try {
		while (true) {
			const { value, done: ended } = await reader.read();
			if (ended) break;
			if (!value) continue;
			total += value.byteLength;
			if (total > maxBytes) {
				await reader.cancel();
				throw new Error('Shared link payload exceeds maximum size.');
			}
			chunks.push(value);
		}
		await done;
	} finally {
		reader.releaseLock();
	}

	const out = new Uint8Array(total);
	let offset = 0;
	for (const c of chunks) {
		out.set(c, offset);
		offset += c.byteLength;
	}
	return out;
}

export async function encodeProjectToHash(project: LocalProject): Promise<{
	hash: string;
	omittedAssets: number;
}> {
	const payload: SharePayloadV1 = {
		v: 1,
		n: project.name.slice(0, 100),
		f: project.files.map((f) => [f.path, f.content])
	};
	const raw = new TextEncoder().encode(JSON.stringify(payload));
	const compressed = await compressDeflateRaw(raw);
	const hash = SHARE_HASH_PREFIX + toBase64Url(compressed);
	if (hash.length > MAX_SHARE_HASH_CHARS) {
		throw new Error(
			`Project is too large for a share URL (${hash.length} chars; limit ${MAX_SHARE_HASH_CHARS}). Use Download .zip instead.`
		);
	}
	return { hash, omittedAssets: project.assets.length };
}

export async function decodeProjectFromHash(hash: string): Promise<LocalProject | null> {
	if (!hash.startsWith(SHARE_HASH_PREFIX)) return null;
	const encoded = hash.slice(SHARE_HASH_PREFIX.length).trim();
	if (!encoded || encoded.length > MAX_SHARE_HASH_CHARS) {
		throw new Error('Share link is empty or exceeds size limit.');
	}

	const compressed = fromBase64Url(encoded);
	const decompressed = await decompressDeflateRaw(compressed, MAX_DECOMPRESSED_BYTES);
	const parsed = JSON.parse(new TextDecoder().decode(decompressed)) as unknown;

	if (!parsed || typeof parsed !== 'object' || (parsed as SharePayloadV1).v !== 1) {
		throw new Error('Unsupported share link format.');
	}

	const payload = parsed as SharePayloadV1;
	if (!Array.isArray(payload.f)) throw new Error('Invalid share link file list.');

	const now = Date.now();
	const seen = new Set<string>();
	const files: ProjectFile[] = [];

	for (const entry of payload.f) {
		if (!Array.isArray(entry) || entry.length < 2) continue;
		const [rawPath, content] = entry;
		if (typeof rawPath !== 'string' || typeof content !== 'string') continue;
		const path = normalizePath(rawPath);
		if (!path || seen.has(path)) continue;
		seen.add(path);
		files.push({ id: newId('f'), path, content, updatedAt: now });
	}

	if (files.length === 0) throw new Error('Share link contained no valid files.');

	return {
		id: newId('proj'),
		name: typeof payload.n === 'string' && payload.n.trim() ? payload.n.trim().slice(0, 100) : 'Shared project',
		files,
		assets: [],
		savedAt: now,
		rev: 1
	};
}
