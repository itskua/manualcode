import { BRIDGE_SOURCE } from '$lib/preview/bridge';
import { injectPackageImportMap, mergeImportMapEntries } from '$lib/preview/import-map';
import { buildLocalModuleBundle, type LocalModuleBundle } from '$lib/preview/local-modules';
import {
	PUG_CLIENT_PREFIX,
	buildPugDoc,
	buildPugErrorDoc,
	buildSvgDoc,
	buildPythonDoc,
	buildLuaDoc
} from '$lib/preview/runners';
import type { ProjectFile } from '$lib/types';

/**
 * Builds the complete preview document from the project's files:
 *  - picks the entry HTML file (index.html, else first *.html, else index/first
 *    *.pug, else index/first *.md, else a synthesized shell)
 *  - injects the console bridge as the first script in <head>
 *  - inlines <link rel="stylesheet"> / <script src="..."> references that resolve
 *    to project files (external URLs are left untouched)
 *  - auto-attaches conventional files CodePen-style: if the entry HTML has no
 *    resolvable stylesheet/script reference, the first `style.css`/`styles.css`
 *    and `script.js`/`index.js`/`main.js`/`app.js` (matched by basename, so
 *    `css/style.css` counts) are appended automatically. Manual references —
 *    even dangling ones are left alone, but a *resolvable* manual reference
 *    suppresses the auto-attach for its type, so explicit tags keep working
 *    exactly as before with no double-inclusion.
 *  - rewrites <img src>, CSS url(), and JS string references to project assets
 *    into data: URLs (blob: URLs would be origin-bound to the parent and are
 *    unreachable from the sandboxed opaque-origin frame)
 */
