<script lang="ts">
	import { onMount } from 'svelte';
	import type { ProjectFile } from '$lib/types';
	import { searchProjectFiles, type SearchMatch } from '$lib/workbench/search';
	import FileIcon from '$lib/icons/FileIcon.svelte';

	let {
		files,
		onjump,
		onclose
	}: {
		files: ProjectFile[];
		onjump: (match: SearchMatch) => void;
		onclose: () => void;
	} = $props();

	let query = $state('');
	let caseSensitive = $state(false);
	let regex = $state(false);
	let selected = $state(0);
	let inputEl = $state<HTMLInputElement | null>(null);

	const result = $derived(searchProjectFiles(files, query, { caseSensitive, regex, limit: 150 }));

	$effect(() => {
		void query;
		void caseSensitive;
		void regex;
		selected = 0;
	});

	onMount(() => {
		inputEl?.focus();
	});

	function pick(match: SearchMatch) {
		onjump(match);
		onclose();
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.preventDefault();
			onclose();
		} else if (e.key === 'ArrowDown') {
			e.preventDefault();
			selected = Math.min(selected + 1, Math.max(0, result.matches.length - 1));
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			selected = Math.max(selected - 1, 0);
		} else if (e.key === 'Enter' && result.matches[selected]) {
			e.preventDefault();
			pick(result.matches[selected]);
		}
	}

	function snippetParts(match: SearchMatch): { before: string; hit: string; after: string } {
		const start = Math.max(0, match.col - 1);
		const end = Math.min(match.lineText.length, start + match.matchLength);
		const trimStart = Math.max(0, start - 28);
		const prefix = trimStart > 0 ? '…' : '';
		return {
			before: prefix + match.lineText.slice(trimStart, start),
			hit: match.lineText.slice(start, end),
			after: match.lineText.slice(end, end + 80)
		};
	}
</script>

<div
	class="fixed inset-0 z-50 flex items-start justify-center bg-ink-950/50 px-3 pt-[8vh] backdrop-blur-sm sm:pt-[14vh]"
	role="presentation"
	onclick={(e) => {
		if (e.target === e.currentTarget) onclose();
	}}
>
	<div
		class="flex max-h-[72dvh] w-full max-w-[600px] flex-col overflow-hidden rounded-xl border border-paper-200 bg-paper-50 shadow-2xl ring-1 ring-black/5 dark:border-ink-800 dark:bg-ink-900 dark:ring-white/5"
		role="dialog"
		aria-modal="true"
		aria-label="Search in project files"
	>
		<div class="flex items-center gap-1.5 border-b border-paper-200 px-3.5 py-2.5 dark:border-ink-800">
			<input
				bind:this={inputEl}
				bind:value={query}
				placeholder="Search across all project files…"
				class="min-w-0 flex-1 bg-transparent font-mono text-[16px] text-ink-900 outline-none placeholder:text-ink-400 sm:text-[13px] dark:text-ink-100 dark:placeholder:text-ink-500"
				onkeydown={onKeydown}
			/>
			<button
				type="button"
				class="rounded-md px-2 py-1 font-mono text-[11px] transition-colors {caseSensitive
					? 'bg-marker-500/20 font-semibold text-marker-700 dark:text-marker-300'
					: 'text-ink-500 hover:bg-paper-200/70 dark:text-ink-400 dark:hover:bg-ink-800'}"
				title="Match case"
				aria-pressed={caseSensitive}
				onclick={() => (caseSensitive = !caseSensitive)}
			>
				Aa
			</button>
			<button
				type="button"
				class="rounded-md px-2 py-1 font-mono text-[11px] transition-colors {regex
					? 'bg-marker-500/20 font-semibold text-marker-700 dark:text-marker-300'
					: 'text-ink-500 hover:bg-paper-200/70 dark:text-ink-400 dark:hover:bg-ink-800'}"
				title="Use regular expression"
				aria-pressed={regex}
				onclick={() => (regex = !regex)}
			>
				.*
			</button>
		</div>

		<div class="min-h-0 flex-1 overflow-y-auto p-1.5">
			{#if result.error}
				<div class="px-3 py-4 font-mono text-[12px] text-signal-red">
					{result.error}
				</div>
			{:else if !query}
				<div class="px-3 py-6 text-center font-mono text-[12px] text-ink-400">
					Type to search across {files.length} {files.length === 1 ? 'file' : 'files'} · Esc to close
				</div>
			{:else if result.matches.length === 0}
				<div class="px-3 py-6 text-center font-mono text-[12px] text-ink-400">
					No matches for “{query}”
				</div>
			{:else}
				{#each result.matches as match, i (`${match.fileId}:${match.line}:${match.col}:${i}`)}
					{@const parts = snippetParts(match)}
					<button
						type="button"
						class="flex w-full flex-col gap-0.5 rounded-lg px-3 py-1.5 text-left font-mono text-[12px] transition-colors {i ===
						selected
							? 'bg-paper-200/80 text-ink-900 dark:bg-ink-800 dark:text-ink-100'
							: 'text-ink-700 hover:bg-paper-100 dark:text-ink-200 dark:hover:bg-ink-850'}"
						onmouseenter={() => (selected = i)}
						onclick={() => pick(match)}
					>
						<div class="flex items-center justify-between gap-2 text-[11px]">
							<span class="flex min-w-0 items-center gap-1.5">
								<FileIcon path={match.path} size={12} class="shrink-0" />
								<span class="truncate font-semibold">{match.path}</span>
							</span>
							<span class="shrink-0 text-[10px] text-ink-400 dark:text-ink-500">
								Ln {match.line}, Col {match.col}
							</span>
						</div>
						<div class="truncate text-[11px] text-ink-500 dark:text-ink-400">
							<span>{parts.before}</span><mark class="bg-marker-500/40 text-inherit">{parts.hit}</mark><span>{parts.after}</span>
						</div>
					</button>
				{/each}
				{#if result.truncated}
					<div class="border-t border-paper-200 px-3 py-1.5 text-center font-mono text-[10px] text-ink-400 dark:border-ink-800">
						Showing first {result.matches.length} matches — narrow your query for more
					</div>
				{/if}
			{/if}
		</div>
	</div>
</div>
