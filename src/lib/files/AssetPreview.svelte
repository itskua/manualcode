<script lang="ts">
	import { categorizeAsset, MAX_VIEW_TEXT_BYTES } from '$lib/files/asset-view';
	import PdfViewer from '$lib/files/PdfViewer.svelte';
	import ExcelViewer from '$lib/files/ExcelViewer.svelte';
	import type { ProjectAsset } from '$lib/types';

	let {
		asset,
		onclose,
		onopenasfile,
		ondelete
	}: {
		asset: ProjectAsset;
		onclose: () => void;
		onopenasfile: (id: string) => void;
		ondelete: (id: string) => void;
	} = $props();

	const category = $derived(categorizeAsset(asset.mime, asset.path));
	const canEdit = $derived(category === 'text' && asset.size <= MAX_VIEW_TEXT_BYTES);

	// Object URL (not data URL): cheap even for large media, revoked on close.
	// CSP already allows blob: for img/media.
	let objectUrl = $state('');
	$effect(() => {
		const url = URL.createObjectURL(asset.blob);
		objectUrl = url;
		return () => {
			URL.revokeObjectURL(url);
			objectUrl = '';
		};
	});

	// Text preview, capped. Guard drops out-of-order resolves.
	let text = $state<string | null>(null);
	$effect(() => {
		text = null;
		if (category !== 'text' || asset.size > MAX_VIEW_TEXT_BYTES) return;
		let live = true;
		void asset.blob
			.text()
			.then((t) => {
				if (live) text = t;
			})
			.catch(() => {
				if (live) text = null;
			});
		return () => {
			live = false;
		};
	});

	// PDF opens in a new tab (top-level navigation): Chrome's viewer refuses
	// framed data:/blob: rendering in this configuration, while top-level is
	// exactly like clicking any PDF link on the web.

	function download() {
		if (!objectUrl) return;
		const a = document.createElement('a');
		a.href = objectUrl;
		a.download = asset.path.split('/').pop() ?? asset.path;
		document.body.appendChild(a);
		a.click();
		a.remove();
	}

	// PDF "preview" is a user-initiated top-level navigation (see body): no
	// framing involved, so no frame-src/sandbox fetch issue. The blob type is
	// forced to application/pdf so the browser invokes its viewer; HTML
	// masquerading as .pdf shows a viewer error, never an app-origin page.
	async function openPdfInNewTab() {
		try {
			const buf = await asset.blob.arrayBuffer();
			const url = URL.createObjectURL(new Blob([buf], { type: 'application/pdf' }));
			window.open(url, '_blank', 'noopener');
			setTimeout(() => URL.revokeObjectURL(url), 60_000);
		} catch {
			/* storage read failed — Download below still works */
		}
	}

	function formatSize(bytes: number): string {
		if (bytes < 1024) return `${bytes} B`;
		if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
		return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.preventDefault();
			onclose();
		}
	}
</script>

<svelte:window onkeydown={onKeydown} />

<div
	class="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/70 p-3 backdrop-blur-[2px] sm:p-6"
	role="presentation"
	onclick={(e) => {
		if (e.target === e.currentTarget) onclose();
	}}
