import { EditorView } from '@codemirror/view';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';

/**
 * ManualCode editor themes — "ink" (dark) and "paper" (light).
 * Deliberately hand-rolled: the brand is hairline rules + amber marker accent.
 */

const inkDark = EditorView.theme(
	{
		'&': { color: '#d1d6e0', backgroundColor: '#0b0d10' },
		'.cm-content': { caretColor: '#fbbf24' },
		'.cm-cursor, .cm-dropCursor': { borderLeftColor: '#fbbf24' },
		// Long selector mirrors CodeMirror's own default rule — without it the
		// default wins on specificity and ours never applies.
		'&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection':
			{
				backgroundColor: '#253244'
			},
		// Must be translucent; an opaque background covers the selection layer underneath
		'.cm-activeLine': { backgroundColor: 'rgba(255, 255, 255, 0.03)' },
		'.cm-activeLineGutter': { backgroundColor: '#111318', color: '#ebedf2' },
		'.cm-gutters': { backgroundColor: '#0b0d10', color: '#525b6d', border: 'none' },
		'.cm-lineNumbers .cm-gutterElement': { padding: '0 12px 0 16px' },
		'.cm-foldGutter .cm-gutterElement': { color: '#525b6d' },
		'.cm-foldGutter .cm-gutterElement:hover': { color: '#fbbf24' },
		'.cm-matchingBracket': { backgroundColor: '#232834', outline: '1px solid #f59e0b80', borderRadius: '2px', color: 'inherit' },
		'.cm-nonmatchingBracket': { color: '#8790a2' },
		'.cm-selectionMatch': { backgroundColor: '#23283480', borderRadius: '2px' },
		'.cm-searchMatch': { backgroundColor: '#f59e0b33', outline: '1px solid #f59e0b66', borderRadius: '2px' },
		'.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: '#f59e0b66' },
		'.cm-panels': { backgroundColor: '#111318', color: '#d1d6e0', borderBottom: '1px solid #1e222b' },
		'.cm-panels input, .cm-panels button': {
			backgroundColor: '#171a21',
			color: '#d1d6e0',
			border: '1px solid #2a2f3a',
			borderRadius: '6px',
			fontFamily: 'inherit'
		},
		'.cm-panel button[name=close]': { color: '#8790a2', border: 'none', background: 'transparent' },
		'.cm-tooltip': {
			backgroundColor: '#171a21',
			border: '1px solid #2a2f3a',
			borderRadius: '8px',
			overflow: 'hidden',
			color: '#d1d6e0'
		},
		'.cm-tooltip.cm-tooltip-autocomplete > ul': {
			fontFamily: 'var(--font-mono)',
			maxHeight: '220px'
		},
		'.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: '#1e222b', color: '#fcd34d' },
		'.cm-completionLabel': { color: '#d1d6e0' },
		'.cm-completionDetail': { color: '#8790a2', fontStyle: 'normal' },
		'.cm-snippetField': { backgroundColor: '#1e222b', borderRadius: '2px' }
	},
	{ dark: true }
);

const highlightDark = HighlightStyle.define([
	{ tag: t.comment, color: '#59637a', fontStyle: 'italic' },
	{ tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.atom], color: '#fbbf4e' },
	{ tag: [t.string, t.special(t.string)], color: '#86d993' },
	{ tag: [t.regexp, t.escape], color: '#f59e0b' },
	{ tag: [t.number, t.bool, t.null, t.self], color: '#7db4f5' },
	{ tag: [t.tagName], color: '#f59e0b' },
	{ tag: [t.attributeName], color: '#f0c74e' },
	{ tag: [t.attributeValue], color: '#86d993' },
	{ tag: [t.function(t.variableName), t.function(t.propertyName), t.macroName], color: '#8ec3f0' },
	{ tag: [t.propertyName, t.definition(t.propertyName)], color: '#cdd3e0' },
	{ tag: [t.variableName, t.definition(t.variableName)], color: '#e4e8f0' },
	{ tag: [t.operator, t.punctuation, t.separator, t.bracket], color: '#a5aec2' },
	{ tag: [t.className, t.typeName, t.namespace], color: '#ffd28a' },
	{ tag: [t.meta, t.processingInstruction, t.labelName], color: '#7d879e' },
	{ tag: t.heading, color: '#fbbf4e', fontWeight: 'bold' },
	{ tag: t.strong, fontWeight: 'bold' },
	{ tag: t.emphasis, fontStyle: 'italic' },
	{ tag: t.strikethrough, textDecoration: 'line-through' },
	{ tag: [t.link, t.url], color: '#7db4f5', textDecoration: 'underline' },
	{ tag: t.inserted, color: '#86d993' },
	{ tag: t.deleted, color: '#f87171' },
	{ tag: t.changed, color: '#fbbf4e' },
	{ tag: t.invalid, color: '#f87171', textDecoration: 'underline' }
]);

