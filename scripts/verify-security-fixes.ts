/**
 * Security regression tests for AUDIT.md findings F1–F10.
 * Run: `bun scripts/verify-security-fixes.ts` (also exercises the Bun paths).
 * Each finding prints PASS/FAIL; exit code is non-zero on any FAIL.
 */
import { readFileSync, existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';

let failures = 0;
function assert(condition: boolean, msg: string) {
	if (!condition) {
		console.error(`[FAIL] ${msg}`);
		failures += 1;
	} else {
		console.log(`[PASS] ${msg}`);
	}
}

const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const src = (p: string) => readFileSync(`${root}/${p}`, 'utf8');

// ---------------------------------------------------------------- F1: Pug ---
console.log('--- F1: Pug sandbox escape ---');
{
	(globalThis as any).__pwned = false;
	const { preprocessMarkupFiles } = await import('../src/lib/preview/preprocess');
	const { PUG_CLIENT_PREFIX } = await import('../src/lib/preview/runners');
	const evil = {
		id: 'p1',
		path: 'index.pug',
		content: '- globalThis.__pwned = true\np Hello',
		updatedAt: Date.now()
	};
	const { files, errors } = await preprocessMarkupFiles([evil as any]);
	assert((globalThis as any).__pwned !== true, 'F1: malicious Pug did NOT execute in app origin');
	assert(errors.length === 0, `F1: normal Pug template parses without errors (got ${errors.length})`);
	assert(
		files[0].content.startsWith(PUG_CLIENT_PREFIX),
		'F1: preprocess emits sandbox client function (prefix), not HTML'
	);
	assert(files[0].content.includes('template'), 'F1: client output defines template()');

	// Normal template still renders (executed in sandbox context only).
	const clientJs = files[0].content.slice(PUG_CLIENT_PREFIX.length);
	const factory = new Function(`${clientJs}\n;return (typeof template !== 'undefined' ? template : null);`);
	const template = factory() as ((locals: object) => string) | null;
	assert(typeof template === 'function', 'F1: client function is executable (sandbox would run it)');
	assert(
		typeof template === 'function' && template({}).includes('Hello'),
		'F1: normal Pug template renders "Hello"'
	);

	// buildPreviewDoc routes pug entries to the sandboxed runner.
	const { buildPreviewDoc } = await import('../src/lib/preview/build-doc');
	const doc = buildPreviewDoc(files as any, 'http://localhost:5173');
	assert(doc.includes('__render({})'), 'F1: preview doc executes template in sandbox iframe');
	assert(doc.includes('manualcode-preview'), 'F1: preview doc keeps console bridge');
	assert(!doc.includes('- globalThis.__pwned'), 'F1: raw pug source is not rendered as HTML');

	// The generated doc actually renders: extract the injected client function
	// and run template({}) the way the sandbox would (never in app origin).
	assert(doc.includes('function template('), 'F1: preview doc carries runnable template');
	assert(!doc.includes('/*__MC_PUG_CLIENT__*/'), 'F1: placeholder replaced (no leftover marker)');

	// Build-time interpolation hazard: user backticks / ${} must survive
	// preprocessing + doc building verbatim (no app-thread evaluation).
	const tricky = {
		id: 'p2',
		path: 'tricky.pug',
		content: '- var s = `oops ${1+1}`\np=s',
		updatedAt: Date.now()
	};
	const t2 = await preprocessMarkupFiles([tricky as any]);
	assert(t2.errors.length === 0, 'F1: pug with backticks/${} parses without app-thread evaluation');
	const doc2 = buildPreviewDoc(t2.files as any, 'http://localhost:5173');
	assert(doc2.includes('oops ${1+1}'), 'F1: user ${} survives into sandbox doc verbatim');

	// Static guarantee: no template execution remains in the app thread.
	// (Strip comments first — security notes mention the forbidden pattern.)
	const preSrc = src('src/lib/preview/preprocess.ts').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^\w$:/])\/\/[^\n]*/g, '$1');
	assert(!/compile\s*\([^)]*\)\s*\(\s*\{\s*\}\s*\)/.test(preSrc), 'F1: no compile()(locals) execution in app thread');
}

// ---------------------------------------------------------------- F2: blob ---
console.log('--- F2: blob New-tab escape ---');
{
	const pane = src('src/lib/preview/PreviewPane.svelte');
	assert(!pane.includes('window.open'), 'F2: no window.open blob navigation remains');
	assert(!pane.includes('openInNewTab'), 'F2: openInNewTab removed');
	assert(pane.includes('downloadPreviewHtml'), 'F2: safe download export present');
	assert(pane.includes('a.download'), 'F2: export uses anchor download (file://, no app origin)');
	assert(pane.includes('sandbox="allow-scripts"'), 'F2: iframe sandbox intact (no allow-same-origin)');
	assert(!/sandbox="[^"]*allow-same-origin/.test(pane), 'F2: allow-same-origin never added');
}

