<script lang="ts">
	import { onMount } from 'svelte';
	import type { ConsoleEntry, ConsoleLevel, LocalProject, PreviewStatus, ProjectAsset, ThemeName } from '$lib/types';
	import { loadLocalProject, persistLocalProject, addFile, removeFile, renameFile, sortFiles, addAsset, removeAsset, renameAsset, normalizePath } from '$lib/project/local-project';
	import { downloadProjectZip } from '$lib/project/download';
	import { buildPreviewDoc, assetDataUrls } from '$lib/preview/build-doc';
	import { transformSourceFiles } from '$lib/preview/transform';
	import { preprocessMarkupFiles } from '$lib/preview/preprocess';
	import { MAX_VIEW_TEXT_BYTES, isEditableTextUpload } from '$lib/files/asset-view';
	import AssetPreview from '$lib/files/AssetPreview.svelte';
	import Editor from '$lib/editor/Editor.svelte';
	import PreviewPane from '$lib/preview/PreviewPane.svelte';
	import MarkdownView from '$lib/preview/MarkdownView.svelte';
	import ConsolePanel from '$lib/console/ConsolePanel.svelte';
	import FileTree from '$lib/files/FileTree.svelte';
	import DeleteConfirm from '$lib/files/DeleteConfirm.svelte';
	import HeaderBar from '$lib/layout/HeaderBar.svelte';
	import Splitter from '$lib/layout/Splitter.svelte';
	import CommandPalette, { type Command } from '$lib/palette/CommandPalette.svelte';
	import FileIcon from '$lib/icons/FileIcon.svelte';
	import AboutModal from '$lib/layout/AboutModal.svelte';
	import SqlResults from '$lib/sql/SqlResults.svelte';
	import {
		executeSql,
		resetSqlDatabase,
		getSqlSchema,
		type SqlExecutionOutcome,
		type TableSchema
	} from '$lib/sql/engine';

	const PREVIEW_DEBOUNCE_MS = 300;
	const LOCAL_SAVE_DEBOUNCE_MS = 500;
	const CONSOLE_LIMIT = 500;

	let { data } = $props();

	// --- workbench state -------------------------------------------------------
	let project = $state<LocalProject | null>(null);
	let activeId = $state('');
	let theme = $state<ThemeName>((data.theme as ThemeName | undefined) ?? 'dark');
	let entries = $state<ConsoleEntry[]>([]);
	let doc = $state('');
	let runToken = $state(0);
	let paletteOpen = $state(false);
	let aboutOpen = $state(false);
	let mobileTab = $state<'files' | 'editor' | 'preview' | 'console'>('editor');
	let isMobile = $state(false);
	// Markdown Write/Preview toggle (GitHub-style). Editor stays mounted while
	// hidden so cursor + undo history survive the switch.
	let mdPreview = $state(false);

	// Dedicated SQL engine state
	let sqlOutcome = $state<SqlExecutionOutcome | null>(null);
	let sqlSchemas = $state<TableSchema[]>([]);
	let sqlRunning = $state(false);

	function isMarkdown(path: string): boolean {
		return /\.(md|markdown)$/i.test(path);
	}

	function isSql(path: string): boolean {
		return /\.sql$/i.test(path);
	}

	// pane sizing (desktop)
	let treeW = $state(200);
	let rightW = $state(560);
	let consoleH = $state(220);

	let entrySeq = 0;
	let previewTimer: ReturnType<typeof setTimeout> | undefined;
	let mq: MediaQueryList | null = null;

	const activeFile = $derived(project?.files.find((f) => f.id === activeId) ?? null);

	// --- open tabs (native editor behavior) --------------------------------------
	// Clicking a file opens a tab; tabs close independently of deleting files.
	const TABS_KEY = 'mc-open-tabs';
	let openIds = $state<string[]>([]);
	const openFiles = $derived(
		openIds
			.map((id) => project?.files.find((f) => f.id === id) ?? null)
			.filter((f) => f !== null)
	);

	function persistTabs() {
		try {
			localStorage.setItem(TABS_KEY, JSON.stringify({ open: openIds, active: activeId }));
		} catch {
			/* private mode — session tabs simply won't restore */
		}
	}

	function openFile(id: string) {
		if (!openIds.includes(id)) openIds.push(id);
		activeId = id;
		persistTabs();
	}

	function closeTab(id: string) {
		const i = openIds.indexOf(id);
		if (i === -1) return;
		openIds.splice(i, 1);
		if (activeId === id) activeId = openIds[Math.min(i, openIds.length - 1)] ?? '';
		persistTabs();
	}

	function clamp(v: number, min: number, max: number) {
		return Math.min(max, Math.max(min, v));
	}

	function onTreeSplitterDelta(d: number) {
		const maxTree = Math.max(140, window.innerWidth - rightW - 280);
		treeW = clamp(treeW + d, 140, Math.min(360, maxTree));
	}

	function onRightSplitterDelta(d: number) {
		const maxRight = Math.max(280, window.innerWidth - treeW - 280);
		rightW = clamp(rightW - d, 280, Math.min(960, maxRight));
	}

	function persistPanes() {
		localStorage.setItem('mc-panes', JSON.stringify({ treeW, rightW, consoleH }));
	}

	// --- boot ------------------------------------------------------------------
	onMount(() => {
		mq = window.matchMedia('(max-width: 767px)');
		isMobile = mq.matches;

		const onResize = () => {
			isMobile = mq ? mq.matches : window.innerWidth < 768;
			if (!isMobile) {
				const available = window.innerWidth;
				if (available - treeW - rightW < 260) {
					rightW = clamp(Math.floor(available * 0.45), 280, Math.max(280, available - treeW - 260));
				}
			}
		};

		mq.addEventListener('change', onResize);
		window.addEventListener('resize', onResize);

		try {
			const panes = JSON.parse(localStorage.getItem('mc-panes') ?? 'null');
			if (panes) {
				treeW = clamp(panes.treeW ?? treeW, 140, 420);
				rightW = clamp(panes.rightW ?? rightW, 300, 960);
				consoleH = clamp(panes.consoleH ?? consoleH, 80, 640);
			}
		} catch {
			/* ignore malformed pane state */
		}

		onResize();

		loadLocalProject()
			.then((p) => {
				project = p;
				const ordered = sortFiles(p.files);
				const first = ordered.find((f) => f.path === 'index.html') ?? ordered[0];
				// Restore last session's tabs; fall back to the entry file.
				let restored: { open?: string[]; active?: string } | null = null;
				try {
					restored = JSON.parse(localStorage.getItem(TABS_KEY) ?? 'null');
				} catch {
					/* malformed — start fresh */
				}
				const validOpen = (restored?.open ?? []).filter((id) => p.files.some((f) => f.id === id));
				openIds = validOpen.length > 0 ? validOpen : first ? [first.id] : [];
				activeId =
					restored?.active && openIds.includes(restored.active)
						? restored.active
						: (first?.id ?? '');
				if (activeId && !openIds.includes(activeId)) openIds.unshift(activeId);
			})
			.catch((err) => pushConsole('error', [`Failed to open local storage: ${err}`]));

		// One-time hygiene: drop cloud bookkeeping left over from the
		// retired server-sync era (local-first now; these keys are unused).
		try {
			localStorage.removeItem('mc-cloud-link');
			localStorage.removeItem('mc-cloud-sync');
		} catch {
			/* private mode — harmless */
		}

		// First-time visitor welcome guide
		try {
			if (localStorage.getItem('mc-about-seen') !== 'true') {
				aboutOpen = true;
			}
		} catch {
			/* private mode — harmless */
		}

		return () => {
			mq?.removeEventListener('change', onResize);
			window.removeEventListener('resize', onResize);
		};
	});

	// --- theme -----------------------------------------------------------------
	$effect(() => {
		const t = theme;
		document.documentElement.classList.toggle('dark', t === 'dark');
		localStorage.setItem('mc-theme', t);
		// non-sensitive cookie so SSR can render the right class on next load.
		// Strict light/dark validation lives server-side (+layout.server.ts).
		// Secure only on HTTPS (F10) — localhost dev stays HTTP.
		const secure = window.location.protocol === 'https:' ? '; Secure' : '';
		document.cookie = `mc-theme=${t}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
	});

	// --- console ---------------------------------------------------------------
	function pushConsole(level: ConsoleLevel, parts: string[]) {
		entries.push({ id: ++entrySeq, level, parts, time: Date.now() });
		if (entries.length > CONSOLE_LIMIT) entries.splice(0, entries.length - CONSOLE_LIMIT);
	}

	// --- preview build: keystroke → 300ms debounce → doc -------------------------
	// Markdown preview mode is per-file: leaving a markdown file exits it.
	$effect(() => {
		const path = activeFile?.path ?? '';
		if (!path || !isMarkdown(path)) mdPreview = false;
	});
	$effect(() => {
		const p = project;
		if (!p) return;
		void JSON.stringify(p.files); // deep-track every file's content
		void JSON.stringify(p.assets.map((a) => [a.id, a.updatedAt, a.size, a.path]));
		const t = setTimeout(() => {
			// TS/TSX/JSX compile first (sucrase, lazy), then markup/style
			// preprocessors (each lazy). Failures become console stubs or
			// reported errors — never rejections — so the chain survives.
			const prepared = transformSourceFiles(p.files).then(preprocessMarkupFiles);
			Promise.all([assetDataUrls(p.assets), prepared])
				.then(([urls, pre]) => {
					for (const err of pre.errors) pushConsole('error', [err]);
					doc = buildPreviewDoc(pre.files, window.location.origin, urls);
				})
				.catch((err) => pushConsole('error', [`Preview build failed: ${err}`]));
		}, PREVIEW_DEBOUNCE_MS);
		previewTimer = t;
		return () => clearTimeout(t);
	});

	function runNow() {
		if (!project) return;
		clearTimeout(previewTimer);
		const prepared = transformSourceFiles(project.files).then(preprocessMarkupFiles);
		Promise.all([assetDataUrls(project.assets), prepared])
			.then(([urls, pre]) => {
				for (const err of pre.errors) pushConsole('error', [err]);
				doc = buildPreviewDoc(pre.files, window.location.origin, urls);
				runToken += 1;
			})
			.catch((err) => pushConsole('error', [`Preview build failed: ${err}`]));
		if (isMobile) mobileTab = 'preview';
	}

	async function runSqlQuery() {
		if (!activeFile || !isSql(activeFile.path)) return;
		sqlRunning = true;
		try {
			sqlOutcome = await executeSql(activeFile.content);
			sqlSchemas = await getSqlSchema();
			if (!sqlOutcome.success) {
				pushConsole('error', [`[SQL Error] ${sqlOutcome.error}`]);
			} else if (sqlOutcome.results.length > 0) {
				pushConsole('info', [
					`[SQL Success] ${sqlOutcome.results.length} result set(s) (${sqlOutcome.durationMs}ms)`
				]);
			} else {
				pushConsole('info', [`[SQL Success] Statement executed in ${sqlOutcome.durationMs}ms`]);
			}
		} catch (err: any) {
			pushConsole('error', [`[SQL Exception] ${err.message || err}`]);
		} finally {
			sqlRunning = false;
		}
		if (isMobile) mobileTab = 'preview';
	}

	async function resetSqlDb() {
		await resetSqlDatabase();
		sqlOutcome = null;
		sqlSchemas = [];
		pushConsole('info', ['[SQL] In-memory SQLite database reset.']);
	}

	function clearSqlResults() {
		sqlOutcome = null;
	}

	function onQuickSqlQuery(q: string) {
		if (!activeFile || !isSql(activeFile.path)) return;
		activeFile.content = `${activeFile.content.trim()}\n\n${q}`;
		void runSqlQuery();
	}

	function onPreviewStatus(status: PreviewStatus) {
		if (status === 'stuck') pushConsole('system', ['Preview appears hung. Use “Reset preview” above the frame.']);
	}

	// --- local autosave: change → 500ms debounce → IndexedDB ---------------------
	$effect(() => {
		const p = project;
		if (!p) return;
		void JSON.stringify(p.files);
		void JSON.stringify(p.assets.map((a) => [a.id, a.updatedAt, a.size, a.path]));
		void p.name;
		const t = setTimeout(() => {
			persistLocalProject(p).catch((err) => pushConsole('error', [`Local autosave failed: ${err}`]));
		}, LOCAL_SAVE_DEBOUNCE_MS);
		return () => clearTimeout(t);
	});

	// --- explicit save: everything stays in this browser (IndexedDB) -------------
	async function saveNow() {
		if (!project) return;
		clearTimeout(previewTimer);
		try {
			await persistLocalProject(project);
			pushConsole('system', ['Saved locally.']);
		} catch (err) {
			pushConsole('error', [`Local save failed: ${err}`]);
		}
	}

	async function downloadProject() {
		if (!project) return;
		try {
			const filename = await downloadProjectZip(project);
			pushConsole(
				'system',
				[`Downloaded ${filename} (${project.files.length} files, ${project.assets.length} assets).`]
			);
		} catch (err) {
			pushConsole('error', [`Download failed: ${err instanceof Error ? err.message : err}`]);
		}
	}

	// --- file actions ------------------------------------------------------------
	function onchangeContent(content: string) {
		if (!activeFile) return;
		activeFile.content = content;
		activeFile.updatedAt = Date.now();
	}

	function onAddFile(path: string) {
		if (!project) return;
		const created = addFile(project, path, '');
		if (!created) {
			pushConsole('warn', [`Cannot add “${path}” — invalid or already exists.`]);
			return;
		}
		openFile(created.id);
	}

	function onRenameFile(id: string, path: string) {
		if (!project) return;
		if (!renameFile(project, id, path)) pushConsole('warn', [`Cannot rename to “${path}”.`]);
	}

	// --- delete confirmation ---------------------------------------------------
	// Every destructive tree action funnels through here: one popup describing
	// the action, plus a "Don't ask again" checkbox persisted to localStorage.
	const SKIP_DELETE_KEY = 'mc-skip-delete-confirm';
	let deleteAsk = $state<null | { title: string; message: string; run: () => unknown }>(null);

	function deleteConfirmSkipped(): boolean {
		try {
			return localStorage.getItem(SKIP_DELETE_KEY) === 'true';
		} catch {
			return false;
		}
	}

	function askDelete(title: string, message: string, run: () => unknown) {
		if (deleteConfirmSkipped()) {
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
			try {
				localStorage.setItem(SKIP_DELETE_KEY, 'true');
			} catch {
				/* private mode — confirmation simply stays on */
			}
		}
		void ask.run();
	}

	function setDeleteConfirm(on: boolean) {
		try {
			if (on) localStorage.removeItem(SKIP_DELETE_KEY);
			else localStorage.setItem(SKIP_DELETE_KEY, 'true');
		} catch {
			/* private mode — best effort */
		}
	}

	function onDeleteFile(id: string) {
		if (!project) return;
		const file = project.files.find((f) => f.id === id);
		if (!file) return;
		askDelete('Delete file?', `Delete “${file.path}”? This cannot be undone.`, () => {
			if (!project) return;
			if (removeFile(project, id)) {
				closeTab(id);
			} else {
				pushConsole('warn', ['Cannot delete the last remaining file.']);
			}
		});
	}

	function onRenameFolder(oldPath: string, newPath: string) {
		if (!project) return;
		const movingFiles = project.files.filter(
			(f) => f.path === oldPath || f.path.startsWith(oldPath + '/')
		);
		const movingAssets = project.assets.filter((a) => a.path.startsWith(oldPath + '/'));
		if (movingFiles.length === 0 && movingAssets.length === 0) return;
		// Validate every target up front so a partial rename can never happen.
		const targets = new Map<string, string>();
		for (const f of movingFiles) {
			const rest = f.path === oldPath ? '' : f.path.slice(oldPath.length + 1);
			targets.set(f.id, rest ? `${newPath}/${rest}` : newPath);
		}
		const assetTargets = new Map<string, string>();
		for (const a of movingAssets) {
			assetTargets.set(a.id, `${newPath}/${a.path.slice(oldPath.length + 1)}`);
		}
		for (const [, t] of [...targets, ...assetTargets]) {
			if (!normalizePath(t)) {
				pushConsole('warn', [`Cannot rename to “${newPath}”.`]);
				return;
			}
		}
		const occupied = new Set([
			...project.files.filter((f) => !targets.has(f.id)).map((f) => f.path),
			...project.assets.filter((a) => !assetTargets.has(a.id)).map((a) => a.path)
		]);
		for (const [, t] of [...targets, ...assetTargets]) {
			if (occupied.has(t)) {
				pushConsole('warn', [`Cannot rename to “${newPath}” — target already exists.`]);
				return;
			}
		}
		for (const f of movingFiles) {
			const file = project.files.find((x) => x.id === f.id);
			if (file) {
				file.path = targets.get(f.id) as string;
				file.updatedAt = Date.now();
			}
		}
		for (const [id, t] of assetTargets) {
			void renameAsset(project, id, t);
		}
		pushConsole('system', [`Renamed folder “${oldPath}” to “${newPath}”.`]);
	}

	function onDeleteFolder(dirPath: string) {
		if (!project) return;
		const doomed = project.files.filter(
			(f) => f.path === dirPath || f.path.startsWith(dirPath + '/')
		);
		const doomedAssets = project.assets.filter((a) => a.path.startsWith(dirPath + '/'));
		const n = doomed.length + doomedAssets.length;
		if (n === 0) return;
		askDelete(
			'Delete folder?',
			`Delete folder “${dirPath}” and its ${n} file${n === 1 ? '' : 's'}? This cannot be undone.`,
			() => {
				if (!project) return;
				for (const f of doomed) {
					removeFile(project, f.id);
					closeTab(f.id);
				}
				for (const a of doomedAssets) void removeAsset(project, a.id);
			}
		);
	}

	async function onUploadAssets(list: FileList) {
		if (!project) return;
		for (const file of Array.from(list)) {
			// Text/code uploads skip the asset bin entirely: they become
			// editable project files and open in the editor like any file.
			if (await isEditableTextUpload(file)) {
				await addUploadAsFile(file);
				continue;
			}
			const result = await addAsset(project, file);
			if (result.ok) {
				pushConsole('system', [`Uploaded ${result.asset.path} (${result.asset.size} bytes).`]);
				// F8: one-time notice — huge assets still save, but the live
				// preview skips inlining them (see build-doc budgets).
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

	/** Insert an uploaded text file as an editable project file and open it. */
	async function addUploadAsFile(file: File) {
		if (!project) return;
		const base = normalizePath(file.name);
		if (!base) {
			pushConsole('warn', [`“${file.name}” is invalid or already exists.`]);
			return;
		}
		let text: string;
		try {
			text = await file.text();
		} catch {
			pushConsole('warn', [`Could not read “${file.name}” as text.`]);
			return;
		}
		let target = base;
		let n = 2;
		while (project.files.some((f) => f.path === target)) {
			const dot = base.lastIndexOf('.');
			target = dot === -1 ? `${base}-${n}` : `${base.slice(0, dot)}-${n}${base.slice(dot)}`;
			n += 1;
		}
		const created = addFile(project, target, text);
		if (!created) {
			pushConsole('warn', [`Cannot add “${file.name}” — invalid or already exists.`]);
			return;
		}
		openFile(created.id);
		pushConsole('system', [`Added ${target} to the editor. (${file.size} bytes)`]);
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

	// --- asset preview ---------------------------------------------------------
	// Uploaded assets are binary blobs, not editor files — clicking one opens
	// this viewer (image/video/audio/text preview, download, delete) instead
	// of doing nothing.
	let previewAssetId = $state<string | null>(null);
	const previewAsset = $derived(
		project?.assets.find((a) => a.id === previewAssetId) ?? null
	);

	function onOpenAsset(id: string) {
		previewAssetId = id;
	}

	async function onOpenAssetAsFile(id: string) {
		if (!project) return;
		const asset: ProjectAsset | undefined = project.assets.find((a) => a.id === id);
		if (!asset) return;
		if (asset.size > MAX_VIEW_TEXT_BYTES) {
			pushConsole('warn', [`${asset.path} is too large to open in the editor.`]);
			return;
		}
		let text: string;
		try {
			text = await asset.blob.text();
		} catch {
			pushConsole('warn', [`Could not read ${asset.path} as text.`]);
			return;
		}
		// Deconflict: keep the asset; pick a free editor path.
		let target = asset.path;
		let n = 2;
		while (project.files.some((f) => f.path === target)) {
			const dot = asset.path.lastIndexOf('.');
			target =
				dot === -1
					? `${asset.path}-${n}`
					: `${asset.path.slice(0, dot)}-${n}${asset.path.slice(dot)}`;
			n += 1;
		}
		const created = addFile(project, target, text);
		if (!created) {
			pushConsole('warn', [`Cannot open “${asset.path}” in the editor.`]);
			return;
		}
		previewAssetId = null;
		openFile(created.id);
		pushConsole('system', [`Opened ${asset.path} in the editor as ${target}.`]);
	}

	async function onDeletePreviewAsset(id: string) {
		await onDeleteAsset(id);
		previewAssetId = null;
	}

	function promptNewFile() {
		const path = window.prompt('New file path (e.g. utils.js or pages/about.html)');
		if (path) onAddFile(path);
	}

	// --- commands ----------------------------------------------------------------
	const commands = $derived<Command[]>([
		...(project
			? [
					{
						id: 'run',
						title: 'Run preview',
						hint: 'Ctrl/Cmd+Enter',
						keywords: 'execute reload',
						run: runNow
					} satisfies Command,
					{
						id: 'save',
						title: 'Save now (local)',
						hint: 'Ctrl/Cmd+S',
						keywords: 'persist flush',
						run: () => void saveNow()
					} satisfies Command,
					{
						id: 'download',
						title: 'Download project (.zip)',
						keywords: 'export save file archive',
						run: () => void downloadProject()
					} satisfies Command,
					...(activeFile && isMarkdown(activeFile.path)
						? [
								{
									id: 'md-preview',
									title: mdPreview ? 'Show markdown source' : 'Preview rendered markdown',
									keywords: 'render write preview',
									run: () => (mdPreview = !mdPreview)
								} satisfies Command
							]
						: []),
					...(activeFile && isSql(activeFile.path)
						? [
								{
									id: 'sql-run',
									title: 'Execute SQL query',
									hint: 'Ctrl/Cmd+Enter',
									keywords: 'run query execute database sqlite sql',
									run: () => void runSqlQuery()
								} satisfies Command,
								{
									id: 'sql-reset',
									title: 'Reset SQLite database',
									keywords: 'database reset drop clear tables in-memory sql',
									run: () => void resetSqlDb()
								} satisfies Command
							]
						: []),
					...sortFiles(project.files).map(
						(f) =>
							({
								id: `file:${f.id}`,
								title: `Go to file: ${f.path}`,
								keywords: 'open switch',
								filePath: f.path,
								run: () => {
									openFile(f.id);
									if (isMobile) mobileTab = 'editor';
								}
							}) satisfies Command
					)
				]
			: []),
		{
			id: 'new-file',
			title: 'New file…',
			keywords: 'create add',
			run: promptNewFile
		},
		{
			id: 'theme',
			title: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
			keywords: 'dark light appearance',
			run: () => (theme = theme === 'dark' ? 'light' : 'dark')
		},
		{
			id: 'clear-console',
			title: 'Clear console',
			keywords: 'log output',
			run: () => (entries = [])
		},
		{
			id: 'delete-confirm',
			title: deleteConfirmSkipped() ? 'Ask before deleting' : "Don't ask before deleting",
			keywords: 'confirm delete dialog prompt',
			run: () => setDeleteConfirm(deleteConfirmSkipped())
		},
		{
			id: 'show-files',
			title: 'Show files',
			keywords: 'panel view file tree explorer',
			run: () => {
				if (isMobile) mobileTab = 'files';
			}
		},
		{
			id: 'show-editor',
			title: 'Show editor',
			keywords: 'panel view code',
			run: () => (mobileTab = 'editor')
		},
		{
			id: 'show-preview',
			title: 'Show preview',
			keywords: 'panel view',
			run: () => (mobileTab = 'preview')
		},
		{
			id: 'show-console',
			title: 'Show console',
			keywords: 'panel view log',
			run: () => (mobileTab = 'console')
		},
		{
			id: 'about',
			title: 'About ManualCode & User Guide',
			keywords: 'help manual info guide documentation support languages what is',
			run: () => (aboutOpen = true)
		}
	]);

	function onGlobalKeydown(event: KeyboardEvent) {
		const mod = event.ctrlKey || event.metaKey;
		if (mod && event.key.toLowerCase() === 'k' && !event.shiftKey) {
			event.preventDefault();
			paletteOpen = !paletteOpen;
		} else if (mod && event.shiftKey && event.key.toLowerCase() === 'p') {
			event.preventDefault();
			paletteOpen = true;
		} else if (mod && event.key === 'Enter') {
			event.preventDefault();
			if (activeFile && isSql(activeFile.path)) {
				void runSqlQuery();
			} else {
				runNow();
			}
		} else if (mod && event.key.toLowerCase() === 's') {
			event.preventDefault();
			void saveNow();
		}
	}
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
{:else if isMobile}
	<!-- Mobile: tabbed view with all 4 workbench panels -->
	<div class="flex h-full flex-col">
		<HeaderBar
			name={project.name}
			onnamechange={(n) => (project!.name = n)}
			onsave={() => void saveNow()}
			ondownload={() => void downloadProject()}
			onabout={() => (aboutOpen = true)}
		/>
		<div class="flex h-9 shrink-0 border-b border-paper-200 bg-paper-100 dark:border-ink-800 dark:bg-ink-900">
			{#each [['files', '01 Files'], ['editor', '02 Editor'], ['preview', '03 Preview'], ['console', '04 Console']] as [tab, label] (tab)}
				<button
					type="button"
					class="flex flex-1 items-center justify-center gap-1 text-[11px] uppercase tracking-wide transition-colors sm:text-[12px] {mobileTab ===
					tab
						? 'border-b-2 border-marker-500 font-semibold text-ink-900 dark:text-marker-300'
						: 'text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100'}"
					onclick={() => (mobileTab = tab as 'files' | 'editor' | 'preview' | 'console')}
				>
					<span>{label}</span>
					{#if tab === 'console' && entries.length > 0}
						<span
							class="rounded bg-paper-200 px-1 py-0.2 font-mono text-[9px] text-ink-600 dark:bg-ink-800 dark:text-ink-300"
						>
							{entries.length}
						</span>
					{/if}
				</button>
			{/each}
		</div>

		<div class="min-h-0 flex-1">
			{#if mobileTab === 'files'}
				<div class="h-full min-h-0">
					<FileTree
						files={project.files}
						assets={project.assets}
						{activeId}
						{theme}
						onselect={(id) => {
							openFile(id);
							mobileTab = 'editor';
						}}
						onadd={onAddFile}
						onrename={onRenameFile}
						ondelete={onDeleteFile}
						onupload={(list) => void onUploadAssets(list)}
						ondeleteasset={(id) => void onDeleteAsset(id)}
						onopenasset={onOpenAsset}
						ondeletefolder={onDeleteFolder}
						onrenamefolder={onRenameFolder}
						ontheme={() => (theme = theme === 'dark' ? 'light' : 'dark')}
					/>
				</div>
			{:else if mobileTab === 'editor'}
				<div class="flex h-full flex-col">
					<div
						class="flex gap-1 overflow-x-auto border-b border-paper-200 bg-paper-100 px-1 py-1 dark:border-ink-800 dark:bg-ink-900"
					>
						{#each openFiles as f (f.id)}
							<span
								class="group flex shrink-0 cursor-pointer items-center gap-1.5 px-2 py-0.5 font-mono text-[11px] {f.id ===
								activeId
									? 'bg-marker-500/20 text-marker-700 dark:text-marker-300'
									: 'text-ink-500 dark:text-ink-400'}"
								role="button"
								tabindex="0"
								title={f.path}
								onclick={() => openFile(f.id)}
								onkeydown={(e) => e.key === 'Enter' && openFile(f.id)}
								onauxclick={(e) => {
									if (e.button === 1) closeTab(f.id);
								}}
							>
								<FileIcon path={f.path} size={12} class="shrink-0" />
								<span class="truncate">{f.path}</span>
								<button
									type="button"
									aria-label="Close {f.path}"
									class="flex h-5 w-5 shrink-0 items-center justify-center border border-transparent text-[13px] leading-none text-ink-500 hover:border-signal-red hover:text-signal-red dark:text-ink-400"
									onclick={(e) => {
										e.stopPropagation();
										closeTab(f.id);
									}}
								>
									✕
								</button>
							</span>
						{/each}
						{#if activeFile && isMarkdown(activeFile.path)}
							<div class="ml-auto flex shrink-0 items-center border border-paper-300 dark:border-ink-700">
								<button
									type="button"
									class="px-2 py-0.5 text-[11px] {mdPreview
										? 'text-ink-500 dark:text-ink-400'
										: 'bg-marker-500 text-ink-950'}"
									onclick={() => (mdPreview = false)}
								>
									Write
								</button>
								<button
									type="button"
									class="px-2 py-0.5 text-[11px] {mdPreview
										? 'bg-marker-500 text-ink-950'
										: 'text-ink-500 dark:text-ink-400'}"
									onclick={() => (mdPreview = true)}
								>
									Preview
								</button>
							</div>
						{/if}
						{#if activeFile && isSql(activeFile.path)}
							<div class="ml-auto flex shrink-0 items-center gap-1.5">
								<button
									type="button"
									class="flex items-center gap-1 rounded bg-marker-500 px-2 py-0.5 text-[11px] font-semibold text-ink-950 hover:bg-marker-400 disabled:opacity-50"
									title="Execute SQL (Ctrl+Enter / Cmd+Enter)"
									onclick={runSqlQuery}
									disabled={sqlRunning}
								>
									<span>▶ Run</span>
									<span class="hidden text-[10px] font-normal opacity-80 sm:inline">(Ctrl+Enter)</span>
								</button>
							</div>
						{/if}
					</div>
					<div class="min-h-0 flex-1">
						{#if activeFile}
							<div class="h-full min-h-0" class:hidden={mdPreview && isMarkdown(activeFile.path)}>
								<Editor file={activeFile} {theme} onchange={onchangeContent} />
							</div>
							{#if mdPreview && isMarkdown(activeFile.path)}
								<MarkdownView content={activeFile.content} {theme} />
							{/if}
						{:else}
							<div class="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-[12px] text-ink-400">
								<span>No file open — pick one from the file tree.</span>
								<button
									type="button"
									class="border border-marker-500 bg-marker-500/10 px-3 py-1 text-[11px] font-semibold text-ink-900 dark:text-marker-300"
									onclick={() => (mobileTab = 'files')}
								>
									Open Files
								</button>
							</div>
						{/if}
					</div>
				</div>
			{:else if mobileTab === 'preview'}
				{#if activeFile && isSql(activeFile.path)}
					<SqlResults
						outcome={sqlOutcome}
						schemas={sqlSchemas}
						isRunning={sqlRunning}
						onrun={runSqlQuery}
						onreset={resetSqlDb}
						onclear={clearSqlResults}
						onquickquery={onQuickSqlQuery}
					/>
				{:else}
					<PreviewPane {doc} {runToken} onconsole={pushConsole} onstatus={onPreviewStatus} />
				{/if}
			{:else}
				<ConsolePanel {entries} onclear={() => (entries = [])} />
			{/if}
		</div>
	</div>
{:else}
	<!-- Desktop / Tablet: file tree / editor / preview / console, resizable with collapsible sidebar -->
	<div class="flex h-full flex-col">
		<HeaderBar
			name={project.name}
			onnamechange={(n) => (project!.name = n)}
			onsave={() => void saveNow()}
			ondownload={() => void downloadProject()}
			onabout={() => (aboutOpen = true)}
		/>
		<div class="flex min-h-0 flex-1">
			<aside
				class="min-w-[140px] shrink-0"
				style="width: {treeW}px"
			>
					<FileTree
						files={project.files}
						assets={project.assets}
						{activeId}
						{theme}
						onselect={(id) => openFile(id)}
						onadd={onAddFile}
						onrename={onRenameFile}
						ondelete={onDeleteFile}
						onupload={(list) => void onUploadAssets(list)}
						ondeleteasset={(id) => void onDeleteAsset(id)}
						onopenasset={onOpenAsset}
						ondeletefolder={onDeleteFolder}
						onrenamefolder={onRenameFolder}
						ontheme={() => (theme = theme === 'dark' ? 'light' : 'dark')}
					/>
				</aside>
			<Splitter direction="x" ondelta={onTreeSplitterDelta} onend={persistPanes} />

			<section class="flex min-w-0 flex-1 flex-col border-b border-paper-200 dark:border-ink-800">
				<div
					class="flex h-8 shrink-0 items-center gap-1 overflow-x-auto border-b border-paper-200 bg-paper-100 px-1 dark:border-ink-800 dark:bg-ink-900"
				>
					<span class="pane-label ml-1 mr-2">02 Editor</span>
					{#each openFiles as f (f.id)}
						<span
							class="group flex shrink-0 cursor-pointer items-center gap-1.5 px-2 py-0.5 font-mono text-[11px] {f.id ===
							activeId
								? 'bg-marker-500/20 text-marker-700 dark:text-marker-300'
								: 'text-ink-500 hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-100'}"
							role="button"
							tabindex="0"
							title="{f.path} — click to switch, middle-click to close"
							onclick={() => openFile(f.id)}
							onkeydown={(e) => e.key === 'Enter' && openFile(f.id)}
							onauxclick={(e) => {
								if (e.button === 1) closeTab(f.id);
							}}
						>
							<FileIcon path={f.path} size={12} class="shrink-0" />
							<span class="truncate">{f.path}</span>
							<button
								type="button"
								aria-label="Close {f.path}"
								class="flex h-5 w-5 shrink-0 items-center justify-center border border-transparent text-[13px] leading-none text-ink-500 hover:border-signal-red hover:text-signal-red dark:text-ink-400"
								onclick={(e) => {
									e.stopPropagation();
									closeTab(f.id);
								}}
							>
								✕
							</button>
						</span>
					{/each}
					{#if activeFile && isMarkdown(activeFile.path)}
						<div class="ml-auto flex shrink-0 items-center border border-paper-300 dark:border-ink-700">
							<button
								type="button"
								class="px-2 py-0.5 text-[11px] {mdPreview
									? 'text-ink-500 hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-100'
									: 'bg-marker-500 text-ink-950'}"
								onclick={() => (mdPreview = false)}
							>
								Write
							</button>
							<button
								type="button"
								class="px-2 py-0.5 text-[11px] {mdPreview
									? 'bg-marker-500 text-ink-950'
									: 'text-ink-500 hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-100'}"
								onclick={() => (mdPreview = true)}
							>
								Preview
							</button>
						</div>
					{/if}
					{#if activeFile && isSql(activeFile.path)}
						<div class="ml-auto flex shrink-0 items-center gap-1.5">
							<button
								type="button"
								class="flex items-center gap-1 rounded bg-marker-500 px-2 py-0.5 text-[11px] font-semibold text-ink-950 hover:bg-marker-400 disabled:opacity-50"
								title="Execute SQL (Ctrl+Enter / Cmd+Enter)"
								onclick={runSqlQuery}
								disabled={sqlRunning}
							>
								<span>▶ Run</span>
								<span class="hidden text-[10px] font-normal opacity-80 sm:inline">(Ctrl+Enter)</span>
							</button>
						</div>
					{/if}
				</div>
				<div class="min-h-0 flex-1">
					{#if activeFile}
						<div class="h-full min-h-0" class:hidden={mdPreview && isMarkdown(activeFile.path)}>
							<Editor file={activeFile} {theme} onchange={onchangeContent} />
						</div>
						{#if mdPreview && isMarkdown(activeFile.path)}
							<MarkdownView content={activeFile.content} {theme} />
						{/if}
					{:else}
						<div class="flex h-full items-center justify-center text-[12px] text-ink-400">
							No file open — pick one from the file tree.
						</div>
					{/if}
				</div>
			</section>

			<Splitter direction="x" ondelta={onRightSplitterDelta} onend={persistPanes} />

			<div class="flex min-w-[280px] shrink-0 flex-col" style="width: {rightW}px">
				<div class="min-h-0 flex-1">
					{#if activeFile && isSql(activeFile.path)}
						<SqlResults
							outcome={sqlOutcome}
							schemas={sqlSchemas}
							isRunning={sqlRunning}
							onrun={runSqlQuery}
							onreset={resetSqlDb}
							onclear={clearSqlResults}
							onquickquery={onQuickSqlQuery}
						/>
					{:else}
						<PreviewPane {doc} {runToken} onconsole={pushConsole} onstatus={onPreviewStatus} />
					{/if}
				</div>
				<Splitter
					direction="y"
					ondelta={(d) => (consoleH = clamp(consoleH - d, 80, 640))}
					onend={persistPanes}
				/>
				<div
					class="min-h-[80px] shrink-0"
					style="height: {consoleH}px"
				>
					<ConsolePanel {entries} onclear={() => (entries = [])} />
				</div>
			</div>
		</div>
	</div>
{/if}

{#if paletteOpen}
	<CommandPalette {commands} onclose={() => (paletteOpen = false)} />
{/if}

<AboutModal open={aboutOpen} onclose={() => (aboutOpen = false)} />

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

