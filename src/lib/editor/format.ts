import { detectLanguage, type LanguageId } from '$lib/languages/registry';

export interface FormatResult {
	ok: true;
	content: string;
	changed: boolean;
}

export interface FormatError {
	ok: false;
	error: string;
}

const VOID_HTML_TAGS = new Set([
	'area',
	'base',
	'br',
	'col',
	'embed',
	'hr',
	'img',
	'input',
	'link',
	'meta',
	'param',
	'source',
	'track',
	'wbr'
]);

function formatJson(source: string, tabSize: number): FormatResult | FormatError {
	try {
		const parsed = JSON.parse(source);
		const formatted = JSON.stringify(parsed, null, tabSize) + '\n';
		return { ok: true, content: formatted, changed: formatted !== source };
	} catch (err) {
		return { ok: false, error: `JSON syntax error: ${err instanceof Error ? err.message : String(err)}` };
	}
}

function formatBraceLanguage(source: string, indentUnit: string): string {
	const lines = source.replace(/\r\n/g, '\n').split('\n');
	const out: string[] = [];
	let depth = 0;

	for (const rawLine of lines) {
		const trimmed = rawLine.trim();
		if (!trimmed) {
			if (out.length > 0 && out[out.length - 1] !== '') out.push('');
			continue;
		}
		const leadingClose = /^[\}\]\)]+/.exec(trimmed)?.[0].length ?? 0;
		const lineDepth = Math.max(0, depth - leadingClose);
		out.push(indentUnit.repeat(lineDepth) + trimmed);

		// Count net braces outside quotes and line comments.
		let inSingle = false;
		let inDouble = false;
		let inTemplate = false;
		let opens = 0;
		let closes = 0;
		for (let i = 0; i < trimmed.length; i++) {
			const ch = trimmed[i];
			const prev = i > 0 ? trimmed[i - 1] : '';
			if (!inSingle && !inDouble && !inTemplate && ch === '/' && trimmed[i + 1] === '/') break;
			if (ch === "'" && !inDouble && !inTemplate && prev !== '\\') inSingle = !inSingle;
			else if (ch === '"' && !inSingle && !inTemplate && prev !== '\\') inDouble = !inDouble;
			else if (ch === '`' && !inSingle && !inDouble && prev !== '\\') inTemplate = !inTemplate;
			else if (!inSingle && !inDouble && !inTemplate) {
				if (ch === '{' || ch === '[' || ch === '(') opens += 1;
				else if (ch === '}' || ch === ']' || ch === ')') closes += 1;
			}
		}
		depth = Math.max(0, depth + opens - closes);
	}

	return out.join('\n').replace(/\n+$/, '') + '\n';
}

function formatHtml(source: string, indentUnit: string): string {
	const lines = source.replace(/\r\n/g, '\n').split('\n');
	const out: string[] = [];
	let depth = 0;
	let inRawBlock = false;

	for (const rawLine of lines) {
		const trimmed = rawLine.trim();
		if (!trimmed) {
			if (out.length > 0 && out[out.length - 1] !== '') out.push('');
			continue;
		}

		if (inRawBlock) {
			if (/^<\/(script|style|pre)\b/i.test(trimmed)) {
				inRawBlock = false;
				depth = Math.max(0, depth - 1);
				out.push(indentUnit.repeat(depth) + trimmed);
			} else {
				out.push(rawLine.replace(/[ \t]+$/, ''));
			}
			continue;
		}

		const isClosing = /^<\/[a-zA-Z]/.test(trimmed);
		if (isClosing) depth = Math.max(0, depth - 1);
		out.push(indentUnit.repeat(depth) + trimmed);

		const openMatch = /^<([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*>$/.exec(trimmed);
		if (openMatch) {
			const tag = openMatch[1].toLowerCase();
			const selfClosing = trimmed.endsWith('/>') || VOID_HTML_TAGS.has(tag);
			const closesOnSameLine = new RegExp(`</${tag}\\s*>$`, 'i').test(trimmed);
			if (!selfClosing && !closesOnSameLine) {
				depth += 1;
				if (tag === 'script' || tag === 'style' || tag === 'pre') {
					inRawBlock = true;
				}
			}
		}
	}

	return out.join('\n').replace(/\n+$/, '') + '\n';
}

function formatSql(source: string): string {
	const keywords = [
		'SELECT',
		'FROM',
		'WHERE',
		'GROUP BY',
		'HAVING',
		'ORDER BY',
		'LIMIT',
		'OFFSET',
		'INSERT INTO',
		'VALUES',
		'UPDATE',
		'SET',
		'DELETE FROM',
		'CREATE TABLE',
		'ALTER TABLE',
		'DROP TABLE',
		'LEFT JOIN',
		'RIGHT JOIN',
		'INNER JOIN',
		'JOIN',
		'ON',
		'AND',
		'OR'
	];
	let formatted = source.replace(/\r\n/g, '\n');
	for (const kw of keywords) {
		const re = new RegExp(`\\b${kw.replace(/ /g, '\\s+')}\\b`, 'gi');
		formatted = formatted.replace(re, kw);
	}
	return (
		formatted
			.split('\n')
			.map((l) => l.replace(/[ \t]+$/, ''))
			.join('\n')
			.replace(/\n+$/, '') + '\n'
	);
}

const BRACE_LANGS = new Set<LanguageId>([
	'javascript',
	'jsx',
	'typescript',
	'tsx',
	'css',
	'scss',
	'less',
	'rust',
	'go',
	'c',
	'cpp',
	'csharp',
	'java',
	'kotlin',
	'scala',
	'swift',
	'dart',
	'php',
	'glsl',
	'protobuf'
]);

const HTML_LANGS = new Set<LanguageId>(['html', 'xml', 'svg', 'svelte', 'vue']);

export function formatCode(
	source: string,
	path: string,
	opts: { languageId?: LanguageId | null; tabSize?: number } = {}
): FormatResult | FormatError {
	const langId = opts.languageId ?? detectLanguage(path).id;
	const tabSize = opts.tabSize ?? 2;
	const indentUnit = ' '.repeat(tabSize);

	if (langId === 'json') return formatJson(source, tabSize);

	let formatted: string;
	if (HTML_LANGS.has(langId)) {
		formatted = formatHtml(source, indentUnit);
	} else if (BRACE_LANGS.has(langId)) {
		formatted = formatBraceLanguage(source, indentUnit);
	} else if (langId === 'sql') {
		formatted = formatSql(source);
	} else {
		formatted =
			source
				.replace(/\r\n/g, '\n')
				.split('\n')
				.map((l) => l.replace(/[ \t]+$/, ''))
				.join('\n')
				.replace(/\n+$/, '') + '\n';
	}

	return { ok: true, content: formatted, changed: formatted !== source };
}