// ---------------------------------------------------------------- F3: CDN ----
console.log('--- F3: sql.js supply chain ---');
{
	const eng = src('src/lib/sql/engine.ts');
	assert(!eng.includes('cdnjs'), 'F3: no cdnjs reference in engine');
	assert(!eng.includes('cdn.jsdelivr'), 'F3: no jsdelivr reference in engine');
	assert(!eng.includes('https://'), 'F3: no runtime https script in privileged engine');
	assert(existsSync(`${root}/static/sql-wasm.js`), 'F3: vendored static/sql-wasm.js exists');
	assert(existsSync(`${root}/static/sql-wasm.wasm`), 'F3: vendored static/sql-wasm.wasm exists');
	const workerSrc = src('src/lib/sql/worker.ts');
	assert(workerSrc.includes('/sql-wasm.js'), 'F3: worker loads vendored same-origin loader');
	assert(workerSrc.includes('/sql-wasm.wasm'), 'F3: worker loads vendored same-origin wasm');
}

// ---------------------------------------------------------------- F4: flood --
console.log('--- F4: console bridge rate limit ---');
{
	const pane = src('src/lib/preview/PreviewPane.svelte');
	assert(pane.includes('MAX_PER_SECOND') || pane.includes('rate limit'), 'F4: rate-limit policy present');
	assert(pane.includes('BURST'), 'F4: burst allowance present');
	assert(pane.includes('MAX_BYTES_PER_SECOND'), 'F4: byte-window cap present');
	assert(pane.includes('dropped'), 'F4: dropped-message accounting present');
	assert(
		pane.includes('dropped (rate limit'),
		'F4: clear "N messages dropped" system entry present'
	);
	assert(pane.includes('requestAnimationFrame'), 'F4: rAF-batched delivery present');
}

// ---------------------------------------------------------------- F5: worker -
console.log('--- F5: SQLite worker ---');
{
	const eng = src('src/lib/sql/engine.ts');
	assert(eng.includes('new Worker'), 'F5: SQLite runs in a Web Worker');
	assert(eng.includes('SQL_TIMEOUT_MS'), 'F5: execution timeout present');
	assert(eng.includes('terminateWorker') || eng.includes('.terminate()'), 'F5: terminate/restart present');
	assert(eng.includes('cancelSqlExecution'), 'F5: cancellation mechanism present');
	const workerSrc = src('src/lib/sql/worker.ts');
	assert(workerSrc.includes('MAX_ROWS_PER_RESULT'), 'F5: worker-side row cap present');
	const results = src('src/lib/sql/SqlResults.svelte');
	assert(results.includes('PAGE_SIZE') && results.includes('Next'), 'F5: paginated rendering present (no unlimited DOM)');

	// Functional: normal SQL still works via the Bun path.
	const { executeSql, resetSqlDatabase, getSqlSchema } = await import('../src/lib/sql/engine');
	await resetSqlDatabase();
	const r1 = await executeSql('CREATE TABLE t (id INTEGER PRIMARY KEY, name TEXT); INSERT INTO t (name) VALUES (\'a\'), (\'b\');');
	assert(r1.success, 'F5: DDL/DML executes');
	const r2 = await executeSql('SELECT * FROM t;');
	assert(r2.success && r2.results.length === 1 && r2.results[0].values.length === 2, 'F5: SELECT returns rows');
	const schema = await getSqlSchema();
	assert(schema.some((s) => s.name === 't'), 'F5: schema browsing works');
	await resetSqlDatabase();
	const schema2 = await getSqlSchema();
	assert(schema2.length === 0, 'F5: reset clears the database');
}

