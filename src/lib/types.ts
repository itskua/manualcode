import type { LanguageId } from '$lib/languages/registry';

/** A single text file in a project. Binary assets are modeled separately (stage 2+). */
export interface ProjectFile {
	id: string;
	path: string;
	content: string;
	updatedAt: number;
}

export type FileLanguage = LanguageId;

/** A binary asset (image, font, …) stored as a Blob. */
export interface ProjectAsset {
	id: string;
	path: string;
	mime: string;
	size: number;
	blob: Blob;
	updatedAt: number;
}

/** Local (IndexedDB) representation of a project. */
export interface LocalProject {
	id: string;
	name: string;
	files: ProjectFile[];
	assets: ProjectAsset[];
	savedAt: number;
	/** bumped on every local write; used later to detect unsynced-vs-server state */
	rev: number;
}

export type ConsoleLevel = 'log' | 'info' | 'warn' | 'error' | 'debug' | 'system';

export interface ConsoleEntry {
	id: number;
	level: ConsoleLevel;
	parts: string[];
	time: number;
}

export type PreviewStatus = 'idle' | 'loading' | 'ok' | 'stuck';

export type PreviewViewport = 'full' | 'tablet' | 'mobile';

export type ThemeName = 'dark' | 'light';
