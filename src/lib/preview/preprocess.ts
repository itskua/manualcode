import type { ProjectFile } from '$lib/types';
import { PUG_CLIENT_PREFIX } from '$lib/preview/runners';

/**
 * Markup/style preprocessors (Markdown, SCSS, Less, Svelte) — same lazy-chunk
 * pattern as the sucrase transform: each compiler is dynamically imported
 * only when a project actually contains its file type. Pinned versions, no CDN.
 *
 * Security model (F1): Pug is deliberately NOT compiled to HTML here.
 * `pug.compile(source)({})` would execute attacker-controlled `- code` in the
 * privileged app origin. Instead we call only `pug.compileClient` (parse +
 * codegen, no execution) and defer `template({})` to the sandboxed preview
 * iframe via `buildPugDoc` (see `runners.ts` / `build-doc.ts`).
 *
 * Scope (v1, documented limits):
 * - Single-file compilation. Cross-file `@import`/`@use` (scss/less) and
 *   `include`/`extends` (pug) resolve against NOTHING and surface as errors —
 *   use one file per language or duplicate shared bits for now.
 * - Failures keep the original content and report via `errors`, which the
 *   workbench prints to the console. Nothing silently breaks.
 */

const MD_RE = /\.(md|markdown)$/i;
const SCSS_RE = /\.scss$/i;
const SASS_RE = /\.sass$/i;
const LESS_RE = /\.less$/i;
const PUG_RE = /\.pug$/i;
const SVELTE_RE = /\.svelte$/i;

export interface PreprocessResult {
	files: ProjectFile[];
	errors: string[];
}

function cached<T>(loader: () => Promise<T>): () => Promise<T> {
	let p: Promise<T> | null = null;
	return () => {
		if (!p) {
			p = loader().catch((err) => {
				p = null;
				throw err;
			});
		}
		return p;
	};
}

const loadMarkdown = cached(() => import('./markdown'));
const loadSass = cached(() => import('sass'));
const loadLess = cached(() => import('less'));
const loadPug = cached(() => import('pug'));
const loadSvelte = cached(() => import('svelte/compiler'));

async function compileSvelte(content: string, path: string): Promise<{ js: string; css: string }> {
	const { compile } = await loadSvelte();
	const out = compile(content, { filename: path, generate: 'client' });
	return {
		js: out.js.code,
		css: out.css?.code ?? ''
	};
}

async function compileMd(content: string): Promise<string> {
	const { compileMd: run } = await loadMarkdown();
	return run(content);
}

/**
 * Rendered markdown for the editor's Write/Preview toggle. Sanitized:
 * this HTML lands in the app document (not the sandbox), so a pasted
 * `<script>` or `onerror=` must die here. DOMPurify's defaults allow normal
 * rich text (headings, lists, tables, code, links) and strip the rest.
 */
export async function renderMarkdown(md: string): Promise<string> {
	const { renderMarkdown: run } = await loadMarkdown();
	return run(md);
}

async function compileScss(content: string, indented: boolean): Promise<string> {
	const sass = await loadSass();
	// compileStringAsync (not compileString): the sync entry point can block
	// the tab on pathological input; async yields back to the event loop.
	const out = await sass.compileStringAsync(content, { syntax: indented ? 'indented' : 'scss' });
	return out.css;
}

async function compileLess(content: string, path: string): Promise<string> {
	// less has no ESM entry: the namespace exposes the UMD build on .default.
	const mod = (await loadLess()) as unknown as {
		default?: { render: (s: string, o: object) => Promise<{ css: string }> };
		render?: (s: string, o: object) => Promise<{ css: string }>;
	};
	const render = mod.default?.render ?? mod.render;
	if (!render) throw new Error('less compiler unavailable');
	const out = await render(content, { filename: path });
	return out.css;
}

