import type { Compartment, EditorState, Extension } from '@codemirror/state';
import type { ThemeName } from '$lib/types';

export interface CursorInfo {
	line: number;
	col: number;
	selectionLength: number;
	lineCount: number;
}

export interface EditorCompartments {
	lang: Compartment;
	theme: Compartment;
	wrap: Compartment;
	tabSize: Compartment;
}

export interface LoadedCmModules {
	view: typeof import('@codemirror/view');
	state: typeof import('@codemirror/state');
	commands: typeof import('@codemirror/commands');
	language: typeof import('@codemirror/language');
	search: typeof import('@codemirror/search');
	autocomplete: typeof import('@codemirror/autocomplete');
	theme: typeof import('$lib/editor/theme');
}

export async function loadCmModules(): Promise<LoadedCmModules> {
	const [view, state, commands, language, search, autocomplete, theme] = await Promise.all([
		import('@codemirror/view'),
		import('@codemirror/state'),
		import('@codemirror/commands'),
		import('@codemirror/language'),
		import('@codemirror/search'),
		import('@codemirror/autocomplete'),
		import('$lib/editor/theme')
	]);
	return { view, state, commands, language, search, autocomplete, theme };
}

export function readCursorInfo(state: EditorState): CursorInfo {
	const sel = state.selection.main;
	const line = state.doc.lineAt(sel.head);
	return {
		line: line.number,
		col: sel.head - line.from + 1,
		selectionLength: Math.abs(sel.to - sel.from),
		lineCount: state.doc.lines
	};
}

export function tabSizeExtensions(cm: LoadedCmModules, size: number): Extension {
	return [cm.state.EditorState.tabSize.of(size), cm.language.indentUnit.of(' '.repeat(size))];
}

export function createCompartments(cm: LoadedCmModules): EditorCompartments {
	return {
		lang: new cm.state.Compartment(),
		theme: new cm.state.Compartment(),
		wrap: new cm.state.Compartment(),
		tabSize: new cm.state.Compartment()
	};
}

export function buildEditorExtensions(
	cm: LoadedCmModules,
	compartments: EditorCompartments,
	opts: {
		language: Extension;
		theme: ThemeName;
		wordWrap: boolean;
		tabSize: number;
		onChange: (content: string) => void;
		onCursor?: (info: CursorInfo) => void;
		isSuppressingChange: () => boolean;
	}
): Extension[] {
	const {
		EditorView,
		keymap,
		lineNumbers,
		highlightActiveLine,
		highlightActiveLineGutter,
		highlightSpecialChars,
		drawSelection,
		dropCursor,
		rectangularSelection,
		crosshairCursor
	} = cm.view;
	const { EditorState } = cm.state;
	const { history, defaultKeymap, historyKeymap, indentWithTab } = cm.commands;
	const { bracketMatching, foldGutter, foldKeymap, indentOnInput } = cm.language;
	const { searchKeymap, highlightSelectionMatches } = cm.search;
	const { closeBrackets, closeBracketsKeymap, autocompletion, completionKeymap } = cm.autocomplete;

	return [
		lineNumbers(),
		highlightActiveLineGutter(),
		highlightSpecialChars(),
		history(),
		foldGutter(),
		drawSelection(),
		dropCursor(),
		EditorState.allowMultipleSelections.of(true),
		indentOnInput(),
		compartments.lang.of(opts.language),
		compartments.theme.of(cm.theme.editorTheme(opts.theme)),
		compartments.wrap.of(opts.wordWrap ? EditorView.lineWrapping : []),
		compartments.tabSize.of(tabSizeExtensions(cm, opts.tabSize)),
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
		EditorView.updateListener.of((update) => {
			if (update.docChanged && !opts.isSuppressingChange()) {
				opts.onChange(update.state.doc.toString());
			}
			if (opts.onCursor && (update.selectionSet || update.docChanged)) {
				opts.onCursor(readCursorInfo(update.state));
			}
		})
	];
}
