<script lang="ts">
	import { onMount } from 'svelte';
	import { listLanguages } from '$lib/languages/registry';
	import { PROJECT_TEMPLATES } from '$lib/project/templates';

	const languageCount = listLanguages().length;
	const templateCount = PROJECT_TEMPLATES.length;

	type GuideTab = 'overview' | 'runtimes' | 'shortcuts';

	const TABS: readonly { id: GuideTab; label: string }[] = [
		{ id: 'overview', label: 'Overview' },
		{ id: 'runtimes', label: 'Runtimes' },
		{ id: 'shortcuts', label: 'Shortcuts' }
	];

	const HIGHLIGHTS = [
		{
			title: 'Local-first & private',
			detail: 'Everything runs in your browser sandbox and persists in IndexedDB. No account, no server, offline-ready.'
		},
		{
			title: 'Multi-file & npm packages',
			detail: 'Use relative ES imports across files and declare npm packages in package.json for instant esm.sh resolution.'
		},
		{
			title: 'Sandboxed preview & console',
			detail: 'Live iframe preview with Desktop, Tablet, and Mobile presets, console stream, inline diagnostics, and hung-script reset.'
		},
		{
			title: 'Projects, templates & sharing',
			detail: `Switch between local projects, start from ${templateCount} templates, import or export .zip archives, or share via URL.`
		}
	] as const;

	const RUNTIMES = [
		{
			group: 'Web & Preprocessors',
			items: ['HTML5', 'CSS', 'SCSS / Sass', 'Less', 'Pug', 'SVG']
		},
		{
			group: 'Scripts & Frameworks',
			items: ['JavaScript', 'TypeScript', 'JSX / TSX', 'React', 'Svelte 5', 'Vue 3', 'Three.js']
		},
		{
			group: 'WASM, Data & Docs',
			items: ['Python 3 (Pyodide)', 'Lua 5.3 (Fengari)', 'SQLite SQL', 'Markdown + KaTeX']
		}
	] as const;

	const SHORTCUTS = [
		{ action: 'Command palette', keys: ['⌘', 'K'] },
		{ action: 'Search across files', keys: ['⌘', '⇧', 'F'] },
		{ action: 'Run preview / SQL', keys: ['⌘', '↵'] },
		{ action: 'Save project locally', keys: ['⌘', 'S'] },
		{ action: 'Close dialog', keys: ['Esc'] }
	] as const;

	let {
		open = false,
		onclose
	}: {
		open: boolean;
		onclose: () => void;
	} = $props();

	let activeTab = $state<GuideTab>('overview');
	let dontShowAgain = $state(false);

	onMount(() => {
		try {
			dontShowAgain = localStorage.getItem('mc-about-seen') === 'true';
		} catch {
			/* private mode */
		}
	});

	function handleClose() {
		try {
			if (dontShowAgain) {
				localStorage.setItem('mc-about-seen', 'true');
			} else {
				localStorage.removeItem('mc-about-seen');
			}
		} catch {
			/* private mode */
		}
		activeTab = 'overview';
		onclose();
	}

	function onKeydown(e: KeyboardEvent) {
		if (!open) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			handleClose();
		}
	}
</script>

<svelte:window onkeydown={onKeydown} />

