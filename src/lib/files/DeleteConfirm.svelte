<script lang="ts">
	let {
		open = false,
		title,
		message,
		onconfirm,
		oncancel
	}: {
		open: boolean;
		title: string;
		message: string;
		onconfirm: (skipNextTime: boolean) => void;
		oncancel: () => void;
	} = $props();

	let dontAskAgain = $state(false);

	// Reset the checkbox each time the dialog opens.
	$effect(() => {
		if (open) dontAskAgain = false;
	});

	function onKeydown(e: KeyboardEvent) {
		if (!open) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			oncancel();
		} else if (e.key === 'Enter') {
			e.preventDefault();
			onconfirm(dontAskAgain);
		}
	}
</script>

<svelte:window onkeydown={onKeydown} />

{#if open}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/70 p-3 backdrop-blur-[2px]"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) oncancel();
		}}
	>
		<div
			class="w-full max-w-sm border border-paper-300 bg-paper-50 shadow-2xl dark:border-ink-700 dark:bg-ink-900"
			role="alertdialog"
			aria-modal="true"
			aria-label={title}
		>
			<div class="border-b border-paper-200 px-4 py-3 dark:border-ink-800">
				<div class="text-[13px] font-bold text-ink-900 dark:text-ink-100">{title}</div>
			</div>
			<div class="px-4 py-3 text-[12px] leading-relaxed text-ink-600 dark:text-ink-300">
				{message}
			</div>
			<label
				class="flex cursor-pointer items-center gap-2 px-4 pb-1 text-[12px] text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100"
			>
				<input type="checkbox" bind:checked={dontAskAgain} class="accent-marker-500 h-3.5 w-3.5" />
				<span>Don't ask again for deletes</span>
			</label>
			<div class="flex items-center justify-end gap-2 px-4 py-3">
				<button
					type="button"
					class="border border-paper-300 px-4 py-1.5 text-[12px] font-semibold uppercase tracking-wider text-ink-600 hover:border-marker-500 hover:text-ink-900 dark:border-ink-700 dark:text-ink-300 dark:hover:text-ink-100"
					onclick={oncancel}
				>
					Cancel
				</button>
				<button
					type="button"
					class="bg-signal-red px-4 py-1.5 text-[12px] font-bold uppercase tracking-wider text-white hover:opacity-90"
					onclick={() => onconfirm(dontAskAgain)}
				>
					Delete
				</button>
			</div>
		</div>
	</div>
{/if}
