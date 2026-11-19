import type { ProjectFile } from '$lib/types';

const MODULE_EXT_RE = /\.(mjs|cjs|js|jsx|ts|tsx|mts|cts)$/i;
const RESOLVE_EXTS = ['', '.js', '.mjs', '.ts', '.tsx', '.jsx', '.mts', '.cts', '/index.js', '/index.ts'];

const LOCAL_PREFIX = '__mc__/';

// Matches static import/export `from '...'`, side-effect `import '...'`, and dynamic `import('...')`.
const FROM_RE = /(\b(?:import|export)\b[\s\S]*?\bfrom\s*)(['"])([^'"]+)\2/g;
const SIDE_EFFECT_RE = /(^\s*import\s*)(['"])([^'"]+)\2/gm;
const DYNAMIC_IMPORT_RE = /(\bimport\s*\(\s*)(['"])([^'"]+)\2(\s*\))/g;

export interface LocalModuleBundle {
	/** Import map entries mapping `__mc__/<path>` to `data:text/javascript;charset=utf-8,...` URLs. */
	imports: Record<string, string>;
	/** Rewrite relative specifiers inside an entry script located at `fromPath`. */
	rewriteScript(code: string, fromPath: string): string;
}

function normalizePosix(path: string): string {
	const parts = path.split('/');
	const out: string[] = [];
	for (const part of parts) {
		if (!part || part === '.') continue;
		if (part === '..') {
			out.pop();
		} else {
			out.push(part);
		}
	}
	return out.join('/');
}

function dirOf(filePath: string): string {
	const i = filePath.lastIndexOf('/');
	return i === -1 ? '' : filePath.slice(0, i);
}

function isRelativeSpec(spec: string): boolean {
	return spec.startsWith('./') || spec.startsWith('../') || spec.startsWith('/');
}

/**
 * Resolves a relative specifier from `fromPath` against the known project module paths.
 * Supports extensionless imports (`./utils`) and TS ESM aliases (`./math.js` -> `math.ts`).
 */
export function resolveLocalModulePath(
	spec: string,
	fromPath: string,
	modulePaths: ReadonlySet<string>
): string | null {
	if (!isRelativeSpec(spec)) return null;
	const cleanSpec = spec.split('?')[0].split('#')[0];
	const base = cleanSpec.startsWith('/')
		? normalizePosix(cleanSpec.slice(1))
		: normalizePosix(dirOf(fromPath) ? `${dirOf(fromPath)}/${cleanSpec}` : cleanSpec);
	if (!base) return null;

	for (const ext of RESOLVE_EXTS) {
		const candidate = `${base}${ext}`;
		if (modulePaths.has(candidate)) return candidate;
	}

	// TypeScript ESM convention: `import './math.js'` resolves to `math.ts` / `math.tsx`.
	if (/\.(m|c)?js$/i.test(base)) {
		const stem = base.replace(/\.(m|c)?js$/i, '');
		for (const tsExt of ['.ts', '.tsx', '.mts', '.cts', '.jsx']) {
			const candidate = `${stem}${tsExt}`;
			if (modulePaths.has(candidate)) return candidate;
		}
	}

	return null;
}

function rewriteSpecifiers(
	code: string,
	fromPath: string,
	modulePaths: ReadonlySet<string>
): string {
	const mapSpec = (spec: string): string => {
		const resolved = resolveLocalModulePath(spec, fromPath, modulePaths);
		return resolved ? `${LOCAL_PREFIX}${resolved}` : spec;
	};

	return code
		.replace(FROM_RE, (m, prefix: string, q: string, spec: string) => {
			const next = mapSpec(spec);
			return next === spec ? m : `${prefix}${q}${next}${q}`;
		})
		.replace(SIDE_EFFECT_RE, (m, prefix: string, q: string, spec: string) => {
			const next = mapSpec(spec);
			return next === spec ? m : `${prefix}${q}${next}${q}`;
		})
		.replace(DYNAMIC_IMPORT_RE, (m, prefix: string, q: string, spec: string, suffix: string) => {
			const next = mapSpec(spec);
			return next === spec ? m : `${prefix}${q}${next}${q}${suffix}`;
		});
}

/**
 * Builds an import map for all JS/TS project files so ES modules can import
 * each other with relative paths (`./utils.js`, `../math.ts`) inside the
 * opaque-origin sandbox iframe.
 */
export function buildLocalModuleBundle(files: ProjectFile[]): LocalModuleBundle {
	const modules = files.filter((f) => MODULE_EXT_RE.test(f.path));
	const modulePaths = new Set(modules.map((f) => f.path));
	const imports: Record<string, string> = {};

	for (const mod of modules) {
		const rewritten = rewriteSpecifiers(mod.content, mod.path, modulePaths);
		imports[`${LOCAL_PREFIX}${mod.path}`] = `data:text/javascript;charset=utf-8,${encodeURIComponent(rewritten)}`;
	}

	return {
		imports,
		rewriteScript(code: string, fromPath: string): string {
			if (modulePaths.size === 0) return code;
			return rewriteSpecifiers(code, fromPath, modulePaths);
		}
	};
}
