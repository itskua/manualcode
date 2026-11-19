import type { EditorState, Extension } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import type { ThemeName } from '$lib/types';
import { detectLanguage, type LanguageId } from '$lib/languages/registry';
import { loadLanguageExtension } from '$lib/languages/loaders';
import {
	buildEditorExtensions,
	createCompartments,
	loadCmModules,
	readCursorInfo,
	tabSizeExtensions,
	type CursorInfo,
	type EditorCompartments
} from '$lib/editor/extensions';
import {
	createDiagnosticSupport,
	type DiagnosticControls,
	type EditorDiagnostic
} from '$lib/editor/diagnostics';

export type { CursorInfo, EditorDiagnostic };

const MAX_CACHED_STATES = 50;

interface SharedRuntime {
	compartments: EditorCompartments;
	diagnostics: DiagnosticControls;
	callbacks: {
		onChange: (content: string) => void;
		onCursor?: (info: CursorInfo) => void;
		isSuppressing: () => boolean;
		getView: () => EditorView | null;
	};
}

const sharedRuntimes = new WeakMap<Map<string, EditorState>, SharedRuntime>();

export interface EditorOptions {
	fileId: string;
	content: string;
	path: string;
	theme: ThemeName;
	wordWrap?: boolean;
	tabSize?: number;
	languageOverride?: LanguageId | null;
	/** Optional shared per-file EditorState cache so undo history survives remounts. */
	stateCache?: Map<string, EditorState>;
	/** Called synchronously on every doc change — the keystroke path is never debounced here. */
	onChange: (content: string) => void;
	onCursor?: (info: CursorInfo) => void;
}

export interface EditorFacade {
	destroy(): void;
	setTheme(theme: ThemeName): void;
	setWordWrap(enabled: boolean): void;
	setTabSize(size: number): void;
	openFile(fileId: string, content: string, path: string, languageOverride?: LanguageId | null): Promise<void>;
	setLanguage(languageId: LanguageId): Promise<void>;
	setDiagnostics(items: EditorDiagnostic[]): void;
	syncContent(fileId: string, content: string): void;
	revealLine(line: number, col?: number): void;
	focus(): void;
}

function resolveLangId(path: string, override?: LanguageId | null): LanguageId {
	return override ?? detectLanguage(path).id;
}

