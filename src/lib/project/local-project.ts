import type { LocalProject, ProjectAsset, ProjectFile } from '$lib/types';
import { idb, type StoredAsset, type StoredProject } from '$lib/idb';
import { defaultFiles, newId } from '$lib/project/template';

const LOCAL_PROJECT_ID = 'local-default';

// Local-only: no size/count caps. Everything lives in the browser (IndexedDB)
// and exports to a .zip — but the preview still renders in-memory, so truly
// giant files will slow things down.

function toStored(p: LocalProject): StoredProject {
	return {
		id: p.id,
		name: p.name,
		files: p.files.map((f) => ({ id: f.id, path: f.path, content: f.content, updatedAt: f.updatedAt })),
		savedAt: p.savedAt,
		rev: p.rev
	};
}

function toLocal(s: StoredProject): LocalProject {
	return {
		id: s.id,
		name: s.name,
		files: s.files.map((f) => ({ ...f })),
		assets: [],
		savedAt: s.savedAt,
		rev: s.rev
	};
}

export async function loadLocalProject(): Promise<LocalProject> {
	const stored = await idb.getProject(LOCAL_PROJECT_ID);
	if (stored && Array.isArray(stored.files) && stored.files.length > 0) {
		const local = toLocal(stored);
		local.assets = await loadAssets(LOCAL_PROJECT_ID);
		return local;
	}
	const fresh: LocalProject = {
		id: LOCAL_PROJECT_ID,
		name: 'Untitled manual',
		files: defaultFiles(),
		assets: [],
		savedAt: Date.now(),
		rev: 1
	};
	await idb.putProject(toStored(fresh));
	return fresh;
}

async function loadAssets(projectId: string): Promise<ProjectAsset[]> {
	const all = await idb.getAllAssets();
	return all
		.filter((a) => a.key.startsWith(`${projectId}:`))
		.map((a) => ({
			id: a.id,
			path: a.path,
			mime: a.mime,
			size: a.size,
			blob: a.blob,
			updatedAt: a.updatedAt
		}));
}

export async function persistLocalProject(project: LocalProject): Promise<void> {
	project.savedAt = Date.now();
	project.rev += 1;
	await idb.putProject(toStored(project));
}

/** Store an uploaded asset locally (mock storage) after validation. */
export async function addAsset(
	project: LocalProject,
	file: File
): Promise<{ ok: true; asset: ProjectAsset } | { ok: false; error: string }> {
	const path = normalizePath(file.name);
	if (!path || project.files.some((f) => f.path === path) || project.assets.some((a) => a.path === path)) {
		return { ok: false, error: `“${file.name}” is invalid or already exists.` };
	}
	const asset: ProjectAsset = {
		id: newId('a'),
		path,
		mime: file.type || 'application/octet-stream',
		size: file.size,
		blob: file,
		updatedAt: Date.now()
	};
	project.assets.push(asset);
	await idb.putAsset({
		key: `${project.id}:${asset.id}`,
		id: asset.id,
		path: asset.path,
		mime: asset.mime,
		size: asset.size,
		blob: asset.blob,
		updatedAt: asset.updatedAt
	});
	return { ok: true, asset };
}

export async function removeAsset(project: LocalProject, assetId: string): Promise<boolean> {
	const i = project.assets.findIndex((a) => a.id === assetId);
	if (i === -1) return false;
	const [asset] = project.assets.splice(i, 1);
	await idb.deleteAsset(`${project.id}:${asset.id}`);
	return true;
}

export function updateFile(project: LocalProject, fileId: string, content: string): void {
	const file = project.files.find((f) => f.id === fileId);
	if (file) {
		file.content = content;
		file.updatedAt = Date.now();
	}
}

export function addFile(project: LocalProject, path: string, content = ''): ProjectFile | null {
	const normalized = normalizePath(path);
	if (!normalized || project.files.some((f) => f.path === normalized)) return null;
	const file: ProjectFile = { id: newId(), path: normalized, content, updatedAt: Date.now() };
	project.files.push(file);
	return file;
}

export function renameFile(project: LocalProject, fileId: string, path: string): boolean {
	const normalized = normalizePath(path);
	if (!normalized) return false;
	if (project.files.some((f) => f.id !== fileId && f.path === normalized)) return false;
	if (project.assets.some((a) => a.path === normalized)) return false;
	const file = project.files.find((f) => f.id === fileId);
	if (!file) return false;
	file.path = normalized;
	file.updatedAt = Date.now();
	return true;
}

export function removeFile(project: LocalProject, fileId: string): boolean {
	if (project.files.length <= 1) return false;
	const i = project.files.findIndex((f) => f.id === fileId);
	if (i === -1) return false;
	project.files.splice(i, 1);
	return true;
}

export function normalizePath(raw: string): string {
	const trimmed = raw.trim().replace(/^\/+/, '').replace(/\\/g, '/');
	if (!trimmed || trimmed.endsWith('/')) return '';
	return trimmed;
}

const DEFAULT_ORDER = ['index.html', 'style.css', 'script.js'];

export function sortFiles(files: ProjectFile[]): ProjectFile[] {
	return [...files].sort((a, b) => {
		const ai = DEFAULT_ORDER.indexOf(a.path);
		const bi = DEFAULT_ORDER.indexOf(b.path);
		if (ai !== -1 || bi !== -1) {
			return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
		}
		return a.path.localeCompare(b.path);
	});
}
