<script lang="ts">
	import type { ToastItem, ToastTone } from '$lib/workbench/toasts.svelte';

	let {
		items,
		ondismiss
	}: {
		items: ToastItem[];
		ondismiss: (id: number) => void;
	} = $props();

	const ACCENT: Record<ToastTone, string> = {
		info: 'border-l-marker-500',
		success: 'border-l-signal-green',
		warn: 'border-l-signal-yellow',
		error: 'border-l-signal-red'
	};
</script>

{#if items.length > 0}
	<div
		class="pointer-events-none fixed right-3 left-3 bottom-[calc(2.5rem+var(--safe-bottom))] z-50 flex flex-col gap-1.5 sm:right-4 sm:left-auto sm:max-w-sm"
		role="status"
		aria-live="polite"
	>
		{#each items as toast (toast.id)}
			<button
				type="button"
				class="pointer-events-auto flex items-center justify-between gap-3 rounded-lg border border-paper-200 border-l-3 bg-paper-50/95 px-3.5 py-2 text-left text-[12px] font-medium text-ink-900 shadow-lg ring-1 ring-black/5 backdrop-blur-md dark:border-ink-800 dark:bg-ink-900/95 dark:text-ink-100 dark:ring-white/5 {ACCENT[
					toast.tone
				]}"
				onclick={() => ondismiss(toast.id)}
			>
				<span class="leading-snug">{toast.message}</span>
				<span class="shrink-0 text-[10px] text-ink-400">✕</span>
			</button>
		{/each}
	</div>
{/if}
