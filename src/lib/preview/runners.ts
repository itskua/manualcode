import type { ProjectFile } from '$lib/types';

/**
 * Marker prefix for Pug client functions generated in the app origin WITHOUT
 * executing user code (see `preprocess.ts` → `pug.compileClient`).
 * `build-doc.ts` detects this prefix and routes the file to `buildPugDoc`,
 * which executes the template ONLY inside the sandboxed preview iframe.
 * Raw `.pug` source never carries this prefix, so a failed compile can never
 * be mistaken for a ready-to-run template.
 */
export const PUG_CLIENT_PREFIX = '/*__mc_pug_client__*/\n';

function escapeJs(s: string): string {
	return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function escapeScript(code: string): string {
	return code.replace(/<\/script/gi, '<\\/script');
}

function escapeHtml(s: string): string {
	return s
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#039;');
}

const RUNNER_BASE_STYLE = `
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
:root {
	--bg: #fcfbf9;
	--card-bg: #f4f2eb;
	--border: #e6e3da;
	--text: #18181b;
	--text-muted: #71717a;
	--header-bg: #eae7dd;
	--font-sans: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
	--font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
}
@media (prefers-color-scheme: dark) {
	:root {
		--bg: #0c0d0e;
		--card-bg: #141618;
		--border: #23272b;
		--text: #f4f4f5;
		--text-muted: #8b949e;
		--header-bg: #181b1f;
	}
}
html, body {
	height: 100%;
	background: var(--bg);
	color: var(--text);
	font-family: var(--font-sans);
	font-size: 13px;
	line-height: 1.5;
	overflow: hidden;
}
.runner-container {
	display: flex;
	flex-direction: column;
	height: 100%;
	width: 100%;
}
.runner-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 8px 14px;
	background: var(--header-bg);
	border-bottom: 1px solid var(--border);
	flex-shrink: 0;
}
.runner-badge {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	font-family: var(--font-mono);
	font-size: 11px;
	font-weight: 600;
	letter-spacing: 0.05em;
	text-transform: uppercase;
}
.runner-status {
	font-size: 11px;
	font-family: var(--font-mono);
	padding: 2px 8px;
	border-radius: 4px;
	background: rgba(140, 140, 140, 0.15);
	color: var(--text-muted);
}
.runner-status.running { color: #d97706; background: rgba(245, 158, 11, 0.15); }
.runner-status.success { color: #059669; background: rgba(16, 185, 129, 0.15); }
.runner-status.error { color: #dc2626; background: rgba(239, 68, 68, 0.15); }
.runner-body {
	flex: 1;
	overflow: auto;
	padding: 16px;
	font-family: var(--font-mono);
}
.terminal-window {
	background: #0d1117;
	color: #e6edf3;
	border: 1px solid #30363d;
	border-radius: 6px;
	padding: 14px;
	font-family: var(--font-mono);
	font-size: 12px;
	line-height: 1.6;
	white-space: pre-wrap;
	word-break: break-word;
	min-height: 120px;
	box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}
.terminal-line { margin-bottom: 2px; }
.terminal-line.error { color: #f85149; }
.terminal-line.info { color: #58a6ff; }
.terminal-line.muted { color: #8b949e; }
`;

/**
 * Builds an SVG viewer document with a checkerboard transparency canvas,
 * responsive scaling, and file metadata.
 */
export function buildSvgDoc(file: ProjectFile, bridge: string): string {
	const safeSvg = file.content.trim();
	return `<!doctype html>
<html>
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	${bridge ? `<script>${bridge}<\/script>` : ''}
	<style>
		*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
		html, body {
			height: 100%;
			width: 100%;
			overflow: hidden;
			background-color: #f6f5f0;
			background-image:
				linear-gradient(45deg, rgba(0,0,0,0.06) 25%, transparent 25%),
				linear-gradient(-45deg, rgba(0,0,0,0.06) 25%, transparent 25%),
				linear-gradient(45deg, transparent 75%, rgba(0,0,0,0.06) 75%),
				linear-gradient(-45deg, transparent 75%, rgba(0,0,0,0.06) 75%);
			background-size: 20px 20px;
			background-position: 0 0, 0 10px, 10px -10px, -10px 0px;
		}
		@media (prefers-color-scheme: dark) {
			html, body {
				background-color: #0e1012;
				background-image:
					linear-gradient(45deg, rgba(255,255,255,0.04) 25%, transparent 25%),
					linear-gradient(-45deg, rgba(255,255,255,0.04) 25%, transparent 25%),
					linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.04) 75%),
					linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.04) 75%);
			}
		}
		.canvas {
			display: flex;
			align-items: center;
			justify-content: center;
			width: 100vw;
			height: 100vh;
			padding: 24px;
		}
		svg {
			max-width: 90vw;
			max-height: 90vh;
			width: auto;
			height: auto;
			filter: drop-shadow(0 4px 16px rgba(0, 0, 0, 0.12));
		}
		.info-badge {
			position: fixed;
			bottom: 12px;
			right: 12px;
			background: rgba(24, 24, 27, 0.85);
			color: #f4f4f5;
			font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
			font-size: 11px;
			padding: 4px 10px;
			border-radius: 9999px;
			backdrop-filter: blur(8px);
			border: 1px solid rgba(255, 255, 255, 0.1);
			box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
			pointer-events: none;
		}
	</style>
</head>
<body>
	<div class="canvas">
		${safeSvg}
	</div>
	<div class="info-badge">${escapeHtml(file.path)}</div>
</body>
</html>`;
}

/**
 * Builds a Python WASM runner document using Pyodide.
 * Pipes stdout/stderr to both the preview window and the console bridge.
 *
 * Supply chain (F3): Pyodide is pinned (`v0.26.4`, jsdelivr) and loads
 * EXCLUSIVELY inside the sandboxed opaque-origin preview iframe
 * (`sandbox="allow-scripts"`, no `allow-same-origin`). A compromised CDN
 * payload still cannot reach parent IndexedDB / localStorage / cookies.
 * Vendoring ~15 MB of Pyodide into `static/` was deliberately avoided.
 */
export function buildPythonDoc(file: ProjectFile, files: ProjectFile[], bridge: string): string {
	const pyFiles = files.filter((f) => f.path.endsWith('.py'));
	// Encode `<` as \u003c so embedded `</script>` in user Python source can
	// never terminate the surrounding script element (defense-in-depth;
	// output still runs sandbox-only).
	const virtualFsMap = JSON.stringify(
		pyFiles.map((f) => ({ path: f.path, content: f.content }))
	).replace(/</g, '\\u003c');
	const entrySource = JSON.stringify(file.content).replace(/</g, '\\u003c');

	return `<!doctype html>
<html>
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	${bridge ? `<script>${bridge}<\/script>` : ''}
	<style>
		${RUNNER_BASE_STYLE}
	</style>
	<script src="https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js"><\/script>
</head>
<body>
	<div class="runner-container">
		<div class="runner-header">
			<div class="runner-badge">
				<span>🐍</span>
				<span>Python 3.12 (Pyodide WASM)</span>
				<span style="color: var(--text-muted); font-weight: normal; margin-left: 6px;">${escapeHtml(file.path)}</span>
			</div>
			<div id="status" class="runner-status running">Initializing runtime…</div>
		</div>
		<div class="runner-body">
			<div id="terminal" class="terminal-window"></div>
		</div>
	</div>

	<script>
	(async function() {
		const term = document.getElementById('terminal');
		const statusEl = document.getElementById('status');

		function append(text, type = '') {
			const line = document.createElement('div');
			line.className = 'terminal-line' + (type ? ' ' + type : '');
			line.textContent = text;
			term.appendChild(line);
			term.scrollTop = term.scrollHeight;
		}

		function setStatus(text, state = '') {
			statusEl.textContent = text;
			statusEl.className = 'runner-status' + (state ? ' ' + state : '');
		}

		if (typeof loadPyodide !== 'function') {
			setStatus('Runtime failed to load', 'error');
			append('Failed to load Pyodide WASM runtime from CDN.', 'error');
			append('Check your internet connection or network firewall.', 'muted');
			console.error('[ManualCode Python] Could not load Pyodide from CDN.');
			return;
		}

		try {
			setStatus('Loading WASM packages…', 'running');
			const pyodide = await loadPyodide({
				stdout: (text) => {
					append(text);
					console.log(text);
				},
				stderr: (text) => {
					append(text, 'error');
					console.error(text);
				}
			});

			// Populate virtual files
			const projectFiles = ${virtualFsMap};
			for (const pf of projectFiles) {
				const parts = pf.path.split('/');
				if (parts.length > 1) {
					let dir = '';
					for (let i = 0; i < parts.length - 1; i++) {
						dir += (i > 0 ? '/' : '') + parts[i];
						try { pyodide.FS.mkdir(dir); } catch(e) {}
					}
				}
				pyodide.FS.writeFile(pf.path, pf.content);
			}

			setStatus('Executing code…', 'running');
			const t0 = performance.now();
			await pyodide.runPythonAsync(${entrySource});
			const duration = Math.round(performance.now() - t0);
			setStatus('Executed in ' + duration + 'ms', 'success');
		} catch (err) {
			setStatus('Execution error', 'error');
			append(String(err), 'error');
			console.error('[ManualCode Python Error] ' + String(err));
		}
	})();
	<\/script>
</body>
</html>`;
}



/**
 * Builds a Lua 5.3 runner document using Fengari.
 *
 * Supply chain (F3): Fengari pinned (`0.1.4`, jsdelivr), sandbox-only
 * (opaque origin, no `allow-same-origin`). See buildPythonDoc note.
 */
export function buildLuaDoc(file: ProjectFile, files: ProjectFile[], bridge: string): string {
	return `<!doctype html>
<html>
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	${bridge ? `<script>${bridge}<\/script>` : ''}
	<style>
		${RUNNER_BASE_STYLE}
	</style>
	<script src="https://cdn.jsdelivr.net/npm/fengari-web@0.1.4/dist/fengari-web.js"><\/script>
</head>
<body>
	<div class="runner-container">
		<div class="runner-header">
			<div class="runner-badge">
				<span>🌙</span>
				<span>Lua 5.3 (Fengari Runtime)</span>
				<span style="color: var(--text-muted); font-weight: normal; margin-left: 6px;">${escapeHtml(file.path)}</span>
			</div>
			<div id="status" class="runner-status running">Initializing Lua…</div>
		</div>
		<div class="runner-body">
			<div id="terminal" class="terminal-window"></div>
		</div>
	</div>

	<script>
	(function() {
		const term = document.getElementById('terminal');
		const statusEl = document.getElementById('status');

		function append(text, type = '') {
			const line = document.createElement('div');
			line.className = 'terminal-line' + (type ? ' ' + type : '');
			line.textContent = text;
			term.appendChild(line);
			term.scrollTop = term.scrollHeight;
		}

		function setStatus(text, state = '') {
			statusEl.textContent = text;
			statusEl.className = 'runner-status' + (state ? ' ' + state : '');
		}

		if (typeof fengari === 'undefined') {
			setStatus('Failed to load Lua engine', 'error');
			append('Could not load Fengari Lua runtime from CDN.', 'error');
			console.error('[ManualCode Lua] Could not load Fengari from CDN.');
			return;
		}

		try {
			const L = fengari.lauxlib.luaL_newstate();
			fengari.lualib.luaL_openlibs(L);

			// Redirect print
			fengari.lua.lua_pushcfunction(L, function(state) {
				const n = fengari.lua.lua_gettop(state);
				const parts = [];
				for (let i = 1; i <= n; i++) {
					parts.push(fengari.to_jsstring(fengari.lua.lua_tolstring(state, i)));
				}
				const out = parts.join('\\t');
				append(out);
				console.log(out);
				return 0;
			});
			fengari.lua.lua_setglobal(L, 'print');

			setStatus('Executing Lua script…', 'running');
			const t0 = performance.now();
			const code = ${JSON.stringify(file.content).replace(/</g, '\\u003c')};
			const status = fengari.lauxlib.luaL_dostring(L, fengari.to_luastring(code));
			const duration = Math.round(performance.now() - t0);

			if (status !== 0) {
				const err = fengari.to_jsstring(fengari.lua.lua_tolstring(L, -1));
				setStatus('Lua Error', 'error');
				append(err, 'error');
				console.error('[ManualCode Lua Error] ' + err);
			} else {
				setStatus('Executed in ' + duration + 'ms', 'success');
			}
		} catch (e) {
			setStatus('Lua Exception', 'error');
			append(String(e), 'error');
			console.error('[ManualCode Lua Exception] ' + String(e));
		}
	})();
	<\/script>
</body>
</html>`;
}

/**
 * Builds a Pug preview document. Security model (F1):
 * - `clientJs` is the output of `pug.compileClient(source, { compileDebug: false })`,
 *   generated in the app origin WITHOUT executing user code (compileClient only
 *   parses and emits a `function template(locals){...}` string).
 * - User code (`- <js>`, `#{...}`) executes ONLY here, inside the sandboxed
 *   opaque-origin iframe (`sandbox="allow-scripts"`, no `allow-same-origin`),
 *   via `template({})`. It has no access to parent IndexedDB / localStorage /
 *   cookies. The rendered HTML is assigned via `innerHTML` (embedded
 *   `<script>` tags do not execute through this path).
 */
export function buildPugDoc(clientJs: string, bridge: string, filePath: string): string {
	// Only `</script` needs escaping here: the client source is injected via
	// String.replace with a function (no `$`-pattern or backtick hazards, no
	// template-literal interpolation of user content at build time).
	const safeClient = escapeScript(clientJs);
	const shell = `<!doctype html>
<html>
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	${bridge ? `<script>${bridge}<\/script>` : ''}
	<style>
		*, *::before, *::after { box-sizing: border-box; }
		body { margin: 0; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 16px; }
		.mc-pug-error { color: #dc2626; font-family: ui-monospace, monospace; font-size: 12px; padding: 12px; border: 1px solid #fca5a5; border-radius: 6px; background: #fef2f2; white-space: pre-wrap; }
	</style>
</head>
<body>
	<div id="app"></div>
	<div id="mc-pug-error" class="mc-pug-error" style="display:none"></div>
	<script>
	(function() {
		try {
			// compileClient output (injected below) defines function
			// template(locals){...} plus helpers. It runs here — sandbox
			// opaque origin only — never in the app document.
/*__MC_PUG_CLIENT__*/
			var __render = (typeof template === 'function') ? template : null;
			if (!__render) throw new Error('Pug template did not produce a render function.');
			document.getElementById('app').innerHTML = __render({});
		} catch (err) {
			var msg = '[ManualCode Pug Error] ' + (err && err.message ? err.message : String(err));
			console.error(msg);
			var box = document.getElementById('mc-pug-error');
			box.textContent = msg + ' (${escapeHtml(filePath)})';
			box.style.display = 'block';
		}
	})();
	<\/script>
</body>
</html>`;
	return shell.replace('/*__MC_PUG_CLIENT__*/', () => safeClient);
}

/**
 * Error document for `.pug` entries that failed to generate a client function
 * in the app origin (syntax error, unsupported include, …). Never renders raw
 * Pug source as HTML.
 */
export function buildPugErrorDoc(message: string, bridge: string, filePath: string): string {
	return `<!doctype html>
<html>
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	${bridge ? `<script>${bridge}<\/script>` : ''}
	<style>body{margin:0;font-family:ui-monospace,monospace;padding:16px;}.e{color:#dc2626;border:1px solid #fca5a5;background:#fef2f2;border-radius:6px;padding:12px;font-size:12px;white-space:pre-wrap;}</style>
</head>
<body><div class="e">[ManualCode] Could not compile '${escapeHtml(filePath)}' (pug): ${escapeHtml(message)}</div></body>
</html>`;
}

/**
 * Builds a standalone Svelte component preview document.
 * Inlines compiled CSS, loads Svelte 5 runtime via ESM import map,
 * and mounts the component directly into the preview body.
 */
export function buildSvelteDoc(
	file: ProjectFile,
	bridge: string,
	compiled: { js: string; css: string }
): string {
	const safeJs = escapeScript(compiled.js);
	const safeCss = compiled.css ? `<style data-svelte-css>\n${compiled.css}\n</style>` : '';

	return `<!doctype html>
<html>
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<script type="importmap">
	{
		"imports": {
			"svelte": "https://esm.sh/svelte@5",
			"svelte/": "https://esm.sh/svelte@5/"
		}
	}
	<\/script>
	${bridge ? `<script>${bridge}<\/script>` : ''}
	${safeCss}
	<style>
		*, *::before, *::after { box-sizing: border-box; }
		body {
			margin: 0;
			font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
			padding: 16px;
		}
	</style>
</head>
<body>
	<div id="app"></div>
	<script type="module">
		import { mount } from 'svelte';

		// Load compiled component via Blob module. "<" is encoded so compiled
		// output can never terminate this module script (defense-in-depth).
		const svelteJs = ${JSON.stringify(safeJs).replace(/</g, '\\u003c')};
		const blob = new Blob([svelteJs], { type: 'text/javascript' });
		const url = URL.createObjectURL(blob);

		try {
			const mod = await import(url);
			URL.revokeObjectURL(url);
			if (mod && mod.default) {
				mount(mod.default, { target: document.getElementById('app') });
			} else {
				console.error('[ManualCode Svelte] Component did not provide a default export.');
			}
		} catch (err) {
			console.error('[ManualCode Svelte Mount Error]', err);
			document.body.innerHTML = '<div style="color: #dc2626; font-family: monospace; padding: 12px; border: 1px solid #fca5a5; border-radius: 6px; background: #fef2f2;">Svelte Mount Error: ' + err.message + '</div>';
		}
	<\/script>
</body>
</html>`;
}
