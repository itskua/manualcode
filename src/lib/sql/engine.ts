/**
 * In-Memory SQLite Engine for ManualCode.
 * Maintains persistent database state across query runs.
 * In browser: uses sql.js (SQLite compiled to WebAssembly) vendored
 * same-origin (F3 — no privileged CDN script; pinned sql.js 1.12.0 in
 * `static/sql-wasm.{js,wasm}`). Sandbox-only CDN runtimes (Pyodide, Fengari)
 * and the Svelte `esm.sh` import map stay pinned but execute exclusively
 * inside the opaque-origin preview iframe (`sandbox="allow-scripts"`, no
 * `allow-same-origin`), so they cannot reach app-origin storage even if
 * compromised.
 * In Bun test environments: falls back to bun:sqlite.
 */

export interface SqlQueryResult {
	columns: string[];
	values: (string | number | null | Uint8Array)[][];
	/** True when the worker truncated rows beyond the display cap (F5). */
	truncated?: boolean;
	/** Full row count before truncation (when truncated). */
	totalRows?: number;
}

export interface TableColumn {
	name: string;
	type: string;
	pk: boolean;
	notnull: boolean;
}

export interface TableSchema {
	name: string;
	columns: TableColumn[];
	rowCount: number;
}

export interface SqlExecutionOutcome {
	success: boolean;
	results: SqlQueryResult[];
	durationMs: number;
	rowsAffected: number;
	tablesCreated: string[];
	error?: string;
	timestamp: number;
}

interface SqlJsDatabase {
	exec(sql: string): Array<{ columns: string[]; values: any[][] }>;
	close(): void;
	export(): Uint8Array;
}

// --- Browser worker client (F5) -------------------------------------------
// Main thread → Web Worker → sql.js. Timeout + terminate/restart guarantees
// the UI survives pathological queries. Bun/test path below is unchanged.

const SQL_TIMEOUT_MS = 15000;
const MAX_WORKER_ROWS = 2000;

let worker: Worker | null = null;
let workerSeq = 0;
const pending = new Map<
	number,
	{ resolve: (v: any) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }
>();

function getWorker(): Worker {
	if (worker) return worker;
	// Classic worker (not module): the worker runtime-loads the vendored UMD
	// build via importScripts, which does not exist in module workers.
	worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'classic' });
	worker.onmessage = (event: MessageEvent) => {
		const data = event.data as { id?: number } & Record<string, unknown>;
		if (typeof data.id !== 'number') return;
		const entry = pending.get(data.id);
		if (!entry) return;
		pending.delete(data.id);
		clearTimeout(entry.timer);
		entry.resolve(data);
	};
	worker.onerror = (event) => {
		// Fail all pending with the worker error; caller surfaces it.
		const err = new Error(
			`SQLite worker error: ${(event as ErrorEvent).message || 'unknown'}`
		);
		for (const [, entry] of pending) {
			clearTimeout(entry.timer);
			entry.reject(err);
		}
		pending.clear();
		terminateWorker();
	};
	return worker;
}

function terminateWorker() {
	if (worker) {
		try {
			worker.terminate();
		} catch {
			/* ignore */
		}
		worker = null;
	}
}

function failPending(err: Error) {
	for (const [, entry] of pending) {
		clearTimeout(entry.timer);
		entry.reject(err);
	}
	pending.clear();
}

function callWorker<T>(type: string, payload: Record<string, unknown> = {}): Promise<T> {
	const w = getWorker();
	const id = ++workerSeq;
	return new Promise<T>((resolve, reject) => {
		const timer = setTimeout(() => {
			// Timeout: terminate the hung worker so the UI recovers. The DB
			// held by that worker is discarded (documented in the error).
			pending.delete(id);
			failPending(new Error('SQLite execution timed out and was cancelled.'));
			terminateWorker();
			reject(
				new Error(
					`SQLite execution timed out after ${SQL_TIMEOUT_MS / 1000}s — the in-memory database was reset to keep the workbench responsive. Refine the query (add LIMIT) and retry.`
				)
			);
		}, SQL_TIMEOUT_MS);
		pending.set(id, { resolve: resolve as (v: any) => void, reject, timer });
		try {
			w.postMessage({ id, type, ...payload });
		} catch (err) {
			pending.delete(id);
			clearTimeout(timer);
			reject(err instanceof Error ? err : new Error(String(err)));
		}
	});
}

let dbInstance: SqlJsDatabase | any = null;

async function getBunDb(): Promise<any> {
	if (dbInstance) return dbInstance;
	// @ts-ignore
	const { Database } = await import('bun:sqlite');
	dbInstance = new Database(':memory:');
	dbInstance._isBun = true;
	return dbInstance;
}

/**
 * Cancels any in-flight SQLite work by terminating the worker. Pending
 * executions reject; the next call recreates a fresh worker + empty DB.
 * Used by Reset/Cancel controls to recover from hung queries (F5).
 */
export function cancelSqlExecution(reason = 'SQLite execution cancelled.'): void {
	failPending(new Error(reason));
	terminateWorker();
}

/**
 * Resets the in-memory SQLite database, dropping all tables and state.
 * Terminates the worker first so a hung query cannot block the reset (F5).
 */