{#if open}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/55 p-3 backdrop-blur-sm select-none sm:p-6"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) handleClose();
		}}
	>
		<div
			class="flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-paper-200 bg-paper-50 shadow-2xl ring-1 ring-black/5 select-text dark:border-ink-800 dark:bg-ink-900 dark:ring-white/5"
			role="dialog"
			aria-modal="true"
			aria-labelledby="about-modal-title"
		>
			<!-- Header -->
			<div
				class="flex h-13 shrink-0 items-center justify-between border-b border-paper-200 bg-paper-50 px-5 dark:border-ink-800 dark:bg-ink-900"
			>
				<div class="flex items-center gap-2.5">
					<h2
						id="about-modal-title"
						class="text-[14px] font-semibold tracking-tight text-ink-900 dark:text-ink-100"
					>
						Manual<span class="text-marker-600 dark:text-marker-400">Code</span>
					</h2>
					<span class="rounded-full bg-paper-200/80 px-2 py-0.5 text-[10px] font-medium text-ink-500 dark:bg-ink-800 dark:text-ink-400">
						Guide
					</span>
				</div>
				<button
					type="button"
					class="flex h-7 w-7 items-center justify-center rounded-md text-ink-400 transition-colors hover:bg-paper-200/70 hover:text-ink-900 dark:hover:bg-ink-800 dark:hover:text-ink-100"
					aria-label="Close user guide"
					onclick={handleClose}
				>
					✕
				</button>
			</div>

			<!-- Hero + Tabs -->
			<div class="shrink-0 border-b border-paper-200 bg-paper-50 px-5 pt-4 pb-3 dark:border-ink-800 dark:bg-ink-900">
				<p class="text-[13px] leading-relaxed text-ink-600 dark:text-ink-300">
					A local-first, in-browser code workbench with instant preview, zero setup, and complete privacy.
				</p>

				<div class="mt-3 flex flex-wrap items-center justify-between gap-2">
					<div
						class="inline-flex rounded-lg border border-paper-200 bg-paper-100/70 p-0.5 dark:border-ink-800 dark:bg-ink-950/60"
						role="tablist"
						aria-label="User guide sections"
					>
						{#each TABS as tab (tab.id)}
							{@const active = activeTab === tab.id}
							<button
								type="button"
								role="tab"
								aria-selected={active}
								class="rounded-md px-3 py-1 text-[11px] font-medium transition-colors {active
									? 'bg-paper-50 text-ink-900 shadow-xs dark:bg-ink-800 dark:text-ink-100'
									: 'text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100'}"
								onclick={() => (activeTab = tab.id)}
							>
								{tab.label}
							</button>
						{/each}
					</div>

					<div class="flex items-center gap-2 font-mono text-[10px] text-ink-400 dark:text-ink-500">
						<span>{languageCount} langs</span>
						<span aria-hidden="true">·</span>
						<span>{templateCount} templates</span>
					</div>
				</div>
			</div>

			<!-- Scrollable body -->
			<div class="min-h-0 flex-1 overflow-y-auto p-5">
				{#if activeTab === 'overview'}
					<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
						{#each HIGHLIGHTS as item (item.title)}
							<div
								class="rounded-lg border border-paper-200 bg-paper-100/45 p-3.5 dark:border-ink-800 dark:bg-ink-850/45"
							>
								<div class="text-[12px] font-semibold text-ink-900 dark:text-ink-100">
									{item.title}
								</div>
								<p class="mt-1 text-[11px] leading-relaxed text-ink-500 dark:text-ink-400">
									{item.detail}
								</p>
							</div>
						{/each}
					</div>
				{:else if activeTab === 'runtimes'}
					<div class="space-y-3">
						{#each RUNTIMES as section (section.group)}
							<div
								class="rounded-lg border border-paper-200 bg-paper-100/45 p-3.5 dark:border-ink-800 dark:bg-ink-850/45"
							>
								<div class="text-[11px] font-semibold text-ink-700 dark:text-ink-200">
									{section.group}
								</div>
								<div class="mt-2 flex flex-wrap gap-1.5">
									{#each section.items as item (item)}
										<span
											class="rounded-md border border-paper-200 bg-paper-50 px-2 py-0.5 font-mono text-[11px] text-ink-700 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-200"
										>
											{item}
										</span>
									{/each}
								</div>
							</div>
						{/each}

						<p class="px-0.5 text-[11px] leading-relaxed text-ink-500 dark:text-ink-400">
							Plus CodeMirror 6 syntax highlighting, split editing, and code formatting across <strong class="font-medium text-ink-700 dark:text-ink-200">{languageCount} languages</strong> including Rust, Go, C/C++, C#, Java, Kotlin, Swift, Ruby, PHP, Shell, Docker, and LaTeX.
						</p>
					</div>
				{:else}
					<div
						class="divide-y divide-paper-200 overflow-hidden rounded-lg border border-paper-200 dark:divide-ink-800 dark:border-ink-800"
					>
						{#each SHORTCUTS as item (item.action)}
							<div
								class="flex items-center justify-between bg-paper-50 px-3.5 py-2.5 dark:bg-ink-900/60"
							>
								<span class="text-[12px] text-ink-700 dark:text-ink-200">
									{item.action}
								</span>
								<div class="flex items-center gap-1">
									{#each item.keys as key (key)}
										<kbd
											class="inline-flex min-w-6 items-center justify-center rounded-md border border-paper-200 bg-paper-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-ink-700 dark:border-ink-700 dark:bg-ink-850 dark:text-ink-200"
										>
											{key}
										</kbd>
									{/each}
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</div>

			<!-- Footer -->
			<div
				class="flex h-13 shrink-0 items-center justify-between border-t border-paper-200 bg-paper-50 px-5 dark:border-ink-800 dark:bg-ink-900"
			>
				<label
					class="flex cursor-pointer items-center gap-2 text-[11px] text-ink-500 transition-colors hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100"
				>
					<input
						type="checkbox"
						bind:checked={dontShowAgain}
						class="h-3.5 w-3.5 rounded accent-marker-500"
					/>
					<span>Don’t show on launch</span>
				</label>
				<button
					type="button"
					class="rounded-md bg-ink-900 px-3.5 py-1.5 text-[12px] font-medium text-paper-50 transition-colors hover:bg-ink-800 dark:bg-marker-500 dark:text-ink-950 dark:hover:bg-marker-400"
					onclick={handleClose}
				>
					Start Coding
				</button>
			</div>
		</div>
	</div>
{/if}
