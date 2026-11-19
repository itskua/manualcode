<script lang="ts">
	import FileIcon from '$lib/icons/FileIcon.svelte';

	export interface Command {
		id: string;
		title: string;
		hint?: string;
		keywords?: string;
		filePath?: string;
		run: () => void;
	}

	let { commands, onclose }: { commands: Command[]; onclose: () => void } = $props();

	let query = $state('');
	let active = $state(0);
	let input = $state<HTMLInputElement | null>(null);

	const results = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return commands;
		return commands.filter(
			(c) => c.title.toLowerCase().includes(q) || (c.keywords ?? '').toLowerCase().includes(q)
		);
	});

	$effect(() => {
		input?.focus();
	});

	$effect(() => {
		void query;
		active = 0;
	});

	function runCommand(command: Command | undefined) {
		if (!command) return;
		onclose();
		command.run();
	}

	function onKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			onclose();
		} else if (event.key === 'ArrowDown') {
			event.preventDefault();
			active = Math.min(active + 1, results.length - 1);
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			active = Math.max(active - 1, 0);
		} else if (event.key === 'Enter') {
			event.preventDefault();
			runCommand(results[active]);
		}
	}
</script>

<div
	class="fixed inset-0 z-50 flex items-start justify-center bg-ink-950/50 px-2 pt-[6vh] backdrop-blur-sm sm:pt-[12vh]"
	role="presentation"
	onclick={(e) => {
		if (e.target === e.currentTarget) onclose();
	}}
>
	<div
		class="w-[min(540px,96vw)] overflow-hidden rounded-xl border border-paper-200 bg-paper-50 shadow-2xl ring-1 ring-black/5 dark:border-ink-800 dark:bg-ink-900 dark:ring-white/5"
		role="dialog"
		aria-modal="true"
		aria-label="Command palette"
	>
		<input
			bind:this={input}
			bind:value={query}
			placeholder="Type a command or file name…"
			class="w-full border-b border-paper-200 bg-transparent px-4 py-3 text-[16px] text-ink-900 outline-none placeholder:text-ink-400 sm:text-[14px] dark:border-ink-800 dark:text-ink-100 dark:placeholder:text-ink-500"
			onkeydown={onKeydown}
		/>
		<ul class="max-h-[50dvh] overflow-y-auto p-1.5">
			{#if results.length === 0}
				<li class="px-3 py-4 text-center text-[13px] text-ink-400 dark:text-ink-500">No matching command.</li>
			{:else}
				{#each results as command, i (command.id)}
					<li>
						<button
							type="button"
							class="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[13px] transition-colors {i ===
							active
								? 'bg-paper-200/80 font-medium text-ink-900 dark:bg-ink-800 dark:text-ink-100'
								: 'text-ink-600 dark:text-ink-300'}"
							onmouseenter={() => (active = i)}
							onclick={() => runCommand(command)}
						>
							<span class="flex min-w-0 items-center gap-2">
								{#if command.filePath}
									<FileIcon path={command.filePath} size={14} class="shrink-0" />
								{/if}
								<span class="truncate">{command.title}</span>
							</span>
							{#if command.hint}
								<kbd class="shrink-0 rounded bg-paper-200/70 px-1.5 py-0.5 font-mono text-[10px] text-ink-500 dark:bg-ink-850 dark:text-ink-400">{command.hint}</kbd>
							{/if}
						</button>
					</li>
				{/each}
			{/if}
		</ul>
	</div>
</div>