export function buildPreviewDoc(
	files: ProjectFile[],
	parentOrigin: string,
	assetUrls: Map<string, string> = new Map()
): string {
	const bridge = BRIDGE_SOURCE.replace('__PARENT_ORIGIN__', escapeJs(parentOrigin));

	const entry =
		files.find((f) => f.path === 'index.html') ??
		files.find((f) => f.path.toLowerCase() === 'index.htm') ??
		files.find((f) => /\.html?$/i.test(f.path)) ??
		files.find((f) => baseName(f.path) === 'index.pug') ??
		files.find((f) => f.path.toLowerCase().endsWith('.pug')) ??
		files.find((f) => baseName(f.path) === 'index.md' || baseName(f.path) === 'index.markdown') ??
		files.find((f) => MD_LIKE_RE.test(f.path));

	const localModules = buildLocalModuleBundle(files);

	let doc: string;
	if (entry) {
		// Pug entries execute ONLY in the sandbox (F1). preprocess.ts emits
		// PUG_CLIENT_PREFIX + compileClient source without running user code;
		// the template runs inside buildPugDoc's sandboxed document.
		if (entry.path.toLowerCase().endsWith('.pug')) {
			if (entry.content.startsWith(PUG_CLIENT_PREFIX)) {
				return buildPugDoc(entry.content.slice(PUG_CLIENT_PREFIX.length), bridge, entry.path);
			}
			return buildPugErrorDoc('template did not compile — see console for details.', bridge, entry.path);
		}
		doc = entry.content;
		// Detect manual refs BEFORE inlining replaces the <link>/<script> tags.
		const manualCss = hasResolvableStylesheet(doc, files);
		const manualJs = hasResolvableScript(doc, files);
		doc = injectPackageImportMap(doc, files);
		doc = rewriteAssetRefs(doc, assetUrls);
		doc = inlineStylesheets(doc, files, assetUrls);
		doc = inlineScripts(doc, files, localModules);
		doc = rewriteInlineModuleScripts(doc, entry.path, localModules);
		doc = autoAttachConventional(doc, files, assetUrls, { css: manualCss, js: manualJs }, localModules);
	} else {
		// Non-HTML standalone runners (Python, Lua, SVG):
		// Note: SQL is intentionally excluded from auto-preview; it runs on-demand in the dedicated SQL editor.
		const hasConventionalJs = files.some((f) => AUTO_JS_EXT_RE.test(f.path));
		if (!hasConventionalJs) {
			const pyEntry =
				files.find((f) => baseName(f.path) === 'main.py' || baseName(f.path) === 'index.py' || baseName(f.path) === 'app.py') ??
				files.find((f) => f.path.toLowerCase().endsWith('.py'));
			if (pyEntry) {
				return buildPythonDoc(pyEntry, files, bridge);
			}

			const luaEntry =
				files.find((f) => baseName(f.path) === 'main.lua' || baseName(f.path) === 'index.lua' || baseName(f.path) === 'script.lua') ??
				files.find((f) => f.path.toLowerCase().endsWith('.lua'));
			if (luaEntry) {
				return buildLuaDoc(luaEntry, files, bridge);
			}

			const svgEntry =
				files.find((f) => baseName(f.path) === 'index.svg' || baseName(f.path) === 'logo.svg' || baseName(f.path) === 'icon.svg') ??
				files.find((f) => f.path.toLowerCase().endsWith('.svg'));
			if (svgEntry) {
				return buildSvgDoc(svgEntry, bridge);
			}
		}

		const css = files.filter((f) => CSS_LIKE_RE.test(f.path)).map((f) => f.content).join('\n\n');
		const jsFiles = files.filter((f) => AUTO_JS_EXT_RE.test(f.path));
		const primaryJs = findConventionalScript(jsFiles) ?? jsFiles[0];
		const js = primaryJs
			? localModules.rewriteScript(primaryJs.content, primaryJs.path)
			: '';
		const jsAttr = looksLikeModule(js) ? ' type="module"' : '';
		doc = `<!doctype html><html><head><meta charset="utf-8"></head><body><style>${css}</style><script${jsAttr}>${escapeScript(js)}<\/script></body></html>`;
		doc = injectPackageImportMap(doc, files);
		doc = rewriteAssetRefs(doc, assetUrls);
	}

	if (doc.includes('__mc__/')) {
		doc = mergeImportMapEntries(doc, localModules.imports, 'local-modules');
	}

	doc = injectInlineRunners(doc);
	doc = hoistImportMaps(doc);
	doc = injectBridge(doc, bridge);
	// Charset last so it lands ahead of the ~3KB bridge (browsers ignore a
	// charset declaration past the first 1024 bytes).
	doc = ensureCharset(doc);
	return doc;
}

const dataUrlCache = new Map<string, string>();

// Preview budgets (F8): data-URLs inflate +33% and land in a single srcdoc
// string, so huge assets are skipped in the live preview (the file itself is
// untouched — download the .zip for full fidelity). data: URLs are required
// here because blob: URLs are origin-bound to the parent and unreachable
// from the sandboxed opaque-origin frame.
const PREVIEW_INLINE_LIMIT = 8 * 1024 * 1024; // 8 MB per asset
const PREVIEW_TOTAL_LIMIT = 48 * 1024 * 1024; // 48 MB all inlined assets
const DATA_URL_CACHE_MAX = 50; // LRU: oldest identity evicted first

/** Per-asset preview inline budget, mirrored in the upload notice (F8). */
export const PREVIEW_INLINE_MB = 8;

function cacheSet(key: string, value: string) {
	// Refresh recency, then evict oldest beyond budget.
	dataUrlCache.delete(key);
	dataUrlCache.set(key, value);
	while (dataUrlCache.size > DATA_URL_CACHE_MAX) {
		const oldest = dataUrlCache.keys().next().value;
		if (oldest === undefined) break;
		dataUrlCache.delete(oldest);
	}
}

/** Skipped preview assets from the last `assetDataUrls` call (for console notes). */
export const skippedPreviewAssets: string[] = [];