export async function createEditor(host: HTMLElement, opts: EditorOptions): Promise<EditorFacade> {
	const initialLangId = resolveLangId(opts.path, opts.languageOverride);
	const [cm, initialLanguage] = await Promise.all([
		loadCmModules(),
		loadLanguageExtension(initialLangId).catch(() => [] as Extension)
	]);

	const isShared = !!opts.stateCache;
	const states = opts.stateCache ?? new Map<string, EditorState>();

	let activeFileId = opts.fileId;
	let currentTheme: ThemeName = opts.theme;
	let currentWrap = opts.wordWrap ?? true;
	let currentTabSize = opts.tabSize ?? 2;
	let suppressChange = false;
	let destroyed = false;
	let loadSeq = 0;
	let view: EditorView | null = null;

	let runtime = sharedRuntimes.get(states);
	if (!runtime) {
		const compartments = createCompartments(cm);
		const callbacks: SharedRuntime['callbacks'] = {
			onChange: opts.onChange,
			onCursor: opts.onCursor,
			isSuppressing: () => suppressChange,
			getView: () => view
		};
		const diagnostics = createDiagnosticSupport(cm, () => callbacks.getView());
		runtime = { compartments, diagnostics, callbacks };
		sharedRuntimes.set(states, runtime);
	} else {
		runtime.callbacks.onChange = opts.onChange;
		runtime.callbacks.onCursor = opts.onCursor;
		runtime.callbacks.isSuppressing = () => suppressChange;
		runtime.callbacks.getView = () => view;
	}

	const { compartments, diagnostics, callbacks } = runtime;

	function cacheState(id: string, state: EditorState) {
		states.delete(id);
		states.set(id, state);
		while (states.size > MAX_CACHED_STATES) {
			const oldest = states.keys().next().value;
			if (oldest === undefined || oldest === activeFileId) break;
			states.delete(oldest);
		}
	}

	function makeState(content: string, language: Extension): EditorState {
		return cm.state.EditorState.create({
			doc: content,
			extensions: [
				...buildEditorExtensions(cm, compartments, {
					language,
					theme: currentTheme,
					wordWrap: currentWrap,
					tabSize: currentTabSize,
					onChange: (c) => callbacks.onChange(c),
					onCursor: (info) => callbacks.onCursor?.(info),
					isSuppressingChange: () => callbacks.isSuppressing()
				}),
				diagnostics.extension
			]
		});
	}

	function replaceStateDoc(state: EditorState, content: string): EditorState {
		return state.update({
			changes: { from: 0, to: state.doc.length, insert: content },
			annotations: cm.state.Transaction.addToHistory.of(false)
		}).state;
	}

	function applyGlobalCompartments(state: EditorState): EditorState {
		return state.update({
			effects: [
				compartments.theme.reconfigure(cm.theme.editorTheme(currentTheme)),
				compartments.wrap.reconfigure(currentWrap ? cm.view.EditorView.lineWrapping : []),
				compartments.tabSize.reconfigure(tabSizeExtensions(cm, currentTabSize))
			]
		}).state;
	}

	const cachedInitial = states.get(activeFileId);
	let initialState: EditorState;
	if (cachedInitial) {
		initialState = applyGlobalCompartments(cachedInitial);
		if (initialState.doc.toString() !== opts.content) {
			initialState = replaceStateDoc(initialState, opts.content);
		}
		initialState = initialState.update({
			effects: compartments.lang.reconfigure(initialLanguage)
		}).state;
	} else {
		initialState = makeState(opts.content, initialLanguage);
	}
	cacheState(activeFileId, initialState);

	view = new cm.view.EditorView({
		parent: host,
		state: initialState
	});

	opts.onCursor?.(readCursorInfo(view.state));

	async function applyLanguage(targetFileId: string, langId: LanguageId): Promise<void> {
		const seq = ++loadSeq;
		let ext: Extension;
		try {
			ext = await loadLanguageExtension(langId);
		} catch {
			return;
		}
		if (destroyed || seq !== loadSeq || !view) return;
		if (activeFileId === targetFileId) {
			view.dispatch({ effects: compartments.lang.reconfigure(ext) });
		} else {
			const cached = states.get(targetFileId);
			if (cached) {
				cacheState(targetFileId, cached.update({ effects: compartments.lang.reconfigure(ext) }).state);
			}
		}
	}

	function dispatchExternalContent(content: string) {
		if (!view || view.state.doc.toString() === content) return;
		suppressChange = true;
		try {
			view.dispatch({
				changes: { from: 0, to: view.state.doc.length, insert: content },
				annotations: cm.state.Transaction.addToHistory.of(false)
			});
		} finally {
			suppressChange = false;
		}
	}

	return {
		destroy() {
			if (destroyed) return;
			destroyed = true;
			if (view) {
				if (isShared) {
					cacheState(activeFileId, view.state);
				} else {
					states.clear();
				}
				view.destroy();
				view = null;
			}
		},

		setTheme(theme: ThemeName) {
			if (destroyed || !view || currentTheme === theme) return;
			currentTheme = theme;
			view.dispatch({ effects: compartments.theme.reconfigure(cm.theme.editorTheme(theme)) });
		},

		setWordWrap(enabled: boolean) {
			if (destroyed || !view || currentWrap === enabled) return;
			currentWrap = enabled;
			view.dispatch({
				effects: compartments.wrap.reconfigure(enabled ? cm.view.EditorView.lineWrapping : [])
			});
		},

		setTabSize(size: number) {
			if (destroyed || !view || currentTabSize === size) return;
			currentTabSize = size;
			view.dispatch({
				effects: compartments.tabSize.reconfigure(tabSizeExtensions(cm, size))
			});
		},

		async openFile(fileId: string, content: string, path: string, languageOverride?: LanguageId | null) {
			if (destroyed || !view) return;
			const langId = resolveLangId(path, languageOverride);

			if (fileId === activeFileId) {
				dispatchExternalContent(content);
				await applyLanguage(fileId, langId);
				return;
			}

			cacheState(activeFileId, view.state);
			activeFileId = fileId;

			const existing = states.get(fileId);
			if (existing) {
				let nextState = applyGlobalCompartments(existing);
				if (nextState.doc.toString() !== content) {
					nextState = replaceStateDoc(nextState, content);
				}
				view.setState(nextState);
			} else {
				const fresh = makeState(content, []);
				cacheState(fileId, fresh);
				view.setState(fresh);
			}

			opts.onCursor?.(readCursorInfo(view.state));
			await applyLanguage(fileId, langId);
		},

		async setLanguage(languageId: LanguageId) {
			if (destroyed) return;
			await applyLanguage(activeFileId, languageId);
		},

		setDiagnostics(items: EditorDiagnostic[]) {
			if (destroyed || !view) return;
			diagnostics.set(items);
		},

		syncContent(fileId: string, content: string) {
			if (destroyed) return;
			if (fileId === activeFileId) {
				dispatchExternalContent(content);
				return;
			}
			const cached = states.get(fileId);
			if (cached && cached.doc.toString() !== content) {
				cacheState(fileId, replaceStateDoc(cached, content));
			}
		},

		revealLine(line: number, col = 1) {
			if (destroyed || !view) return;
			const safeLine = Math.min(Math.max(1, line), view.state.doc.lines);
			const lineInfo = view.state.doc.line(safeLine);
			const pos = Math.min(lineInfo.from + Math.max(0, col - 1), lineInfo.to);
			view.dispatch({
				selection: { anchor: pos },
				effects: cm.view.EditorView.scrollIntoView(pos, { y: 'center' })
			});
			view.focus();
		},

		focus() {
			if (!destroyed && view) view.focus();
		}
	};
}
