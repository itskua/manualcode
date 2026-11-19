<script lang="ts">
	import { onMount } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import type { ProjectAsset, ProjectFile, ThemeName } from '$lib/types';
	import { sortFiles } from '$lib/project/local-project';
	import FileIcon from '$lib/icons/FileIcon.svelte';

	let {
		files,
		assets = [],
		activeId,
		theme,
		onselect,
		onadd,
		onrename,
		ondelete,
		onupload,
		ondeleteasset,
		onopenasset,
		ondeletefolder,
		onrenamefolder,
		ontheme
	}: {
		files: ProjectFile[];
		assets?: ProjectAsset[];
		activeId: string;
		theme: ThemeName;
		onselect: (id: string) => void;
		onadd: (path: string) => void;
		onrename: (id: string, path: string) => void;
		ondelete: (id: string) => void;
		onupload: (files: FileList) => void;
		ondeleteasset: (id: string) => void;
		onopenasset: (id: string) => void;
		ondeletefolder: (path: string) => void;
		onrenamefolder: (oldPath: string, newPath: string) => void;
		ontheme: () => void;
	} = $props();

	let adding = $state<null | 'file' | 'folder'>(null);
	let draft = $state('');
	let draftInput = $state<HTMLInputElement | null>(null);
	let renamingId = $state<string | null>(null);
	let renameDraft = $state('');
	let renameInput = $state<HTMLInputElement | null>(null);
	let renamingDir = $state<string | null>(null);
	let renameDirDraft = $state('');
	let renameDirInput = $state<HTMLInputElement | null>(null);
	let fileInput = $state<HTMLInputElement | null>(null);
	// NOTE: plain Set in $state is NOT deeply reactive in Svelte 5 (add/delete
	// never re-render) — SvelteSet is required for the collapse toggles to work.
	let collapsed = new SvelteSet<string>();

	const COLLAPSED_KEY = 'mc-folders-collapsed';
	/** Empty folders are materialized as `<dir>/.keep` (flat model underneath). */
	const KEEP = '.keep';

	onMount(() => {
		try {
			const raw = localStorage.getItem(COLLAPSED_KEY);
			if (raw) {
				for (const p of JSON.parse(raw) as string[]) collapsed.add(p);
			}
		} catch {
			/* ignore malformed state */
		}
	});

	// Client-only: $effect never runs during SSR, so localStorage is safe here.
	$effect(() => {
		try {
			localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...collapsed]));
		} catch {
			/* storage full or unavailable — collapse state is best-effort */
		}
	});

	interface TreeDir {
		name: string;
		path: string;
		dirs: TreeDir[];
		files: ProjectFile[];
		assets: ProjectAsset[];
	}

	function isKeep(path: string): boolean {
		return (path.split('/').pop() ?? '') === KEEP;
	}

	function baseName(path: string): string {
		return path.split('/').pop() ?? path;
	}

	function dirExists(prefix: string): boolean {
		return files.some((f) => f.path === prefix || f.path.startsWith(prefix + '/'));
	}

	/** Files and assets share one tree, grouped by path prefix. The model stays flat. */
	function buildTree(
		all: ProjectFile[],
		allAssets: ProjectAsset[]
	): { dirs: TreeDir[]; files: ProjectFile[]; assets: ProjectAsset[] } {
		const root: { dirs: TreeDir[]; files: ProjectFile[]; assets: ProjectAsset[] } = {
			dirs: [],
			files: [],
			assets: []
		};
		const dirMap = new Map<string, TreeDir>();
		for (const entry of [...all, ...allAssets]) {
			const parts = entry.path.split('/');
			let prefix = '';
			let level: { dirs: TreeDir[] } = root;
			for (let i = 0; i < parts.length - 1; i++) {
				prefix = prefix ? `${prefix}/${parts[i]}` : parts[i];
				let node = dirMap.get(prefix);
				if (!node) {
					node = { name: parts[i], path: prefix, dirs: [], files: [], assets: [] };
					dirMap.set(prefix, node);
					level.dirs.push(node);
				}
				level = node;
			}
		}
		for (const f of all) {
			if (isKeep(f.path)) continue; // placeholders sustain empty groups, never display
			const parts = f.path.split('/');
			if (parts.length === 1) root.files.push(f);
			else dirMap.get(parts.slice(0, -1).join('/'))?.files.push(f);
		}
		for (const a of allAssets) {
			const parts = a.path.split('/');
			if (parts.length === 1) root.assets.push(a);
			else dirMap.get(parts.slice(0, -1).join('/'))?.assets.push(a);
		}
		const sortLevel = (d: { dirs: TreeDir[]; files: ProjectFile[]; assets: ProjectAsset[] }) => {
			d.dirs.sort((a, b) => a.name.localeCompare(b.name));
			d.assets.sort((a, b) => a.path.localeCompare(b.path));
			for (const sub of d.dirs) {
				sortLevel(sub);
				sub.files = sortFiles(sub.files);
			}
		};
		sortLevel(root);
		root.files = sortFiles(root.files);
		return root;
	}

	const tree = $derived(buildTree(files, assets));

	function toggleDir(path: string) {
		if (collapsed.has(path)) collapsed.delete(path);
		else collapsed.add(path);
	}

	// --- drag & drop: moving a file is a rename to `dir/basename` ----------------
	let dragId = $state<string | null>(null);
	let dropTarget = $state<string | null>(null); // dir path, `file:<id>`, or `__root__`

	function dirname(path: string): string {
		const i = path.lastIndexOf('/');
		return i === -1 ? '' : path.slice(0, i);
	}

	function expandAncestors(dirPath: string) {
		if (!dirPath) return;
		let prefix = '';
		for (const seg of dirPath.split('/')) {
			prefix = prefix ? `${prefix}/${seg}` : seg;
			collapsed.delete(prefix);
		}
	}

	/** Drop the `.keep` that sustained a folder emptied by a move. */
	function pruneKeep(movedId: string, oldDir: string) {
		if (!oldDir) return;
		const remaining = files.some(
			(x) => x.id !== movedId && !isKeep(x.path) && dirname(x.path) === oldDir
		);
		if (!remaining) {
			const keep = files.find((x) => x.path === `${oldDir}/${KEEP}`);
			if (keep) ondelete(keep.id);
		}
	}

	function moveFile(id: string, dirPath: string) {
		const f = files.find((x) => x.id === id);
		if (!f) return;
		const next = dirPath ? `${dirPath}/${baseName(f.path)}` : baseName(f.path);
		if (next === f.path) return;
		const oldDir = dirname(f.path);
		expandAncestors(dirPath);
		onrename(id, next); // parent warns via console on collision
		pruneKeep(id, oldDir);
	}

	function dropOnDir(e: DragEvent, dirPath: string) {
		e.preventDefault();
		e.stopPropagation();
		dropTarget = null;
		const id = dragId ?? e.dataTransfer?.getData('text/plain') ?? null;
		dragId = null;
		if (!id) return;
		moveFile(id, dirPath);
	}

	function dropOnFile(e: DragEvent, target: ProjectFile) {
		e.preventDefault();
		e.stopPropagation();
		dropTarget = null;
		const id = dragId ?? e.dataTransfer?.getData('text/plain') ?? null;
		dragId = null;
		if (!id || id === target.id) return;
		moveFile(id, dirname(target.path));
	}

	function endDrag() {
		dragId = null;
		dropTarget = null;
	}

	function commitAddFile() {
		const path = draft;
		adding = null;
		draft = '';
		if (path.trim()) onadd(path);
	}

	function commitAddFolder() {
		const raw = draft.trim().replace(/^\/+|\/+$/g, '');
		adding = null;
		draft = '';
		if (!raw || raw.includes('\\')) return;
		if (raw.split('/').some((s) => !s || s === '.' || s === '..')) return;
		collapsed.delete(raw);
		if (dirExists(raw)) return; // already there — just revealed it
		onadd(`${raw}/${KEEP}`);
	}

	function deleteFolder(dir: TreeDir) {
		// Single funnel so the parent confirms once for the whole folder.
		ondeletefolder(dir.path);
	}

	function commitRename() {
		const id = renamingId;
		const path = renameDraft;
		renamingId = null;
		if (id && path.trim()) onrename(id, path);
	}

	function commitDirRename() {
		const oldPath = renamingDir;
		const path = renameDirDraft;
		renamingDir = null;
		if (oldPath && path.trim() && path.trim() !== oldPath) onrenamefolder(oldPath, path);
	}

	function formatSize(bytes: number): string {
		if (bytes < 1024) return `${bytes} B`;
		if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
		return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
	}

	$effect(() => {
		if (adding) draftInput?.focus();
		if (renamingId) renameInput?.focus();
		if (renamingDir) renameDirInput?.focus();
	});