// ---------------------------------------------------------------- F6: md -----
console.log('--- F6: markdown app-origin hardening ---');
{
	const dom = new JSDOM('', { url: 'http://localhost/' });
	(globalThis as any).window = dom.window;
	(globalThis as any).document = dom.window.document;
	(globalThis as any).navigator = dom.window.navigator;
	const { renderMarkdown } = await import('../src/lib/preview/markdown');

	const track = await renderMarkdown('![x](https://attacker.example/tracker.png)');
	assert(!track.includes('attacker.example'), 'F6: external tracking image stripped (no beacon)');
	const overlay = await renderMarkdown('<div style="position:fixed;inset:0;z-index:9999">PHISH</div>');
	assert(!overlay.includes('position:fixed') && !overlay.includes('z-index'), 'F6: fixed-position overlay stripped');
	assert(!overlay.includes('style='), 'F6: style attributes stripped');
	const form = await renderMarkdown('<form action="https://attacker.example"><input type="password" name="p"></form>');
	assert(!form.includes('<form') && !form.includes('attacker.example'), 'F6: form harvest stripped');
	const xss = await renderMarkdown('<img src="x" onerror="alert(1)"><a href="javascript:alert(1)">c</a>');
	assert(!xss.includes('onerror') && !xss.includes('javascript:'), 'F6: classic XSS vectors stripped');

	// GFM still works.
	const task = await renderMarkdown('- [x] done\n- [ ] todo');
	assert(task.includes('type="checkbox"') && task.includes('checked'), 'F6: task-list checkboxes still work');
	const head = await renderMarkdown('# Title\n\n**bold** [link](https://example.com)');
	assert(head.includes('<h1') && head.includes('<strong>') && head.includes('https://example.com'), 'F6: headings/bold/links preserved');
	const table = await renderMarkdown('| a | b |\n| --- | --- |\n| 1 | 2 |');
	assert(table.includes('<table'), 'F6: tables preserved');
	const math = await renderMarkdown('$E = mc^2$');
	assert(math.includes('katex'), 'F6: KaTeX math still renders');

	// Sandbox pipeline untouched (rich embeds still allowed in isolated iframe).
	const { compileMd } = await import('../src/lib/preview/markdown');
	const sandboxHtml = await compileMd('# Hi');
	assert(sandboxHtml.includes('Hi'), 'F6: sandbox compileMd pipeline intact');
	delete (globalThis as any).window;
	delete (globalThis as any).document;
	delete (globalThis as any).navigator;
}

// ---------------------------------------------------------------- F7: paths --
console.log('--- F7: Zip Slip ---');
{
	const { normalizePath } = await import('../src/lib/project/local-project');
	const { sanitizeZipEntry } = await import('../src/lib/project/download');
	for (const evil of ['../evil.js', '../../evil.js', 'a/../../evil.js', '..\\evil.js', '..%2f', '%2e%2e%2f', '/absolute/x.js', 'C:/win/evil.js', 'a/./b.js', 'a//b.js']) {
		assert(normalizePath(evil) === '', `F7: normalizePath rejects ${JSON.stringify(evil)}`);
	}
	assert(normalizePath('dir/file.js') === 'dir/file.js', 'F7: nested paths preserved');
	assert(normalizePath('index.html') === 'index.html', 'F7: plain names preserved');
	assert(normalizePath('assets/dir/.keep') === 'assets/dir/.keep', 'F7: .keep placeholders preserved');
	assert(normalizePath('.hidden') === '.hidden', 'F7: dotfiles preserved');
	assert(sanitizeZipEntry('../evil.js') === null, 'F7: zip sanitizer drops escaping entries');
	assert(sanitizeZipEntry('a/../../evil.js') === null, 'F7: zip sanitizer drops nested escape');
	assert(sanitizeZipEntry('dir/file.js') === 'dir/file.js', 'F7: zip sanitizer keeps good entries');
}

// ---------------------------------------------------------------- F8: assets -
console.log('--- F8: asset limits ---');
{
	const lp = await import('../src/lib/project/local-project');
	assert(lp.MAX_ASSET_SIZE === 15 * 1024 * 1024, 'F8: per-asset cap defined (15 MB)');
	assert(lp.MAX_ASSETS === 100, 'F8: asset count cap defined');
	assert(lp.MAX_ASSET_TOTAL === 100 * 1024 * 1024, 'F8: project asset budget defined');
	const bd = src('src/lib/preview/build-doc.ts');
	assert(bd.includes('PREVIEW_INLINE_LIMIT') && bd.includes('DATA_URL_CACHE_MAX'), 'F8: preview inline budget + LRU eviction present');
	assert(bd.includes('skippedPreviewAssets'), 'F8: skipped-preview accounting present');

	// Oversize upload rejected without touching storage.
	const big = new File([new Uint8Array(16 * 1024 * 1024)], 'big.bin', { type: 'application/octet-stream' });
	const project: any = { id: 't', name: 't', files: [], assets: [], savedAt: 0, rev: 0 };
	const res = await lp.addAsset(project, big);
	assert(!res.ok, 'F8: 16 MB asset rejected');
	assert(project.assets.length === 0, 'F8: rejected asset not staged in memory');
}

