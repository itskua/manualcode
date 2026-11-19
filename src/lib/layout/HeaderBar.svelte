<script lang="ts">
	let {
		name,
		saveState = 'saved',
		sidebarCollapsed = false,
		ontogglesidebar,
		onnamechange,
		onprojects,
		onsave,
		ondownload,
		onabout
	}: {
		name: string;
		saveState?: 'saved' | 'saving';
		sidebarCollapsed?: boolean;
		ontogglesidebar?: () => void;
		onnamechange: (name: string) => void;
		onprojects?: () => void;
		onsave?: () => void;
		ondownload?: () => void;
		onabout?: () => void;
	} = $props();
</script>

<header
	class="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-paper-200 bg-paper-50 px-2.5 sm:px-3.5 dark:border-ink-800 dark:bg-ink-900"
>
	<div class="flex shrink-0 items-center gap-2 select-none">
		{#if ontogglesidebar}
			<button
				type="button"
				class="hidden h-7 w-7 items-center justify-center rounded-md text-ink-500 transition-colors hover:bg-paper-200/70 hover:text-ink-900 md:flex dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100 {sidebarCollapsed
					? 'bg-paper-200/70 text-ink-900 dark:bg-ink-800 dark:text-ink-100'
					: ''}"
				title={sidebarCollapsed ? 'Show file tree (Ctrl/Cmd+B)' : 'Hide file tree (Ctrl/Cmd+B)'}
				aria-label={sidebarCollapsed ? 'Show file tree' : 'Hide file tree'}
				aria-pressed={!sidebarCollapsed}
				onclick={ontogglesidebar}
			>
				<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18" /></svg>
			</button>
		{/if}
		<div class="flex items-center gap-1.5">
			<span class="text-[13px] font-semibold tracking-tight text-ink-900 sm:text-[14px] dark:text-ink-100">
				Manual<span class="text-marker-600 dark:text-marker-400">Code</span>
			</span>
		</div>
	</div>

	<div class="mx-1 flex min-w-0 flex-1 justify-center sm:mx-3">
		<input
			aria-label="Project name"
			value={name}
			onchange={(e) => onnamechange((e.currentTarget as HTMLInputElement).value)}
			onkeydown={(e) => {
				if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
			}}
			class="w-full max-w-[160px] truncate rounded-md border border-transparent bg-transparent px-2.5 py-1 text-center text-[16px] font-medium text-ink-800 transition-colors outline-none hover:bg-paper-100 focus:border-paper-300 focus:bg-paper-100 sm:max-w-[260px] sm:text-[13px] dark:text-ink-200 dark:hover:bg-ink-850 dark:focus:border-ink-700 dark:focus:bg-ink-850"
		/>
	</div>

	<div class="flex shrink-0 items-center gap-1.5">
		<span
			class="hidden items-center gap-1.5 px-1.5 text-[11px] font-medium sm:inline-flex {saveState ===
			'saving'
				? 'text-marker-600 dark:text-marker-400'
				: 'text-ink-400 dark:text-ink-500'}"
			title={saveState === 'saving' ? 'Autosaving changes locally…' : 'All changes saved in IndexedDB'}
		>
			<span
				class="inline-block h-1.5 w-1.5 rounded-full {saveState === 'saving'
					? 'bg-marker-500'
					: 'bg-signal-green'}"
			></span>
			<span class="hidden lg:inline">{saveState === 'saving' ? 'Saving' : 'Saved'}</span>
		</span>

		{#if onprojects}
			<button
				type="button"
				class="flex h-7 items-center gap-1.5 rounded-md px-2 text-[12px] font-medium text-ink-600 transition-colors hover:bg-paper-200/70 hover:text-ink-900 sm:px-2.5 dark:text-ink-300 dark:hover:bg-ink-800 dark:hover:text-ink-100"
				title="Switch or create project from template"
				aria-label="Projects and templates"
				onclick={onprojects}
			>
				<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0 sm:hidden"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></svg>
				<span class="hidden sm:inline">Projects</span>
			</button>
		{/if}
		{#if ondownload}
			<button
				type="button"
				class="flex h-7 items-center justify-center gap-1.5 rounded-md px-2 text-[12px] font-medium text-ink-600 transition-colors hover:bg-paper-200/70 hover:text-ink-900 sm:px-2.5 dark:text-ink-300 dark:hover:bg-ink-800 dark:hover:text-ink-100"
				title="Download project as .zip"
				aria-label="Download project as zip"
				onclick={ondownload}
			>
				<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
				<span class="hidden sm:inline">Export</span>
			</button>
		{/if}
		{#if onsave}
			<button
				type="button"
				class="flex h-7 items-center rounded-md bg-ink-900 px-3 text-[12px] font-medium text-paper-50 transition-colors hover:bg-ink-800 dark:bg-marker-500 dark:text-ink-950 dark:hover:bg-marker-400"
				title="Save now (Ctrl/Cmd+S)"
				onclick={onsave}
			>
				Save
			</button>
		{/if}
		{#if onabout}
			<button
				type="button"
				class="flex h-7 w-7 items-center justify-center rounded-md text-[12px] font-medium text-ink-400 transition-colors hover:bg-paper-200/70 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
				title="About ManualCode & User Guide"
				aria-label="About ManualCode and user guide"
				onclick={onabout}
			>
				?
			</button>
		{/if}
	</div>
</header>
