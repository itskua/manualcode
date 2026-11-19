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
			const active = document.activeElement;
			if (active instanceof HTMLButtonElement || active instanceof HTMLInputElement) return;
			e.preventDefault();
			onconfirm(dontAskAgain);
		}
	}
</script>

<svelte:window onkeydown={onKeydown} />

{#if open}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/55 p-3 backdrop-blur-sm"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) oncancel();
		}}
	>
		<div
			class="w-full max-w-sm overflow-hidden rounded-xl border border-paper-200 bg-paper-50 shadow-2xl ring-1 ring-black/5 dark:border-ink-800 dark:bg-ink-900 dark:ring-white/5"
			role="alertdialog"
			aria-modal="true"
			aria-label={title}
		>
			<div class="border-b border-paper-200 px-5 py-3.5 dark:border-ink-800">
				<div class="text-[14px] font-semibold text-ink-900 dark:text-ink-100">{title}</div>
			</div>
			<div class="px-5 py-3.5 text-[13px] leading-relaxed text-ink-600 dark:text-ink-300">
				{message}
			</div>
			<label
				class="flex cursor-pointer items-center gap-2 px-5 pb-1 text-[12px] text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100"
			>
				<input type="checkbox" bind:checked={dontAskAgain} class="accent-marker-500 h-3.5 w-3.5 rounded" />
				<span>Don't ask again for deletes</span>
			</label>
			<div class="flex items-center justify-end gap-2 px-5 py-4">
				<button
					type="button"
					class="rounded-md border border-paper-200 px-3.5 py-1.5 text-[12px] font-medium text-ink-600 transition-colors hover:bg-paper-100 hover:text-ink-900 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800 dark:hover:text-ink-100"
					onclick={oncancel}
				>
					Cancel
				</button>
				<button
					type="button"
					class="rounded-md bg-red-600 px-3.5 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-red-700"
					onclick={() => onconfirm(dontAskAgain)}
				>
					Delete
				</button>
			</div>
		</div>
	</div>
{/if}
