/**
 * Minimal promise wrapper around IndexedDB. Deliberately dependency-free:
 * we need structured storage (files, later asset blobs) without a ~5MB ceiling.
 */
const DB_NAME = 'manualcode';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_ASSETS = 'assets';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
	if (dbPromise) return dbPromise;
	dbPromise = new Promise((resolve, reject) => {
		const req = indexedDB.open(DB_NAME, DB_VERSION);
		req.onupgradeneeded = () => {
			const db = req.result;
			if (!db.objectStoreNames.contains(STORE_PROJECTS)) db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
			if (!db.objectStoreNames.contains(STORE_ASSETS)) db.createObjectStore(STORE_ASSETS, { keyPath: 'key' });
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
	return dbPromise;
}

function tx<T>(store: string, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
	return openDb().then(
		(db) =>
			new Promise<T>((resolve, reject) => {
				const t = db.transaction(store, mode);
				const req = run(t.objectStore(store));
				req.onsuccess = () => resolve(req.result);
				req.onerror = () => reject(req.error);
			})
	);
}

export interface StoredProject {
	id: string;
	name: string;
	files: Array<{ id: string; path: string; content: string; updatedAt: number }>;
	savedAt: number;
	rev: number;
}

export interface StoredAsset {
	key: string; // `${projectId}:${assetId}`
	id: string;
	path: string;
	mime: string;
	size: number;
	blob: Blob;
	updatedAt: number;
}

export const idb = {
	getProject(id: string): Promise<StoredProject | undefined> {
		return tx<StoredProject | undefined>(STORE_PROJECTS, 'readonly', (s) => s.get(id));
	},
	getAllProjects(): Promise<StoredProject[]> {
		return tx<StoredProject[]>(STORE_PROJECTS, 'readonly', (s) => s.getAll());
	},
	putProject(project: StoredProject): Promise<IDBValidKey> {
		return tx(STORE_PROJECTS, 'readwrite', (s) => s.put(project));
	},
	deleteProject(id: string): Promise<undefined> {
		return tx(STORE_PROJECTS, 'readwrite', (s) => s.delete(id));
	},
	getAsset(key: string): Promise<StoredAsset | undefined> {
		return tx<StoredAsset | undefined>(STORE_ASSETS, 'readonly', (s) => s.get(key));
	},
	getAllAssets(): Promise<StoredAsset[]> {
		return tx<StoredAsset[]>(STORE_ASSETS, 'readonly', (s) => s.getAll());
	},
	putAsset(value: StoredAsset): Promise<IDBValidKey> {
		return tx(STORE_ASSETS, 'readwrite', (s) => s.put(value));
	},
	deleteAsset(key: string): Promise<undefined> {
		return tx(STORE_ASSETS, 'readwrite', (s) => s.delete(key));
	}
};
