<script lang="ts">
	import type { ConsoleEntry, ConsoleLevel } from '$lib/types';

	let { entries, onclear }: { entries: ConsoleEntry[]; onclear: () => void } = $props();

	const BADGE: Record<ConsoleLevel, string> = {
		log: 'LOG',
		info: 'INF',
		warn: 'WRN',
		error: 'ERR',
		debug: 'DBG',
		system: 'SYS'
	};

	const LEVEL_STYLE: Record<ConsoleLevel, string> = {
		log: 'text-ink-700 dark:text-ink-200',
		info: 'text-signal-blue',
		warn: 'text-signal-yellow',
		error: 'text-signal-red',
		debug: 'text-ink-400 dark:text-ink-400',
		system: 'text-ink-400 dark:text-ink-500 italic'
	};

	let listEl = $state<HTMLDivElement | null>(null);
	let pinned = $state(true);

	function onScroll() {
		if (!listEl) return;
		const { scrollTop, scrollHeight, clientHeight } = listEl;
		pinned = scrollHeight - scrollTop - clientHeight < 48;
	}

	$effect(() => {
		void entries.length;
		if (pinned && listEl) listEl.scrollTop = listEl.scrollHeight;
	});
</script>

<div class="flex h-full min-h-0 flex-col">
	<div
		class="flex h-8 shrink-0 items-center gap-2 border-b border-paper-200 bg-paper-100 px-2 dark:border-ink-800 dark:bg-ink-900"
	>
		<span class="pane-label">04 Console</span>
		<span class="text-[10px] text-ink-400 dark:text-ink-500">{entries.length}</span>
		<div class="flex-1"></div>
		<button
			type="button"
			class="px-2 py-0.5 text-[11px] text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100"
			onclick={onclear}
		>
			✕ Clear
		</button>
	</div>

	<div
		bind:this={listEl}
		class="min-h-0 flex-1 overflow-y-auto bg-paper-50 px-2 font-mono text-[12px] leading-relaxed dark:bg-ink-950"
		onscroll={onScroll}
	>
		{#if entries.length === 0}
			<div class="px-2 py-3 text-[12px] text-ink-400 dark:text-ink-500">
				Console output from the preview appears here.
			</div>
		{:else}
			{#each entries as entry (entry.id)}
				<div
					class="flex gap-2 border-b border-paper-100 py-1 last:border-b-0 dark:border-ink-900 {LEVEL_STYLE[
						entry.level
					]} {entry.level === 'error' ? 'bg-signal-red/5' : ''}"
				>
					<span class="w-8 shrink-0 select-none pt-px text-[10px] font-semibold opacity-70">
						{BADGE[entry.level]}
					</span>
					<span class="whitespace-pre-wrap break-words">
						{entry.parts.join(' ')}
					</span>
				</div>
			{/each}
		{/if}
	</div>
</div>
