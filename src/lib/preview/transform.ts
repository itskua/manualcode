import type { ProjectFile } from '$lib/types';

/**
 * In-browser TypeScript/JSX support (CodePen-style: paste source, it runs).
 *
 * Sucrase is bundled with the app but loaded lazily — the dynamic import
 * below becomes its own chunk, fetched only when a project actually contains
 * TS/TSX/JSX. Pinned version, no CDN involved.
 *
 * Notes:
 * - JSX uses the classic runtime (`React.createElement`), so the file must
 *   import React (default) itself — same deal as CodePen's Babel preset.
 * - Sucrase strips types line-faithfully, so console line numbers stay ~right.
 * - A file that fails to compile becomes a `console.error` stub (which the
 *   console bridge forwards), never a wall of SyntaxErrors.
 */

const TS_EXT_RE = /\.(ts|mts|cts)$/i;
const TSX_EXT_RE = /\.tsx$/i;
const JSX_EXT_RE = /\.jsx$/i;
const JS_EXT_RE = /\.(js|mjs|cjs)$/i;

/**
 * Gated TypeScript detection for .js files (pasted TS is common: the file is
 * named script.js but holds interfaces/annotations). Deliberately EXCLUDES the
 * JSX-tag-alone signal — a spaced comparison like `a < B > c` is valid JS and
 * must never trigger a JSX transform. interface/as/annotation signals are
 * syntax errors in plain JS (or pass through sucrase unchanged), so gating on
 * them is safe. JSX-in-.js without any type signal stays untouched: rename to
 * .jsx and it compiles.
 */
function looksLikeTsInJs(code: string): boolean {
	const stripped = code
		.replace(/\/\*[\s\S]*?\*\//g, ' ')
		.replace(/(^|[^\w$:/])\/\/[^\n]*/g, '$1')
		.replace(/'(?:[^'\\\n]|\\.)*'/g, "''")
		.replace(/"(?:[^"\\\n]|\\.)*"/g, '""')
		.replace(/`(?:[^`\\]|\\.)*`/g, '``');
	return (
		/^\s*interface\s+[A-Za-z]/m.test(stripped) ||
		/\bas\s+(const|string|number|boolean)\b/.test(stripped) ||
		/:\s*(string|number|boolean|any|void|unknown|never)\s*[,)=;{]/.test(stripped)
	);
}

type Sucrase = typeof import('sucrase');

let sucrasePromise: Promise<Sucrase> | null = null;

function loadSucrase(): Promise<Sucrase> {
	if (!sucrasePromise) {
		sucrasePromise = import('sucrase').catch((err) => {
			sucrasePromise = null;
			throw err;
		});
	}
	return sucrasePromise;
}

function stubError(path: string, detail: string): string {
	const safe = `${path}: ${detail}`.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/</g, '\\u003c').replace(/\n/g, ' ');
	return `console.error('[ManualCode] Could not compile ${safe} — fix the syntax and it will retry.');`;
}

/**
 * Returns files with TS/TSX/JSX contents compiled to plain JS.
 * Never rejects: untransformable files become error stubs, and a failed
 * transformer load passes TS files through to the existing TSX guidance.
 * Non-TS files are returned untouched (same references).
 */
export async function transformSourceFiles(files: ProjectFile[]): Promise<ProjectFile[]> {
	const needsWork = (f: ProjectFile) =>
		TS_EXT_RE.test(f.path) ||
		TSX_EXT_RE.test(f.path) ||
		JSX_EXT_RE.test(f.path) ||
		(JS_EXT_RE.test(f.path) && looksLikeTsInJs(f.content));
	if (!files.some(needsWork)) return files;

	let sucrase: Sucrase;
	try {
		sucrase = await loadSucrase();
	} catch {
		return files;
	}

	return files.map((f) => {
		const isTsx = TSX_EXT_RE.test(f.path);
		const isTs = !isTsx && TS_EXT_RE.test(f.path);
		const isJsx = !isTsx && !isTs && JSX_EXT_RE.test(f.path);
		const isJsTs = !isTsx && !isTs && !isJsx && JS_EXT_RE.test(f.path) && looksLikeTsInJs(f.content);
		if (!isTs && !isTsx && !isJsx && !isJsTs) return f;
		const transforms = isTsx || isJsTs
			? (['typescript', 'jsx'] as const)
			: isTs
				? (['typescript'] as const)
				: (['jsx'] as const);
		try {
			const out = sucrase.transform(f.content, {
				transforms: [...transforms],
				filePath: f.path,
				production: true
			});
			return { ...f, content: out.code };
		} catch (err) {
			return { ...f, content: stubError(f.path, err instanceof Error ? err.message : String(err)) };
		}
	});
}