/** Convert project assets to data: URLs, cached per asset identity. */
export async function assetDataUrls(
	assets: Array<{ id: string; path: string; blob: Blob; updatedAt: number; size: number }>
): Promise<Map<string, string>> {
	const map = new Map<string, string>();
	skippedPreviewAssets.length = 0;
	let total = 0;
	for (const asset of assets) {
		if (asset.size > PREVIEW_INLINE_LIMIT) {
			skippedPreviewAssets.push(asset.path);
			continue;
		}
		if (total + asset.size > PREVIEW_TOTAL_LIMIT) {
			skippedPreviewAssets.push(asset.path);
			continue;
		}
		const cacheKey = `${asset.id}:${asset.updatedAt}:${asset.size}`;
		let dataUrl = dataUrlCache.get(cacheKey);
		if (dataUrl) {
			// Refresh LRU recency on hit.
			dataUrlCache.delete(cacheKey);
			dataUrlCache.set(cacheKey, dataUrl);
		} else {
			try {
				dataUrl = await new Promise<string>((resolve, reject) => {
					const reader = new FileReader();
					reader.onload = () => resolve(String(reader.result));
					reader.onerror = () => reject(reader.error);
					reader.readAsDataURL(asset.blob);
				});
			} catch {
				skippedPreviewAssets.push(asset.path);
				continue;
			}
			cacheSet(cacheKey, dataUrl);
		}
		total += asset.size;
		map.set(normalizeRef(asset.path), dataUrl);
	}
	return map;
}

function normalizeRef(href: string): string {
	return href.split('?')[0].split('#')[0].replace(/^\.?\//, '');
}

function escapeJs(s: string): string {
	return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/** Prevent an inline script's content from terminating the surrounding <script> tag. */
function escapeScript(code: string): string {
	return code.replace(/<\/script/gi, '<\\/script');
}

function escapeStyle(css: string): string {
	return css.replace(/<\/style/gi, '<\\/style');
}

/** Resolve "./x.css", "/x.css", "x.css" against the project file list. */
function resolveRef(href: string, files: ProjectFile[]): ProjectFile | undefined {
	return files.find((f) => f.path === normalizeRef(href));
}

const LINK_RE = /<link\b[^>]*>/gi;
const SCRIPT_SRC_RE = /<script\b([^>]*?)\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))([^>]*)>([\s\S]*?)<\/script\s*>/gi;
const HEAD_RE = /<head[^>]*>/i;
const HTML_RE = /<html[^>]*>/i;
const IMG_SRC_RE = /(\ssrc\s*=\s*)(?:"([^"]*)"|'([^']*)')/gi;
const CSS_URL_RE = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"]+))\s*\)/gi;

