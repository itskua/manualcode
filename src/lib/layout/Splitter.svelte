<script lang="ts">
	let { direction, ondelta, onend }: { direction: 'x' | 'y'; ondelta: (delta: number) => void; onend?: () => void } =
		$props();

	let dragging = $state(false);
	let last = 0;

	function onPointerDown(event: PointerEvent) {
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		dragging = true;
		last = direction === 'x' ? event.clientX : event.clientY;
	}

	function onPointerMove(event: PointerEvent) {
		if (!dragging) return;
		const current = direction === 'x' ? event.clientX : event.clientY;
		const delta = current - last;
		last = current;
		if (delta !== 0) ondelta(delta);
	}

	function onPointerUp(event: PointerEvent) {
		if (!dragging) return;
		(event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
		dragging = false;
		onend?.();
	}
</script>

<div
	role="separator"
	aria-orientation={direction === 'x' ? 'vertical' : 'horizontal'}
	tabindex="-1"
	style="touch-action: none;"
	class="group relative shrink-0 {direction === 'x'
		? 'w-px cursor-col-resize'
		: 'h-px cursor-row-resize'} bg-black/60 dark:bg-ink-800 {dragging ? 'bg-marker-500' : ''}"
	onpointerdown={onPointerDown}
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerUp}
>
	<!-- widened hit area for touch and mouse -->
	<div
		style="touch-action: none;"
		class="absolute {direction === 'x'
			? 'inset-y-0 -left-2.5 -right-2.5 sm:-left-1.5 sm:-right-1.5'
			: 'inset-x-0 -top-2.5 -bottom-2.5 sm:-top-1.5 sm:-bottom-1.5'} group-hover:bg-marker-500/40 {dragging
			? 'bg-marker-500/30'
			: ''}"
	></div>
</div>
