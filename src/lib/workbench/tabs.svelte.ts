import type { ProjectFile } from '$lib/types';
import { sortFiles } from '$lib/project/local-project';

const TABS_KEY = 'mc-open-tabs';

export interface TabStore {
	readonly openIds: string[];
	readonly activeId: string;
	openFiles(files: ProjectFile[]): ProjectFile[];
	open(id: string): void;
	close(id: string): void;
	restore(files: ProjectFile[], projectId?: string): void;
	persist(): void;
}

export function createTabStore(): TabStore {
	let openIds = $state<string[]>([]);
	let activeId = $state('');
	let currentProjectId = 'local-default';

	function storageKey(projectId: string): string {
		return projectId === 'local-default' ? TABS_KEY : `${TABS_KEY}:${projectId}`;
	}

	function persist() {
		try {
			localStorage.setItem(storageKey(currentProjectId), JSON.stringify({ open: openIds, active: activeId }));
		} catch {
			/* private mode */
		}
	}

	function open(id: string) {
		if (!openIds.includes(id)) openIds.push(id);
		activeId = id;
		persist();
	}

	function close(id: string) {
		const i = openIds.indexOf(id);
		if (i === -1) return;
		openIds.splice(i, 1);
		if (activeId === id) activeId = openIds[Math.min(i, openIds.length - 1)] ?? '';
		persist();
	}

	function restore(files: ProjectFile[], projectId = 'local-default') {
		currentProjectId = projectId;
		const ordered = sortFiles(files);
		const first = ordered.find((f) => f.path === 'index.html') ?? ordered[0];
		let restored: { open?: string[]; active?: string } | null = null;
		try {
			restored = JSON.parse(localStorage.getItem(storageKey(projectId)) ?? 'null');
		} catch {
			/* malformed */
		}
		const validOpen = (restored?.open ?? []).filter((id) => files.some((f) => f.id === id));
		openIds = validOpen.length > 0 ? validOpen : first ? [first.id] : [];
		activeId =
			restored?.active && openIds.includes(restored.active)
				? restored.active
				: (first?.id ?? '');
		if (activeId && !openIds.includes(activeId)) openIds.unshift(activeId);
	}

	return {
		get openIds() {
			return openIds;
		},
		get activeId() {
			return activeId;
		},
		openFiles(files: ProjectFile[]) {
			return openIds
				.map((id) => files.find((f) => f.id === id) ?? null)
				.filter((f): f is ProjectFile => f !== null);
		},
		open,
		close,
		restore,
		persist
	};
}
