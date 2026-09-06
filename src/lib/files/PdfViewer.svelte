<script lang="ts">
	import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
	import { openPdfDocument } from '$lib/files/pdf-view';

	let {
		blob,
		onopentab
	}: {
		blob: Blob;
		onopentab: () => void;
	} = $props();

	let canvas = $state<HTMLCanvasElement | null>(null);
	let doc = $state<PDFDocumentProxy | null>(null);
	let numPages = $state(0);
	let pageNum = $state(1);
	let scale = $state(1.25);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let renderSeq = 0;

	// Load the document; destroy the loading task on blob change/unmount.
	$effect(() => {
		const current = blob;
		let live = true;
		let destroyTask: (() => Promise<void>) | null = null;
		loading = true;
		error = null;
		doc = null;
		numPages = 0;
		pageNum = 1;
		void current
			.arrayBuffer()
			.then((buf) => openPdfDocument(new Uint8Array(buf)))
			.then(({ doc: d, destroy }) => {
				destroyTask = destroy;
				if (!live) {
					void destroy();
					return;
				}
				doc = d;
				numPages = d.numPages;
				loading = false;
			})
			.catch((err) => {
				if (live) {
					error = err instanceof Error ? err.message : String(err);
					loading = false;
				}
			});
		return () => {
			live = false;
			if (destroyTask) void destroyTask();
		};
	});

	// Render the current page; cancel stale renders on page/scale change.
	$effect(() => {
		const d = doc;
		const c = canvas;
		if (!d || !c) return;
		const seq = ++renderSeq;
		let task: RenderTask | null = null;
		let cancelled = false;
		void d
			.getPage(Math.min(Math.max(1, pageNum), d.numPages))
			.then((page) => {
				if (cancelled || seq !== renderSeq) return;
				const viewport = page.getViewport({ scale });
				c.width = Math.floor(viewport.width);
				c.height = Math.floor(viewport.height);
				// v6 render takes the canvas element (sizes it from viewport).
				task = page.render({ canvas: c, viewport });
				return task.promise;
			})
			.catch((err) => {
				const name = (err as { name?: string })?.name || '';
				if (name === 'RenderingCancelledException' || cancelled || seq !== renderSeq) return;
				error = err instanceof Error ? err.message : String(err);
			});
		return () => {
			cancelled = true;
			try {
				task?.cancel();
			} catch {
				/* already settled */
			}
		};
	});

	function zoom(delta: number) {
		scale = Math.min(3, Math.max(0.5, Math.round((scale + delta) * 100) / 100));
	}
</script>

<div class="flex h-full max-h-[60vh] min-h-[40vh] w-full flex-col">
	<div class="mb-2 flex shrink-0 items-center justify-center gap-2 text-[11px] text-ink-500 dark:text-ink-400">
		<button
			type="button"
			class="border border-paper-300 px-2 py-0.5 hover:border-marker-500 disabled:opacity-40 dark:border-ink-700"
			disabled={pageNum <= 1 || numPages === 0}
			onclick={() => (pageNum = Math.max(1, pageNum - 1))}
		>
			← Prev
		</button>
		<span class="font-mono">
			{#if numPages > 0}Page {Math.min(pageNum, numPages)} / {numPages}{:else}…{/if}
		</span>
		<button
			type="button"
			class="border border-paper-300 px-2 py-0.5 hover:border-marker-500 disabled:opacity-40 dark:border-ink-700"
			disabled={pageNum >= numPages || numPages === 0}
			onclick={() => (pageNum = Math.min(numPages, pageNum + 1))}
		>
			Next →
		</button>
		<span class="mx-1 opacity-40">|</span>
		<button
			type="button"
			class="border border-paper-300 px-2 py-0.5 hover:border-marker-500 disabled:opacity-40 dark:border-ink-700"
			onclick={() => zoom(-0.25)}
		>
			−
		</button>
		<button
			type="button"
			class="border border-paper-300 px-2 py-0.5 hover:border-marker-500 disabled:opacity-40 dark:border-ink-700"
			onclick={() => zoom(0.25)}
		>
			+
		</button>
	</div>
	<div class="flex min-h-0 flex-1 items-start justify-center overflow-auto">
		{#if loading}
			<div class="py-8 text-[12px] text-ink-400 dark:text-ink-500">Loading PDF…</div>
		{:else if error}
			<div class="max-w-md space-y-2 py-6 text-center text-[12px] text-signal-red">
				<div>Could not render this PDF: {error}</div>
				<button
					type="button"
					class="border border-paper-300 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink-600 hover:border-marker-500 dark:border-ink-700 dark:text-ink-300"
					onclick={onopentab}
				>
					Open in new tab instead
				</button>
			</div>
		{:else}
			<canvas bind:this={canvas} class="h-auto max-w-full bg-white shadow-sm"></canvas>
		{/if}
	</div>
</div>