</script>

<div class="flex h-full min-h-0 flex-col bg-paper-100/70 dark:bg-ink-900/60">
	<div
		class="flex h-9 shrink-0 items-center gap-1 border-b border-paper-200 px-3 dark:border-ink-800"
	>
		<span class="pane-label">Files</span>
		<div class="flex-1"></div>
		<button
			type="button"
			class="flex h-7 w-7 items-center justify-center rounded-md text-ink-500 transition-colors hover:bg-paper-200/80 hover:text-ink-900 sm:h-6 sm:w-6 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
			title="New file"
			aria-label="New file"
			onclick={() => {
				adding = 'file';
				draft = '';
			}}
		>
			<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M12 18v-6" /><path d="M9 15h6" /></svg>
		</button>
		<button
			type="button"
			class="flex h-7 w-7 items-center justify-center rounded-md text-ink-500 transition-colors hover:bg-paper-200/80 hover:text-ink-900 sm:h-6 sm:w-6 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
			title="New folder"
			aria-label="New folder"
			onclick={() => {
				adding = 'folder';
				draft = '';
			}}
		>
			<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /><path d="M12 11v6" /><path d="M9 14h6" /></svg>
		</button>
		<button
			type="button"
			class="flex h-7 w-7 items-center justify-center rounded-md text-ink-500 transition-colors hover:bg-paper-200/80 hover:text-ink-900 sm:h-6 sm:w-6 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
			title="Upload files (text opens in the editor, media stays as assets)"
			aria-label="Upload files"
			onclick={() => fileInput?.click()}
		>
			<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M17 8l-5-5-5 5" /><path d="M12 3v12" /></svg>
		</button>
		<input
			bind:this={fileInput}
			type="file"
			multiple
			class="hidden"
			onchange={(e) => {
				const list = (e.currentTarget as HTMLInputElement).files;
				if (list && list.length > 0) onupload(list);
				(e.currentTarget as HTMLInputElement).value = '';
			}}
		/>
	</div>

	<div
		role="region"
		aria-label="Files and folders"
		class="min-h-0 flex-1 overflow-y-auto py-1 {dropTarget === '__root__'
			? 'outline outline-1 -outline-offset-1 outline-marker-500'
			: ''}"
		ondragover={(e) => {
			e.preventDefault();
			dropTarget = '__root__';
		}}
		ondrop={(e) => dropOnDir(e, '')}
	>
		{#snippet filenode(file: ProjectFile, depth: number)}
			{#if renamingId === file.id}
				<div style="padding-left: {8 + depth * 12}px" class="pr-2">
					<input
						bind:this={renameInput}
						bind:value={renameDraft}
						class="w-full border border-marker-500 bg-paper-50 px-2 py-1 font-mono text-[16px] sm:text-[12px] outline-none dark:bg-ink-850"
						onkeydown={(e) => {
							if (e.key === 'Enter') commitRename();
							if (e.key === 'Escape') renamingId = null;
						}}
						onblur={commitRename}
					/>
				</div>
			{:else}
				<div
					class="group mx-1.5 flex cursor-pointer items-center gap-2 rounded-md py-1.5 pr-1.5 font-mono text-[12px] transition-colors sm:py-1 {file.id ===
					activeId
						? 'bg-paper-200/80 font-medium text-ink-900 dark:bg-ink-800 dark:text-ink-100'
						: dropTarget === `file:${file.id}`
							? 'bg-marker-500/15 text-ink-900 dark:text-marker-300'
							: 'text-ink-600 hover:bg-paper-200/50 hover:text-ink-900 dark:text-ink-300 dark:hover:bg-ink-850 dark:hover:text-ink-100'} {dragId ===
					file.id
						? 'opacity-50'
						: ''}"
					style="padding-left: {8 + depth * 12}px"
					role="button"
					tabindex="0"
					title={file.path}
					draggable="true"
					ondragstart={(e) => {
						dragId = file.id;
						if (e.dataTransfer) {
							e.dataTransfer.setData('text/plain', file.id);
							e.dataTransfer.effectAllowed = 'move';
						}
					}}
					ondragend={endDrag}
					ondragover={(e) => {
						e.preventDefault();
						e.stopPropagation();
						dropTarget = `file:${file.id}`;
					}}
					ondrop={(e) => dropOnFile(e, file)}
					onclick={() => onselect(file.id)}
					onkeydown={(e) => e.key === 'Enter' && onselect(file.id)}
					ondblclick={() => {
						renamingId = file.id;
						renameDraft = file.path;
					}}
				>
					<FileIcon path={file.path} size={13} class="shrink-0" />
					<span class="flex-1 truncate">{baseName(file.path)}</span>
					<div class="mc-row-actions flex shrink-0 items-center gap-0.5">
						<button
							type="button"
							class="flex h-6 w-6 items-center justify-center rounded text-[11px] leading-none text-ink-400 transition-colors hover:bg-paper-300/60 hover:text-ink-900 sm:h-5 sm:w-5 dark:hover:bg-ink-700 dark:hover:text-ink-100"
							title="Rename file"
							aria-label="Rename {file.path}"
							onclick={(e) => {
								e.stopPropagation();
								renamingId = file.id;
								renameDraft = file.path;
							}}
						>
							✎
						</button>
						<button
							type="button"
							class="flex h-6 w-6 items-center justify-center rounded text-[11px] leading-none text-ink-400 transition-colors hover:bg-signal-red/15 hover:text-signal-red sm:h-5 sm:w-5"
							title="Delete file"
							aria-label="Delete {file.path}"
							onclick={(e) => {
								e.stopPropagation();
								ondelete(file.id);
							}}
						>
							✕
						</button>
					</div>
				</div>
			{/if}
		{/snippet}

		{#snippet assetnode(asset: ProjectAsset, depth: number)}
			<div
				class="group mx-1.5 flex cursor-pointer items-center gap-2 rounded-md py-1.5 pr-1.5 font-mono text-[12px] text-ink-600 transition-colors hover:bg-paper-200/50 hover:text-ink-900 sm:py-1 dark:text-ink-300 dark:hover:bg-ink-850 dark:hover:text-ink-100"
				style="padding-left: {8 + depth * 12}px"
				title="{asset.path} — {formatSize(asset.size)} — click to open"
				role="button"
				tabindex="0"
				onclick={() => onopenasset(asset.id)}
				onkeydown={(e) => e.key === 'Enter' && onopenasset(asset.id)}
			>
				<FileIcon path={asset.path} size={13} class="shrink-0" />
				<span class="flex-1 truncate">{baseName(asset.path)}</span>
				<span class="hidden text-[10px] text-ink-400 sm:group-hover:block">{formatSize(asset.size)}</span>
				<button
					type="button"
					class="mc-row-actions flex h-5 w-5 shrink-0 items-center justify-center rounded text-[11px] leading-none text-ink-400 transition-colors hover:bg-signal-red/15 hover:text-signal-red"
					title="Delete asset"
					aria-label="Delete {asset.path}"
					onclick={(e) => {
						e.stopPropagation();
						ondeleteasset(asset.id);
					}}
				>
					✕
				</button>
			</div>
		{/snippet}

		{#snippet dirnode(dir: TreeDir, depth: number)}
			{@const isCollapsed = collapsed.has(dir.path)}
			{@const isDropTarget = dropTarget === dir.path}
			{#if renamingDir === dir.path}
				<div style="padding-left: {8 + depth * 12}px" class="pr-2">
					<input
						bind:this={renameDirInput}
						bind:value={renameDirDraft}
						class="w-full border border-marker-500 bg-paper-50 px-2 py-1 font-mono text-[16px] sm:text-[12px] outline-none dark:bg-ink-850"
						onkeydown={(e) => {
							if (e.key === 'Enter') commitDirRename();
							if (e.key === 'Escape') renamingDir = null;
						}}
						onblur={commitDirRename}
					/>
				</div>
			{:else}
			<div
				class="group mx-1.5 flex cursor-pointer items-center gap-1.5 rounded-md py-1.5 pr-1.5 font-mono text-[12px] transition-colors sm:py-1 {isDropTarget
					? 'bg-marker-500/15 text-ink-900 dark:text-marker-300'
					: 'text-ink-600 hover:bg-paper-200/50 hover:text-ink-900 dark:text-ink-300 dark:hover:bg-ink-850 dark:hover:text-ink-100'}"
				style="padding-left: {8 + depth * 12}px"
				role="button"
				tabindex="0"
				title={dir.path}
				ondragover={(e) => {
					e.preventDefault();
					e.stopPropagation();
					dropTarget = dir.path;
				}}
				ondrop={(e) => dropOnDir(e, dir.path)}
				onclick={() => toggleDir(dir.path)}
				onkeydown={(e) => e.key === 'Enter' && toggleDir(dir.path)}
			>
				<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0 text-ink-400 dark:text-ink-500"><path d={isCollapsed ? 'M9 18l6-6-6-6' : 'M6 9l6 6 6-6'} /></svg>
				<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0 text-ink-400 dark:text-ink-500"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></svg>
				<span class="flex-1 truncate">{dir.name}</span>
				<div class="mc-row-actions flex shrink-0 items-center gap-0.5">
					<button
						type="button"
						class="flex h-6 w-6 items-center justify-center rounded text-[11px] leading-none text-ink-400 transition-colors hover:bg-paper-300/60 hover:text-ink-900 sm:h-5 sm:w-5 dark:hover:bg-ink-700 dark:hover:text-ink-100"
						title="Rename folder"
						aria-label="Rename folder {dir.name}"
						onclick={(e) => {
							e.stopPropagation();
							renamingDir = dir.path;
							renameDirDraft = dir.path;
						}}
					>
						✎
					</button>
					<button
						type="button"
						class="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[11px] leading-none text-ink-400 transition-colors hover:bg-signal-red/15 hover:text-signal-red"
						title="Delete folder and its files"
						aria-label="Delete folder {dir.name}"
						onclick={(e) => {
							e.stopPropagation();
							deleteFolder(dir);
						}}
					>
						✕
					</button>
				</div>
			</div>
			{/if}
			{#if !isCollapsed}
				{#each dir.dirs as sub (sub.path)}
					{@render dirnode(sub, depth + 1)}
				{/each}
				{#each dir.files as file (file.id)}
					{@render filenode(file, depth + 1)}
				{/each}
				{#each dir.assets as asset (asset.id)}
					{@render assetnode(asset, depth + 1)}
				{/each}
			{/if}
		{/snippet}

		{#each tree.dirs as dir (dir.path)}
			{@render dirnode(dir, 0)}
		{/each}
		{#each tree.files as file (file.id)}
			{@render filenode(file, 0)}
		{/each}
		{#each tree.assets as asset (asset.id)}
			{@render assetnode(asset, 0)}
		{/each}

		{#if adding}
			<div class="px-2 pt-1">
				<input
					bind:this={draftInput}
					bind:value={draft}
					placeholder={adding === 'folder' ? 'folder-name/' : 'new-file.js or dir/new-file.js'}
					class="w-full border border-marker-500 bg-paper-50 px-2 py-1 font-mono text-[16px] sm:text-[12px] outline-none dark:bg-ink-850"
					onkeydown={(e) => {
						if (e.key === 'Enter') adding === 'folder' ? commitAddFolder() : commitAddFile();
						if (e.key === 'Escape') adding = null;
					}}
					onblur={() => (adding === 'folder' ? commitAddFolder() : commitAddFile())}
				/>
			</div>
		{/if}
	</div>

	<div class="flex h-9 shrink-0 items-center justify-between border-t border-paper-200 px-3 dark:border-ink-800">
		<span class="pane-label">Appearance</span>
		<button
			type="button"
			class="rounded-md px-2 py-1 text-[11px] font-medium text-ink-500 transition-colors hover:bg-paper-200/70 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
			onclick={ontheme}
			title="Toggle dark/light theme"
		>
			{theme === 'dark' ? '☀ Light' : '☾ Dark'}
		</button>
	</div>
</div>
