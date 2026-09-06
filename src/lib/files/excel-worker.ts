/**
 * Spreadsheet parse worker (xlsx HIGHs: GHSA-4r6h-8v6p-xvw6 prototype
 * pollution, GHSA-5pgg-2g8v-p4x9 ReDoS — both fixed upstream past the
 * versions this registry mirror carries).
 *
 * Isolation strategy, mirroring the SQLite worker (F5):
 * - SheetJS parses ONLY in this worker. Prototype pollution from a hostile
 *   workbook lands on the worker global, never the app document.
 * - The main thread enforces a timeout and terminates the worker; a ReDoS
 *   payload hangs only this worker, never the tab.
 * - One-shot lifecycle: the viewer creates a worker per file and terminates
 *   it on close/change, so pollution never accumulates across files.
 *
 * Module worker (not classic): xlsx is ESM and Vite bundles it into this
 * worker chunk — importScripts is unavailable and unneeded.
 */
import { read, utils } from 'xlsx';

// DOM budget (mirrors the viewer caps): never ship unbounded cells across.
const MAX_ROWS = 200;
const MAX_COLS = 50;
const MAX_SHEETS = 64;

interface OpenMessage {
	id: number;
	type: 'open';
	buf: ArrayBuffer;
}

interface SheetMessage {
	id: number;
	type: 'sheet';
	idx: number;
}

let workbook: ReturnType<typeof read> | null = null;
let sheetNames: string[] = [];

function tabulate(name: string): { rows: string[][]; totalRows: number; totalCols: number } {
	const ws = (workbook?.Sheets[name] ?? {}) as Parameters<typeof utils.sheet_to_json>[0];
	const raw = utils.sheet_to_json(ws, { header: 1, defval: '', raw: true }) as unknown[][];
	const totalRows = raw.length;
	const totalCols = raw.reduce((n, r) => Math.max(n, Array.isArray(r) ? r.length : 0), 0);
	const rows = raw
		.slice(0, MAX_ROWS)
		.map((r) =>
			(Array.isArray(r) ? r : [])
				.slice(0, MAX_COLS)
				.map((c) => (c === null || c === undefined ? '' : String(c)))
		);
	return { rows, totalRows, totalCols };
}

self.onmessage = (event: MessageEvent<OpenMessage | SheetMessage>) => {
	const msg = event.data;
	const post = (m: unknown) => self.postMessage(m);
	try {
		if (msg.type === 'open') {
			workbook = read(msg.buf, { type: 'array' });
			sheetNames = workbook.SheetNames.slice(0, MAX_SHEETS);
			const first = sheetNames[0] ?? '';
			const data = first ? tabulate(first) : { rows: [], totalRows: 0, totalCols: 0 };
			post({ id: msg.id, ok: true, sheets: sheetNames, active: 0, ...data });
			return;
		}
		if (msg.type === 'sheet') {
			if (!workbook || !sheetNames[msg.idx]) throw new Error('No workbook loaded.');
			post({ id: msg.id, ok: true, sheets: sheetNames, active: msg.idx, ...tabulate(sheetNames[msg.idx]) });
			return;
		}
	} catch (err) {
		post({ id: msg.id, ok: false, error: err instanceof Error ? err.message : String(err) });
	}
};
