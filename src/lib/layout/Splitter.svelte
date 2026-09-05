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
	class="group relative shrink-0 {direction === 'x'
		? 'w-px cursor-col-resize'
		: 'h-px cursor-row-resize'} bg-black/60 dark:bg-ink-800 {dragging ? 'bg-marker-500' : ''}"
	onpointerdown={onPointerDown}
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerUp}
>
	<!-- widened hit area -->
	<div
		class="absolute {direction === 'x'
			? 'inset-y-0 -left-1 -right-1'
			: 'inset-x-0 -top-1 -bottom-1'} group-hover:bg-marker-500/40"
	></div>
</div>
