<script lang="ts">
	import type { ThemeName } from '$lib/types';

	let {
		name,
		onnamechange,
		onpalette,
		onsave,
		ondownload,
		ontheme,
		theme,
		ontogglesidebar,
		sidebarOpen = true,
		onabout
	}: {
		name: string;
		onnamechange: (name: string) => void;
		onpalette: () => void;
		onsave?: () => void;
		ondownload?: () => void;
		ontheme?: () => void;
		theme?: ThemeName;
		ontogglesidebar?: () => void;
		sidebarOpen?: boolean;
		onabout?: () => void;
	} = $props();
</script>

<header
	class="flex h-11 shrink-0 items-center justify-between gap-1.5 border-b border-paper-200 bg-paper-100 px-2 sm:gap-3 sm:px-3 dark:border-ink-800 dark:bg-ink-900"
>
	<div class="flex items-center gap-1.5 select-none shrink-0">
		{#if ontogglesidebar}
			<button
				type="button"
				class="flex h-7 w-7 items-center justify-center border border-paper-300 text-ink-500 hover:border-marker-500 hover:text-ink-900 dark:border-ink-700 dark:text-ink-400 dark:hover:text-ink-100 {sidebarOpen
					? 'bg-marker-500/15 text-marker-700 dark:text-marker-300'
					: ''}"
				title={sidebarOpen ? 'Hide files sidebar' : 'Show files sidebar'}
				aria-label="Toggle files sidebar"
				onclick={ontogglesidebar}
			>
				<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="9" y1="3" x2="9" y2="21" /></svg>
			</button>
		{/if}
		<div class="flex items-baseline gap-1">
			<span class="text-[13px] font-bold tracking-tight text-ink-900 sm:text-[15px] dark:text-ink-100">MANUAL</span>
			<span class="bg-marker-500 px-1 text-[13px] font-bold tracking-tight text-ink-950 sm:text-[15px]">CODE</span>
			<span class="ml-2 hidden text-[10px] uppercase tracking-[0.2em] text-ink-400 md:inline dark:text-ink-500">
				MK-01 · workbench
			</span>
		</div>
	</div>

	<div class="mx-1 flex min-w-0 flex-1 justify-center sm:mx-2">
		<input
			aria-label="Project name"
			value={name}
			onchange={(e) => onnamechange((e.currentTarget as HTMLInputElement).value)}
			onkeydown={(e) => {
				if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
			}}
			class="w-full max-w-[140px] truncate border-b border-transparent bg-transparent px-1 py-0.5 text-center font-mono text-[16px] sm:text-[13px] text-ink-700 outline-none hover:border-paper-300 focus:border-marker-500 sm:max-w-[240px] dark:text-ink-200 dark:hover:border-ink-700"
		/>
	</div>

	<div class="flex shrink-0 items-center gap-1 sm:gap-1.5">
		<button
			type="button"
			class="flex h-7 items-center justify-center gap-1.5 border border-paper-300 px-2 text-[11px] text-ink-500 hover:border-marker-500 hover:text-ink-900 sm:w-40 md:w-56 dark:border-ink-700 dark:text-ink-400 dark:hover:text-ink-100"
			onclick={onpalette}
			title="Search & commands (Ctrl/Cmd+K)"
			aria-label="Search files and commands"
		>
			<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.3-4.3" /></svg>
			<span class="hidden flex-1 truncate text-left opacity-70 sm:inline">Search…</span>
			<span class="hidden font-mono text-[10px] opacity-70 md:inline">⌘K</span>
		</button>
		{#if onsave}
			<button
				type="button"
				class="flex h-7 items-center bg-marker-500 px-2 text-[11px] font-bold uppercase tracking-wide text-ink-950 hover:bg-marker-400 sm:px-3"
				title="Save now (Ctrl/Cmd+S)"
				onclick={onsave}
			>
				Save
			</button>
		{/if}
		{#if ondownload}
			<button
				type="button"
				class="flex h-7 items-center justify-center border border-paper-300 px-2 text-[11px] font-semibold uppercase tracking-wide text-ink-500 hover:border-marker-500 hover:text-ink-900 sm:px-3 dark:border-ink-700 dark:text-ink-400 dark:hover:text-ink-100"
				title="Download project as .zip"
				aria-label="Download project as zip"
				onclick={ondownload}
			>
				<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0 sm:hidden"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
				<span class="hidden sm:inline">Download</span>
			</button>
		{/if}
		{#if ontheme}
			<button
				type="button"
				class="flex h-7 w-7 items-center justify-center border border-paper-300 text-[11px] text-ink-500 hover:border-marker-500 hover:text-ink-900 dark:border-ink-700 dark:text-ink-400 dark:hover:text-ink-100"
				title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
				aria-label="Toggle dark/light theme"
				onclick={ontheme}
			>
				{theme === 'dark' ? '☀' : '☾'}
			</button>
		{/if}
		{#if onabout}
			<button
				type="button"
				class="flex h-7 w-7 items-center justify-center border border-paper-300 font-mono text-[12px] font-bold text-ink-500 hover:border-marker-500 hover:text-ink-900 dark:border-ink-700 dark:text-ink-400 dark:hover:text-ink-100"
				title="About ManualCode & User Guide"
				aria-label="About ManualCode and user guide"
				onclick={onabout}
			>
				?
			</button>
		{/if}
	</div>
</header>
