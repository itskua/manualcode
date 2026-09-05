<script lang="ts">
	let {
		name,
		onnamechange,
		onpalette,
		onsave,
		ondownload
	}: {
		name: string;
		onnamechange: (name: string) => void;
		onpalette: () => void;
		onsave?: () => void;
		ondownload?: () => void;
	} = $props();
</script>

<header
	class="flex h-11 shrink-0 items-center gap-3 border-b border-paper-200 bg-paper-100 px-3 dark:border-ink-800 dark:bg-ink-900"
>
	<div class="flex items-baseline gap-1 select-none">
		<span class="text-[15px] font-bold tracking-tight text-ink-900 dark:text-ink-100">MANUAL</span>
		<span class="bg-marker-500 px-1 text-[15px] font-bold tracking-tight text-ink-950">CODE</span>
		<span class="ml-2 hidden text-[10px] uppercase tracking-[0.2em] text-ink-400 sm:inline dark:text-ink-500">
			MK-01 · workbench
		</span>
	</div>

	<div class="mx-auto flex min-w-0 items-center">
		<input
			aria-label="Project name"
			value={name}
			onchange={(e) => onnamechange((e.currentTarget as HTMLInputElement).value)}
			onkeydown={(e) => {
				if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
			}}
			class="w-40 truncate border-b border-transparent bg-transparent px-1 py-0.5 text-center font-mono text-[13px] text-ink-700 outline-none hover:border-paper-300 focus:border-marker-500 sm:w-64 dark:text-ink-200 dark:hover:border-ink-700"
		/>
	</div>

	<div class="flex items-center gap-1.5">
		<button
			type="button"
			class="flex w-40 items-center gap-2 border border-paper-300 px-2 py-1 text-[11px] text-ink-500 hover:border-marker-500 hover:text-ink-900 sm:w-64 dark:border-ink-700 dark:text-ink-400 dark:hover:text-ink-100"
			onclick={onpalette}
			title="Search & commands (Ctrl/Cmd+K)"
		>
			<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.3-4.3" /></svg>
			<span class="flex-1 truncate text-left opacity-70">Search files, commands…</span>
			<span class="shrink-0 font-mono text-[10px] opacity-70">⌘K</span>
		</button>
		{#if onsave}
			<button
				type="button"
				class="bg-marker-500 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-ink-950 hover:bg-marker-400"
				title="Save now (Ctrl/Cmd+S)"
				onclick={onsave}
			>
				Save
			</button>
		{/if}
		{#if ondownload}
			<button
				type="button"
				class="border border-paper-300 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink-500 hover:border-marker-500 hover:text-ink-900 dark:border-ink-700 dark:text-ink-400 dark:hover:text-ink-100"
				title="Download project as .zip"
				onclick={ondownload}
			>
				Download
			</button>
		{/if}
	</div>
</header>
