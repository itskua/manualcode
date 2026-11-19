<script lang="ts">
	import type { ProjectSummary } from '$lib/project/local-project';
	import {
		PROJECT_TEMPLATES,
		TEMPLATE_CATEGORIES,
		type TemplateCategory,
		type TemplateId
	} from '$lib/project/templates';

	type FilterOption = 'All' | 'Live' | TemplateCategory;
	const FILTER_OPTIONS: readonly FilterOption[] = ['All', 'Live', ...TEMPLATE_CATEGORIES];

	let {
		open = false,
		projects,
		activeProjectId,
		onselect,
		oncreate,
		onduplicate,
		onshare,
		onimportzip,
		ondelete,
		onclose
	}: {
		open: boolean;
		projects: ProjectSummary[];
		activeProjectId: string;
		onselect: (id: string) => void;
		oncreate: (templateId: TemplateId) => void;
		onduplicate: () => void;
		onshare: () => void;
		onimportzip: (file: File) => void;
		ondelete: (id: string) => void;
		onclose: () => void;
	} = $props();

	let zipInput = $state<HTMLInputElement | null>(null);
	let templateQuery = $state('');
	let selectedFilter = $state<FilterOption>('All');

	const filteredTemplates = $derived.by(() => {
		const q = templateQuery.trim().toLowerCase();
		return PROJECT_TEMPLATES.filter((tpl) => {
			if (selectedFilter === 'Live' && !tpl.runnable) return false;
			if (selectedFilter !== 'All' && selectedFilter !== 'Live' && tpl.category !== selectedFilter) {
				return false;
			}
			if (!q) return true;
			return (
				tpl.name.toLowerCase().includes(q) ||
				tpl.badge.toLowerCase().includes(q) ||
				tpl.id.toLowerCase().includes(q) ||
				tpl.category.toLowerCase().includes(q) ||
				tpl.description.toLowerCase().includes(q)
			);
		});
	});

	function handleClose() {
		templateQuery = '';
		selectedFilter = 'All';
		onclose();
	}

	function handleCreate(id: TemplateId) {
		templateQuery = '';
		selectedFilter = 'All';
		oncreate(id);
	}

	function formatTime(ts: number): string {
		if (!ts) return '—';
		try {
			return new Date(ts).toLocaleString(undefined, {
				month: 'short',
				day: 'numeric',
				hour: '2-digit',
				minute: '2-digit'
			});
		} catch {
			return '—';
		}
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
			class="flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-paper-200 bg-paper-50 shadow-2xl ring-1 ring-black/5 select-text dark:border-ink-800 dark:bg-ink-900 dark:ring-white/5"
			role="dialog"
			aria-modal="true"
			aria-labelledby="projects-modal-title"
		>
			<div
				class="flex h-13 shrink-0 items-center justify-between border-b border-paper-200 bg-paper-50 px-5 dark:border-ink-800 dark:bg-ink-900"
			>
				<div class="flex items-baseline gap-2.5">
					<h2
						id="projects-modal-title"
						class="text-[14px] font-semibold tracking-tight text-ink-900 dark:text-ink-100"
					>
						Projects &amp; Templates
					</h2>
					<span class="text-[11px] text-ink-400 dark:text-ink-500">
						{projects.length} saved · {PROJECT_TEMPLATES.length} templates
					</span>
				</div>
				<button
					type="button"
					class="flex h-7 w-7 items-center justify-center rounded-md text-ink-400 transition-colors hover:bg-paper-200/70 hover:text-ink-900 dark:hover:bg-ink-800 dark:hover:text-ink-100"
					aria-label="Close projects dialog"
					onclick={handleClose}
				>
					✕
				</button>
			</div>

			<div class="min-h-0 flex-1 overflow-y-auto p-5">
				<section class="mb-6">
					<div class="mb-2.5 flex flex-wrap items-center justify-between gap-2">
						<h3 class="text-[11px] font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400">
							Saved projects
						</h3>
						<div class="flex items-center gap-1.5">
							<input
								bind:this={zipInput}
								type="file"
								accept=".zip,application/zip"
								class="hidden"
								onchange={(e) => {
									const input = e.currentTarget as HTMLInputElement;
									const file = input.files?.[0];
									input.value = '';
									if (file) onimportzip(file);
								}}
							/>
							<button
								type="button"
								class="rounded-md border border-paper-200 bg-paper-100/70 px-2.5 py-1 text-[11px] font-medium text-ink-700 transition-colors hover:border-paper-300 hover:bg-paper-100 dark:border-ink-700 dark:bg-ink-850 dark:text-ink-200 dark:hover:bg-ink-800"
								onclick={onshare}
							>
								Share link
							</button>
							<button
								type="button"
								class="rounded-md border border-paper-200 bg-paper-100/70 px-2.5 py-1 text-[11px] font-medium text-ink-700 transition-colors hover:border-paper-300 hover:bg-paper-100 dark:border-ink-700 dark:bg-ink-850 dark:text-ink-200 dark:hover:bg-ink-800"
								onclick={() => zipInput?.click()}
							>
								Import .zip
							</button>
							<button
								type="button"
								class="rounded-md border border-paper-200 bg-paper-100/70 px-2.5 py-1 text-[11px] font-medium text-ink-700 transition-colors hover:border-paper-300 hover:bg-paper-100 dark:border-ink-700 dark:bg-ink-850 dark:text-ink-200 dark:hover:bg-ink-800"
								onclick={onduplicate}
							>
								Duplicate
							</button>
						</div>
					</div>

					<div class="divide-y divide-paper-200 overflow-hidden rounded-lg border border-paper-200 dark:divide-ink-800 dark:border-ink-800">
						{#each projects as proj (proj.id)}
							{@const isActive = proj.id === activeProjectId}
							<div
								class="flex items-center justify-between gap-2 px-3.5 py-2.5 transition-colors {isActive
									? 'bg-paper-100 dark:bg-ink-850/90'
									: 'bg-paper-50 hover:bg-paper-100/70 dark:bg-ink-900 dark:hover:bg-ink-850/50'}"
							>
								<button
									type="button"
									class="flex min-w-0 flex-1 items-center gap-2.5 text-left"
									onclick={() => onselect(proj.id)}
								>
									<span
										class="inline-block h-2 w-2 shrink-0 rounded-full {isActive
											? 'bg-marker-500'
											: 'bg-paper-300 dark:bg-ink-700'}"
									></span>
									<span class="truncate text-[13px] font-medium text-ink-900 dark:text-ink-100">
										{proj.name}
									</span>
									{#if isActive}
										<span class="shrink-0 rounded-full bg-marker-500/15 px-2 py-0.5 text-[10px] font-semibold text-marker-700 dark:text-marker-300">
											Active
										</span>
									{/if}
								</button>
								<div class="flex shrink-0 items-center gap-2.5 font-mono text-[11px] text-ink-400 dark:text-ink-500">
									<span>{proj.fileCount} {proj.fileCount === 1 ? 'file' : 'files'}</span>
									<span class="hidden sm:inline">{formatTime(proj.savedAt)}</span>
									{#if projects.length > 1}
										<button
											type="button"
											class="flex h-6 w-6 items-center justify-center rounded-md text-[12px] text-ink-400 transition-colors hover:bg-signal-red/15 hover:text-signal-red"
											title="Delete project"
											aria-label="Delete project {proj.name}"
											onclick={() => ondelete(proj.id)}
										>
											✕
										</button>
									{/if}
								</div>
							</div>
						{/each}
					</div>
				</section>

				<section class="border-t border-paper-200 pt-5 dark:border-ink-800">
					<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
						<div class="flex items-baseline gap-2">
							<h3 class="text-[11px] font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400">
								Start from template
							</h3>
							<span class="font-mono text-[10px] text-ink-400 dark:text-ink-500">
								{filteredTemplates.length}
							</span>
						</div>
						<input
							type="search"
							bind:value={templateQuery}
							placeholder="Filter languages..."
							aria-label="Filter language templates"
							class="h-7 w-full rounded-md border border-paper-200 bg-paper-100/70 px-2.5 text-[16px] text-ink-900 placeholder:text-ink-400 focus:border-marker-500 focus:outline-none sm:w-52 sm:text-[12px] dark:border-ink-700 dark:bg-ink-850 dark:text-ink-100 dark:placeholder:text-ink-500"
						/>
					</div>

					<div class="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Template categories">
						{#each FILTER_OPTIONS as opt (opt)}
							{@const active = selectedFilter === opt}
							<button
								type="button"
								role="tab"
								aria-selected={active}
								class="rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors {active
									? 'bg-ink-900 text-paper-50 dark:bg-ink-100 dark:text-ink-950'
									: 'border border-paper-200 bg-paper-100/60 text-ink-600 hover:border-paper-300 hover:text-ink-900 dark:border-ink-800 dark:bg-ink-850/60 dark:text-ink-300 dark:hover:border-ink-700 dark:hover:text-ink-100'}"
								onclick={() => (selectedFilter = opt)}
							>
								{#if opt === 'Live'}
									<span class="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-signal-green align-middle"></span>Live Preview
								{:else}
									{opt}
								{/if}
							</button>
						{/each}
					</div>

					{#if filteredTemplates.length === 0}
						<div class="rounded-lg border border-dashed border-paper-300 py-8 text-center text-[12px] text-ink-500 dark:border-ink-700 dark:text-ink-400">
							No templates match "{templateQuery}".
						</div>
					{:else}
						<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
							{#each filteredTemplates as tpl (tpl.id)}
								<button
									type="button"
									class="flex flex-col rounded-lg border border-paper-200 bg-paper-50 p-3 text-left transition-colors hover:border-marker-500/60 hover:bg-paper-100/80 dark:border-ink-800 dark:bg-ink-850/50 dark:hover:border-marker-500/50 dark:hover:bg-ink-850"
									onclick={() => handleCreate(tpl.id)}
								>
									<div class="flex items-center justify-between gap-2">
										<span class="truncate text-[13px] font-semibold text-ink-900 dark:text-ink-100">
											{tpl.name}
										</span>
										<div class="flex shrink-0 items-center gap-1.5">
											{#if tpl.runnable}
												<span
													class="inline-flex items-center gap-1 rounded-full bg-signal-green/12 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-signal-green"
													title="Executes live in browser preview"
												>
													<span class="h-1.5 w-1.5 rounded-full bg-signal-green"></span>
													Live
												</span>
											{/if}
											<span class="rounded-md bg-paper-200/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-600 dark:bg-ink-800 dark:text-ink-300">
												{tpl.badge}
											</span>
										</div>
									</div>
									<p class="mt-1 text-[11px] leading-relaxed text-ink-500 dark:text-ink-400">
										{tpl.description}
									</p>
								</button>
							{/each}
						</div>
					{/if}
				</section>
			</div>
		</div>
	</div>
{/if}
