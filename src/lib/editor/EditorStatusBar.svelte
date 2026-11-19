<script lang="ts">
	import {
		getLanguageById,
		listLanguages,
		type LanguageId,
		type LanguageSpec
	} from '$lib/languages/registry';
	import type { CursorInfo } from '$lib/editor/extensions';

	let {
		cursor,
		detectedLanguage,
		overrideLanguage = null,
		wordWrap,
		tabSize,
		errorCount = 0,
		onformat,
		onselectlanguage,
		ontogglewrap,
		oncycletabsize
	}: {
		cursor: CursorInfo;
		detectedLanguage: LanguageSpec;
		overrideLanguage: LanguageId | null;
		wordWrap: boolean;
		tabSize: number;
		errorCount?: number;
		onformat?: () => void;
		onselectlanguage: (id: LanguageId | null) => void;
		ontogglewrap: () => void;
		oncycletabsize: () => void;
	} = $props();

	let pickerOpen = $state(false);
	let query = $state('');
	let searchInput = $state<HTMLInputElement | null>(null);

	const activeLanguage = $derived(
		overrideLanguage ? getLanguageById(overrideLanguage) : detectedLanguage
	);

	const allLanguages = listLanguages();

	const filtered = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return allLanguages;
		return allLanguages.filter(
			(l) =>
				l.name.toLowerCase().includes(q) ||
				l.id.toLowerCase().includes(q) ||
				l.category.toLowerCase().includes(q) ||
				l.extensions.some((ext) => ext.includes(q))
		);
	});

	function togglePicker() {
		pickerOpen = !pickerOpen;
		if (pickerOpen) {
			query = '';
			queueMicrotask(() => searchInput?.focus());
		}
	}

	function pick(id: LanguageId | null) {
		onselectlanguage(id);
		pickerOpen = false;
		query = '';
	}

	function onKeydown(e: KeyboardEvent) {
		if (!pickerOpen) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			pickerOpen = false;
		}
	}
</script>

<svelte:window
	onkeydown={onKeydown}
	onclick={(e) => {
		if (!pickerOpen) return;
		const target = e.target as HTMLElement | null;
		if (!target?.closest('[data-lang-picker]')) pickerOpen = false;
	}}
/>

<div
	class="relative flex h-9 shrink-0 items-center justify-between gap-2 border-t border-paper-200 bg-paper-100/70 px-2.5 font-mono text-[11px] text-ink-500 select-none sm:px-3 dark:border-ink-800 dark:bg-ink-900/70 dark:text-ink-400"
