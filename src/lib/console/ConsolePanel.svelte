<script lang="ts">
	import type { ConsoleEntry, ConsoleLevel } from '$lib/types';

	type FilterMode = 'all' | 'error' | 'warn';

	let {
		entries,
		collapsed = false,
		ontogglecollapse,
		onclear
	}: {
		entries: ConsoleEntry[];
		collapsed?: boolean;
		ontogglecollapse?: () => void;
		onclear: () => void;
	} = $props();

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
		warn: 'text-marker-700 dark:text-signal-yellow',
		error: 'text-signal-red',
		debug: 'text-ink-500 dark:text-ink-400',
		system: 'text-ink-500 dark:text-ink-400 italic'
	};

	let listEl = $state<HTMLDivElement | null>(null);
	let pinned = $state(true);
	let filter = $state<FilterMode>('all');

	const errorCount = $derived(entries.filter((e) => e.level === 'error').length);
	const warnCount = $derived(entries.filter((e) => e.level === 'warn').length);
	const visibleEntries = $derived(
		filter === 'all' ? entries : entries.filter((e) => e.level === filter)
	);

	function onScroll() {
		if (!listEl) return;
		const { scrollTop, scrollHeight, clientHeight } = listEl;
		pinned = scrollHeight - scrollTop - clientHeight < 48;
	}

	$effect(() => {
		if (filter === 'error' && errorCount === 0) filter = 'all';
		if (filter === 'warn' && warnCount === 0) filter = 'all';
	});

	$effect(() => {
		void visibleEntries.length;
		if (!collapsed && pinned && listEl) listEl.scrollTop = listEl.scrollHeight;
	});
</script>

<div class="flex h-full min-h-0 flex-col bg-paper-50 dark:bg-ink-950">
	<div
		class="flex h-9 shrink-0 items-center gap-2 overflow-x-auto border-b border-paper-200 bg-paper-100/80 px-3 dark:border-ink-800 dark:bg-ink-900/80"
	>
		<span class="pane-label shrink-0">Console</span>
		<div class="flex shrink-0 items-center gap-1 text-[11px]">
			<button
				type="button"
				class="rounded-md px-2 py-0.5 font-medium transition-colors {filter === 'all'
					? 'bg-paper-200/90 text-ink-900 dark:bg-ink-800 dark:text-ink-100'
					: 'text-ink-400 hover:text-ink-800 dark:text-ink-500 dark:hover:text-ink-200'}"
				onclick={() => (filter = 'all')}
			>
				All <span class="font-mono text-[10px] opacity-70">{entries.length}</span>
			</button>
			{#if errorCount > 0}
				<button
					type="button"
					class="rounded-md px-2 py-0.5 font-medium transition-colors {filter === 'error'
						? 'bg-signal-red/15 text-signal-red'
						: 'text-signal-red/80 hover:bg-signal-red/10 hover:text-signal-red'}"
					onclick={() => (filter = filter === 'error' ? 'all' : 'error')}
				>
					Errors <span class="font-mono text-[10px]">{errorCount}</span>
				</button>
			{/if}
			{#if warnCount > 0}
				<button
					type="button"
					class="rounded-md px-2 py-0.5 font-medium transition-colors {filter === 'warn'
						? 'bg-signal-yellow/20 text-marker-700 dark:text-signal-yellow'
						: 'text-marker-600/80 hover:bg-signal-yellow/10 dark:text-signal-yellow/80'}"
					onclick={() => (filter = filter === 'warn' ? 'all' : 'warn')}
				>
					Warns <span class="font-mono text-[10px]">{warnCount}</span>
				</button>
			{/if}
		</div>
		<div class="flex-1"></div>
		{#if !collapsed}
			<button
				type="button"
				class="rounded-md px-2 py-1 text-[11px] font-medium text-ink-500 transition-colors hover:bg-paper-200/70 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
				onclick={onclear}
			>
				Clear
			</button>
		{/if}
		{#if ontogglecollapse}
			<button
				type="button"
				class="flex h-6 w-6 items-center justify-center rounded-md text-[11px] text-ink-500 transition-colors hover:bg-paper-200/70 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
				title={collapsed ? 'Expand console (Ctrl/Cmd+J)' : 'Collapse console (Ctrl/Cmd+J)'}
				aria-label={collapsed ? 'Expand console' : 'Collapse console'}
				onclick={ontogglecollapse}
			>
				{collapsed ? '▴' : '▾'}
			</button>
		{/if}
	</div>

	{#if !collapsed}
		<div
			bind:this={listEl}
			class="min-h-0 flex-1 overflow-y-auto bg-paper-50 px-2 font-mono text-[12px] leading-relaxed dark:bg-ink-950"
			onscroll={onScroll}
		>
			{#if visibleEntries.length === 0}
				<div class="px-2 py-3 text-[12px] text-ink-400 dark:text-ink-500">
					{entries.length === 0
						? 'Console output from the preview appears here.'
						: `No ${filter} entries.`}
				</div>
			{:else}
				{#each visibleEntries as entry (entry.id)}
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
	{/if}
</div>
