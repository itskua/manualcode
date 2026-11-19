import type { Extension } from '@codemirror/state';
import type { LoadedCmModules } from '$lib/editor/extensions';

export interface EditorDiagnostic {
	path: string;
	line: number;
	message: string;
	severity: 'error' | 'warning';
}

export interface DiagnosticControls {
	extension: Extension;
	set(items: EditorDiagnostic[]): void;
}

/**
 * Extracts `{ path, line, message }` from ManualCode compiler error strings
 * emitted by Sucrase, Sass, Less, Pug, Svelte, or package.json validation.
 */
export function parseCompilerDiagnostic(raw: string): EditorDiagnostic | null {
	const text = raw.trim();
	if (!text) return null;

	if (text.startsWith('Invalid package.json:')) {
		return { path: 'package.json', line: 1, message: text, severity: 'error' };
	}

	// Pattern: `Could not compile 'file.scss' (scss): ... (line 12 ...)` or `:12:`
	const quoted = /Could not compile ['"]([^'"]+)['"](?:\s*\([^)]+\))?:\s*(.+)$/i.exec(text);
	if (quoted) {
		const [, path, detail] = quoted;
		const lineMatch =
			/\bline\s+(\d+)\b/i.exec(detail) ??
			/\((\d+):\d+\)/.exec(detail) ??
			/:(\d+):\d+/.exec(detail);
		return {
			path,
			line: lineMatch ? Math.max(1, Number(lineMatch[1])) : 1,
			message: detail.trim(),
			severity: 'error'
		};
	}

	// Pattern from Sucrase stub: `Could not compile file.ts: SyntaxError ... (5:12)`
	const sucrase = /Could not compile\s+([^:\s]+):\s*(.+)$/i.exec(text);
	if (sucrase) {
		const [, path, detail] = sucrase;
		const lineMatch = /\((\d+):\d+\)/.exec(detail) ?? /\bline\s+(\d+)\b/i.exec(detail);
		return {
			path,
			line: lineMatch ? Math.max(1, Number(lineMatch[1])) : 1,
			message: detail.trim(),
			severity: 'error'
		};
	}

	return null;
}

export function createDiagnosticSupport(
	cm: LoadedCmModules,
	getView: () => import('@codemirror/view').EditorView | null
): DiagnosticControls {
	const { StateEffect, StateField } = cm.state;
	const { Decoration, EditorView, hoverTooltip } = cm.view;

	const setDiagnosticsEffect = StateEffect.define<EditorDiagnostic[]>();

	const lineMark = Decoration.line({ class: 'mc-diag-line' });
	const errorUnderline = Decoration.mark({ class: 'mc-diag-error' });

	const diagListField = StateField.define<EditorDiagnostic[]>({
		create: () => [],
		update(value, tr) {
			for (const e of tr.effects) {
				if (e.is(setDiagnosticsEffect)) return e.value;
			}
			// Clear stale diagnostics on user edits until the next debounced build.
			if (tr.docChanged) return [];
			return value;
		}
	});

	const diagDecoField = StateField.define({
		create: () => Decoration.none,
		update(deco, tr) {
			let nextItems: EditorDiagnostic[] | null = null;
			for (const e of tr.effects) {
				if (e.is(setDiagnosticsEffect)) nextItems = e.value;
			}
			if (nextItems === null) {
				return tr.docChanged ? Decoration.none : deco;
			}
			const ranges = [];
			for (const item of nextItems) {
				if (tr.state.doc.lines === 0) continue;
				const lineNum = Math.min(Math.max(1, item.line), tr.state.doc.lines);
				const line = tr.state.doc.line(lineNum);
				ranges.push(lineMark.range(line.from));
				if (line.to > line.from) {
					ranges.push(errorUnderline.range(line.from, line.to));
				}
			}
			return Decoration.set(ranges, true);
		},
		provide: (f) => EditorView.decorations.from(f)
	});

	const tooltip = hoverTooltip((view, pos) => {
		const items = view.state.field(diagListField, false);
		if (!items || items.length === 0) return null;
		const line = view.state.doc.lineAt(pos);
		const matching = items.filter((d) => Math.min(Math.max(1, d.line), view.state.doc.lines) === line.number);
		if (matching.length === 0) return null;
		return {
			pos: line.from,
			end: line.to,
			above: true,
			create() {
				const dom = document.createElement('div');
				dom.className = 'mc-diag-tooltip';
				dom.textContent = matching.map((m) => m.message).join('\n');
				return { dom };
			}
		};
	});

	const styles = EditorView.baseTheme({
		'.mc-diag-line': {
			backgroundColor: 'rgba(239, 68, 68, 0.1)'
		},
		'.mc-diag-error': {
			textDecoration: 'underline wavy #ef4444',
			textUnderlineOffset: '2px'
		},
		'.mc-diag-tooltip': {
			padding: '4px 8px',
			fontFamily: 'var(--font-mono)',
			fontSize: '11px',
			color: '#fecaca',
			backgroundColor: '#7f1d1d',
			border: '1px solid #ef4444',
			maxWidth: '420px',
			whiteSpace: 'pre-wrap'
		}
	});

	return {
		extension: [diagListField, diagDecoField, tooltip, styles],
		set(items: EditorDiagnostic[]) {
			const view = getView();
			if (!view) return;
			view.dispatch({ effects: setDiagnosticsEffect.of(items) });
		}
	};
}
