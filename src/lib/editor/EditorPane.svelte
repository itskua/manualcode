<script lang="ts">
	import type { ProjectFile, ThemeName } from '$lib/types';
	import { isMarkdownPath, isSqlPath } from '$lib/languages/registry';
	import { PROJECT_TEMPLATES } from '$lib/project/templates';
	import type { EditorSession } from '$lib/workbench/editor-session.svelte';
	import Editor from '$lib/editor/Editor.svelte';
	import MarkdownView from '$lib/preview/MarkdownView.svelte';
	import FileIcon from '$lib/icons/FileIcon.svelte';

	let {
		allFiles,
		openFiles,
		activeFile,
		activeId,
		theme,
		session,
		mdPreview,
		sqlRunning,
		revealTarget = null,
		isMobile = false,
		onselecttab,
		onclosetab,
		onchangecontent,
		onchangefilecontent,
		onformaterror,
		onmdpreviewchange,
		onrunsql,
		onopenfiles,
		onnewfile,
		onopenprojects,
		onopensearch,
		onopenpalette
	}: {
		allFiles: ProjectFile[];
		openFiles: ProjectFile[];
		activeFile: ProjectFile | null;
		activeId: string;
		theme: ThemeName;
		session?: EditorSession;
		mdPreview: boolean;
		sqlRunning: boolean;
		revealTarget?: { fileId: string; line: number; col: number; token: number } | null;
		isMobile?: boolean;
		onselecttab: (id: string) => void;
		onclosetab: (id: string) => void;
		onchangecontent: (content: string) => void;
		onchangefilecontent?: (fileId: string, content: string) => void;
		onformaterror?: (message: string) => void;
		onmdpreviewchange: (preview: boolean) => void;
		onrunsql: () => void;
		onopenfiles?: () => void;
		onnewfile?: () => void;
		onopenprojects?: () => void;
		onopensearch?: () => void;
		onopenpalette?: () => void;
	} = $props();

	let splitOpen = $state(false);
	let secondaryId = $state('');

	const activeIsMarkdown = $derived(!!activeFile && isMarkdownPath(activeFile.path));
	const activeIsSql = $derived(!!activeFile && isSqlPath(activeFile.path));
	const secondaryFile = $derived(
		allFiles.find((f) => f.id === secondaryId) ??
			allFiles.find((f) => f.id !== activeId) ??
			allFiles[0] ??
			null
	);

	function toggleSplit() {
		if (!splitOpen && (!secondaryId || !allFiles.some((f) => f.id === secondaryId))) {
			const other = allFiles.find((f) => f.id !== activeId) ?? allFiles[0];
			secondaryId = other?.id ?? '';
		}
		splitOpen = !splitOpen;
	}
</script>

