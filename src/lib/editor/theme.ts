import { EditorView } from '@codemirror/view';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';

/**
 * ManualCode editor themes — "ink" (dark) and "paper" (light).
 * Deliberately hand-rolled: the brand is hairline rules + amber marker accent.
 */

const inkDark = EditorView.theme(
	{
		'&': { color: '#cdd3e0', backgroundColor: '#15181e' },
		'.cm-content': { caretColor: '#fbbf4e' },
		'.cm-cursor, .cm-dropCursor': { borderLeftColor: '#fbbf4e' },
		// Long selector mirrors CodeMirror's own default rule — without it the
		// default wins on specificity and ours never applies.
		'&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection':
			{
				backgroundColor: '#2b3848'
			},
		// Must be translucent; an opaque background covers the selection layer underneath
		'.cm-activeLine': { backgroundColor: 'rgba(255, 255, 255, 0.04)' },
		'.cm-activeLineGutter': { backgroundColor: '#1a1e25', color: '#cdd3e0' },
		'.cm-gutters': { backgroundColor: '#15181e', color: '#59637a', border: 'none' },
		'.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 14px' },
		'.cm-foldGutter .cm-gutterElement': { color: '#59637a' },
		'.cm-foldGutter .cm-gutterElement:hover': { color: '#fbbf4e' },
		'.cm-matchingBracket': { backgroundColor: '#2b313b', outline: '1px solid #f59e0b', color: 'inherit' },
		'.cm-nonmatchingBracket': { color: '#7d879e' },
		'.cm-selectionMatch': { backgroundColor: '#2b313b80' },
		'.cm-searchMatch': { backgroundColor: '#f59e0b40', outline: '1px solid #f59e0b80' },
		'.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: '#f59e0b80' },
		'.cm-panels': { backgroundColor: '#1a1e25', color: '#cdd3e0', borderBottom: '1px solid #2b313b' },
		'.cm-panels input, .cm-panels button': {
			backgroundColor: '#20252d',
			color: '#cdd3e0',
			border: '1px solid #3a4250',
			fontFamily: 'inherit'
		},
		'.cm-panel button[name=close]': { color: '#7d879e' },
		'.cm-tooltip': {
			backgroundColor: '#20252d',
			border: '1px solid #3a4250',
			color: '#cdd3e0'
		},
		'.cm-tooltip.cm-tooltip-autocomplete > ul': {
			fontFamily: 'var(--font-mono)',
			maxHeight: '220px'
		},
		'.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: '#2b313b', color: '#ffd28a' },
		'.cm-completionLabel': { color: '#cdd3e0' },
		'.cm-completionDetail': { color: '#7d879e', fontStyle: 'normal' },
		'.cm-snippetField': { backgroundColor: '#2b313b' }
	},
	{ dark: true }
);

const highlightDark = HighlightStyle.define([
	{ tag: t.comment, color: '#59637a', fontStyle: 'italic' },
	{ tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.atom], color: '#fbbf4e' },
	{ tag: [t.string, t.special(t.string)], color: '#86d993' },
	{ tag: [t.number, t.bool, t.null], color: '#7db4f5' },
	{ tag: [t.tagName], color: '#f59e0b' },
	{ tag: [t.attributeName], color: '#f0c74e' },
	{ tag: [t.attributeValue], color: '#86d993' },
	{ tag: [t.function(t.variableName), t.function(t.propertyName)], color: '#8ec3f0' },
	{ tag: [t.propertyName, t.definition(t.propertyName)], color: '#cdd3e0' },
	{ tag: [t.variableName, t.definition(t.variableName)], color: '#e4e8f0' },
	{ tag: [t.operator, t.punctuation, t.separator, t.bracket], color: '#a5aec2' },
	{ tag: [t.className, t.typeName], color: '#ffd28a' },
	{ tag: [t.meta, t.processingInstruction], color: '#7d879e' },
	{ tag: t.invalid, color: '#f87171', textDecoration: 'underline' }
]);

