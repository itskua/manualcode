<script lang="ts">
	import lightCss from 'github-markdown-css/github-markdown-light.css?raw';
	import darkCss from 'github-markdown-css/github-markdown-dark.css?raw';
	import katexCss from 'katex/dist/katex.min.css?raw';
	import type { ThemeName } from '$lib/types';
	import { renderMarkdown } from '$lib/preview/preprocess';

	let { content, theme }: { content: string; theme: ThemeName } = $props();

	let html = $state('');

	// Live-render on each edit; the guard drops out-of-order resolves when
	// keystrokes outrun the (lazy) compiler load.
	$effect(() => {
		const src = content;
		let live = true;
		void renderMarkdown(src).then((h) => {
			if (live) html = h;
		});
		return () => {
			live = false;
		};
	});

	const overridesCss = `
.markdown-body ul:not(.contains-task-list):not(.no-list) { list-style-type: disc !important; }
.markdown-body ol:not(.no-list) { list-style-type: decimal !important; }
.markdown-body ul ul:not(.contains-task-list):not(.no-list),
.markdown-body ol ul:not(.contains-task-list):not(.no-list) { list-style-type: circle !important; }
.markdown-body ul ul ul:not(.contains-task-list):not(.no-list),
.markdown-body ol ul ul:not(.contains-task-list):not(.no-list),
.markdown-body ul ol ul:not(.contains-task-list):not(.no-list),
.markdown-body ol ol ul:not(.contains-task-list):not(.no-list) { list-style-type: square !important; }
.markdown-body ol ol:not(.no-list),
.markdown-body ul ol:not(.no-list) { list-style-type: lower-roman !important; }
.markdown-body ul ol ol:not(.no-list),
.markdown-body ol ol ol:not(.no-list),
.markdown-body ul ul ol:not(.no-list),
.markdown-body ol ul ol:not(.no-list) { list-style-type: lower-alpha !important; }
.markdown-body li { display: list-item !important; }
.markdown-body li.task-list-item,
.markdown-body ul.contains-task-list > li,
.markdown-body ol.contains-task-list > li { list-style-type: none !important; }
.markdown-body .markdown-alert .markdown-alert-title svg { margin-right: 0.5rem; flex-shrink: 0; }
.markdown-body .katex-display { margin: 1em 0; overflow-x: auto; overflow-y: hidden; }
`;
</script>

<!--
	Official GitHub stylesheet, swapped per app theme. Split light/dark files
	are used (not the combined one) so rendering never depends on the OS
	color-scheme preference — only on the workbench toggle.
-->
<svelte:head>
	<svelte:element this={'style'}>{(theme === 'dark' ? darkCss : lightCss) + overridesCss + '\n' + katexCss}</svelte:element>
</svelte:head>

<div class="markdown-body h-full min-h-0 overflow-y-auto px-6 py-4">{@html html}</div>
