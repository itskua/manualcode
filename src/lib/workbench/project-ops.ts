import type { LocalProject, ProjectAsset, ProjectFile } from '$lib/types';
import {
	addFile,
	normalizePath,
	removeAsset,
	removeFile,
	renameAsset
} from '$lib/project/local-project';
import { MAX_VIEW_TEXT_BYTES } from '$lib/files/asset-view';

export function deconflictPath(existingPaths: Iterable<string>, base: string): string {
	const used = new Set(existingPaths);
	if (!used.has(base)) return base;
	const dot = base.lastIndexOf('.');
	let n = 2;
	let candidate = base;
	while (used.has(candidate)) {
		candidate = dot === -1 ? `${base}-${n}` : `${base.slice(0, dot)}-${n}${base.slice(dot)}`;
		n += 1;
	}
	return candidate;
}

export function renameFolderInProject(
	project: LocalProject,
	oldPath: string,
	newPath: string
): { ok: true; moved: number } | { ok: false; error: string } {
	const cleanNew = normalizePath(newPath.trim().replace(/\/+$/, ''));
	if (!cleanNew) {
		return { ok: false, error: `Cannot rename to “${newPath}”.` };
	}

	const movingFiles = project.files.filter(
		(f) => f.path === oldPath || f.path.startsWith(oldPath + '/')
	);
	const movingAssets = project.assets.filter((a) => a.path.startsWith(oldPath + '/'));
	if (movingFiles.length === 0 && movingAssets.length === 0) {
		return { ok: true, moved: 0 };
	}

	// Validate and normalize every target up front so a partial rename can never happen.
	const targets = new Map<string, string>();
	for (const f of movingFiles) {
		const rest = f.path === oldPath ? '' : f.path.slice(oldPath.length + 1);
		const normalized = normalizePath(rest ? `${cleanNew}/${rest}` : cleanNew);
		if (!normalized) return { ok: false, error: `Cannot rename to “${newPath}”.` };
		targets.set(f.id, normalized);
	}
	const assetTargets = new Map<string, string>();
	for (const a of movingAssets) {
		const normalized = normalizePath(`${cleanNew}/${a.path.slice(oldPath.length + 1)}`);
		if (!normalized) return { ok: false, error: `Cannot rename to “${newPath}”.` };
		assetTargets.set(a.id, normalized);
	}
	const occupied = new Set([
		...project.files.filter((f) => !targets.has(f.id)).map((f) => f.path),
		...project.assets.filter((a) => !assetTargets.has(a.id)).map((a) => a.path)
	]);
	for (const [, target] of [...targets, ...assetTargets]) {
		if (occupied.has(target)) {
			return { ok: false, error: `Cannot rename to “${newPath}” — target already exists.` };
		}
	}

	const now = Date.now();
	for (const f of movingFiles) {
		const file = project.files.find((x) => x.id === f.id);
		if (file) {
			file.path = targets.get(f.id) as string;
			file.updatedAt = now;
		}
	}
	for (const [id, target] of assetTargets) {
		void renameAsset(project, id, target);
	}
	return { ok: true, moved: movingFiles.length + movingAssets.length };
}

export function collectFolderItems(project: LocalProject, dirPath: string): {
	files: ProjectFile[];
	assets: ProjectAsset[];
} {
	return {
		files: project.files.filter((f) => f.path === dirPath || f.path.startsWith(dirPath + '/')),
		assets: project.assets.filter((a) => a.path.startsWith(dirPath + '/'))
	};
}

export function deleteFolderItems(
	project: LocalProject,
	files: ProjectFile[],
	assets: ProjectAsset[],
	onFileRemoved: (id: string) => void
): void {
	for (const f of files) {
		if (removeFile(project, f.id)) {
			onFileRemoved(f.id);
		}
	}
	for (const a of assets) {
		void removeAsset(project, a.id);
	}
}

function allProjectPaths(project: LocalProject): string[] {
	return [...project.files.map((f) => f.path), ...project.assets.map((a) => a.path)];
}

export async function addUploadedTextFile(
	project: LocalProject,
	file: File
): Promise<{ ok: true; file: ProjectFile } | { ok: false; error: string }> {
	const base = normalizePath(file.name);
	if (!base) {
		return { ok: false, error: `“${file.name}” has an invalid file path.` };
	}
	let text: string;
	try {
		text = await file.text();
	} catch {
		return { ok: false, error: `Could not read “${file.name}” as text.` };
	}
	const target = deconflictPath(allProjectPaths(project), base);
	const created = addFile(project, target, text);
	if (!created) {
		return { ok: false, error: `Cannot add “${file.name}” — invalid or already exists.` };
	}
	return { ok: true, file: created };
}

export async function openAssetAsEditorFile(
	project: LocalProject,
	assetId: string
): Promise<{ ok: true; file: ProjectFile; sourcePath: string } | { ok: false; error: string }> {
	const asset = project.assets.find((a) => a.id === assetId);
	if (!asset) return { ok: false, error: 'Asset not found.' };
	if (asset.size > MAX_VIEW_TEXT_BYTES) {
		return { ok: false, error: `${asset.path} is too large to open in the editor.` };
	}
	let text: string;
	try {
		text = await asset.blob.text();
	} catch {
		return { ok: false, error: `Could not read ${asset.path} as text.` };
	}
	const target = deconflictPath(allProjectPaths(project), asset.path);
	const created = addFile(project, target, text);
	if (!created) {
		return { ok: false, error: `Cannot open “${asset.path}” in the editor.` };
	}
	return { ok: true, file: created, sourcePath: asset.path };
}
