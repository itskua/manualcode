import type { EditorState } from '@codemirror/state';
import type { LanguageId } from '$lib/languages/registry';
import type { EditorDiagnostic } from '$lib/editor/diagnostics';

export interface EditorSession {
	readonly states: Map<string, EditorState>;
	readonly overrides: Record<string, LanguageId>;
	readonly diagnosticsByPath: Record<string, EditorDiagnostic[]>;
	setLanguageOverride(fileId: string, langId: LanguageId | null): void;
	setDiagnostics(items: EditorDiagnostic[]): void;
	clearProjectState(): void;
}

export function createEditorSession(): EditorSession {
	const states = new Map<string, EditorState>();
	let overrides = $state<Record<string, LanguageId>>({});
	let diagnosticsByPath = $state<Record<string, EditorDiagnostic[]>>({});

	function setLanguageOverride(fileId: string, langId: LanguageId | null) {
		const next = { ...overrides };
		if (langId === null) delete next[fileId];
		else next[fileId] = langId;
		overrides = next;
	}

	function setDiagnostics(items: EditorDiagnostic[]) {
		const grouped: Record<string, EditorDiagnostic[]> = {};
		for (const item of items) {
			if (!grouped[item.path]) grouped[item.path] = [];
			grouped[item.path].push(item);
		}
		diagnosticsByPath = grouped;
	}

	function clearProjectState() {
		states.clear();
		overrides = {};
		diagnosticsByPath = {};
	}

	return {
		states,
		get overrides() {
			return overrides;
		},
		get diagnosticsByPath() {
			return diagnosticsByPath;
		},
		setLanguageOverride,
		setDiagnostics,
		clearProjectState
	};
}
