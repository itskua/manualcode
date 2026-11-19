import type { LocalProject, ProjectAsset, ProjectFile } from '$lib/types';
import { idb, type StoredProject } from '$lib/idb';
import { defaultFiles, newId } from '$lib/project/template';
import { getTemplate, type TemplateId } from '$lib/project/templates';

const LOCAL_PROJECT_ID = 'local-default';
const ACTIVE_PROJECT_KEY = 'mc-active-project';

export interface ProjectSummary {
	id: string;
	name: string;
	fileCount: number;
	savedAt: number;
}

function readActiveProjectId(): string | null {
	try {
		return localStorage.getItem(ACTIVE_PROJECT_KEY);
	} catch {
		return null;
	}
}

function writeActiveProjectId(id: string): void {
	try {
		localStorage.setItem(ACTIVE_PROJECT_KEY, id);
	} catch {
		/* private mode */
	}
}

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

export async function listLocalProjects(): Promise<ProjectSummary[]> {
	const all = await idb.getAllProjects();
	return all
		.filter((p) => p && typeof p.id === 'string' && Array.isArray(p.files))
		.map((p) => ({
			id: p.id,
			name: p.name || 'Untitled manual',
			fileCount: p.files.length,
			savedAt: p.savedAt ?? 0
		}))
		.sort((a, b) => b.savedAt - a.savedAt);
}

export async function loadLocalProject(requestedId?: string): Promise<LocalProject> {
	const targetId = requestedId ?? readActiveProjectId() ?? LOCAL_PROJECT_ID;
	const stored = await idb.getProject(targetId);
	if (stored && Array.isArray(stored.files) && stored.files.length > 0) {
		const local = toLocal(stored);
		local.assets = await loadAssets(targetId);
		writeActiveProjectId(targetId);
		return local;
	}
	if (!requestedId) {
		const all = await idb.getAllProjects();
		const fallback = all
			.filter((p) => Array.isArray(p.files) && p.files.length > 0)
			.sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0))[0];
		if (fallback) {
			const local = toLocal(fallback);
			local.assets = await loadAssets(fallback.id);
			writeActiveProjectId(fallback.id);
			return local;
		}
	}
	const fresh: LocalProject = {
		id: requestedId ?? LOCAL_PROJECT_ID,
		name: 'Untitled manual',
		files: defaultFiles(),
		assets: [],
		savedAt: Date.now(),
		rev: 1
	};
	await idb.putProject(toStored(fresh));
	writeActiveProjectId(fresh.id);
	return fresh;
}

export async function createLocalProject(
	templateId: TemplateId = 'web',
	customName?: string
): Promise<LocalProject> {
	const tpl = getTemplate(templateId);
	const fresh: LocalProject = {
		id: newId('proj'),
		name: customName?.trim() || tpl.defaultName,
		files: tpl.createFiles(),
		assets: [],
		savedAt: Date.now(),
		rev: 1
	};
	await idb.putProject(toStored(fresh));
	writeActiveProjectId(fresh.id);
	return fresh;
}

export async function duplicateLocalProject(source: LocalProject): Promise<LocalProject> {
	const now = Date.now();
	const id = newId('proj');
	const copy: LocalProject = {
		id,
		name: `${source.name} (copy)`,
		files: source.files.map((f) => ({ ...f, id: newId('f'), updatedAt: now })),
		assets: source.assets.map((a) => ({ ...a, id: newId('a'), updatedAt: now })),
		savedAt: now,
		rev: 1
	};
	await idb.putProject(toStored(copy));
	for (const asset of copy.assets) {
		await idb.putAsset({
			key: `${copy.id}:${asset.id}`,
			id: asset.id,
			path: asset.path,
			mime: asset.mime,
			size: asset.size,
			blob: asset.blob,
			updatedAt: asset.updatedAt
		});
	}
	writeActiveProjectId(copy.id);
	return copy;
}

export async function saveImportedProject(project: LocalProject): Promise<LocalProject> {
	await idb.putProject(toStored(project));
	for (const asset of project.assets) {
		await idb.putAsset({
			key: `${project.id}:${asset.id}`,
			id: asset.id,
			path: asset.path,
			mime: asset.mime,
			size: asset.size,
			blob: asset.blob,
			updatedAt: asset.updatedAt
		});
	}
	writeActiveProjectId(project.id);
	return project;
}

