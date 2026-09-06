<script lang="ts">
	import type { SqlExecutionOutcome, TableSchema } from './engine';

	let {
		outcome,
		schemas = [],
		isRunning = false,
		onrun,
		onreset,
		onclear,
		onquickquery
	}: {
		outcome: SqlExecutionOutcome | null;
		schemas?: TableSchema[];
		isRunning?: boolean;
		onrun: () => void;
		onreset: () => void;
		onclear: () => void;
		onquickquery: (query: string) => void;
	} = $props();

	let showSchema = $state(false);

	// Pagination (F5): never mount unlimited rows. 200/page keeps the DOM
	// bounded even when the worker returns its 2000-row cap.
	const PAGE_SIZE = 200;
	let pages = $state<Record<number, number>>({});

	$effect(() => {
		void outcome?.timestamp;
		pages = {};
	});

	function pageOf(idx: number, total: number): number {
		const max = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);
		const p = pages[idx] ?? 0;
		return Math.min(Math.max(0, p), max);
	}
</script>

<div class="flex h-full min-h-0 flex-col bg-paper-50 font-mono text-[12px] dark:bg-ink-950">
	<!-- Toolbar -->
	<div
		class="flex h-8 shrink-0 items-center justify-between gap-1 overflow-x-auto border-b border-paper-200 bg-paper-100 px-2 dark:border-ink-800 dark:bg-ink-900"
	>
		<div class="flex items-center gap-2">
			<span class="pane-label">03 SQL Results</span>
			{#if isRunning}
				<span class="inline-flex items-center gap-1 rounded bg-marker-500/20 px-1.5 py-0.5 text-[10px] text-marker-700 dark:text-marker-300">
					<span class="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-marker-500"></span>
					Running…
				</span>
			{:else if outcome}
				{#if outcome.success}
					<span class="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-600 dark:text-emerald-400">
						✓ {outcome.durationMs}ms
					</span>
				{:else}
					<span class="rounded bg-signal-red/15 px-1.5 py-0.5 text-[10px] text-signal-red">
						✕ Error ({outcome.durationMs}ms)
					</span>
				{/if}
			{:else}
				<span class="text-[10px] text-ink-400">Ready</span>
			{/if}
		</div>

		<div class="flex items-center gap-1.5">
			<button
				type="button"
				class="rounded border border-paper-300 px-1.5 py-0.5 text-[11px] text-ink-600 hover:border-paper-400 hover:text-ink-900 dark:border-ink-700 dark:text-ink-300 dark:hover:text-ink-100"
				title="Toggle schema inspector"
				onclick={() => (showSchema = !showSchema)}
			>
				{schemas.length} Table{schemas.length === 1 ? '' : 's'} {showSchema ? '▲' : '▼'}
			</button>

			<button
				type="button"
				class="rounded border border-paper-300 px-1.5 py-0.5 text-[11px] text-ink-600 hover:border-paper-400 hover:text-ink-900 dark:border-ink-700 dark:text-ink-300 dark:hover:text-ink-100"
				title="Reset in-memory SQLite database"
				onclick={onreset}
			>
				Reset DB
			</button>

			<button
				type="button"
				class="rounded border border-paper-300 px-1.5 py-0.5 text-[11px] text-ink-600 hover:border-paper-400 hover:text-ink-900 dark:border-ink-700 dark:text-ink-300 dark:hover:text-ink-100"
				title="Clear current results"
				onclick={onclear}
			>
				Clear
			</button>

			<button
				type="button"
				class="flex items-center gap-1 rounded bg-marker-500 px-2 py-0.5 text-[11px] font-semibold text-ink-950 hover:bg-marker-400 disabled:opacity-50"
				disabled={isRunning}
				onclick={onrun}
			>
				<span>▶ Run</span>
				<span class="hidden text-[10px] font-normal opacity-80 sm:inline">(Ctrl+Enter)</span>
			</button>
		</div>
	</div>

	<!-- Schema Drawer (Collapsible) -->
	{#if showSchema}
		<div class="max-h-40 shrink-0 overflow-y-auto border-b border-paper-200 bg-paper-100/60 p-2 text-[11px] dark:border-ink-800 dark:bg-ink-900/60">
			<div class="mb-1 text-[10px] font-bold uppercase tracking-wider text-ink-400">
				Database Schema ({schemas.length} {schemas.length === 1 ? 'table' : 'tables'}):
			</div>
			{#if schemas.length === 0}
				<div class="text-ink-400 italic">No user tables yet. Run a CREATE TABLE statement to add one.</div>
			{:else}
				<div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
					{#each schemas as s}
						<div class="rounded border border-paper-200 bg-paper-50 p-2 dark:border-ink-800 dark:bg-ink-850">
							<div class="flex items-center justify-between font-bold text-ink-800 dark:text-ink-200">
								<span>{s.name}</span>
								<button
									type="button"
									class="text-[10px] text-marker-600 hover:underline dark:text-marker-400"
									onclick={() => onquickquery(`SELECT * FROM "${s.name}" LIMIT 50;`)}
								>
									SELECT ({s.rowCount} rows)
								</button>
							</div>
							<div class="mt-1 space-y-0.5 text-[10px] text-ink-500 dark:text-ink-400">
								{#each s.columns as col}
									<div class="flex items-center justify-between">
										<span>{col.name}</span>
										<span class="text-ink-400 opacity-75">{col.type}{col.pk ? ' (PK)' : ''}</span>
									</div>
								{/each}
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	{/if}

	<!-- Results Scroll Container -->
	<div class="flex-1 overflow-auto p-3">
		{#if !outcome && !isRunning}
			<div class="flex h-full flex-col items-center justify-center gap-3 text-center text-ink-400">
				<span class="text-2xl opacity-60">🗄️</span>
				<div class="max-w-md space-y-1">
					<p class="font-semibold text-ink-700 dark:text-ink-300">SQLite In-Memory Workbench</p>
					<p class="text-[11px]">
						Write SQL statements in the editor and click <strong class="text-marker-600 dark:text-marker-400">Run</strong> or press <strong class="text-marker-600 dark:text-marker-400">Ctrl+Enter</strong>.
					</p>
					<p class="text-[10px] text-ink-500">
						Tables, records, and schema persist in-memory across executions until you click Reset DB.
					</p>
				</div>
			</div>
		{:else if outcome}
			{#if !outcome.success}
				<div class="rounded border border-signal-red/30 bg-signal-red/10 p-3 text-signal-red">
					<div class="font-bold">SQL Execution Error:</div>
					<div class="mt-1 whitespace-pre-wrap">{outcome.error}</div>
				</div>
			{:else if outcome.results.length === 0}
				<div class="rounded border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-700 dark:text-emerald-300">
					<div class="font-bold">✓ Query executed successfully ({outcome.durationMs}ms)</div>
					{#if outcome.tablesCreated.length > 0}
						<div class="mt-1 text-[11px]">
							Created {outcome.tablesCreated.length} table(s): {outcome.tablesCreated.join(', ')}
						</div>
					{/if}
					{#if outcome.rowsAffected > 0}
						<div class="mt-1 text-[11px]">{outcome.rowsAffected} row(s) affected.</div>
					{:else}
						<div class="mt-1 text-[11px] text-ink-500 dark:text-ink-400">0 rows returned (DDL/DML command).</div>
					{/if}
				</div>
			{:else}
				<div class="space-y-4">
					{#each outcome.results as res, idx}
						{@const total = res.totalRows ?? res.values.length}
						{@const page = pageOf(idx, res.values.length)}
						{@const start = page * PAGE_SIZE}
						{@const slice = res.values.slice(start, start + PAGE_SIZE)}
						{@const maxPage = Math.max(0, Math.ceil(res.values.length / PAGE_SIZE) - 1)}
						<div class="rounded border border-paper-300 bg-paper-50 shadow-sm dark:border-ink-800 dark:bg-ink-900">
							<div class="flex items-center justify-between border-b border-paper-200 bg-paper-100 px-3 py-1.5 text-[11px] text-ink-600 dark:border-ink-800 dark:bg-ink-850 dark:text-ink-300">
								<span>Result Set #{idx + 1} ({total} {total === 1 ? 'row' : 'rows'}{res.truncated ? ` — showing first ${res.values.length}; refine with LIMIT` : ''})</span>
								<span class="text-ink-400">{res.columns.length} columns</span>
							</div>
							{#if res.truncated}
								<div class="border-b border-paper-200 bg-marker-500/10 px-3 py-1 text-[10px] text-marker-700 dark:text-marker-300">
									Truncated to {res.values.length} rows for display. Add `LIMIT {PAGE_SIZE}` or narrower filters.
								</div>
							{/if}

							<div class="max-h-96 overflow-auto">
								<table class="w-full border-collapse text-left text-[11px]">
									<thead>
										<tr class="sticky top-0 bg-paper-200/60 dark:bg-ink-800">
											{#each res.columns as col}
												<th class="border-b border-paper-300 px-2.5 py-1.5 font-semibold text-ink-800 dark:border-ink-700 dark:text-ink-200">
													{col}
												</th>
											{/each}
										</tr>
									</thead>
									<tbody>
										{#each slice as row, rowIdx}
											<tr class="border-b border-paper-200/50 hover:bg-marker-500/10 dark:border-ink-800/50 {(start + rowIdx) % 2 === 1 ? 'bg-paper-100/30 dark:bg-ink-850/30' : ''}">
												{#each row as cell}
													<td class="px-2.5 py-1.5 {cell === null ? 'italic text-ink-400' : 'text-ink-700 dark:text-ink-300'}">
														{cell === null ? 'NULL' : String(cell)}
													</td>
												{/each}
											</tr>
										{/each}
									</tbody>
								</table>
							</div>
							{#if maxPage > 0}
								<div class="flex items-center justify-between border-t border-paper-200 px-3 py-1 text-[10px] text-ink-500 dark:border-ink-800 dark:text-ink-400">
									<button
										type="button"
										class="px-1.5 py-0.5 underline disabled:no-underline disabled:opacity-40"
										disabled={page === 0}
										onclick={() => (pages = { ...pages, [idx]: page - 1 })}
									>
										← Prev
									</button>
									<span>Page {page + 1} / {maxPage + 1} (rows {start + 1}–{Math.min(start + PAGE_SIZE, res.values.length)})</span>
									<button
										type="button"
										class="px-1.5 py-0.5 underline disabled:no-underline disabled:opacity-40"
										disabled={page >= maxPage}
										onclick={() => (pages = { ...pages, [idx]: page + 1 })}
									>
										Next →
									</button>
								</div>
							{/if}
						</div>
					{/each}
				</div>
			{/if}
		{/if}
	</div>
</div>
