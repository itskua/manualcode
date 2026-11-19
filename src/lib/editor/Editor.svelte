<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import type { ProjectFile, ThemeName } from '$lib/types';
	import { detectLanguage, type LanguageId } from '$lib/languages/registry';
	import { createEditor, type CursorInfo, type EditorFacade } from '$lib/editor/cm';
	import { formatCode } from '$lib/editor/format';
	import type { EditorSession } from '$lib/workbench/editor-session.svelte';
	import EditorStatusBar from '$lib/editor/EditorStatusBar.svelte';

	const WRAP_KEY = 'mc-editor-wrap';
	const TAB_KEY = 'mc-editor-tabsize';

	let {
		file,
		theme,
		session,
		shareStateCache = true,
		revealTarget = null,
		onchange,
		onformaterror
	}: {
		file: ProjectFile;
		theme: ThemeName;
		session?: EditorSession;
		/** Secondary split editors pass false so two views never fight over one shared state cache. */
		shareStateCache?: boolean;
		revealTarget?: { fileId: string; line: number; col: number; token: number } | null;
		onchange: (content: string) => void;
		onformaterror?: (message: string) => void;
	} = $props();

	let host = $state<HTMLDivElement | null>(null);
	let facade = $state<EditorFacade | null>(null);
	let currentFileId = '';
	let currentFilePath = '';
	let lastEmittedContent: string | null = null;
	let wordWrap = $state(true);
	let tabSize = $state(2);
	let localOverrides = $state<Record<string, LanguageId>>({});
	let cursor = $state<CursorInfo>({ line: 1, col: 1, selectionLength: 0, lineCount: 1 });

	const detectedLanguage = $derived(detectLanguage(file.path));
	const overrideLanguage = $derived<LanguageId | null>(
		(session ? session.overrides[file.id] : localOverrides[file.id]) ?? null
	);
	const fileDiagnostics = $derived(session?.diagnosticsByPath[file.path] ?? []);

	function loadPrefs() {
		try {
			const savedWrap = localStorage.getItem(WRAP_KEY);
			if (savedWrap === 'false') wordWrap = false;
			const savedTab = Number(localStorage.getItem(TAB_KEY));
			if (savedTab === 2 || savedTab === 4) tabSize = savedTab;
		} catch {
			/* private mode */
		}
	}

	function toggleWrap() {
		wordWrap = !wordWrap;
		try {
			localStorage.setItem(WRAP_KEY, String(wordWrap));
		} catch {
			/* ignore */
		}
	}

	function cycleTabSize() {
		tabSize = tabSize === 2 ? 4 : 2;
		try {
			localStorage.setItem(TAB_KEY, String(tabSize));
		} catch {
			/* ignore */
		}
	}

	function selectLanguage(langId: LanguageId | null) {
		if (session) {
			session.setLanguageOverride(file.id, langId);
		} else {
			const next = { ...localOverrides };
			if (langId === null) delete next[file.id];
			else next[file.id] = langId;
			localOverrides = next;
		}
		const effective = langId ?? detectLanguage(file.path).id;
		void facade?.setLanguage(effective);
	}

	function formatCurrent() {
		const res = formatCode(file.content, file.path, {
			languageId: overrideLanguage,
			tabSize
		});
		if (!res.ok) {
			onformaterror?.(res.error);
			return;
		}
		if (res.changed) {
			lastEmittedContent = res.content;
			onchange(res.content);
			facade?.syncContent(file.id, res.content);
		}
	}

	function handleDocChange(content: string) {
		lastEmittedContent = content;
		onchange(content);
	}

	onMount(() => {
		loadPrefs();
		currentFileId = file.id;
		currentFilePath = file.path;
		lastEmittedContent = file.content;
		let alive = true;
		createEditor(host!, {
			fileId: file.id,
			content: file.content,
			path: file.path,
			theme,
			wordWrap,
			tabSize,
			languageOverride: overrideLanguage,
			stateCache: shareStateCache ? session?.states : undefined,
			onChange: handleDocChange,
			onCursor: (info) => (cursor = info)
		}).then((f) => {
			if (!alive) {
				f.destroy();
				return;
			}
			facade = f;
			const pendingOverride = overrideLanguage;
			if (pendingOverride) void f.setLanguage(pendingOverride);
			if (fileDiagnostics.length > 0) f.setDiagnostics(fileDiagnostics);
		});
		return () => {
			alive = false;
		};
	});

	onDestroy(() => {
		facade?.destroy();
		facade = null;
	});

	$effect(() => {
		facade?.setTheme(theme);
	});

	$effect(() => {
		facade?.setWordWrap(wordWrap);
	});

	$effect(() => {
		facade?.setTabSize(tabSize);
	});

	$effect(() => {
		facade?.setDiagnostics(fileDiagnostics);
	});

	$effect(() => {
		const f = file;
		const content = f.content;
		const override = overrideLanguage;
		const target = revealTarget;
		if (!facade) return;
		if (f.id !== currentFileId || f.path !== currentFilePath) {
			currentFileId = f.id;
			currentFilePath = f.path;
			lastEmittedContent = content;
			void facade.openFile(f.id, content, f.path, override).then(() => {
				if (target && target.fileId === f.id) {
					facade?.revealLine(target.line, target.col);
				}
				facade?.setDiagnostics(fileDiagnostics);
			});
		} else {
			if (content !== lastEmittedContent) {
				lastEmittedContent = content;
				facade.syncContent(f.id, content);
			}
			if (target && target.fileId === f.id) {
				facade.revealLine(target.line, target.col);
			}
		}
	});
</script>

<div class="flex h-full min-h-0 flex-col">
	<div bind:this={host} class="min-h-0 flex-1 overflow-hidden"></div>
	<EditorStatusBar
		{cursor}
		{detectedLanguage}
		{overrideLanguage}
		{wordWrap}
		{tabSize}
		errorCount={fileDiagnostics.length}
		onformat={formatCurrent}
		onselectlanguage={selectLanguage}
		ontogglewrap={toggleWrap}
		oncycletabsize={cycleTabSize}
	/>
</div>