<div class="flex h-full min-h-0 flex-col bg-paper-50 dark:bg-ink-950">
	<div
		class="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-paper-200 bg-paper-100/80 px-1.5 dark:border-ink-800 dark:bg-ink-900/80 {isMobile
			? 'py-1'
			: 'h-9'}"
	>
		{#each openFiles as f (f.id)}
			<span
				class="group flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 font-mono text-[11px] transition-colors {f.id ===
				activeId
					? 'bg-paper-50 font-medium text-ink-900 shadow-xs ring-1 ring-paper-200 dark:bg-ink-850 dark:text-ink-100 dark:ring-ink-700'
					: 'text-ink-500 hover:bg-paper-200/60 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-800/70 dark:hover:text-ink-100'}"
				role="button"
				tabindex="0"
				title={isMobile ? f.path : `${f.path} — click to switch, middle-click to close`}
				onclick={() => onselecttab(f.id)}
				onkeydown={(e) => e.key === 'Enter' && onselecttab(f.id)}
				onauxclick={(e) => {
					if (e.button === 1) onclosetab(f.id);
				}}
			>
				<FileIcon path={f.path} size={12} class="shrink-0" />
				<span class="truncate">{f.path}</span>
				<button
					type="button"
					aria-label="Close {f.path}"
					class="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[11px] leading-none text-ink-400 transition-colors hover:bg-paper-200 hover:text-ink-900 sm:h-4 sm:w-4 dark:hover:bg-ink-700 dark:hover:text-ink-100"
					onclick={(e) => {
						e.stopPropagation();
						onclosetab(f.id);
					}}
				>
					✕
				</button>
			</span>
		{/each}

		<div class="ml-auto flex shrink-0 items-center gap-1.5 pl-2">
			{#if activeIsMarkdown}
				<div class="flex shrink-0 items-center rounded-md bg-paper-200/70 p-0.5 dark:bg-ink-800">
					<button
						type="button"
						class="rounded px-2 py-0.5 text-[11px] font-medium transition-colors {mdPreview
							? 'text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100'
							: 'bg-paper-50 text-ink-900 shadow-xs dark:bg-ink-900 dark:text-ink-100'}"
						onclick={() => onmdpreviewchange(false)}
					>
						Write
					</button>
					<button
						type="button"
						class="rounded px-2 py-0.5 text-[11px] font-medium transition-colors {mdPreview
							? 'bg-paper-50 text-ink-900 shadow-xs dark:bg-ink-900 dark:text-ink-100'
							: 'text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100'}"
						onclick={() => onmdpreviewchange(true)}
					>
						Preview
					</button>
				</div>
			{/if}

			{#if activeIsSql}
				<button
					type="button"
					class="flex items-center gap-1 rounded-md bg-marker-500 px-2.5 py-1 text-[11px] font-semibold text-ink-950 transition-colors hover:bg-marker-400 disabled:opacity-50"
					title="Execute SQL (Ctrl+Enter / Cmd+Enter)"
					onclick={onrunsql}
					disabled={sqlRunning}
				>
					<span>▶ Run</span>
					<span class="hidden text-[10px] font-normal opacity-80 sm:inline">(⌘↵)</span>
				</button>
			{/if}

			{#if !isMobile && allFiles.length > 1}
				<button
					type="button"
					class="hidden items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors lg:flex {splitOpen
						? 'bg-paper-200/90 text-ink-900 dark:bg-ink-800 dark:text-ink-100'
						: 'text-ink-500 hover:bg-paper-200/60 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100'}"
					title={splitOpen ? 'Close split editor' : 'Split editor side-by-side'}
					aria-pressed={splitOpen}
					onclick={toggleSplit}
				>
					<span>◫</span>
					<span>Split</span>
				</button>
			{/if}
		</div>
	</div>

	<div class="flex min-h-0 flex-1">
		<div class="min-h-0 min-w-0 flex-1">
			{#if activeFile}
				<div class="h-full min-h-0" class:hidden={mdPreview && activeIsMarkdown}>
					<Editor
						file={activeFile}
						{theme}
						{session}
						{revealTarget}
						onchange={onchangecontent}
						{onformaterror}
					/>
				</div>
				{#if mdPreview && activeIsMarkdown}
					<MarkdownView content={activeFile.content} {theme} />
				{/if}
			{:else if isMobile && onopenfiles}
				<div class="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-[12px] text-ink-400">
					<span>No file open — pick one from the file tree.</span>
					<button
						type="button"
						class="border border-marker-500 bg-marker-500/10 px-3 py-1 text-[11px] font-semibold text-ink-900 dark:text-marker-300"
						onclick={onopenfiles}
					>
						Open Files
					</button>
				</div>
			{:else}
				<div class="flex h-full items-center justify-center p-6">
					<div class="w-full max-w-xs rounded-xl border border-paper-200 bg-paper-50 p-5 shadow-sm dark:border-ink-800 dark:bg-ink-900/70">
						<div class="text-[13px] font-semibold text-ink-900 dark:text-ink-100">
							No file open
						</div>
						<p class="mt-1 text-[12px] text-ink-500 dark:text-ink-400">
							Pick a file from the sidebar or start a quick action.
						</p>
						<div class="mt-4 flex flex-col gap-1.5 text-[12px]">
							{#if onnewfile}
								<button
									type="button"
									class="flex items-center justify-between rounded-lg border border-paper-200 bg-paper-100/60 px-3 py-2 text-left text-ink-800 transition-colors hover:border-paper-300 hover:bg-paper-100 dark:border-ink-800 dark:bg-ink-850/70 dark:text-ink-100 dark:hover:border-ink-700 dark:hover:bg-ink-850"
									onclick={onnewfile}
								>
									<span>New file</span>
									<span class="font-mono text-[11px] text-ink-400">+</span>
								</button>
							{/if}
							{#if onopenprojects}
								<button
									type="button"
									class="flex items-center justify-between rounded-lg border border-paper-200 bg-paper-100/60 px-3 py-2 text-left text-ink-800 transition-colors hover:border-paper-300 hover:bg-paper-100 dark:border-ink-800 dark:bg-ink-850/70 dark:text-ink-100 dark:hover:border-ink-700 dark:hover:bg-ink-850"
									onclick={onopenprojects}
								>
									<span>Projects &amp; templates</span>
									<span class="font-mono text-[11px] text-ink-400">{PROJECT_TEMPLATES.length}</span>
								</button>
							{/if}
							{#if onopensearch}
								<button
									type="button"
									class="flex items-center justify-between rounded-lg border border-paper-200 bg-paper-100/60 px-3 py-2 text-left text-ink-800 transition-colors hover:border-paper-300 hover:bg-paper-100 dark:border-ink-800 dark:bg-ink-850/70 dark:text-ink-100 dark:hover:border-ink-700 dark:hover:bg-ink-850"
									onclick={onopensearch}
								>
									<span>Search in files</span>
									<kbd class="font-mono text-[10px] text-ink-400">⌘⇧F</kbd>
								</button>
							{/if}
							{#if onopenpalette}
								<button
									type="button"
									class="flex items-center justify-between rounded-lg border border-paper-200 bg-paper-100/60 px-3 py-2 text-left text-ink-800 transition-colors hover:border-paper-300 hover:bg-paper-100 dark:border-ink-800 dark:bg-ink-850/70 dark:text-ink-100 dark:hover:border-ink-700 dark:hover:bg-ink-850"
									onclick={onopenpalette}
								>
									<span>Command palette</span>
									<kbd class="font-mono text-[10px] text-ink-400">⌘K</kbd>
								</button>
							{/if}
						</div>
					</div>
				</div>
			{/if}
		</div>

		{#if !isMobile && splitOpen && secondaryFile}
			<div class="hidden min-h-0 min-w-0 flex-1 flex-col border-l border-paper-200 lg:flex dark:border-ink-800">
				<div
					class="flex h-7 shrink-0 items-center justify-between gap-2 border-b border-paper-200 bg-paper-100/80 px-2 dark:border-ink-800 dark:bg-ink-900/80"
				>
					<div class="flex min-w-0 items-center gap-1.5">
						<FileIcon path={secondaryFile.path} size={12} class="shrink-0" />
						<select
							aria-label="Secondary split file"
							value={secondaryFile.id}
							onchange={(e) => (secondaryId = (e.currentTarget as HTMLSelectElement).value)}
							class="min-w-0 truncate bg-transparent font-mono text-[11px] text-ink-700 outline-none dark:text-ink-200"
						>
							{#each allFiles as f (f.id)}
								<option value={f.id} class="bg-paper-50 text-ink-900 dark:bg-ink-900 dark:text-ink-100">
									{f.path}
								</option>
							{/each}
						</select>
					</div>
					<button
						type="button"
						class="px-1 text-[11px] text-ink-400 hover:text-signal-red"
						aria-label="Close split editor"
						onclick={() => (splitOpen = false)}
					>
						✕
					</button>
				</div>
				<div class="min-h-0 flex-1">
					<Editor
						file={secondaryFile}
						{theme}
						{session}
						shareStateCache={false}
						onchange={(content) => onchangefilecontent?.(secondaryFile.id, content)}
						{onformaterror}
					/>
				</div>
			</div>
		{/if}
	</div>
</div>