export async function resetSqlDatabase(): Promise<void> {
	if (typeof window === 'undefined') {
		if (dbInstance) {
			try {
				dbInstance.close();
			} catch {}
			dbInstance = null;
		}
		await getBunDb();
		return;
	}
	cancelSqlExecution('SQLite database reset.');
	try {
		await callWorker<unknown>('reset');
	} catch {
		// Fresh worker will lazy-init on next exec/schema call.
		terminateWorker();
	}
}

/**
 * Executes one or more SQL statements against the persistent in-memory database.
 * Browser: Web Worker with timeout (F5). Bun/tests: direct bun:sqlite.
 * Returns structured result sets, timing, and error information.
 */
export async function executeSql(sql: string): Promise<SqlExecutionOutcome> {
	const trimmed = sql.trim();
	if (!trimmed) {
		return {
			success: true,
			results: [],
			durationMs: 0,
			rowsAffected: 0,
			tablesCreated: [],
			timestamp: Date.now()
		};
	}

	const t0 = performance.now();
	try {
		if (typeof window === 'undefined') {
			const db = await getBunDb();
			// Awaited (not bare return) so Bun adapter throws are caught below
			// and surface as error outcomes, matching the worker path.
			return await executeBun(db, trimmed, t0);
		}

		if (typeof Worker === 'undefined') {
			throw new Error('Web Workers are unavailable in this browser — cannot run SQLite safely.');
		}
		const res = await callWorker<{
			ok: boolean;
			results?: SqlQueryResult[];
			durationMs?: number;
			rowsAffected?: number;
			tablesCreated?: string[];
			timestamp?: number;
			error?: string;
		}>('exec', { sql: trimmed });
		if (!res.ok) throw new Error(res.error || 'SQLite execution failed.');
		return {
			success: true,
			results: Array.isArray(res.results) ? res.results : [],
			durationMs: typeof res.durationMs === 'number' ? res.durationMs : Math.round(performance.now() - t0),
			rowsAffected: typeof res.rowsAffected === 'number' ? res.rowsAffected : 0,
			tablesCreated: Array.isArray(res.tablesCreated) ? res.tablesCreated : [],
			timestamp: typeof res.timestamp === 'number' ? res.timestamp : Date.now()
		};
	} catch (err: any) {
		const durationMs = Math.round(performance.now() - t0);
		return {
			success: false,
			results: [],
			durationMs,
			rowsAffected: 0,
			tablesCreated: [],
			error: err instanceof Error ? err.message : String(err),
			timestamp: Date.now()
		};
	}
}

async function executeBun(db: any, trimmed: string, t0: number): Promise<SqlExecutionOutcome> {
	// Bun test adapter (unchanged semantics + worker-parity row caps).
	const statements = trimmed
		.split(';')
		.map((s: string) => s.trim())
		.filter(Boolean);

	const results: SqlQueryResult[] = [];
	let rowsAffected = 0;
	const tablesCreated: string[] = [];

	for (const stmt of statements) {
		if (/^select\b/i.test(stmt) || /^pragma\b/i.test(stmt)) {
			const query = db.query(stmt);
			const rows = query.values();
			// Get column names by running query with object return or columns()
			const sample = db.query(stmt).all();
			const columns = sample.length > 0 ? Object.keys(sample[0]) : [];
			const truncated = rows.length > MAX_WORKER_ROWS;
			results.push({
				columns,
				values: truncated ? rows.slice(0, MAX_WORKER_ROWS) : rows,
				truncated,
				totalRows: rows.length
			});
		} else {
			if (/^create\s+table\b/i.test(stmt)) {
				const match = /create\s+table\s+(?:if\s+not\s+exists\s+)?([^\s(]+)/i.exec(stmt);
				if (match) tablesCreated.push(match[1]);
			}
			const runResult = db.run(stmt);
			if (runResult && typeof runResult.changes === 'number') {
				rowsAffected += runResult.changes;
			}
		}
	}

	const durationMs = Math.round(performance.now() - t0);
	return {
		success: true,
		results,
		durationMs,
		rowsAffected,
		tablesCreated,
		timestamp: Date.now()
	};
}

/**
 * Returns schemas for all user tables in the SQLite database.
 */
export async function getSqlSchema(): Promise<TableSchema[]> {
	try {
		if (typeof window === 'undefined') {
			const db = await getBunDb();
			const rows = db.query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name;").all();
			const tableNames: string[] = rows.map((r: any) => r.name);
			const schemas: TableSchema[] = [];
			for (const name of tableNames) {
				if (name.includes('"') || name.includes("'") || name.includes('`')) continue;
				const colRows = db.query(`PRAGMA table_info("${name}");`).all();
				const columns = colRows.map((c: any) => ({
					name: c.name,
					type: c.type || 'TEXT',
					pk: Boolean(c.pk),
					notnull: Boolean(c.notnull)
				}));
				const countRow = db.query(`SELECT COUNT(*) as c FROM "${name}";`).get();
				schemas.push({ name, columns, rowCount: countRow ? Number(countRow.c) : 0 });
			}
			return schemas;
		}
		if (typeof Worker === 'undefined') return [];
		const res = await callWorker<{ ok: boolean; schemas?: TableSchema[] }>('schema');
		return res.ok && Array.isArray(res.schemas) ? res.schemas : [];
	} catch {
		return [];
	}
}
