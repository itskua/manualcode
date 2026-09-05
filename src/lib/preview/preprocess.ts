import type { ProjectFile } from '$lib/types';

/**
 * Markup/style preprocessors (Markdown, SCSS, Less, Pug) — same lazy-chunk
 * pattern as the sucrase transform: each compiler is dynamically imported
 * only when a project actually contains its file type. Pinned versions, no CDN.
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

async function compilePug(content: string, path: string): Promise<string> {
	const mod = (await loadPug()) as unknown as {
		default?: { compile: (s: string, o: object) => (l: object) => string };
		compile?: (s: string, o: object) => (l: object) => string;
	};
	const compile = mod.default?.compile ?? mod.compile;
	if (!compile) throw new Error('pug compiler unavailable');
	return compile(content, { filename: path })({});
}

export async function preprocessMarkupFiles(files: ProjectFile[]): Promise<PreprocessResult> {
	const errors: string[] = [];
	const jobs = files.map(async (f): Promise<ProjectFile> => {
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
								: await compilePug(f.content, f.path);
			return { ...f, content };
		} catch (err) {
			errors.push(
				`Could not compile '${f.path}' (${kind}): ${err instanceof Error ? err.message.split('\n')[0] : String(err)}`
			);
			return f;
		}
	});
	return { files: await Promise.all(jobs), errors };
}
