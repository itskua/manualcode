import type { LocalProject, ProjectFile, ThemeName } from '$lib/types';
import type { Command } from '$lib/palette/CommandPalette.svelte';
import { sortFiles } from '$lib/project/local-project';
import { isMarkdownPath, isSqlPath } from '$lib/languages/registry';
import type { MobileTab } from '$lib/workbench/layout.svelte';

export interface CommandContext {
	project: LocalProject | null;
	activeFile: ProjectFile | null;
	theme: ThemeName;
	mdPreview: boolean;
	previewExpanded: boolean;
	sidebarCollapsed: boolean;
	consoleCollapsed: boolean;
	isMobile: boolean;
	deleteConfirmSkipped: boolean;
	runNow: () => void;
	saveNow: () => void;
	downloadProject: () => void;
	shareProject: () => void;
	formatActiveFile: () => void;
	toggleMdPreview: () => void;
	togglePreviewExpanded: () => void;
	toggleSidebar: () => void;
	toggleConsole: () => void;
	runSqlQuery: () => void;
	resetSqlDb: () => void;
	openFile: (id: string) => void;
	promptNewFile: () => void;
	toggleTheme: () => void;
	clearConsole: () => void;
	toggleDeleteConfirm: () => void;
	setMobileTab: (tab: MobileTab) => void;
	openSearch: () => void;
	openProjects: () => void;
	openAbout: () => void;
}

export function buildWorkbenchCommands(ctx: CommandContext): Command[] {
	const projectCommands: Command[] = ctx.project
		? [
				{
					id: 'run',
					title: 'Run preview',
					hint: 'Ctrl/Cmd+Enter',
					keywords: 'execute reload',
					run: ctx.runNow
				},
				{
					id: 'save',
					title: 'Save now (local)',
					hint: 'Ctrl/Cmd+S',
					keywords: 'persist flush',
					run: ctx.saveNow
				},
				{
					id: 'download',
					title: 'Download project (.zip)',
					keywords: 'export save file archive',
					run: ctx.downloadProject
				},
				{
					id: 'share-link',
					title: 'Copy shareable link (#mc=…)',
					keywords: 'share url link copy export',
					run: ctx.shareProject
				},
				...(ctx.activeFile
					? [
							{
								id: 'format-file',
								title: 'Format current file',
								hint: 'Shift+Alt+F',
								keywords: 'prettier indent clean beautify code',
								run: ctx.formatActiveFile
							} satisfies Command
						]
					: []),
				...(ctx.activeFile && isMarkdownPath(ctx.activeFile.path)
					? [
							{
								id: 'md-preview',
								title: ctx.mdPreview ? 'Show markdown source' : 'Preview rendered markdown',
								keywords: 'render write preview',
								run: ctx.toggleMdPreview
							} satisfies Command
						]
					: []),
				...(ctx.activeFile && isSqlPath(ctx.activeFile.path)
					? [
							{
								id: 'sql-run',
								title: 'Execute SQL query',
								hint: 'Ctrl/Cmd+Enter',
								keywords: 'run query execute database sqlite sql',
								run: ctx.runSqlQuery
							} satisfies Command,
							{
								id: 'sql-reset',
								title: 'Reset SQLite database',
								keywords: 'database reset drop clear tables in-memory sql',
								run: ctx.resetSqlDb
							} satisfies Command
						]
					: []),
				...sortFiles(ctx.project.files).map(
					(f): Command => ({
						id: `file:${f.id}`,
						title: `Go to file: ${f.path}`,
						keywords: 'open switch',
						filePath: f.path,
						run: () => {
							ctx.openFile(f.id);
							if (ctx.isMobile) ctx.setMobileTab('editor');
						}
					})
				)
			]
		: [];

	return [
		...projectCommands,
		{
			id: 'search-files',
			title: 'Search in files…',
			hint: 'Ctrl/Cmd+Shift+F',
			keywords: 'find grep text regex jump line',
			run: ctx.openSearch
		},
		{
			id: 'projects',
			title: 'Projects & starter templates…',
			keywords: 'switch new create template workspace three svelte python sql',
			run: ctx.openProjects
		},
		{
			id: 'new-file',
			title: 'New file…',
			keywords: 'create add',
			run: ctx.promptNewFile
		},
		{
			id: 'theme',
			title: ctx.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
			keywords: 'dark light appearance',
			run: ctx.toggleTheme
		},
		{
			id: 'clear-console',
			title: 'Clear console',
			keywords: 'log output',
			run: ctx.clearConsole
		},
		{
			id: 'delete-confirm',
			title: ctx.deleteConfirmSkipped ? 'Ask before deleting' : "Don't ask before deleting",
			keywords: 'confirm delete dialog prompt',
			run: ctx.toggleDeleteConfirm
		},
		{
			id: 'show-files',
			title: 'Show files',
			keywords: 'panel view file tree explorer',
			run: () => {
				if (ctx.isMobile) ctx.setMobileTab('files');
			}
		},
		{
			id: 'show-editor',
			title: 'Show editor',
			keywords: 'panel view code',
			run: () => ctx.setMobileTab('editor')
		},
		{
			id: 'show-preview',
			title: 'Show preview',
			keywords: 'panel view',
			run: () => ctx.setMobileTab('preview')
		},
		{
			id: 'show-console',
			title: 'Show console',
			keywords: 'panel view log',
			run: () => ctx.setMobileTab('console')
		},
		{
			id: 'toggle-sidebar',
			title: ctx.sidebarCollapsed ? 'Show file tree sidebar' : 'Hide file tree sidebar',
			hint: 'Ctrl/Cmd+B',
			keywords: 'panel sidebar files explorer toggle',
			run: ctx.toggleSidebar
		},
		{
			id: 'toggle-console',
			title: ctx.consoleCollapsed ? 'Show console panel' : 'Collapse console panel',
			hint: 'Ctrl/Cmd+J',
			keywords: 'panel console logs toggle',
			run: ctx.toggleConsole
		},
		{
			id: 'toggle-expand-preview',
			title: ctx.previewExpanded ? 'Restore split layout' : 'Expand preview to full window',
			keywords: 'fullscreen maximize zoom focus preview',
			run: ctx.togglePreviewExpanded
		},
		{
			id: 'about',
			title: 'About ManualCode & User Guide',
			keywords: 'help manual info guide documentation support languages what is',
			run: ctx.openAbout
		}
	];
}
