/**
 * SQLite Web Worker (F5).
 *
 * Runs sql.js off the main thread so a pathological query
 * (e.g. 5M-row recursive CTE, cartesian join) hangs only this worker —
 * the workbench UI, console bridge watchdog, and Refresh/Reset controls stay
 * responsive. The main thread enforces a timeout and terminates + recreates
 * the worker on expiry or explicit reset/cancel.
 *
 * Loaded by `engine.ts` via `new Worker(new URL('./worker.ts', import.meta.url))`.
 * sql.js is vendored same-origin (`/sql-wasm.js` + `/sql-wasm.wasm`, pinned
 * 1.12.0) — no CDN in the privileged path (F3).
 */

interface ExecRequest {
	id: number;
	type: 'exec';
	sql: string;
}

interface SchemaRequest {
	id: number;
	type: 'schema';
}

interface ResetRequest {
	id: number;
	type: 'reset';
}

type Incoming = ExecRequest | SchemaRequest | ResetRequest;

// Hard caps enforced inside the worker (second layer after timeout).
// sql.js `exec` materializes full result sets, so these truncate AFTER exec —
// the timeout/terminate path is the backstop for queries whose exec itself OOMs.
const MAX_ROWS_PER_RESULT = 2000;
const MAX_RESULTS = 32;

let db: any = null;
let SQL: any = null;

async function ensureDb(): Promise<any> {
	if (db) return db;
	if (!SQL) {
		// Classic-worker runtime load of the vendored UMD build.
		(self as unknown as { importScripts: (...urls: string[]) => void }).importScripts(
			'/sql-wasm.js'
		);
		const initSqlJs = (self as unknown as { initSqlJs: (o: object) => Promise<any> })
			.initSqlJs;
		if (typeof initSqlJs !== 'function') throw new Error('initSqlJs not found in worker.');
		SQL = await initSqlJs({
			locateFile: (file: string) => (file.endsWith('.wasm') ? '/sql-wasm.wasm' : `/${file}`)
		});
	}
	db = new SQL.Database();
	return db;
}

function safeTablesCreated(sql: string): string[] {
	const out: string[] = [];
	try {
		const re = /create\s+table\s+(?:if\s+not\s+exists\s+)?([^\s(]+)/gi;
		let m: RegExpExecArray | null;
		while ((m = re.exec(sql)) !== null && out.length < 32) {
			if (m[1]) out.push(m[1].replace(/[`"']/g, ''));
		}
	} catch {
		/* best-effort */
	}
	return out;
}

self.onmessage = async (event: MessageEvent<Incoming>) => {
	const msg = event.data;
	try {
		if (msg.type === 'reset') {
			try {
				if (db) db.close();
			} catch {
				/* ignore */
			}
			db = null;
			await ensureDb();
			(self as unknown as { postMessage: (m: unknown) => void }).postMessage({
				id: msg.id,
				ok: true
			});
			return;
		}
		if (msg.type === 'schema') {
			const database = await ensureDb();
			const res = database.exec(
				"SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name;"
			);
			const tableNames: string[] =
				res.length > 0 && res[0].values ? res[0].values.map((v: any[]) => String(v[0])) : [];
			const schemas = [];
			for (const name of tableNames.slice(0, 256)) {
				// Identifier validation: names come from our own DB; still
				// reject embedded quotes to avoid breaking out of "...".
				if (name.includes('"') || name.includes("'") || name.includes('`')) continue;
				const colRes = database.exec(`PRAGMA table_info("${name}");`);
				const columns =
					colRes.length > 0 && colRes[0].values
						? colRes[0].values.map((row: any[]) => ({
								name: String(row[1]),
								type: String(row[2] || 'TEXT'),
								notnull: Boolean(row[3]),
								pk: Boolean(row[5])
							}))
						: [];
				const countRes = database.exec(`SELECT COUNT(*) FROM "${name}";`);
				const rowCount =
					countRes.length > 0 && countRes[0].values && countRes[0].values[0]
						? Number(countRes[0].values[0][0]) || 0
						: 0;
				schemas.push({ name, columns, rowCount });
			}
			(self as unknown as { postMessage: (m: unknown) => void }).postMessage({
				id: msg.id,
				ok: true,
				schemas
			});
			return;
		}
		if (msg.type === 'exec') {
			const t0 = performance.now();
			const database = await ensureDb();
			const raw = database.exec(msg.sql);
			const results = (raw || []).slice(0, MAX_RESULTS).map((r: any) => {
				const values = Array.isArray(r.values) ? r.values : [];
				const truncated = values.length > MAX_ROWS_PER_RESULT;
				return {
					columns: Array.isArray(r.columns) ? r.columns.map(String) : [],
					values: truncated ? values.slice(0, MAX_ROWS_PER_RESULT) : values,
					truncated,
					totalRows: values.length
				};
			});
			const durationMs = Math.round(performance.now() - t0);
			(self as unknown as { postMessage: (m: unknown) => void }).postMessage({
				id: msg.id,
				ok: true,
				results,
				durationMs,
				rowsAffected: results.reduce(
					(acc: number, r: { values: unknown[] }) => acc + r.values.length,
					0
				),
				tablesCreated: safeTablesCreated(msg.sql),
				timestamp: Date.now()
			});
			return;
		}
	} catch (err) {
		(self as unknown as { postMessage: (m: unknown) => void }).postMessage({
			id: msg.id,
			ok: false,
			error: err instanceof Error ? err.message : String(err)
		});
	}
};
