<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import type { ProjectFile, ThemeName } from '$lib/types';
	import { createEditor, type EditorFacade } from '$lib/editor/cm';

	let {
		file,
		theme,
		onchange
	}: {
		file: ProjectFile;
		theme: ThemeName;
		onchange: (content: string) => void;
	} = $props();

	let host = $state<HTMLDivElement | null>(null);
	let facade = $state<EditorFacade | null>(null);
	let currentFileId = '';

	onMount(() => {
		currentFileId = file.id;
		createEditor(host!, {
			content: file.content,
			path: file.path,
			theme,
			onChange: onchange
		}).then((f) => {
			facade = f;
		});
	});

	onDestroy(() => {
		facade?.destroy();
		facade = null;
	});

	$effect(() => {
		const t = theme;
		facade?.setTheme(t);
	});

	$effect(() => {
		const f = file;
		if (!facade || f.id === currentFileId) return;
		currentFileId = f.id;
		void facade.swapDoc(f.content, f.path);
	});
</script>

<div bind:this={host} class="h-full min-h-0 overflow-hidden"></div>