const inkLight = EditorView.theme(
	{
		'&': { color: '#20252d', backgroundColor: '#faf9f6' },
		'.cm-content': { caretColor: '#b45309' },
		'.cm-cursor, .cm-dropCursor': { borderLeftColor: '#b45309' },
		// Long selector mirrors CodeMirror's own default rule — without it the
		// default lavender/gray wins on specificity and ours never applies.
		'&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection':
			{
				backgroundColor: '#fbbf4e66'
			},
		// Must be translucent; an opaque background covers the selection layer underneath
		'.cm-activeLine': { backgroundColor: 'rgba(0, 0, 0, 0.035)' },
		'.cm-activeLineGutter': { backgroundColor: '#f3f1ea', color: '#20252d' },
		'.cm-gutters': { backgroundColor: '#faf9f6', color: '#a5aec2', border: 'none' },
		'.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 14px' },
		'.cm-foldGutter .cm-gutterElement': { color: '#a5aec2' },
		'.cm-foldGutter .cm-gutterElement:hover': { color: '#b45309' },
		'.cm-matchingBracket': { backgroundColor: '#e7e3d7', outline: '1px solid #d97706', color: 'inherit' },
		'.cm-nonmatchingBracket': { color: '#7d879e' },
		'.cm-selectionMatch': { backgroundColor: '#e7e3d780' },
		'.cm-searchMatch': { backgroundColor: '#f59e0b33', outline: '1px solid #f59e0b66' },
		'.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: '#f59e0b66' },
		'.cm-panels': { backgroundColor: '#f3f1ea', color: '#20252d', borderBottom: '1px solid rgb(0 0 0 / 0.6)' },
		'.cm-panels input, .cm-panels button': {
			backgroundColor: '#faf9f6',
			color: '#20252d',
			border: '1px solid rgb(0 0 0 / 0.6)',
			fontFamily: 'inherit'
		},
		'.cm-panel button[name=close]': { color: '#7d879e' },
		'.cm-tooltip': {
			backgroundColor: '#faf9f6',
			border: '1px solid rgb(0 0 0 / 0.6)',
			color: '#20252d'
		},
		'.cm-tooltip.cm-tooltip-autocomplete > ul': {
			fontFamily: 'var(--font-mono)',
			maxHeight: '220px'
		},
		'.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: '#f3f1ea', color: '#b45309' },
		'.cm-completionDetail': { color: '#7d879e', fontStyle: 'normal' },
		'.cm-snippetField': { backgroundColor: '#e7e3d7' }
	},
	{ dark: false }
);

const highlightLight = HighlightStyle.define([
	{ tag: t.comment, color: '#8a93a8', fontStyle: 'italic' },
	{ tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.atom], color: '#b45309' },
	{ tag: [t.string, t.special(t.string)], color: '#2e7d43' },
	{ tag: [t.number, t.bool, t.null], color: '#1d5cc4' },
	{ tag: [t.tagName], color: '#d97706' },
	{ tag: [t.attributeName], color: '#a16207' },
	{ tag: [t.attributeValue], color: '#2e7d43' },
	{ tag: [t.function(t.variableName), t.function(t.propertyName)], color: '#1d5cc4' },
	{ tag: [t.propertyName, t.definition(t.propertyName)], color: '#20252d' },
	{ tag: [t.variableName, t.definition(t.variableName)], color: '#101216' },
	{ tag: [t.operator, t.punctuation, t.separator, t.bracket], color: '#59637a' },
	{ tag: [t.className, t.typeName], color: '#9a6a00' },
	{ tag: [t.meta, t.processingInstruction], color: '#7d879e' },
	{ tag: t.invalid, color: '#dc2626', textDecoration: 'underline' }
]);

export function editorTheme(name: 'dark' | 'light') {
	return name === 'dark'
		? [inkDark, syntaxHighlighting(highlightDark)]
		: [inkLight, syntaxHighlighting(highlightLight)];
}