async function compilePugToClient(content: string, path: string): Promise<string> {
	// SECURITY (F1): never call compile()(locals) here — that executes the
	// template's `- code` / `#{}` in the app origin. compileClient only parses
	// and emits `function template(locals){...}` source; execution happens in
	// the sandboxed iframe (buildPugDoc). Verified: compileClient does not
	// touch globalThis for `- globalThis.__pwned = true`.
	const mod = (await loadPug()) as unknown as {
		default?: { compileClient?: (s: string, o: object) => string };
		compileClient?: (s: string, o: object) => string;
	};
	const compileClient = mod.default?.compileClient ?? mod.compileClient;
	if (!compileClient) throw new Error('pug compiler unavailable');
	const clientJs = compileClient(content, { filename: path, compileDebug: false });
	if (typeof clientJs !== 'string' || !clientJs.includes('template')) {
		throw new Error('pug compiler returned unexpected output');
	}
	return PUG_CLIENT_PREFIX + clientJs;
}

export async function preprocessMarkupFiles(files: ProjectFile[]): Promise<PreprocessResult> {
	const errors: string[] = [];
	let svelteCss = '';

	const jobs = files.map(async (f): Promise<ProjectFile> => {
		if (SVELTE_RE.test(f.path)) {
			try {
				const { js, css } = await compileSvelte(f.content, f.path);
				if (css) svelteCss += `\n${css}`;
				return { ...f, content: js };
			} catch (err) {
				errors.push(
					`Could not compile '${f.path}' (svelte): ${err instanceof Error ? err.message.split('\n')[0] : String(err)}`
				);
				return f;
			}
		}

		const kind = MD_RE.test(f.path)
			? 'md'
			: SCSS_RE.test(f.path)
				? 'scss'
				: SASS_RE.test(f.path)
					? 'sass'
					: LESS_RE.test(f.path)
						? 'less'
						: PUG_RE.test(f.path)
							? 'pug'
							: null;
		if (!kind) return f;
		try {
			const content =
				kind === 'md'
					? await compileMd(f.content)
					: kind === 'scss'
						? await compileScss(f.content, false)
						: kind === 'sass'
							? await compileScss(f.content, true)
							: kind === 'less'
								? await compileLess(f.content, f.path)
								: await compilePugToClient(f.content, f.path);
			return { ...f, content };
		} catch (err) {
			errors.push(
				`Could not compile '${f.path}' (${kind}): ${err instanceof Error ? err.message.split('\n')[0] : String(err)}`
			);
			return f;
		}
	});

	let processed = await Promise.all(jobs);

	// If project contains Svelte files but no HTML entry, synthesize an index.html mount shell
	const hasHtml = processed.some((f) => /\.html?$/i.test(f.path));
	const svelteFiles = processed.filter((f) => SVELTE_RE.test(f.path));
	const primarySvelte =
		svelteFiles.find((f) => f.path === 'App.svelte' || f.path === 'index.svelte') ??
		svelteFiles[0];

	if (!hasHtml && primarySvelte) {
		const svelteMountDoc = `<!doctype html>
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
	<style>
		*, *::before, *::after { box-sizing: border-box; }
		body { margin: 0; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 16px; }
		${svelteCss}
	</style>
</head>
<body>
	<div id="app"></div>
	<script type="module">
		import { mount } from 'svelte';
		const code = ${JSON.stringify(primarySvelte.content).replace(/</g, '\\u003c')};
		const blob = new Blob([code], { type: 'text/javascript' });
		const url = URL.createObjectURL(blob);
		try {
			const mod = await import(url);
			URL.revokeObjectURL(url);
			if (mod && mod.default) {
				mount(mod.default, { target: document.getElementById('app') });
			}
		} catch (e) {
			console.error('[ManualCode Svelte Mount Error]', e);
		}
	<\/script>
</body>
</html>`;
		processed = [
			{ id: 'virtual-svelte-entry', path: 'index.html', content: svelteMountDoc, updatedAt: Date.now() },
			...processed
		];
	}

	return { files: processed, errors };
}