// ---------------------------------------------------------------- F9: headers
console.log('--- F9: security headers ---');
{
	const hooks = src('src/hooks.server.ts');
	assert(hooks.includes('Content-Security-Policy'), 'F9: CSP present');
	assert(hooks.includes("frame-ancestors 'self'"), 'F9: frame-ancestors present');
	assert(hooks.includes('X-Content-Type-Options'), 'F9: nosniff present');
	assert(hooks.includes('Referrer-Policy'), 'F9: referrer policy present');
	assert(hooks.includes('Strict-Transport-Security'), 'F9: HSTS present');
	assert(hooks.includes('Cross-Origin-Opener-Policy'), 'F9: COOP present');
	assert(hooks.includes('wasm-unsafe-eval'), 'F9: WASM allowed for sql.js worker');
}

// ---------------------------------------------------------------- F10: cookie
console.log('--- F10: cookie ---');
{
	const page = src('src/routes/+page.svelte');
	assert(page.includes('; Secure'), 'F10: Secure flag added on HTTPS');
	assert(!page.includes('HttpOnly'), 'F10: HttpOnly correctly absent (JS-managed cookie)');
	const layout = src('src/routes/+layout.server.ts');
	assert(layout.includes("stored === 'light'"), 'F10: strict light/dark validation kept');
}

console.log('--- Asset preview (PDF sandbox) ---');{
	const modal = src('src/lib/files/AssetPreview.svelte');
	assert(!modal.includes('<iframe'), 'Asset preview frames nothing (viewer block sidestepped)');
	assert(modal.includes('PdfViewer'), 'PDF renders via vendored PDF.js canvas viewer');
	assert(modal.includes("{ type: 'application/pdf' }"), 'PDF opens top-level with forced PDF type (viewer, never app-origin HTML)');
	const viewer = src('src/lib/files/PdfViewer.svelte');
	assert(!viewer.includes('<iframe') && !viewer.includes('window.open'), 'Canvas viewer creates no subframes or popups');
	const pdfHelper = src('src/lib/files/pdf-view.ts');
	assert(!pdfHelper.includes('isEvalSupported:'), 'PDF.js gets no eval fallback option (parse-only by default)');
	assert(pdfHelper.includes('pdf.worker.min.mjs?url'), 'PDF worker is same-origin vendored (no CDN)');
	const pkg = JSON.parse(src('package.json'));
	assert(typeof pkg.dependencies?.['pdfjs-dist'] === 'string', 'pdfjs-dist pinned in dependencies (lockfile hash)');
	const hooks = src('src/hooks.server.ts');
	assert(hooks.includes("frame-src 'self'"), 'CSP frames only self (no blob:/data: framing needed)');
	assert(!hooks.includes('frame-src \'self\' blob'), 'CSP grants no blob: framing (F2 stays closed)');
	assert(hooks.includes("object-src 'none'"), 'CSP still blocks object/embed execution');
}

console.log('--- Office previews (Excel sandboxed, slides download-only) ---');
{
	const viewerSrc = src('src/lib/files/ExcelViewer.svelte').replace(/\/\*[\s\S]*?\*\//g, ' ');
	assert(!viewerSrc.includes('{@html'), 'Spreadsheet cells never use {@html} (interpolation-escaped)');
	assert(viewerSrc.includes('excel-worker'), 'SheetJS parses in a worker, never the app thread (proto-pollution contained)');
	assert(viewerSrc.includes('terminate') && viewerSrc.includes('PARSE_TIMEOUT_MS'), 'Spreadsheet parse has timeout + terminate (ReDoS contained)');
	assert(viewerSrc.includes('MAX_ROWS') && viewerSrc.includes('MAX_COLS'), 'Spreadsheet render is row/column capped');
	const xwSrc = src('src/lib/files/excel-worker.ts');
	assert(xwSrc.includes("from 'xlsx'") && !xwSrc.includes('$lib') && !xwSrc.includes('indexedDB'), 'Parse worker is dependency-isolated (xlsx only, no app/storage access)');
	const modal = src('src/lib/files/AssetPreview.svelte');
	assert(modal.includes('ExcelViewer'), 'Excel assets render inline');
	assert(modal.includes("category === 'office'"), 'Slides/documents get an info card, never a frame');
	const pkg = JSON.parse(src('package.json'));
	assert(typeof pkg.dependencies?.['xlsx'] === 'string', 'xlsx pinned in dependencies (lockfile hash)');
}

console.log(failures === 0 ? '\nALL SECURITY TESTS PASSED' : `\n${failures} TEST(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
