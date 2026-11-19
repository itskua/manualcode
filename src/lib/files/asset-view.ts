/** Asset viewing helpers: decide how an uploaded asset can be opened. */

import { isTextLanguagePath } from '$lib/languages/registry';

export type AssetCategory = 'image' | 'video' | 'audio' | 'text' | 'pdf' | 'excel' | 'office' | 'other';

const TEXT_EXTS = new Set([
	'txt',
	'md',
	'markdown',
	'js',
	'mjs',
	'cjs',
	'jsx',
	'ts',
	'mts',
	'cts',
	'tsx',
	'json',
	'jsonc',
	'css',
	'scss',
	'sass',
	'less',
	'html',
	'htm',
	'xml',
	'svg',
	'csv',
	'tsv',
	'yml',
	'yaml',
	'toml',
	'ini',
	'log',
	'sql',
	'py',
	'sh',
	'bash'
]);

const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'avif', 'svg']);
const VIDEO_EXTS = new Set(['mp4', 'webm', 'ogv', 'mov', 'm4v']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'oga', 'm4a', 'flac', 'opus']);
const EXCEL_EXTS = new Set(['xls', 'xlsx', 'xlsm', 'xlsb', 'ods']);
const OFFICE_EXTS = new Set(['ppt', 'pptx', 'pps', 'ppsx', 'odp', 'doc', 'docx', 'odt', 'rtf']);

const EXCEL_MIMES = new Set([
	'application/vnd.ms-excel',
	'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
	'application/vnd.oasis.opendocument.spreadsheet'
]);
const OFFICE_MIMES = new Set([
	'application/vnd.ms-powerpoint',
	'application/vnd.openxmlformats-officedocument.presentationml.presentation',
	'application/vnd.oasis.opendocument.presentation',
	'application/msword',
	'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
	'application/vnd.oasis.opendocument.text',
	'application/rtf'
]);

function extOf(path: string): string {
	const base = path.split('/').pop() ?? path;
	const dot = base.lastIndexOf('.');
	return dot === -1 ? '' : base.slice(dot + 1).toLowerCase();
}

export function categorizeAsset(mime: string, path: string): AssetCategory {
	const m = (mime || '').toLowerCase();
	// Extension wins for PDF: a hostile .html renamed to .pdf must still land
	// in the sandboxed PDF viewer (never in an executable context).
	const ext = extOf(path);
	if (ext === 'pdf' || m === 'application/pdf') return 'pdf';
	if (m.startsWith('image/')) return 'image';
	if (m.startsWith('video/')) return 'video';
	if (m.startsWith('audio/')) return 'audio';
	if (
		m.startsWith('text/') ||
		m === 'application/json' ||
		m === 'application/xml' ||
		m.endsWith('+json') ||
		m.endsWith('+xml')
	) {
		return 'text';
	}
	// Browsers often report '' or application/octet-stream for uploads —
	// fall back to the extension so media/text still open correctly.
	// Office formats are checked before generic text: no .xls/.ppt extension
	// collides with TEXT_EXTS, but explicit ordering keeps it that way.
	if (EXCEL_EXTS.has(ext) || EXCEL_MIMES.has(m)) return 'excel';
	// Slides/documents have no safe client-side renderer (nothing like PDF.js
	// exists for .pptx) — they get an info card + download, never a frame.
	if (OFFICE_EXTS.has(ext) || OFFICE_MIMES.has(m)) return 'office';
	if (IMAGE_EXTS.has(ext)) return 'image';
	if (VIDEO_EXTS.has(ext)) return 'video';
	if (AUDIO_EXTS.has(ext)) return 'audio';
	if (TEXT_EXTS.has(ext) || isTextLanguagePath(path)) return 'text';
	return 'other';
}

/** Upper bound for in-modal text preview and open-in-editor conversion. */
export const MAX_VIEW_TEXT_BYTES = 512 * 1024;

/**
 * True when an uploaded file should become an editable project file instead
 * of a binary asset: categorized as text, within budget, and with no null
 * bytes in the first 8 KB (binary sniff so a mislabeled blob never lands in
 * the editor as mojibake).
 */
export async function isEditableTextUpload(
	file: File,
	maxBytes: number = MAX_VIEW_TEXT_BYTES
): Promise<boolean> {
	if (categorizeAsset(file.type, file.name) !== 'text') return false;
	if (file.size > maxBytes) return false;
	try {
		const head = new Uint8Array(await file.slice(0, 8000).arrayBuffer());
		if (head.includes(0)) return false;
	} catch {
		return false;
	}
	return true;
}
