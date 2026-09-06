<script lang="ts">
	/**
	 * Local spreadsheet preview (SheetJS, vendored via npm — no CDN).
	 * SheetJS is bundled into a one-shot Web Worker (`excel-worker.ts`), NOT
	 * the app thread: GHSA-4r6h-8v6p-xvw6 (prototype pollution) stays on the
	 * worker global and GHSA-5pgg-2g8v-p4x9 (ReDoS) hangs only the worker,
	 * which the 15 s timeout terminates. The worker is torn down on
	 * close/file-change so nothing accumulates.
	 * Security: only cell VALUES cross the boundary as plain strings;
	 * formulas resolve to cached values and VBA macros are never executed.
	 * Cells render via Svelte text interpolation (auto-escaped) — the only
	 * {@html} in this app remains the hardened MarkdownView — so a hostile
	 * `=HYPERLINK` or `<script>` string stays inert text.
	 */
	let { blob }: { blob: Blob } = $props();

	// DOM budget: a full 1M-row sheet must never mount (F5-style DoS).
	const MAX_ROWS = 200;
	const MAX_COLS = 50;
	const PARSE_TIMEOUT_MS = 15000;

	let sheets = $state<string[]>([]);
	let active = $state(0);
	let rows = $state<string[][]>([]);
	let totalRows = $state(0);
	let totalCols = $state(0);
	let truncated = $state(false);
	let loading = $state(true);
	let error = $state<string | null>(null);

	// One-shot worker per file: created on open, terminated on close/change.
	let worker: Worker | null = null;
	let seq = 0;

	function killWorker() {
		if (worker) {
			try {
				worker.terminate();
			} catch {
				/* ignore */
			}
			worker = null;
		}
	}

	function request<T>(type: string, payload: Record<string, unknown>, transfer: Transferable[] = []): Promise<T> {
		if (!worker) throw new Error('Spreadsheet worker unavailable.');
		const w = worker;
		const id = ++seq;
		return new Promise<T>((resolve, reject) => {
			const timer = setTimeout(() => {
				reject(new Error('Spreadsheet parse timed out.'));
				killWorker();
			}, PARSE_TIMEOUT_MS);
			const onmessage = (event: MessageEvent) => {
				const data = event.data as { id?: number } & Record<string, unknown>;
				if (typeof data.id !== 'number' || data.id !== id) return;
				w.removeEventListener('message', onmessage);
				clearTimeout(timer);
				resolve(data as T);
			};
			w.addEventListener('message', onmessage);
			try {
				w.postMessage({ id, type, ...payload }, transfer);
			} catch (err) {
				w.removeEventListener('message', onmessage);
				clearTimeout(timer);
				reject(err instanceof Error ? err : new Error(String(err)));
			}
		});
	}

	interface SheetData {
		ok: boolean;
		sheets?: string[];
		active?: number;
		rows?: string[][];
		totalRows?: number;
		totalCols?: number;
		error?: string;
	}

	function applyData(data: SheetData) {
		if (!data.ok) throw new Error(data.error || 'Spreadsheet parse failed.');
		sheets = Array.isArray(data.sheets) ? data.sheets : [];
		active = typeof data.active === 'number' ? data.active : 0;
		rows = Array.isArray(data.rows) ? data.rows : [];
		totalRows = typeof data.totalRows === 'number' ? data.totalRows : 0;
		totalCols = typeof data.totalCols === 'number' ? data.totalCols : 0;
		truncated = totalRows > MAX_ROWS || totalCols > MAX_COLS;
	}

	$effect(() => {
		const current = blob;
		let live = true;
		loading = true;
		error = null;
		sheets = [];
		rows = [];
		killWorker();
		try {
			worker = new Worker(new URL('./excel-worker.ts', import.meta.url), { type: 'module' });
		} catch (err) {
			error = err instanceof Error ? err.message : String(err);
			loading = false;
			return;
		}
		void current
			.arrayBuffer()
			.then((buf) =>
				request<SheetData>('open', { buf }, [buf]).then((data) => {
					if (!live) return;
					applyData(data);
					loading = false;
				})
			)
			.catch((err) => {
				if (live) {
					killWorker();
					error = err instanceof Error ? err.message : String(err);
					loading = false;
				}
			});
		return () => {
			live = false;
			killWorker();
		};
	});

	function applySheet(idx: number) {
		if (!worker || idx === active) return;
		loading = true;
		void request<SheetData>('sheet', { idx })
			.then((data) => {
				applyData(data);
				loading = false;
			})
			.catch((err) => {
				error = err instanceof Error ? err.message : String(err);
				loading = false;
			});
	}
</script>

<div class="flex h-full max-h-[60vh] min-h-[40vh] w-full flex-col">
	{#if loading}
		<div class="py-8 text-center text-[12px] text-ink-400 dark:text-ink-500">Loading spreadsheet…</div>
	{:else if error}
		<div class="mx-auto max-w-md py-6 text-center text-[12px] text-signal-red">
			Could not read this spreadsheet: {error}
		</div>
	{:else}
		{#if sheets.length > 1}
			<div class="mb-2 flex shrink-0 flex-wrap gap-1">
				{#each sheets as name, i (name)}
					<button
						type="button"
						class="border px-2 py-0.5 font-mono text-[11px] {i === active
							? 'border-marker-500 bg-marker-500/15 font-semibold text-ink-900 dark:text-marker-300'
							: 'border-paper-300 text-ink-500 hover:border-marker-500 dark:border-ink-700 dark:text-ink-400'}"
						onclick={() => applySheet(i)}
					>
						{name}
					</button>
				{/each}
			</div>
		{/if}
		{#if truncated}
			<div class="mb-1 shrink-0 text-[10px] text-marker-700 dark:text-marker-300">
				Showing first {rows.length} of {totalRows} rows{totalCols > MAX_COLS
					? ` and ${MAX_COLS} of ${totalCols} columns`
					: ''} — download for the full sheet.
			</div>
		{/if}
		<div class="min-h-0 flex-1 overflow-auto border border-paper-300 dark:border-ink-700">
			<table class="w-full border-collapse text-left font-mono text-[11px]">
				<tbody>
					{#each rows as row, r (r)}
						<tr class="border-b border-paper-200/60 dark:border-ink-800/60 {r === 0 ? 'bg-paper-100 font-semibold dark:bg-ink-850' : ''}">
							{#each row as cell, c (c)}
								<td
									class="max-w-[240px] truncate border-r border-paper-200/60 px-2 py-1 text-ink-700 last:border-r-0 dark:border-ink-800/60 dark:text-ink-300"
									title={cell}
								>
									{cell}
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
			{#if rows.length === 0}
				<div class="p-4 text-center text-[12px] text-ink-400">This sheet is empty.</div>
			{/if}
		</div>
	{/if}
</div>