function attrValue(tag: string, attr: string): string | null {
	const m = new RegExp(`\\b${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag);
	return m ? (m[1] ?? m[2] ?? m[3] ?? null) : null;
}

/** Rewrite src/href attributes pointing at project assets to their data: URLs. */
function rewriteAssetRefs(doc: string, assetUrls: Map<string, string>): string {
	if (assetUrls.size === 0) return doc;
	const swap = (ref: string): string => assetUrls.get(normalizeRef(ref)) ?? ref;
	return doc
		.replace(IMG_SRC_RE, (m, prefix: string, dq?: string, sq?: string) => {
			const ref = dq ?? sq;
			if (!ref) return m;
			return `${prefix}"${swap(ref)}"`;
		})
		.replace(CSS_URL_RE, (m, dq?: string, sq?: string, bare?: string) => {
			const ref = dq ?? sq ?? bare;
			if (!ref) return m;
			const replaced = swap(ref.trim());
			return `url("${replaced}")`;
		});
}

function inlineStylesheets(doc: string, files: ProjectFile[], assetUrls: Map<string, string>): string {
	return doc.replace(LINK_RE, (tag) => {
		const rel = (attrValue(tag, 'rel') ?? '').toLowerCase();
		if (!rel.split(/\s+/).includes('stylesheet')) return tag;
		const href = attrValue(tag, 'href');
		if (!href) return tag;
		const file = resolveRef(href, files);
		if (!file) return tag;
		const css = assetUrls.size > 0 ? rewriteAssetRefs(file.content, assetUrls) : file.content;
		return `<style data-from="${escapeJs(file.path)}">\n${escapeStyle(css)}\n</style>`;
	});
}

const INLINE_MODULE_RE = /(<script\b[^>]*\btype\s*=\s*(["']?)module\2[^>]*>)([\s\S]*?)(<\/script\s*>)/gi;

function rewriteInlineModuleScripts(doc: string, entryPath: string, localModules: LocalModuleBundle): string {
	return doc.replace(INLINE_MODULE_RE, (tag, open: string, _q: string, body: string, close: string) => {
		if (/\bdata-from\s*=/i.test(open) || !body.trim()) return tag;
		const rewritten = localModules.rewriteScript(body, entryPath);
		return rewritten === body ? tag : `${open}${escapeScript(rewritten)}${close}`;
	});
}

function inlineScripts(doc: string, files: ProjectFile[], localModules: LocalModuleBundle): string {
	const hasImportMap = doc.includes('type="importmap"');
	return doc.replace(SCRIPT_SRC_RE, (tag, before: string, dq: string, sq: string, bare: string, after: string) => {
		const src = dq ?? sq ?? bare;
		const file = resolveRef(src, files);
		if (!file) return tag;
		const attrs = `${before} ${after}`.replace(/\b(defer|async)\b/gi, '').trim();
		const tsx = looksLikeTSX(file.content);
		if (tsx) return stubScript(src, tsx);
		if (!hasTypeAttr(attrs) && hasNonJsExtension(file.path)) {
			// A runnable <script> pointing at a .css/.html/… file would inline
			// non-JS as code (cryptic SyntaxError). Leave the tag: the failed
			// load in the console points at the real mistake. Typed blocks
			// (application/json, …) still inline as before.
			return tag;
		}
		if (/\btype\s*=\s*(["']?)module\1/i.test(attrs)) {
			const code = localModules.rewriteScript(file.content, file.path);
			return `<script ${attrs} data-from="${escapeJs(file.path)}">\n${escapeScript(code)}\n<\/script>`;
		}
		if (looksLikeModule(file.content)) {
			// Classic <script> + static import/export = hard SyntaxError, so
			// upgrade to a module (dropping any non-module type). Data blocks
			// (type="application/json", …) with classic content pass through
			// untouched below.
			const cleaned = attrs.replace(/\btype\s*=\s*(["']?)[^"'\s>]+\1/i, '').trim();
			const bare = hasImportMap ? [] : bareSpecifiers(file.content);
			if (bare.length > 0) return stubScript(src, bareSpecifierMessage(bare));
			const code = localModules.rewriteScript(file.content, file.path);
			return `<script type="module"${cleaned ? ' ' + cleaned : ''} data-from="${escapeJs(file.path)}">\n${escapeScript(code)}\n<\/script>`;
		}
		return `<script${attrs ? ' ' + attrs : ''} data-from="${escapeJs(file.path)}">\n${escapeScript(file.content)}\n<\/script>`;
	});
}

function hasTypeAttr(attrs: string): boolean {
	return /\btype\s*=/i.test(attrs);
}

const JS_LIKE_EXT_RE = /\.(mjs|cjs|js|jsx|ts|tsx|mts|cts)$/i;

function hasNonJsExtension(path: string): boolean {
	const base = path.split('/').pop() ?? path;
	const dot = base.lastIndexOf('.');
	if (dot === -1) return false; // extensionless: assume JS (current behavior)
	return !JS_LIKE_EXT_RE.test(base);
}

function stubScript(src: string, message: string): string {
	const safe = src.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/</g, '\\u003c');
	const safeMsg = message.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/</g, '\\u003c').replace(/\n/g, ' ');
	return `<script data-manualcode-note="skipped ${escapeJs(src)}">\nconsole.error('[ManualCode] ${safeMsg} (file: ${safe})');\n<\/script>`;
}

/**
 * True when the code needs <script type="module">: top-level static
 * import/export statements (dynamic import() is fine in classic scripts).
 * Comments are stripped first so `// import …` notes don't false-positive.
 * A line starting with `import`/`export` inside a string literal still can —
 * accepted: mistyping classic-as-module only matters for sloppy-mode code,
 * while the reverse is always a hard SyntaxError.
 */
function looksLikeModule(code: string): boolean {
	const stripped = code
		.replace(/\/\*[\s\S]*?\*\//g, ' ')
		.replace(/(^|[^\w$:/])\/\/[^\n]*/g, '$1');
	return /^\s*import\s*[^(\n]/m.test(stripped) || /^\s*export\s/m.test(stripped);
}

/**
 * TypeScript/JSX detection. Such files ALWAYS throw in a browser (annotations,
 * interfaces, `<Component />` tags), so the builder replaces them with a
 * console stub instead of inlining certain-death code. Conservative: requires
 * signals that are invalid plain JS (an `interface` declaration, a JSX
 * capitalized tag, a TS-only `as` cast, or a `: type` annotation).
 */
function looksLikeTSX(code: string): string | null {
	const stripped = code
		.replace(/\/\*[\s\S]*?\*\//g, ' ')
		.replace(/(^|[^\w$:/])\/\/[^\n]*/g, '$1')
		.replace(/'(?:[^'\\\n]|\\.)*'/g, "''")
		.replace(/"(?:[^"\\\n]|\\.)*"/g, '""')
		.replace(/`(?:[^`\\]|\\.)*`/g, '``');
	if (/^\s*interface\s+[A-Za-z]/m.test(stripped)) {
		return 'looks like TypeScript (interface declaration) — browsers can only run compiled JavaScript. Add the tsc/esbuild/bundler output instead';
	}
	if (/<[A-Z][A-Za-z0-9]*[\s/>]/.test(stripped)) {
		return 'looks like JSX (<Component /> tags) — browsers can only run compiled JavaScript. Add the bundler output instead';
	}
	if (/\bas\s+(const|string|number|boolean)\b/.test(stripped)) {
		return 'looks like TypeScript (`as` cast) — browsers can only run compiled JavaScript. Add the tsc/esbuild/bundler output instead';
	}
	if (/:\s*(string|number|boolean|any|void|unknown|never)\s*[,)=;{]/.test(stripped)) {
		return 'looks like TypeScript (type annotation) — browsers can only run compiled JavaScript. Add the tsc/esbuild/bundler output instead';
	}
	return null;
}

/** Bare specifiers (`react`, `three`, …) fail without an import map. */
function bareSpecifiers(code: string): string[] {
	const found = new Set<string>();
	const staticRe = /\bfrom\s*['"]([^'"]+)['"]/g;
	const sideRe = /^\s*import\s*['"]([^'"]+)['"]/gm;
	const dynRe = /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g;
	for (const re of [staticRe, sideRe, dynRe]) {
		let m: RegExpExecArray | null;
		while ((m = re.exec(code)) !== null) {
			const spec = m[1];
			if (spec && !/^(?:[./]|https?:|blob:|data:|#)/.test(spec)) found.add(spec);
		}
	}
	return [...found].slice(0, 5);
}

function bareSpecifierMessage(bare: string[]): string {
	return `imports bare specifier(s) [${bare.join(', ')}] but this page has no import map. Add them to package.json ("dependencies"), add <script type="importmap"> (e.g. to esm.sh), or use full URLs`;
}

function injectBridge(doc: string, bridge: string): string {
	const tag = `<script>${bridge}<\/script>`;
	if (HEAD_RE.test(doc)) return doc.replace(HEAD_RE, (m) => `${m}${tag}`);
	if (HTML_RE.test(doc)) return doc.replace(HTML_RE, (m) => `${m}${tag}`);
	return `${tag}${doc}`;
}

/** Basenames auto-attached (first match wins) when the entry has no manual refs. */
const AUTO_CSS_STEMS = ['style', 'styles'];
const AUTO_CSS_EXTS = ['.css', '.scss', '.sass', '.less'];
const CSS_LIKE_RE = /\.(css|scss|sass|less)$/i;
const MD_LIKE_RE = /\.(md|markdown)$/i;
/** Conventional entry stems; extensions preferred in listed order (.js first). */
const AUTO_JS_STEMS = ['script', 'index', 'main', 'app'];
const AUTO_JS_EXTS = ['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.mts', '.cts'];
const AUTO_JS_EXT_RE = /\.(mjs|cjs|js|jsx|ts|tsx|mts|cts)$/i;
const BODY_CLOSE_RE = /<\/body\s*>/i;
const SCRIPT_OPEN_RE = /<script\b[^>]*>/gi;

function baseName(path: string): string {
	const i = path.lastIndexOf('/');
	return (i === -1 ? path : path.slice(i + 1)).toLowerCase();
}

function stemOf(path: string): string {
	const base = baseName(path);
	const dot = base.lastIndexOf('.');
	return dot === -1 ? base : base.slice(0, dot);
}

function findConventional(files: ProjectFile[], stems: string[], exts: string[]): ProjectFile | undefined {
	for (const stem of stems) {
		for (const ext of exts) {
			const hit = files
				.filter((f) => stemOf(f.path) === stem && f.path.toLowerCase().endsWith(ext))
				.sort((a, b) => a.path.length - b.path.length || a.path.localeCompare(b.path))[0];
			if (hit) return hit;
		}
	}
	return undefined;
}

function findConventionalScript(files: ProjectFile[]): ProjectFile | undefined {
	return findConventional(
		files.filter((f) => AUTO_JS_EXT_RE.test(f.path)),
		AUTO_JS_STEMS,
		AUTO_JS_EXTS
	);
}

function findConventionalCss(files: ProjectFile[]): ProjectFile | undefined {
	return findConventional(
		files.filter((f) => CSS_LIKE_RE.test(f.path)),
		AUTO_CSS_STEMS,
		AUTO_CSS_EXTS
	);
}

function hasResolvableStylesheet(doc: string, files: ProjectFile[]): boolean {
	const tags = doc.match(LINK_RE) ?? [];
	return tags.some((tag) => {
		const rel = (attrValue(tag, 'rel') ?? '').toLowerCase();
		if (!rel.split(/\s+/).includes('stylesheet')) return false;
		const href = attrValue(tag, 'href');
		if (!href) return false;
		const file = resolveRef(href, files);
		return !!file && CSS_LIKE_RE.test(file.path);
	});
}

function hasResolvableScript(doc: string, files: ProjectFile[]): boolean {
	const tags = doc.match(SCRIPT_OPEN_RE) ?? [];
	return tags.some((tag) => {
		const src = attrValue(tag, 'src');
		if (!src) return false;
		const file = resolveRef(src, files);
		return !!file && AUTO_JS_EXT_RE.test(file.path);
	});
}

/**
 * CodePen-style auto-attach. Appends the conventional CSS to the end of
 * <head> and the conventional JS to the end of <body>, each only when the
 * entry HTML references no resolvable file of that kind. Manual tags
 * (resolvable or not) are never touched — only *added* content is new.
 */
function autoAttachConventional(
	doc: string,
	files: ProjectFile[],
	assetUrls: Map<string, string>,
	manual: { css: boolean; js: boolean },
	localModules: LocalModuleBundle
): string {
	if (!manual.css) {
		const css = findConventionalCss(files);
		if (css) {
			const content = assetUrls.size > 0 ? rewriteAssetRefs(css.content, assetUrls) : css.content;
			const tag = `<style data-from="${escapeJs(css.path)}">\n${escapeStyle(content)}\n</style>`;
			if (HEAD_RE.test(doc)) doc = doc.replace(HEAD_RE, (m) => `${m}\n${tag}`);
			else if (HTML_RE.test(doc)) doc = doc.replace(HTML_RE, (m) => `${m}\n${tag}`);
			else doc = `${tag}\n${doc}`;
		}
	}
	if (!manual.js) {
		const js = findConventionalScript(files);
		if (js) {
			const tsx = looksLikeTSX(js.content);
			const bare =
				!tsx && looksLikeModule(js.content) && !doc.includes('type="importmap"')
					? bareSpecifiers(js.content)
					: [];
			const tag =
				tsx || bare.length > 0
					? stubScript(js.path, tsx ?? bareSpecifierMessage(bare))
					: (() => {
							const isMod = looksLikeModule(js.content);
							const moduleAttr = isMod ? ' type="module"' : '';
							const code = isMod ? localModules.rewriteScript(js.content, js.path) : js.content;
							return `<script${moduleAttr} data-from="${escapeJs(js.path)}">\n${escapeScript(code)}\n<\/script>`;
						})();
			if (BODY_CLOSE_RE.test(doc)) doc = doc.replace(BODY_CLOSE_RE, () => `${tag}\n</body>`);
			else doc = `${doc}\n${tag}`;
		}
	}
	return doc;
}

const IMPORTMAP_RE = /<script\b[^>]*\btype\s*=\s*(["'])importmap\1[^>]*>[\s\S]*?<\/script\s*>/gi;
const META_CHARSET_RE = /<meta\b[^>]*\bcharset\b[^>]*>/i;

/**
 * Ensures a <meta charset> so the document decodes as UTF-8 everywhere it can
 * end up: blob tabs (no charset in the Blob type is decoded as windows-1252),
 * saved-to-disk files opened via file://, and the sandbox frame. An explicit
 * author charset is respected. Inserted before the bridge: browsers only honor
 * a charset declaration within the first 1024 bytes.
 */
function ensureCharset(doc: string): string {
	if (META_CHARSET_RE.test(doc)) return doc;
	const tag = '<meta charset="utf-8">';
	if (HEAD_RE.test(doc)) return doc.replace(HEAD_RE, (m) => `${m}${tag}`);
	if (HTML_RE.test(doc)) return doc.replace(HTML_RE, (m) => `${m}${tag}`);
	return `${tag}\n${doc}`;
}

/**
 * Hoists <script type="importmap"> blocks to the top of <head>. Import maps
 * only apply to module scripts parsed after them — with the map buried in
 * <body> and a module in <head>, bare specifiers (`react`, `three`, …) fail
 * to resolve. Hoisting is safe: import maps have no dependencies and classic
 * scripts (like the console bridge) don't interact with them.
 */
function hoistImportMaps(doc: string): string {
	const maps = doc.match(IMPORTMAP_RE) ?? [];
	if (maps.length === 0) return doc;
	doc = doc.replace(IMPORTMAP_RE, '');
	const block = maps.join('\n');
	if (HEAD_RE.test(doc)) return doc.replace(HEAD_RE, (m) => `${m}\n${block}`);
	if (HTML_RE.test(doc)) return doc.replace(HTML_RE, (m) => `${m}\n${block}`);
	return `${block}\n${doc}`;
}

/**
 * Injects in-browser runtime loaders when explicit non-JS script types
 * (e.g. <script type="text/python">) are present in the entry HTML document.
 */
function injectInlineRunners(doc: string): string {
	let enriched = doc;
	if (doc.includes('type="text/python"') || doc.includes("type='text/python'")) {
		const pyHelper = `<script src="https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js"><\\/script>
<script>
window.addEventListener('DOMContentLoaded', async () => {
	if (typeof loadPyodide !== 'function') return;
	try {
		const py = await loadPyodide();
		const scripts = document.querySelectorAll('script[type="text/python"]');
		for (const s of scripts) {
			await py.runPythonAsync(s.textContent || '');
		}
	} catch (e) {
		console.error('[ManualCode Python Error]', e);
	}
});
<\\/script>`;
		enriched = BODY_CLOSE_RE.test(enriched)
			? enriched.replace(BODY_CLOSE_RE, () => `${pyHelper}\n</body>`)
			: `${enriched}\n${pyHelper}`;
	}
	return enriched;
}
