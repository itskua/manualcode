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
	class="fixed inset-0 z-50 flex items-start justify-center bg-ink-950/40 pt-[5vh] sm:pt-[12vh] backdrop-blur-[1px] px-2"
	role="presentation"
	onclick={(e) => {
		if (e.target === e.currentTarget) onclose();
	}}
>
	<div
		class="w-[min(520px,96vw)] border border-paper-300 bg-paper-50 shadow-2xl dark:border-ink-700 dark:bg-ink-900"
		role="dialog"
		aria-label="Command palette"
	>
		<input
			bind:this={input}
			bind:value={query}
			placeholder="Type a command…"
			class="w-full border-b border-paper-200 bg-transparent px-4 py-3 font-mono text-[16px] sm:text-[14px] outline-none placeholder:text-ink-400 dark:border-ink-800 dark:placeholder:text-ink-500"
			onkeydown={onKeydown}
		/>
		<ul class="max-h-[50vh] overflow-y-auto py-1">
			{#if results.length === 0}
				<li class="px-4 py-3 text-[13px] text-ink-400 dark:text-ink-500">No matching command.</li>
			{:else}
				{#each results as command, i (command.id)}
					<li>
						<button
							type="button"
							class="flex w-full items-center justify-between gap-2 px-4 py-2.5 sm:py-2 text-left text-[13px] {i ===
							active
								? 'bg-marker-500/15 text-ink-900 dark:text-marker-300'
								: 'text-ink-700 dark:text-ink-300'}"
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
								<kbd class="shrink-0 text-[11px] text-ink-400 dark:text-ink-500">{command.hint}</kbd>
							{/if}
						</button>
					</li>
				{/each}
			{/if}
		</ul>
	</div>
</div>
