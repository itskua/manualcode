import type { Extension } from '@codemirror/state';

/** Maps a project file path to its CodeMirror language extension (dynamic import). */
export async function languageFor(path: string): Promise<Extension> {
	const lower = path.toLowerCase();
	if (/\.(html?|svg|xml)$/i.test(lower)) {
		const { html } = await import('@codemirror/lang-html');
		return html({ autoCloseTags: true, matchClosingTags: true });
	}
	if (lower.endsWith('.css')) {
		const { css } = await import('@codemirror/lang-css');
		return css();
	}
	// SCSS/Less/Sass highlight as CSS (nesting degrades gracefully); there is
	// no dedicated mode without pulling legacy-modes for one language.
	if (/\.(scss|sass|less)$/i.test(lower)) {
		const { css } = await import('@codemirror/lang-css');
		return css();
	}
	if (/\.(md|markdown)$/i.test(lower)) {
		const { markdown } = await import('@codemirror/lang-markdown');
		return markdown();
	}
	if (/\.(ts|tsx)$/.test(lower)) {
		const { javascript } = await import('@codemirror/lang-javascript');
		return javascript({ typescript: true });
	}
	if (/\.(js|mjs|cjs|jsx)$/.test(lower)) {
		const { javascript } = await import('@codemirror/lang-javascript');
		return javascript({ jsx: lower.endsWith('x') });
	}
	if (/\.json$/i.test(lower)) {
		const { json } = await import('@codemirror/lang-json');
		return json();
	}
	if (/\.(ya?ml)$/i.test(lower)) {
		const { yaml } = await import('@codemirror/lang-yaml');
		return yaml();
	}
	if (/\.py$/i.test(lower)) {
		const { python } = await import('@codemirror/lang-python');
		return python();
	}
	if (/\.rs$/i.test(lower)) {
		const { rust } = await import('@codemirror/lang-rust');
		return rust();
	}
	if (/\.(cpp|c|h|hpp|cc|cxx)$/i.test(lower)) {
		const { cpp } = await import('@codemirror/lang-cpp');
		return cpp();
	}
	if (/\.go$/i.test(lower)) {
		const { go } = await import('@codemirror/lang-go');
		return go();
	}
	if (/\.sql$/i.test(lower)) {
		const { sql } = await import('@codemirror/lang-sql');
		return sql();
	}
	if (/\.php$/i.test(lower)) {
		const { php } = await import('@codemirror/lang-php');
		return php();
	}
	if (/\.java$/i.test(lower)) {
		const { java } = await import('@codemirror/lang-java');
		return java();
	}
	if (/\.(sh|bash|zsh)$/i.test(lower)) {
		const { StreamLanguage } = await import('@codemirror/language');
		const { shell } = await import('@codemirror/legacy-modes/mode/shell');
		return StreamLanguage.define(shell);
	}
	return [] as unknown as Extension;
}