>
	<div class="flex min-w-0 items-center gap-2.5 overflow-hidden">
		<span class="shrink-0">
			Ln {cursor.line}, Col {cursor.col}{#if cursor.selectionLength > 0} ({cursor.selectionLength} sel){/if}
		</span>
		<span class="hidden shrink-0 text-ink-400 sm:inline dark:text-ink-500">
			{cursor.lineCount} {cursor.lineCount === 1 ? 'line' : 'lines'}
		</span>
		{#if errorCount > 0}
			<span class="shrink-0 rounded-full bg-signal-red/10 px-2 py-0.5 text-[10px] font-semibold text-signal-red" title="Hover underlined line for error details">
				{errorCount} {errorCount === 1 ? 'error' : 'errors'}
			</span>
		{/if}
	</div>

	<div class="flex shrink-0 items-center gap-1">
		{#if onformat}
			<button
				type="button"
				class="rounded px-1.5 py-0.5 transition-colors hover:bg-paper-200/70 hover:text-ink-900 dark:hover:bg-ink-800 dark:hover:text-ink-100"
				title="Format document (Shift+Alt+F)"
				onclick={onformat}
			>
				Format
			</button>
		{/if}
		<button
			type="button"
			class="rounded px-1.5 py-0.5 transition-colors hover:bg-paper-200/70 hover:text-ink-900 dark:hover:bg-ink-800 dark:hover:text-ink-100"
			title="Cycle indentation width (2 / 4 spaces)"
			onclick={oncycletabsize}
		>
			Spaces: {tabSize}
		</button>
		<button
			type="button"
			class="rounded px-1.5 py-0.5 transition-colors hover:bg-paper-200/70 hover:text-ink-900 dark:hover:bg-ink-800 dark:hover:text-ink-100 {wordWrap
				? 'text-ink-700 dark:text-ink-200'
				: 'text-ink-400 dark:text-ink-500'}"
			title="Toggle word wrap"
			onclick={ontogglewrap}
		>
			Wrap: {wordWrap ? 'On' : 'Off'}
		</button>

		<div class="relative" data-lang-picker>
			<button
				type="button"
				class="flex items-center gap-1.5 rounded px-2 py-0.5 font-medium transition-colors hover:bg-paper-200/70 hover:text-ink-900 dark:hover:bg-ink-800 dark:hover:text-ink-100 {pickerOpen
					? 'bg-paper-200 text-ink-900 dark:bg-ink-800 dark:text-ink-100'
					: 'text-ink-700 dark:text-ink-200'}"
				title="Select syntax language ({allLanguages.length} languages available)"
				aria-expanded={pickerOpen}
				onclick={togglePicker}
			>
				<span
					class="inline-block h-1.5 w-1.5 rounded-full"
					style="background-color: {activeLanguage.color}"
				></span>
				<span>{activeLanguage.name}</span>
				{#if overrideLanguage}
					<span class="text-[9px] text-marker-600 dark:text-marker-400">•</span>
				{/if}
			</button>

			{#if pickerOpen}
				<div
					class="absolute right-0 bottom-10 z-40 flex max-h-[50dvh] w-64 flex-col overflow-hidden rounded-xl border border-paper-200 bg-paper-50 shadow-xl ring-1 ring-black/5 dark:border-ink-700 dark:bg-ink-900 dark:ring-white/5"
				>
					<div class="border-b border-paper-200 p-2 dark:border-ink-800">
						<input
							bind:this={searchInput}
							bind:value={query}
							type="text"
							placeholder="Filter {allLanguages.length} languages…"
							class="w-full rounded-md border border-paper-200 bg-paper-100 px-2.5 py-1 font-mono text-[16px] text-ink-900 outline-none focus:border-marker-500 sm:text-[11px] dark:border-ink-700 dark:bg-ink-850 dark:text-ink-100"
							onkeydown={(e) => {
								if (e.key === 'Enter' && filtered.length > 0) {
									e.preventDefault();
									pick(filtered[0].id);
								}
							}}
						/>
					</div>
					<div class="min-h-0 flex-1 overflow-y-auto py-1">
						<button
							type="button"
							class="flex w-full items-center justify-between px-2.5 py-1 text-left text-[11px] hover:bg-paper-100 dark:hover:bg-ink-850 {overrideLanguage ===
							null
								? 'bg-marker-500/15 font-semibold text-marker-700 dark:text-marker-300'
								: 'text-ink-600 dark:text-ink-300'}"
							onclick={() => pick(null)}
						>
							<span>Auto-detect ({detectedLanguage.name})</span>
							{#if overrideLanguage === null}
								<span>✓</span>
							{/if}
						</button>
						<div class="my-1 border-t border-paper-200 dark:border-ink-800"></div>
						{#each filtered as lang (lang.id)}
							<button
								type="button"
								class="flex w-full items-center justify-between gap-2 px-2.5 py-1 text-left text-[11px] hover:bg-paper-100 dark:hover:bg-ink-850 {overrideLanguage ===
								lang.id
									? 'bg-marker-500/15 font-semibold text-marker-700 dark:text-marker-300'
									: 'text-ink-700 dark:text-ink-200'}"
								onclick={() => pick(lang.id)}
							>
								<span class="flex items-center gap-1.5 truncate">
									<span
										class="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
										style="background-color: {lang.color}"
									></span>
									<span class="truncate">{lang.name}</span>
								</span>
								<span class="shrink-0 text-[9px] text-ink-400 dark:text-ink-500">
									{lang.extensions[0] ? `.${lang.extensions[0]}` : lang.category}
								</span>
							</button>
						{/each}
						{#if filtered.length === 0}
							<div class="px-2.5 py-3 text-center text-[11px] text-ink-400">
								No matching language
							</div>
						{/if}
					</div>
				</div>
			{/if}
		</div>
	</div>
</div>
