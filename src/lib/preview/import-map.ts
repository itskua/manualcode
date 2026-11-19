import type { ProjectFile } from '$lib/types';

const MAX_PACKAGES = 50;
const PKG_NAME_RE = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/i;
const VERSION_RE = /^[a-z0-9.^~+\-_]+$/i;
const IMPORTMAP_BLOCK_RE = /(<script\b[^>]*\btype\s*=\s*(["'])importmap\2[^>]*>)([\s\S]*?)(<\/script\s*>)/i;
const HEAD_RE = /<head[^>]*>/i;
const HTML_RE = /<html[^>]*>/i;

export interface ParsedPackageDeps {
	deps: Record<string, string>;
	error?: string;
}

/**
 * Parses `dependencies` (and `devDependencies` as fallback) from the project's
 * root `package.json`. Invalid package names or version ranges are skipped
 * so untrusted input can never inject into CDN URLs or script tags.
 */
export function parsePackageDependencies(files: ProjectFile[]): ParsedPackageDeps {
	const pkgFile = files.find((f) => f.path.toLowerCase() === 'package.json');
	if (!pkgFile || !pkgFile.content.trim()) return { deps: {} };

	let parsed: unknown;
	try {
		parsed = JSON.parse(pkgFile.content);
	} catch (err) {
		const msg = err instanceof Error ? err.message : String(err);
		return { deps: {}, error: `Invalid package.json: ${msg}` };
	}

	if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
		return { deps: {}, error: 'Invalid package.json: expected a JSON object.' };
	}

	const record = parsed as Record<string, unknown>;
	const merged: Record<string, string> = {};

	const addFrom = (source: unknown) => {
		if (!source || typeof source !== 'object' || Array.isArray(source)) return;
		for (const [name, rawVer] of Object.entries(source as Record<string, unknown>)) {
			if (Object.keys(merged).length >= MAX_PACKAGES) break;
			if (name in merged) continue;
			if (!PKG_NAME_RE.test(name)) continue;
			if (typeof rawVer !== 'string') continue;
			const ver = rawVer.trim();
			if (!ver) continue;
			if (ver === '*' || ver === 'latest' || VERSION_RE.test(ver)) {
				merged[name] = ver;
			}
		}
	};

	addFrom(record.dependencies);
	addFrom(record.devDependencies);

	return { deps: merged };
}

/**
 * Maps npm package specs to esm.sh URLs, including trailing-slash subpath
 * entries (e.g. `"three/"`) so deep imports like `three/addons/...` resolve.
 */
export function buildImportMapEntries(deps: Record<string, string>): Record<string, string> {
	const imports: Record<string, string> = {};
	for (const [pkg, ver] of Object.entries(deps)) {
		const spec = ver === '*' || ver === 'latest' ? pkg : `${pkg}@${ver}`;
		const base = `https://esm.sh/${spec}`;
		imports[pkg] = base;
		imports[`${pkg}/`] = `${base}/`;
	}
	return imports;
}

function safeJsonForScript(value: unknown): string {
	return JSON.stringify(value, null, 2).replace(/</g, '\\u003c');
}

function errorConsoleTag(message: string): string {
	const safe = message
		.replace(/\\/g, '\\\\')
		.replace(/'/g, "\\'")
		.replace(/</g, '\\u003c')
		.replace(/\n/g, ' ');
	return `<script data-manualcode-note="package-json-error">console.error('[ManualCode] ${safe}');<\/script>`;
}

/**
 * Merges `entries` into an existing `<script type="importmap">` (existing keys
 * win) or inserts a new import map block when none exists yet.
 */
export function mergeImportMapEntries(
	doc: string,
	entries: Record<string, string>,
	dataFrom = 'manualcode'
): string {
	if (Object.keys(entries).length === 0) return doc;

	const existingMatch = IMPORTMAP_BLOCK_RE.exec(doc);
	if (existingMatch) {
		const [, openTag, , body, closeTag] = existingMatch;
		try {
			const existingJson = JSON.parse(body) as { imports?: Record<string, string>; [k: string]: unknown };
			if (existingJson && typeof existingJson === 'object' && !Array.isArray(existingJson)) {
				const mergedMap = {
					...existingJson,
					imports: {
						...entries,
						...(existingJson.imports ?? {})
					}
				};
				return doc.replace(
					IMPORTMAP_BLOCK_RE,
					() => `${openTag}\n${safeJsonForScript(mergedMap)}\n${closeTag}`
				);
			}
		} catch {
			return doc;
		}
	}

	const tag = `<script type="importmap" data-from="${dataFrom}">\n${safeJsonForScript({ imports: entries })}\n<\/script>`;
	if (HEAD_RE.test(doc)) return doc.replace(HEAD_RE, (m) => `${m}\n${tag}`);
	if (HTML_RE.test(doc)) return doc.replace(HTML_RE, (m) => `${m}\n${tag}`);
	return `${tag}\n${doc}`;
}

/**
 * Injects or merges a `<script type="importmap">` generated from the project's
 * `package.json`. Existing entries in a manual import map take precedence.
 */
export function injectPackageImportMap(doc: string, files: ProjectFile[]): string {
	const { deps, error } = parsePackageDependencies(files);
	if (error) {
		const tag = errorConsoleTag(error);
		if (HEAD_RE.test(doc)) return doc.replace(HEAD_RE, (m) => `${m}\n${tag}`);
		return `${tag}\n${doc}`;
	}

	return mergeImportMapEntries(doc, buildImportMapEntries(deps), 'package.json');
}