>
	<div
		class="flex max-h-[90vh] w-full max-w-2xl flex-col border border-paper-300 bg-paper-50 shadow-2xl dark:border-ink-700 dark:bg-ink-900"
		role="dialog"
		aria-modal="true"
		aria-label="Asset preview: {asset.path}"
	>
		<div
			class="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-paper-200 bg-paper-100 px-4 dark:border-ink-800 dark:bg-ink-850"
		>
			<div class="min-w-0">
				<div class="truncate font-mono text-[13px] font-bold text-ink-900 dark:text-ink-100">
					{asset.path}
				</div>
				<div class="font-mono text-[10px] uppercase tracking-[0.15em] text-ink-500 dark:text-ink-400">
					{category} · {formatSize(asset.size)}
				</div>
			</div>
			<button
				type="button"
				class="flex h-7 w-7 shrink-0 items-center justify-center text-ink-400 hover:text-signal-red dark:hover:text-signal-red"
				aria-label="Close asset preview"
				onclick={onclose}
			>
				✕
			</button>
		</div>

		<div class="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-paper-200/50 p-4 dark:bg-ink-950">
			{#if category === 'image' && objectUrl}
				<img src={objectUrl} alt={asset.path} class="max-h-full max-w-full border border-paper-300 object-contain dark:border-ink-700" />
			{:else if category === 'video' && objectUrl}
				<video src={objectUrl} controls class="max-h-full max-w-full border border-paper-300 dark:border-ink-700">
					<track kind="captions" />
				</video>
			{:else if category === 'audio' && objectUrl}
				<div class="w-full max-w-md border border-paper-300 bg-paper-50 p-4 dark:border-ink-700 dark:bg-ink-900">
					<div class="mb-2 truncate font-mono text-[12px] text-ink-600 dark:text-ink-300">{asset.path}</div>
					<audio src={objectUrl} controls class="w-full"></audio>
				</div>
			{:else if category === 'pdf'}
				<!-- Rendered locally with vendored PDF.js to canvas: document
				     content becomes pixels, never an executable page — the
				     framed-viewer block does not apply. New-tab stays as the
				     fallback for render failures. -->
				<PdfViewer blob={asset.blob} onopentab={openPdfInNewTab} />
			{:else if category === 'excel'}
				<ExcelViewer blob={asset.blob} />
			{:else if category === 'office'}
				<div class="max-w-md space-y-2 text-center text-[12px] text-ink-500 dark:text-ink-400">
					<div class="font-mono font-bold text-ink-700 dark:text-ink-200">Slides / documents</div>
					<div>
						PowerPoint-style files can't be rendered safely in the browser, so there's no
						inline preview — open it with PowerPoint, LibreOffice, or Google Slides after
						downloading.
					</div>
				</div>
			{:else if category === 'text'}
				{#if asset.size > MAX_VIEW_TEXT_BYTES}
					<div class="max-w-md text-center text-[12px] text-ink-500 dark:text-ink-400">
						File is too large to preview as text ({formatSize(asset.size)}). Download it instead.
					</div>
				{:else if text === null}
					<div class="text-[12px] text-ink-400 dark:text-ink-500">Loading text…</div>
				{:else}
					<pre class="h-full max-h-[60vh] w-full overflow-auto border border-paper-300 bg-paper-50 p-3 font-mono text-[12px] leading-relaxed whitespace-pre-wrap break-words text-ink-800 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-200">{text}</pre>
				{/if}
			{:else}
				<div class="max-w-md text-center text-[12px] text-ink-500 dark:text-ink-400">
					No inline preview for this file type ({formatSize(asset.size)}). Download it to view.
				</div>
			{/if}
		</div>

		<div
			class="flex h-14 shrink-0 flex-wrap items-center justify-end gap-2 border-t border-paper-200 bg-paper-100 px-4 dark:border-ink-800 dark:bg-ink-850"
		>
			{#if canEdit}
				<button
					type="button"
					class="bg-marker-500 px-4 py-1.5 text-[12px] font-bold uppercase tracking-wider text-ink-950 transition-colors hover:bg-marker-400"
					title="Copy into the editor as an editable project file"
					onclick={() => onopenasfile(asset.id)}
				>
					Open in editor
				</button>
			{/if}
			<button
				type="button"
				class="border border-paper-300 px-4 py-1.5 text-[12px] font-semibold uppercase tracking-wider text-ink-600 hover:border-marker-500 hover:text-ink-900 dark:border-ink-700 dark:text-ink-300 dark:hover:text-ink-100"
				onclick={download}
			>
				Download
			</button>
			<button
				type="button"
				class="px-3 py-1.5 text-[12px] font-semibold uppercase tracking-wider text-ink-400 hover:text-signal-red"
				onclick={() => ondelete(asset.id)}
			>
				Delete
			</button>
		</div>
	</div>
</div>
