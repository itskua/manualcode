<script lang="ts">
	import { onDestroy } from 'svelte';

	let {
		direction,
		ondelta,
		onend
	}: {
		direction: 'x' | 'y';
		ondelta: (delta: number) => void;
		onend?: () => void;
	} = $props();

	let dragging = $state(false);
	let last = 0;
	let cleanupListeners: (() => void) | null = null;

	function onPointerDown(event: PointerEvent) {
		if (event.button !== 0) return;
		event.preventDefault();
		dragging = true;
		last = direction === 'x' ? event.clientX : event.clientY;

		const onPointerMove = (e: PointerEvent) => {
			const current = direction === 'x' ? e.clientX : e.clientY;
			const delta = current - last;
			last = current;
			if (delta !== 0) ondelta(delta);
		};

		const onPointerUp = () => {
			if (cleanupListeners) {
				cleanupListeners();
				cleanupListeners = null;
			}
			dragging = false;
			onend?.();
		};

		window.addEventListener('pointermove', onPointerMove);
		window.addEventListener('pointerup', onPointerUp);
		window.addEventListener('pointercancel', onPointerUp);

		cleanupListeners = () => {
			window.removeEventListener('pointermove', onPointerMove);
			window.removeEventListener('pointerup', onPointerUp);
			window.removeEventListener('pointercancel', onPointerUp);
		};
	}

	onDestroy(() => {
		if (cleanupListeners) {
			cleanupListeners();
			cleanupListeners = null;
		}
	});
</script>

<div
	role="separator"
	aria-orientation={direction === 'x' ? 'vertical' : 'horizontal'}
	tabindex="-1"
	style="touch-action: none;"
	class="group relative flex shrink-0 items-center justify-center select-none {direction === 'x'
		? 'w-1.5 cursor-col-resize'
		: 'h-1.5 cursor-row-resize'}"
	onpointerdown={onPointerDown}
>
	<div
		class="{direction === 'x' ? 'h-full w-px' : 'w-full h-px'} transition-colors {dragging
			? 'bg-marker-500'
			: 'bg-paper-200 dark:bg-ink-800 group-hover:bg-marker-500'}"
	></div>
</div>

{#if dragging}
	<div
		class="fixed inset-0 z-50 select-none {direction === 'x'
			? 'cursor-col-resize'
			: 'cursor-row-resize'}"
		style="touch-action: none;"
	></div>
{/if}