const inkLight = EditorView.theme(
	{
		'&': { color: '#111318', backgroundColor: '#ffffff' },
		'.cm-content': { caretColor: '#d97706' },
		'.cm-cursor, .cm-dropCursor': { borderLeftColor: '#d97706' },
		// Long selector mirrors CodeMirror's own default rule — without it the
		// default lavender/gray wins on specificity and ours never applies.
		'&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection':
			{
				backgroundColor: '#fbbf244d'
			},
		// Must be translucent; an opaque background covers the selection layer underneath
		'.cm-activeLine': { backgroundColor: 'rgba(15, 23, 42, 0.03)' },
		'.cm-activeLineGutter': { backgroundColor: '#fafafa', color: '#111318' },
		'.cm-gutters': { backgroundColor: '#ffffff', color: '#aeb5c4', border: 'none' },
		'.cm-lineNumbers .cm-gutterElement': { padding: '0 12px 0 16px' },
		'.cm-foldGutter .cm-gutterElement': { color: '#aeb5c4' },
		'.cm-foldGutter .cm-gutterElement:hover': { color: '#d97706' },
		'.cm-matchingBracket': { backgroundColor: '#f1f3f6', outline: '1px solid #f59e0b80', borderRadius: '2px', color: 'inherit' },
		'.cm-nonmatchingBracket': { color: '#8790a2' },
		'.cm-selectionMatch': { backgroundColor: '#e9ebef99', borderRadius: '2px' },
		'.cm-searchMatch': { backgroundColor: '#f59e0b2b', outline: '1px solid #f59e0b66', borderRadius: '2px' },
		'.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: '#f59e0b55' },
		'.cm-panels': { backgroundColor: '#fafafa', color: '#111318', borderBottom: '1px solid #e9ebef' },
		'.cm-panels input, .cm-panels button': {
			backgroundColor: '#ffffff',
			color: '#111318',
			border: '1px solid #d4d8e0',
			borderRadius: '6px',
			fontFamily: 'inherit'
		},
		'.cm-panel button[name=close]': { color: '#8790a2', border: 'none', background: 'transparent' },
		'.cm-tooltip': {
			backgroundColor: '#ffffff',
			border: '1px solid #e9ebef',
			borderRadius: '8px',
			overflow: 'hidden',
			boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
			color: '#111318'
		},
		'.cm-tooltip.cm-tooltip-autocomplete > ul': {
			fontFamily: 'var(--font-mono)',
			maxHeight: '220px'
		},
		'.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: '#f6f7f9', color: '#b45309' },
		'.cm-completionDetail': { color: '#8790a2', fontStyle: 'normal' },
		'.cm-snippetField': { backgroundColor: '#f1f3f6', borderRadius: '2px' }
	},
	{ dark: false }
);

const highlightLight = HighlightStyle.define([
	{ tag: t.comment, color: '#8a93a8', fontStyle: 'italic' },
	{ tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.atom], color: '#b45309' },
	{ tag: [t.string, t.special(t.string)], color: '#2e7d43' },
	{ tag: [t.regexp, t.escape], color: '#d97706' },
	{ tag: [t.number, t.bool, t.null, t.self], color: '#1d5cc4' },
	{ tag: [t.tagName], color: '#d97706' },
	{ tag: [t.attributeName], color: '#a16207' },
	{ tag: [t.attributeValue], color: '#2e7d43' },
	{ tag: [t.function(t.variableName), t.function(t.propertyName), t.macroName], color: '#1d5cc4' },
	{ tag: [t.propertyName, t.definition(t.propertyName)], color: '#20252d' },
	{ tag: [t.variableName, t.definition(t.variableName)], color: '#101216' },
	{ tag: [t.operator, t.punctuation, t.separator, t.bracket], color: '#59637a' },
	{ tag: [t.className, t.typeName, t.namespace], color: '#9a6a00' },
	{ tag: [t.meta, t.processingInstruction, t.labelName], color: '#7d879e' },
	{ tag: t.heading, color: '#b45309', fontWeight: 'bold' },
	{ tag: t.strong, fontWeight: 'bold' },
	{ tag: t.emphasis, fontStyle: 'italic' },
	{ tag: t.strikethrough, textDecoration: 'line-through' },
	{ tag: [t.link, t.url], color: '#1d5cc4', textDecoration: 'underline' },
	{ tag: t.inserted, color: '#2e7d43' },
	{ tag: t.deleted, color: '#dc2626' },
	{ tag: t.changed, color: '#b45309' },
	{ tag: t.invalid, color: '#dc2626', textDecoration: 'underline' }
]);

export function editorTheme(name: 'dark' | 'light') {
	return name === 'dark'
		? [inkDark, syntaxHighlighting(highlightDark)]
		: [inkLight, syntaxHighlighting(highlightLight)];
}
