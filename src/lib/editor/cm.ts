import type { Extension } from '@codemirror/state';
import type { ThemeName } from '$lib/types';

/**
 * SSR-safe facade around CodeMirror 6. All CM modules are imported dynamically
 * (inside the browser) so the module graph never touches `document` on the server.
 */

export interface EditorOptions {
	content: string;
	path: string;
	theme: ThemeName;
	/** Called synchronously on every doc change — the keystroke path is never debounced here. */
	onChange: (content: string) => void;
}

export interface EditorFacade {
	destroy(): void;
	setTheme(theme: ThemeName): void;
	swapDoc(content: string, path: string): void;
	focus(): void;
}

function languageFor(path: string): Promise<Extension> {
	return import('$lib/editor/language').then((m) => m.languageFor(path));
}

export async function createEditor(host: HTMLElement, opts: EditorOptions): Promise<EditorFacade> {
	const [
		{ EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, highlightSpecialChars, drawSelection, dropCursor, rectangularSelection, crosshairCursor },
		{ EditorState, Compartment },
		{ history, defaultKeymap, historyKeymap, indentWithTab },
		{ bracketMatching, foldGutter, foldKeymap, indentOnInput },
		{ searchKeymap, highlightSelectionMatches },
		{ closeBrackets, closeBracketsKeymap, autocompletion, completionKeymap },
		{ editorTheme },
		language
	] = await Promise.all([
		import('@codemirror/view'),
		import('@codemirror/state'),
		import('@codemirror/commands'),
		import('@codemirror/language'),
		import('@codemirror/search'),
		import('@codemirror/autocomplete'),
		import('$lib/editor/theme'),
		languageFor(opts.path)
	]);

	const langComp = new Compartment();
	const themeComp = new Compartment();

	const view = new EditorView({
		parent: host,
		state: EditorState.create({
			doc: opts.content,
			extensions: [
				lineNumbers(),
				highlightActiveLineGutter(),
				highlightSpecialChars(),
				history(),
				foldGutter(),
				drawSelection(),
				dropCursor(),
				EditorState.allowMultipleSelections.of(true),
				indentOnInput(),
				langComp.of(language),
				themeComp.of(editorTheme(opts.theme)),
				bracketMatching(),
				closeBrackets(),
				autocompletion({ activateOnTyping: true }),
				rectangularSelection(),
				crosshairCursor(),
				highlightActiveLine(),
				highlightSelectionMatches(),
				keymap.of([
					...closeBracketsKeymap,
					...defaultKeymap,
					...searchKeymap,
					...historyKeymap,
					...foldKeymap,
					...completionKeymap,
					indentWithTab
				]),
				EditorView.lineWrapping,
				EditorView.updateListener.of((update) => {
					if (update.docChanged) opts.onChange(update.state.doc.toString());
				})
			]
		})
	});

	return {
		destroy() {
			view.destroy();
		},
		setTheme(theme: ThemeName) {
			view.dispatch({ effects: themeComp.reconfigure(editorTheme(theme)) });
		},
		async swapDoc(content: string, path: string) {
			const language = await languageFor(path);
			view.dispatch({
				changes: { from: 0, to: view.state.doc.length, insert: content },
				effects: langComp.reconfigure(language)
			});
		},
		focus() {
			view.focus();
		}
	};
}
