<script lang="ts">
	import { onMount } from 'svelte';
	import type { ConsoleEntry, ConsoleLevel, LocalProject, PreviewStatus, ThemeName } from '$lib/types';
	import {
		loadLocalProject,
		listLocalProjects,
		createLocalProject,
		duplicateLocalProject,
		saveImportedProject,
		deleteLocalProject,
		persistLocalProject,
		addFile,
		removeFile,
		renameFile,
		addAsset,
		removeAsset,
		type ProjectSummary
	} from '$lib/project/local-project';
	import type { TemplateId } from '$lib/project/templates';
	import {
		decodeProjectFromHash,
		encodeProjectToHash,
		SHARE_HASH_PREFIX
	} from '$lib/project/share-url';
	import ProjectsModal from '$lib/project/ProjectsModal.svelte';
	import { downloadProjectZip } from '$lib/project/download';
	import { importZipFile } from '$lib/project/import-zip';
	import type { SearchMatch } from '$lib/workbench/search';
	import { createEditorSession } from '$lib/workbench/editor-session.svelte';
	import { createToastStore } from '$lib/workbench/toasts.svelte';
	import { parseCompilerDiagnostic, type EditorDiagnostic } from '$lib/editor/diagnostics';
	import { formatCode } from '$lib/editor/format';
	import { parsePackageDependencies } from '$lib/preview/import-map';
	import SearchModal from '$lib/palette/SearchModal.svelte';
	import ToastStack from '$lib/layout/ToastStack.svelte';
	import { buildPreviewDoc, assetDataUrls } from '$lib/preview/build-doc';
	import { transformSourceFiles } from '$lib/preview/transform';
	import { preprocessMarkupFiles } from '$lib/preview/preprocess';
	import { isEditableTextUpload } from '$lib/files/asset-view';
	import { isMarkdownPath, isSqlPath } from '$lib/languages/registry';
	import { createTabStore } from '$lib/workbench/tabs.svelte';
	import { createLayoutStore, type MobileTab } from '$lib/workbench/layout.svelte';
	import { createSqlSession } from '$lib/workbench/sql-session.svelte';
	import {
		addUploadedTextFile,
		collectFolderItems,
		deleteFolderItems,
		openAssetAsEditorFile,
		renameFolderInProject
	} from '$lib/workbench/project-ops';
	import { buildWorkbenchCommands } from '$lib/workbench/commands';
	import AssetPreview from '$lib/files/AssetPreview.svelte';
	import EditorPane from '$lib/editor/EditorPane.svelte';
	import WorkspacePreview from '$lib/preview/WorkspacePreview.svelte';
	import ConsolePanel from '$lib/console/ConsolePanel.svelte';
	import FileTree from '$lib/files/FileTree.svelte';
	import DeleteConfirm from '$lib/files/DeleteConfirm.svelte';
	import HeaderBar from '$lib/layout/HeaderBar.svelte';
	import Splitter from '$lib/layout/Splitter.svelte';
	import CommandPalette from '$lib/palette/CommandPalette.svelte';
	import AboutModal from '$lib/layout/AboutModal.svelte';

	const PREVIEW_DEBOUNCE_MS = 300;
	const LOCAL_SAVE_DEBOUNCE_MS = 500;
	const CONSOLE_LIMIT = 500;
	const SKIP_DELETE_KEY = 'mc-skip-delete-confirm';

	let { data } = $props();

	let project = $state<LocalProject | null>(null);
	let projectList = $state<ProjectSummary[]>([]);
	let projectsOpen = $state(false);
	let themeOverride = $state<ThemeName | null>(null);
	const theme = $derived<ThemeName>(
		themeOverride ?? ((data.theme as ThemeName | undefined) ?? 'dark')
	);
	let entries = $state<ConsoleEntry[]>([]);
	let doc = $state('');
	let runToken = $state(0);
	let paletteOpen = $state(false);
	let searchOpen = $state(false);
	let aboutOpen = $state(false);
	let mdPreview = $state(false);
	let previewExpanded = $state(false);
	let revealTarget = $state<{ fileId: string; line: number; col: number; token: number } | null>(null);
	let revealSeq = 0;
	let previewAssetId = $state<string | null>(null);
	let deleteAsk = $state<null | { title: string; message: string; run: () => unknown }>(null);
	let skipDeleteConfirm = $state(false);
	let saveState = $state<'saved' | 'saving'>('saved');

	let entrySeq = 0;
	let previewTimer: ReturnType<typeof setTimeout> | undefined;
	let saveTimer: ReturnType<typeof setTimeout> | undefined;

	const tabs = createTabStore();
	const layout = createLayoutStore();
	const sql = createSqlSession(pushConsole);
	const editorSession = createEditorSession();
	const toasts = createToastStore();

	const activeFile = $derived(project?.files.find((f) => f.id === tabs.activeId) ?? null);
	const openFiles = $derived(project ? tabs.openFiles(project.files) : []);
	const previewAsset = $derived(
		project?.assets.find((a) => a.id === previewAssetId) ?? null
	);

	function pushConsole(level: ConsoleLevel, parts: string[]) {
		entries.push({ id: ++entrySeq, level, parts, time: Date.now() });
		if (entries.length > CONSOLE_LIMIT) entries.splice(0, entries.length - CONSOLE_LIMIT);
	}

	function toggleTheme() {
		themeOverride = theme === 'dark' ? 'light' : 'dark';
	}

	onMount(() => {
		const unmountLayout = layout.mount();

		(async () => {
			if (window.location.hash.startsWith(SHARE_HASH_PREFIX)) {
				try {
					const shared = await decodeProjectFromHash(window.location.hash);
					if (shared) {
						await saveImportedProject(shared);
						history.replaceState(null, '', window.location.pathname + window.location.search);
						project = shared;
						tabs.restore(shared.files, shared.id);
						projectList = await listLocalProjects();
						pushConsole('system', [`Loaded shared project “${shared.name}” (${shared.files.length} files).`]);
						return;
					}
				} catch (err) {
					pushConsole('warn', [`Could not open shared link: ${err instanceof Error ? err.message : err}`]);
				}
			}
			const p = await loadLocalProject();
			project = p;
			tabs.restore(p.files, p.id);
			projectList = await listLocalProjects();
		})().catch((err) => pushConsole('error', [`Failed to open local storage: ${err}`]));

		try {
			localStorage.removeItem('mc-cloud-link');
			localStorage.removeItem('mc-cloud-sync');
			skipDeleteConfirm = localStorage.getItem(SKIP_DELETE_KEY) === 'true';
			if (localStorage.getItem('mc-about-seen') !== 'true') {
				aboutOpen = true;
			}
		} catch {
			/* private mode */
		}

		return unmountLayout;
	});

	$effect(() => {
		const t = theme;
		document.documentElement.classList.toggle('dark', t === 'dark');
		try {
			localStorage.setItem('mc-theme', t);
		} catch {
			/* private mode */
		}
		const secure = window.location.protocol === 'https:' ? '; Secure' : '';
		document.cookie = `mc-theme=${t}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
	});

	$effect(() => {
		const path = activeFile?.path ?? '';
		if (!path || !isMarkdownPath(path)) mdPreview = false;
	});

	function collectDiagnostics(
		transformedFiles: LocalProject['files'],
		preprocessErrors: string[]
	): EditorDiagnostic[] {
		const out: EditorDiagnostic[] = [];
		for (const err of preprocessErrors) {
			const diag = parseCompilerDiagnostic(err);
			if (diag) out.push(diag);
		}
		const pkgCheck = parsePackageDependencies(transformedFiles);
		if (pkgCheck.error) {
			const diag = parseCompilerDiagnostic(pkgCheck.error);
			if (diag) out.push(diag);
		}
		for (const f of transformedFiles) {
			if (f.content.startsWith("console.error('[ManualCode] Could not compile ")) {
				const diag = parseCompilerDiagnostic(f.content);
				if (diag) out.push(diag);
			}
		}
		return out;
	}

	function rebuildPreview(p: LocalProject, bumpToken: boolean) {
		const prepared = transformSourceFiles(p.files).then(async (transformed) => ({
			transformed,
			pre: await preprocessMarkupFiles(transformed)
		}));
		Promise.all([assetDataUrls(p.assets), prepared])
			.then(([urls, { transformed, pre }]) => {
				for (const err of pre.errors) pushConsole('error', [err]);
				editorSession.setDiagnostics(collectDiagnostics(transformed, pre.errors));
				doc = buildPreviewDoc(pre.files, window.location.origin, urls);
				if (bumpToken) runToken += 1;
			})
			.catch((err) => pushConsole('error', [`Preview build failed: ${err}`]));
	}

	$effect(() => {
		const p = project;
		if (!p) return;
		void JSON.stringify(p.files);
		void JSON.stringify(p.assets.map((a) => [a.id, a.updatedAt, a.size, a.path]));
		const t = setTimeout(() => rebuildPreview(p, false), PREVIEW_DEBOUNCE_MS);
		previewTimer = t;
		return () => clearTimeout(t);
	});

	$effect(() => {
		const p = project;
		if (!p) return;
		void JSON.stringify(p.files);
		void JSON.stringify(p.assets.map((a) => [a.id, a.updatedAt, a.size, a.path]));
		void p.name;
		saveState = 'saving';
		const t = setTimeout(() => {
			persistLocalProject(p)
				.then(() => {
					saveState = 'saved';
				})
				.catch((err) => {
					saveState = 'saved';
					pushConsole('error', [`Local autosave failed: ${err}`]);
				});
		}, LOCAL_SAVE_DEBOUNCE_MS);
		saveTimer = t;
		return () => clearTimeout(t);
	});

	function runNow() {
		if (!project) return;
		clearTimeout(previewTimer);
		rebuildPreview(project, true);
		if (layout.isMobile) layout.mobileTab = 'preview';
	}

	async function runSqlQuery() {
		if (!activeFile || !isSqlPath(activeFile.path)) return;
		await sql.run(activeFile.content);
		if (layout.isMobile) layout.mobileTab = 'preview';
	}

	function onQuickSqlQuery(q: string) {
		if (!activeFile || !isSqlPath(activeFile.path)) return;
		activeFile.content = `${activeFile.content.trim()}\n\n${q}`;
		void runSqlQuery();
	}

	function onPreviewStatus(status: PreviewStatus) {
		if (status === 'stuck') {
			pushConsole('system', ['Preview appears hung. Use “Reset preview” above the frame.']);
		}
	}

	async function openProjectsModal() {
		try {
			if (project) await persistLocalProject(project);
			projectList = await listLocalProjects();
		} catch {
			/* show last known list */
		}
		projectsOpen = true;
	}

	function activateProject(next: LocalProject) {
		clearTimeout(saveTimer);
		clearTimeout(previewTimer);
		editorSession.clearProjectState();
		project = next;
		tabs.restore(next.files, next.id);
		entries = [];
		sql.clear();
		previewAssetId = null;
		projectsOpen = false;
	}

	async function onSelectProject(id: string) {
		if (project && id === project.id) {
			projectsOpen = false;
			return;
		}
		try {
			if (project) await persistLocalProject(project);
			const loaded = await loadLocalProject(id);
			activateProject(loaded);
			projectList = await listLocalProjects();
			pushConsole('system', [`Switched to “${loaded.name}”.`]);
		} catch (err) {
			pushConsole('error', [`Failed to open project: ${err}`]);
		}
	}

	async function onCreateProject(templateId: TemplateId) {
		try {
			if (project) await persistLocalProject(project);
			const created = await createLocalProject(templateId);
			activateProject(created);
			projectList = await listLocalProjects();
			pushConsole('system', [`Created “${created.name}”.`]);
		} catch (err) {
			pushConsole('error', [`Failed to create project: ${err}`]);
		}
	}

	async function onDuplicateProject() {
		if (!project) return;
		try {
			await persistLocalProject(project);
			const copy = await duplicateLocalProject(project);
			activateProject(copy);
			projectList = await listLocalProjects();
			pushConsole('system', [`Duplicated project as “${copy.name}”.`]);
		} catch (err) {
			pushConsole('error', [`Failed to duplicate project: ${err}`]);
		}
	}

	async function onImportZip(file: File) {
		try {
			if (project) await persistLocalProject(project);
			const { project: imported, skipped } = await importZipFile(file);
			activateProject(imported);
			projectList = await listLocalProjects();
			const note = skipped > 0 ? ` (${skipped} skipped)` : '';
			pushConsole('system', [
				`Imported “${imported.name}” (${imported.files.length} files, ${imported.assets.length} assets)${note}.`
			]);
		} catch (err) {
			pushConsole('error', [`Import failed: ${err instanceof Error ? err.message : err}`]);
		}
	}

	function onJumpToMatch(match: SearchMatch) {
		tabs.open(match.fileId);
		if (layout.isMobile) layout.mobileTab = 'editor';
		if (previewExpanded) previewExpanded = false;
		revealTarget = { fileId: match.fileId, line: match.line, col: match.col, token: ++revealSeq };
	}

	function onDeleteProject(id: string) {
		const target = projectList.find((p) => p.id === id);
		if (!target) return;
		askDelete('Delete project?', `Delete project “${target.name}” and all its files? This cannot be undone.`, async () => {
			try {
				const deleted = await deleteLocalProject(id);
				if (!deleted) {
					pushConsole('warn', ['Cannot delete the last remaining project.']);
					return;
				}
				projectList = await listLocalProjects();
				if (project?.id === id) {
					const fallbackId = projectList[0]?.id;
					const next = await loadLocalProject(fallbackId);
					activateProject(next);
				}
				pushConsole('system', [`Deleted project “${target.name}”.`]);
			} catch (err) {
				pushConsole('error', [`Failed to delete project: ${err}`]);
			}
		});
	}

	async function saveNow() {
		if (!project) return;
		clearTimeout(saveTimer);
		try {
			await persistLocalProject(project);
			saveState = 'saved';
			projectList = await listLocalProjects();
			pushConsole('system', ['Saved locally.']);
			toasts.push('Saved locally', 'success', 2000);
		} catch (err) {
			pushConsole('error', [`Local save failed: ${err}`]);
			toasts.push('Local save failed', 'error');
		}
	}

	async function downloadProject() {
		if (!project) return;
		try {
			const filename = await downloadProjectZip(project);
			pushConsole('system', [
				`Downloaded ${filename} (${project.files.length} files, ${project.assets.length} assets).`
			]);
			toasts.push(`Downloaded ${filename}`, 'success');
		} catch (err) {
			pushConsole('error', [`Download failed: ${err instanceof Error ? err.message : err}`]);
			toasts.push('Download failed', 'error');
		}
	}

	async function copyShareLink() {
		if (!project) return;
		try {
			const { hash, omittedAssets } = await encodeProjectToHash(project);
			const url = `${window.location.origin}${window.location.pathname}${hash}`;
			if (navigator.clipboard?.writeText) {
				await navigator.clipboard.writeText(url);
				const note =
					omittedAssets > 0
						? ` (${omittedAssets} binary asset${omittedAssets === 1 ? '' : 's'} omitted — use .zip for assets)`
						: '';
				pushConsole('system', [`Copied shareable link (${url.length} chars)${note}.`]);
				toasts.push('Share link copied to clipboard', 'success');
			} else {
				window.prompt('Copy shareable link:', url);
			}
			projectsOpen = false;
		} catch (err) {
			const msg = err instanceof Error ? err.message : String(err);
			pushConsole('warn', [`Share link failed: ${msg}`]);
			toasts.push(msg, 'warn', 4000);
		}
	}

	function formatActiveFile() {
		if (!activeFile) return;
		const res = formatCode(activeFile.content, activeFile.path, {
			languageId: editorSession.overrides[activeFile.id] ?? null
		});
		if (!res.ok) {
			pushConsole('warn', [res.error]);
			return;
		}
		if (res.changed) {
			activeFile.content = res.content;
			activeFile.updatedAt = Date.now();
		}
	}

	function onchangeContent(content: string) {
		if (!activeFile) return;
		activeFile.content = content;
		activeFile.updatedAt = Date.now();
	}

	function onchangeFileContent(fileId: string, content: string) {
		if (!project) return;
		const target = project.files.find((f) => f.id === fileId);
		if (!target) return;
		target.content = content;
		target.updatedAt = Date.now();
	}

	function onAddFile(path: string) {
		if (!project) return;
		const created = addFile(project, path, '');
		if (!created) {
			pushConsole('warn', [`Cannot add “${path}” — invalid or already exists.`]);
			return;
		}
		tabs.open(created.id);
	}

	function onRenameFile(id: string, path: string) {
		if (!project) return;
		if (!renameFile(project, id, path)) pushConsole('warn', [`Cannot rename to “${path}”.`]);
	}

	function askDelete(title: string, message: string, run: () => unknown) {
		if (skipDeleteConfirm) {
			run();
			return;
		}
		deleteAsk = { title, message, run };
	}

	function confirmDelete(skipNextTime: boolean) {
		const ask = deleteAsk;
		deleteAsk = null;
		if (!ask) return;
		if (skipNextTime) {
			setDeleteConfirm(false);
		}
		void ask.run();
	}

	function setDeleteConfirm(on: boolean) {
		skipDeleteConfirm = !on;
		try {
			if (on) localStorage.removeItem(SKIP_DELETE_KEY);
			else localStorage.setItem(SKIP_DELETE_KEY, 'true');
		} catch {
			/* private mode */
		}
	}

	function onDeleteFile(id: string) {
		if (!project) return;
		const file = project.files.find((f) => f.id === id);
		if (!file) return;
		askDelete('Delete file?', `Delete “${file.path}”? This cannot be undone.`, () => {
			if (!project) return;
			if (removeFile(project, id)) tabs.close(id);
			else pushConsole('warn', ['Cannot delete the last remaining file.']);
		});
	}

	function onRenameFolder(oldPath: string, newPath: string) {
		if (!project) return;
		const res = renameFolderInProject(project, oldPath, newPath);
		if (!res.ok) pushConsole('warn', [res.error]);
		else if (res.moved > 0) pushConsole('system', [`Renamed folder “${oldPath}” to “${newPath}”.`]);
	}

	function onDeleteFolder(dirPath: string) {
		if (!project) return;
		const { files, assets } = collectFolderItems(project, dirPath);
		const n = files.length + assets.length;
		if (n === 0) return;
		askDelete(
			'Delete folder?',
			`Delete folder “${dirPath}” and its ${n} file${n === 1 ? '' : 's'}? This cannot be undone.`,
			() => {
				if (!project) return;
				deleteFolderItems(project, files, assets, (id) => tabs.close(id));
			}
		);
	}

	async function onUploadAssets(list: FileList) {
		if (!project) return;
		for (const file of Array.from(list)) {
			if (await isEditableTextUpload(file)) {
				const added = await addUploadedTextFile(project, file);
				if (added.ok) {
					tabs.open(added.file.id);
					pushConsole('system', [`Added ${added.file.path} to the editor. (${file.size} bytes)`]);
				} else {
					pushConsole('warn', [added.error]);
				}
				continue;
			}
			const result = await addAsset(project, file);
			if (result.ok) {
				pushConsole('system', [`Uploaded ${result.asset.path} (${result.asset.size} bytes).`]);
				if (result.asset.size > 8 * 1024 * 1024) {
					pushConsole('warn', [
						`${result.asset.path} exceeds the 8 MB live-preview inline budget and will show as missing in the preview — download the .zip for full fidelity.`
					]);
				}
			} else {
				pushConsole('warn', [result.error]);
			}
		}
	}

	async function onDeleteAsset(id: string) {
		if (!project) return;
		const asset = project.assets.find((a) => a.id === id);
		if (!asset) {
			pushConsole('warn', ['Asset not found.']);
			return;
		}
		askDelete('Delete asset?', `Delete “${asset.path}”? This cannot be undone.`, async () => {
			if (!project) return;
			if (!(await removeAsset(project, id))) pushConsole('warn', ['Asset not found.']);
		});
	}

	async function onOpenAssetAsFile(id: string) {
		if (!project) return;
		const res = await openAssetAsEditorFile(project, id);
		if (!res.ok) {
			pushConsole('warn', [res.error]);
			return;
		}
		previewAssetId = null;
		tabs.open(res.file.id);
		pushConsole('system', [`Opened ${res.sourcePath} in the editor as ${res.file.path}.`]);
	}

	async function onDeletePreviewAsset(id: string) {
		await onDeleteAsset(id);
		previewAssetId = null;
	}

	function promptNewFile() {
		const path = window.prompt('New file path (e.g. utils.js or pages/about.html)');
		if (path) onAddFile(path);
	}

	const commands = $derived(
		buildWorkbenchCommands({
			project,
			activeFile,
			theme,
			mdPreview,
			previewExpanded,
			sidebarCollapsed: layout.sidebarCollapsed,
			consoleCollapsed: layout.consoleCollapsed,
			isMobile: layout.isMobile,
			deleteConfirmSkipped: skipDeleteConfirm,
			runNow,
			saveNow: () => void saveNow(),
			downloadProject: () => void downloadProject(),
			shareProject: () => void copyShareLink(),
			formatActiveFile,
			toggleMdPreview: () => (mdPreview = !mdPreview),
			togglePreviewExpanded: () => (previewExpanded = !previewExpanded),
			toggleSidebar: () => layout.toggleSidebar(),
			toggleConsole: () => layout.toggleConsole(),
			runSqlQuery: () => void runSqlQuery(),
			resetSqlDb: () => void sql.reset(),
			openFile: (id) => tabs.open(id),
			promptNewFile,
			toggleTheme,
			clearConsole: () => (entries = []),
			toggleDeleteConfirm: () => setDeleteConfirm(skipDeleteConfirm),
			setMobileTab: (tab) => (layout.mobileTab = tab),
			openSearch: () => (searchOpen = true),
			openProjects: () => void openProjectsModal(),
			openAbout: () => (aboutOpen = true)
		})
	);

	function onGlobalKeydown(event: KeyboardEvent) {
		const mod = event.ctrlKey || event.metaKey;
		if (mod && event.key.toLowerCase() === 'k' && !event.shiftKey) {
			event.preventDefault();
			paletteOpen = !paletteOpen;
		} else if (mod && event.shiftKey && event.key.toLowerCase() === 'p') {
			event.preventDefault();
			paletteOpen = true;
		} else if (mod && event.shiftKey && event.key.toLowerCase() === 'f') {
			event.preventDefault();
			searchOpen = true;
		} else if (mod && !event.shiftKey && event.key.toLowerCase() === 'b' && !layout.isMobile) {
			event.preventDefault();
			layout.toggleSidebar();
		} else if (mod && !event.shiftKey && event.key.toLowerCase() === 'j' && !layout.isMobile) {
			event.preventDefault();
			layout.toggleConsole();
		} else if (event.shiftKey && event.altKey && event.key.toLowerCase() === 'f') {
			event.preventDefault();
			formatActiveFile();
		} else if (mod && event.key === 'Enter') {
			event.preventDefault();
			if (activeFile && isSqlPath(activeFile.path)) void runSqlQuery();
			else runNow();
		} else if (mod && event.key.toLowerCase() === 's') {
			event.preventDefault();
			void saveNow();
		} else if (
			event.key === 'Escape' &&
			previewExpanded &&
			!paletteOpen &&
			!searchOpen &&
			!projectsOpen &&
			!aboutOpen &&
			!deleteAsk &&
			!previewAsset
		) {
			event.preventDefault();
			previewExpanded = false;
		}
	}

	const MOBILE_TABS: Array<[MobileTab, string]> = [
		['files', 'Files'],
		['editor', 'Editor'],
		['preview', 'Preview'],
		['console', 'Console']
	];
</script>

<svelte:window onkeydown={onGlobalKeydown} />

{#if !project}
	<div class="flex h-full items-center justify-center">
		<div class="text-center">
			<div class="text-[15px] font-bold tracking-tight text-ink-900 dark:text-ink-100">
				MANUAL<span class="bg-marker-500 px-1 text-ink-950">CODE</span>
			</div>
			<div class="mt-2 text-[12px] text-ink-400 dark:text-ink-500">Opening workbench…</div>
		</div>
	</div>
{:else if layout.isMobile}
	<div class="flex h-full flex-col">
		<HeaderBar
			name={project.name}
			{saveState}
			onnamechange={(n) => (project!.name = n)}
			onprojects={() => void openProjectsModal()}
			onsave={() => void saveNow()}
			ondownload={() => void downloadProject()}
			onabout={() => (aboutOpen = true)}
		/>
		<div class="flex h-9 shrink-0 border-b border-paper-200 bg-paper-100 dark:border-ink-800 dark:bg-ink-900">
			{#each MOBILE_TABS as [tab, label] (tab)}
				<button
					type="button"
					class="flex flex-1 items-center justify-center gap-1 text-[11px] font-medium tracking-wide transition-colors sm:text-[12px] {layout.mobileTab ===
					tab
						? 'border-b-2 border-marker-500 font-semibold text-ink-900 dark:text-marker-300'
						: 'text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100'}"
					onclick={() => (layout.mobileTab = tab)}
				>
					<span>{label}</span>
					{#if tab === 'console' && entries.length > 0}
						<span class="rounded bg-paper-200 px-1 py-0.5 font-mono text-[9px] text-ink-600 dark:bg-ink-800 dark:text-ink-300">
							{entries.length}
						</span>
					{/if}
				</button>
			{/each}
		</div>

		<div class="min-h-0 flex-1">
			{#if layout.mobileTab === 'files'}
				<div class="h-full min-h-0">
					<FileTree
						files={project.files}
						assets={project.assets}
						activeId={tabs.activeId}
						{theme}
						onselect={(id) => {
							tabs.open(id);
							layout.mobileTab = 'editor';
						}}
						onadd={onAddFile}
						onrename={onRenameFile}
						ondelete={onDeleteFile}
						onupload={(list) => void onUploadAssets(list)}
						ondeleteasset={(id) => void onDeleteAsset(id)}
						onopenasset={(id) => (previewAssetId = id)}
						ondeletefolder={onDeleteFolder}
						onrenamefolder={onRenameFolder}
						ontheme={toggleTheme}
					/>
				</div>
			{:else if layout.mobileTab === 'editor'}
				<EditorPane
					allFiles={project.files}
					{openFiles}
					{activeFile}
					activeId={tabs.activeId}
					{theme}
					session={editorSession}
					{mdPreview}
					sqlRunning={sql.running}
					{revealTarget}
					isMobile={true}
					onselecttab={(id) => tabs.open(id)}
					onclosetab={(id) => tabs.close(id)}
					onchangecontent={onchangeContent}
					onchangefilecontent={onchangeFileContent}
					onformaterror={(msg) => pushConsole('warn', [msg])}
					onmdpreviewchange={(v) => (mdPreview = v)}
					onrunsql={() => void runSqlQuery()}
					onopenfiles={() => (layout.mobileTab = 'files')}
				/>
			{:else if layout.mobileTab === 'preview'}
				<WorkspacePreview
					{activeFile}
					{doc}
					{runToken}
					sqlOutcome={sql.outcome}
					sqlSchemas={sql.schemas}
					sqlRunning={sql.running}
					onconsole={pushConsole}
					onstatus={onPreviewStatus}
					onrunsql={() => void runSqlQuery()}
					onresetsql={() => void sql.reset()}
					onclearsql={() => sql.clear()}
					onquicksql={onQuickSqlQuery}
				/>
			{:else}
				<ConsolePanel {entries} onclear={() => (entries = [])} />
			{/if}
		</div>
	</div>
{:else}
	<div class="flex h-full flex-col">
		<HeaderBar
			name={project.name}
			{saveState}
			sidebarCollapsed={layout.sidebarCollapsed}
			ontogglesidebar={() => layout.toggleSidebar()}
			onnamechange={(n) => (project!.name = n)}
			onprojects={() => void openProjectsModal()}
			onsave={() => void saveNow()}
			ondownload={() => void downloadProject()}
			onabout={() => (aboutOpen = true)}
		/>
		<div class="flex min-h-0 flex-1">
			<aside
				class="min-w-[140px] shrink-0"
				class:hidden={previewExpanded || layout.sidebarCollapsed}
				style="width: {layout.treeW}px"
			>
				<FileTree
					files={project.files}
					assets={project.assets}
					activeId={tabs.activeId}
					{theme}
					onselect={(id) => tabs.open(id)}
					onadd={onAddFile}
					onrename={onRenameFile}
					ondelete={onDeleteFile}
					onupload={(list) => void onUploadAssets(list)}
					ondeleteasset={(id) => void onDeleteAsset(id)}
					onopenasset={(id) => (previewAssetId = id)}
					ondeletefolder={onDeleteFolder}
					onrenamefolder={onRenameFolder}
					ontheme={toggleTheme}
				/>
			</aside>
			{#if !previewExpanded && !layout.sidebarCollapsed}
				<Splitter
					direction="x"
					ondelta={(d) => layout.onTreeSplitterDelta(d)}
					onend={() => layout.persistPanes()}
				/>
			{/if}

			<section
				class="flex min-w-0 flex-1 flex-col"
				class:hidden={previewExpanded}
			>
				<EditorPane
					allFiles={project.files}
					{openFiles}
					{activeFile}
					activeId={tabs.activeId}
					{theme}
					session={editorSession}
					{mdPreview}
					sqlRunning={sql.running}
					{revealTarget}
					onselecttab={(id) => tabs.open(id)}
					onclosetab={(id) => tabs.close(id)}
					onchangecontent={onchangeContent}
					onchangefilecontent={onchangeFileContent}
					onformaterror={(msg) => {
						pushConsole('warn', [msg]);
						toasts.push(msg, 'warn');
					}}
					onmdpreviewchange={(v) => (mdPreview = v)}
					onrunsql={() => void runSqlQuery()}
					onnewfile={promptNewFile}
					onopenprojects={() => void openProjectsModal()}
					onopensearch={() => (searchOpen = true)}
					onopenpalette={() => (paletteOpen = true)}
				/>
			</section>

			{#if !previewExpanded}
				<Splitter
					direction="x"
					ondelta={(d) => layout.onRightSplitterDelta(d)}
					onend={() => layout.persistPanes()}
				/>
			{/if}

			<div
				class="flex flex-col {previewExpanded ? 'min-w-0 flex-1' : 'min-w-[280px] shrink-0'}"
				style={previewExpanded ? undefined : `width: ${layout.rightW}px`}
			>
				<div class="min-h-0 flex-1">
					<WorkspacePreview
						{activeFile}
						{doc}
						{runToken}
						expanded={previewExpanded}
						ontoggleexpand={() => (previewExpanded = !previewExpanded)}
						sqlOutcome={sql.outcome}
						sqlSchemas={sql.schemas}
						sqlRunning={sql.running}
						onconsole={pushConsole}
						onstatus={onPreviewStatus}
						onrunsql={() => void runSqlQuery()}
						onresetsql={() => void sql.reset()}
						onclearsql={() => sql.clear()}
						onquicksql={onQuickSqlQuery}
					/>
				</div>
				{#if !previewExpanded}
					{#if !layout.consoleCollapsed}
						<Splitter
							direction="y"
							ondelta={(d) => layout.onConsoleSplitterDelta(d)}
							onend={() => layout.persistPanes()}
						/>
					{/if}
					<div
						class="shrink-0 {layout.consoleCollapsed ? 'h-9 border-t border-paper-200 dark:border-ink-800' : 'min-h-[80px]'}"
						style={layout.consoleCollapsed ? undefined : `height: ${layout.consoleH}px`}
					>
						<ConsolePanel
							{entries}
							collapsed={layout.consoleCollapsed}
							ontogglecollapse={() => layout.toggleConsole()}
							onclear={() => (entries = [])}
						/>
					</div>
				{/if}
			</div>
		</div>
	</div>
{/if}

{#if paletteOpen}
	<CommandPalette {commands} onclose={() => (paletteOpen = false)} />
{/if}

{#if searchOpen && project}
	<SearchModal
		files={project.files}
		onjump={onJumpToMatch}
		onclose={() => (searchOpen = false)}
	/>
{/if}

<AboutModal open={aboutOpen} onclose={() => (aboutOpen = false)} />

<ProjectsModal
	open={projectsOpen}
	projects={projectList}
	activeProjectId={project?.id ?? ''}
	onselect={(id) => void onSelectProject(id)}
	oncreate={(tpl) => void onCreateProject(tpl)}
	onduplicate={() => void onDuplicateProject()}
	onshare={() => void copyShareLink()}
	onimportzip={(file) => void onImportZip(file)}
	ondelete={onDeleteProject}
	onclose={() => (projectsOpen = false)}
/>

{#if deleteAsk}
	<DeleteConfirm
		open={true}
		title={deleteAsk.title}
		message={deleteAsk.message}
		onconfirm={confirmDelete}
		oncancel={() => (deleteAsk = null)}
	/>
{/if}

{#if previewAsset}
	<AssetPreview
		asset={previewAsset}
		onclose={() => (previewAssetId = null)}
		onopenasfile={(id) => void onOpenAssetAsFile(id)}
		ondelete={(id) => void onDeletePreviewAsset(id)}
	/>
{/if}

<ToastStack items={toasts.items} ondismiss={(id) => toasts.dismiss(id)} />