export async function deleteLocalProject(projectId: string): Promise<boolean> {
	const all = await idb.getAllProjects();
	if (all.length <= 1) return false;
	await idb.deleteProject(projectId);
	const allAssets = await idb.getAllAssets();
	const prefix = `${projectId}:`;
	for (const asset of allAssets) {
		if (asset.key.startsWith(prefix)) {
			await idb.deleteAsset(asset.key);
		}
	}
	return true;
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

// Resource budgets (F8). Generous for normal web-dev (images, fonts, short
// audio/video) but bounded so one accidental drop cannot OOM the tab or
// wedge IndexedDB. Assets are never executed as code (only <img>/CSS url()
// data-URLs; never <script src>), so no type allowlist — size/count/total
// is the effective control.
export const MAX_ASSET_SIZE = 15 * 1024 * 1024; // 15 MB per file
export const MAX_ASSETS = 100;
export const MAX_ASSET_TOTAL = 100 * 1024 * 1024; // 100 MB all assets

export function quotaMessage(err: unknown): string {
	const name = (err as { name?: string })?.name || '';
	if (name === 'QuotaExceededError' || /quota/i.test(String(err))) {
		return 'Local storage quota exceeded — remove large assets (file tree → ✕), download a .zip backup first, then retry.';
	}
	return String(err);
}

export async function persistLocalProject(project: LocalProject): Promise<void> {
	project.savedAt = Date.now();
	project.rev += 1;
	try {
		await idb.putProject(toStored(project));
	} catch (err) {
		project.rev -= 1;
		throw new Error(quotaMessage(err));
	}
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
	if (file.size > MAX_ASSET_SIZE) {
		return {
			ok: false,
			error: `“${file.name}” is ${(file.size / 1048576).toFixed(1)} MB — limit is ${MAX_ASSET_SIZE / 1048576} MB per asset.`
		};
	}
	if (project.assets.length >= MAX_ASSETS) {
		return { ok: false, error: `Asset limit reached (${MAX_ASSETS}). Delete unused assets first.` };
	}
	const total = project.assets.reduce((n, a) => n + a.size, 0) + file.size;
	if (total > MAX_ASSET_TOTAL) {
		return {
			ok: false,
			error: `Project asset budget exceeded (${MAX_ASSET_TOTAL / 1048576} MB total). Delete unused assets first.`
		};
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
	try {
		await idb.putAsset({
			key: `${project.id}:${asset.id}`,
			id: asset.id,
			path: asset.path,
			mime: asset.mime,
			size: asset.size,
			blob: asset.blob,
			updatedAt: asset.updatedAt
		});
	} catch (err) {
		// Roll back the optimistic push so memory and IndexedDB stay in sync.
		const i = project.assets.findIndex((a) => a.id === asset.id);
		if (i !== -1) project.assets.splice(i, 1);
		return { ok: false, error: quotaMessage(err) };
	}
	return { ok: true, asset };
}

export async function removeAsset(project: LocalProject, assetId: string): Promise<boolean> {
	const i = project.assets.findIndex((a) => a.id === assetId);
	if (i === -1) return false;
	const [asset] = project.assets.splice(i, 1);
	await idb.deleteAsset(`${project.id}:${asset.id}`);
	return true;
}

export async function renameAsset(project: LocalProject, assetId: string, path: string): Promise<boolean> {
	const normalized = normalizePath(path);
	if (!normalized) return false;
	if (project.files.some((f) => f.path === normalized)) return false;
	if (project.assets.some((a) => a.id !== assetId && a.path === normalized)) return false;
	const asset = project.assets.find((a) => a.id === assetId);
	if (!asset) return false;
	asset.path = normalized;
	asset.updatedAt = Date.now();
	try {
		await idb.putAsset({
			key: `${project.id}:${asset.id}`,
			id: asset.id,
			path: asset.path,
			mime: asset.mime,
			size: asset.size,
			blob: asset.blob,
			updatedAt: asset.updatedAt
		});
	} catch {
		return false;
	}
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
	// SECURITY (F7): reject traversal/absolute/Windows segments so project
	// paths can never escape the intended directory on export (Zip Slip) and
	// stay consistent with the folder guard in FileTree (`commitAddFolder`).
	// Legitimate nesting (`dir/file.js`, `.keep`, dotfiles) still passes.
	let trimmed = raw.trim().replace(/\\/g, '/');
	// Absolute paths and Windows drive prefixes are rejected outright (F7):
	// project paths are always relative; silently stripping could mask a
	// confused-deputy input, while rejection surfaces it in the UI warning.
	if (/^\//.test(trimmed) || /^[A-Za-z]:\//.test(trimmed)) return '';
	if (!trimmed || trimmed.endsWith('/')) return '';
	// Decode percent-escapes once so `%2e%2e/` cannot smuggle `../`.
	try {
		trimmed = decodeURIComponent(trimmed);
	} catch {
		return '';
	}
	// Re-check after decoding: `%2Fabsolute` → `/absolute` still rejected.
	if (/^\//.test(trimmed) || /^[A-Za-z]:\//.test(trimmed)) return '';
	const segments = trimmed.split('/');
	for (const seg of segments) {
		if (!seg || seg === '.' || seg === '..') return '';
		// Control chars / DEL break zip tools and terminals.
		if (/[\0-\x1f\x7f]/.test(seg)) return '';
	}
	// Length + depth bounds keep pathological inputs out of IndexedDB/zips.
	if (trimmed.length > 256 || segments.length > 16) return '';
	if (segments.some((s) => s.length > 96)) return '';
	return segments.join('/');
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
