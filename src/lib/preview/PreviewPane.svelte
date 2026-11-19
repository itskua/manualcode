<script lang="ts">
	import { untrack } from 'svelte';
	import type { ConsoleLevel, PreviewStatus, PreviewViewport } from '$lib/types';

	let {
		doc,
		runToken = 0,
		expanded = false,
		ontoggleexpand,
		onconsole,
		onstatus
	}: {
		doc: string;
		/** bump to force a full iframe reload even if `doc` is unchanged */
		runToken?: number;
		expanded?: boolean;
		ontoggleexpand?: () => void;
		onconsole: (level: ConsoleLevel, parts: string[]) => void;
		onstatus?: (status: PreviewStatus) => void;
	} = $props();

	const READY_TIMEOUT_MS = 3000;
	const LOAD_TIMEOUT_MS = 4500;

	const VIEWPORT_WIDTH: Record<PreviewViewport, string> = {
		full: '100%',
		tablet: '768px',
		mobile: '375px'
	};

	let iframe = $state<HTMLIFrameElement | null>(null);
	let status = $state<PreviewStatus>('idle');
	let viewport = $state<PreviewViewport>('full');
	let forcedRun = $state(0);

	let gotReady = false;
	let gotLoad = false;
	let currentSrcDoc = '';
	let lastWrittenSrcdoc = '';
	let readyTimer: ReturnType<typeof setTimeout> | undefined;
	let loadTimer: ReturnType<typeof setTimeout> | undefined;

	function setStatus(next: PreviewStatus) {
		if (status === next) return;
		status = next;
		onstatus?.(next);
	}

	function clearTimers() {
		clearTimeout(readyTimer);
		clearTimeout(loadTimer);
	}

	function evaluate() {
		// Called when ready ping or load arrives — only ever promotes to 'ok'.
		// 'stuck' is set exclusively by the watchdog timers firing.
		if (gotReady && gotLoad) setStatus('ok');
	}

	function startWatchdog() {
		clearTimers();
		gotReady = false;
		gotLoad = false;
		setStatus('loading');
		readyTimer = setTimeout(() => {
			if (!gotReady) setStatus('stuck');
		}, READY_TIMEOUT_MS);
		loadTimer = setTimeout(() => {
			if (!gotLoad) setStatus('stuck');
		}, LOAD_TIMEOUT_MS);
	}

	function onLoad() {
		if (status !== 'loading') return;
		gotLoad = true;
		clearTimeout(loadTimer);
		evaluate();
	}

	/** The kill switch: a fresh iframe is the only way to stop runaway JS. */
	function refresh() {
		forcedRun += 1;
	}

	// Message listener must be active before the first doc is written, so this
	// effect is declared before the srcdoc effect below.
	//
	// SECURITY (F4): rate-limit + batch console messages. A malicious or
	// accidental `setInterval(() => console.log("x".repeat(2000)), 0)` would
	// otherwise flood the parent with postMessages and hang the workbench
	// (each message triggered a Svelte state update). Policy: 100 msgs/s
	// sustained, 200 burst, 200 KB/s; excess is dropped with accounting and a
	// single "N messages dropped" system entry. Delivery is batched through
	// requestAnimationFrame so the Refresh kill-switch stays usable under flood.
	$effect(() => {
		const MAX_PER_SECOND = 100;
		const BURST = 200;
		const MAX_BYTES_PER_SECOND = 200_000;
		const WINDOW_MS = 1000;

		let windowStart = 0;
		let windowCount = 0;
		let windowBytes = 0;
		let dropped = 0;
		let queue: Array<{ level: ConsoleLevel; parts: string[] }> = [];
		let flushScheduled = false;

		function scheduleFlush() {
			if (flushScheduled) return;
			flushScheduled = true;
			const flush = () => {
				flushScheduled = false;
				if (queue.length === 0 && dropped === 0) return;
				const batch = queue;
				queue = [];
				for (const m of batch) {
					try {
						onconsole(m.level, m.parts);
					} catch {
						/* console must never break preview */
					}
				}
				if (dropped > 0) {
					const n = dropped;
					dropped = 0;
					try {
						onconsole('system', [
							`[…${n} console message${n === 1 ? '' : 's'} dropped (rate limit: ${MAX_PER_SECOND}/s, burst ${BURST}) — Refresh preview to stop the flood.]`
						]);
					} catch {
						/* ignore */
					}
				}
			};
			if (typeof requestAnimationFrame === 'function') requestAnimationFrame(flush);
			else setTimeout(flush, 0);
		}

		const handler = (event: MessageEvent) => {
			if (!iframe || event.source !== iframe.contentWindow) return;
			// sandbox="allow-scripts" (no allow-same-origin) gives the frame an
			// opaque origin, reported as "null". The app origin is accepted only as
			// a fallback for non-sandboxed contexts.
			if (event.origin !== 'null' && event.origin !== window.location.origin) return;
			const data = event.data as
				| { source?: string; type?: string; level?: string; parts?: unknown[] }
				| null;
			if (!data || data.source !== 'manualcode-preview') return;
			if (data.type === 'ready') {
				gotReady = true;
				clearTimeout(readyTimer);
				evaluate();
				return;
			}
			if (data.type === 'console' && Array.isArray(data.parts)) {
				const known: readonly string[] = ['log', 'info', 'warn', 'error', 'debug'];
				const level: ConsoleLevel = known.includes(String(data.level))
					? (data.level as ConsoleLevel)
					: 'log';
				const parts = data.parts.map((p) => String(p));
				// Rate-limit accounting (F4). `ready` pings bypass this path.
				const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
				if (now - windowStart >= WINDOW_MS) {
					windowStart = now;
					windowCount = 0;
					windowBytes = 0;
				}
				let bytes = 0;
				for (const p of parts) bytes += p.length;
				if (windowCount >= BURST || windowBytes + bytes > MAX_BYTES_PER_SECOND) {
					dropped += 1;
					scheduleFlush(); // ensure the drop notice is delivered
					return;
				}
				windowCount += 1;
				windowBytes += bytes;
				queue.push({ level, parts });
				// Bound memory even within limits: drop oldest queued batch tail.
				if (queue.length > BURST * 2) {
					const excess = queue.length - BURST * 2;
					dropped += excess;
					queue.splice(0, excess);
				}
				scheduleFlush();
			}
		};
		window.addEventListener('message', handler);
		return () => {
			window.removeEventListener('message', handler);
			clearTimers();
		};
	});

	$effect(() => {
		const html = doc;
		void runToken;
		void forcedRun;
		if (!iframe || !html) return;
		currentSrcDoc = html;
		// untrack: status is write-only here. Reading it (via setStatus) would
		// subscribe this effect to it, and every load→ok transition would
		// rewrite srcdoc → reload → load → ok… a self-sustaining loop.
		untrack(() => startWatchdog());
		// The run stamp makes every reload (including a forced refresh of an
		// unchanged doc) a distinct document, so the iframe actually reloads.
		// Skip byte-identical rewrites: setting srcdoc always reloads the frame,
		// so a redundant write is a visible flash for nothing.
		const next = `${html}\n<!-- mc-run:${runToken}.${forcedRun} -->`;
		if (next === lastWrittenSrcdoc) return;
		lastWrittenSrcdoc = next;
		iframe.srcdoc = next;
	});

	function downloadPreviewHtml() {
		if (!currentSrcDoc) return;
		// SECURITY (F2): the previous implementation opened the preview via a
		// blob: URL in a new tab. Blob URLs inherit the app origin, so preview
		// JavaScript would gain full access to IndexedDB / localStorage —
		// a sandbox escape. Downloading instead saves the document to disk;
		// opened via file:// it has no access to app-origin storage, while the
		// live preview stays confined in sandbox="allow-scripts" (opaque origin).
		// The console bridge is stripped from the export: it targets the live
		// parent origin and is meaningless (and noisy) in a saved file.
		const stripped = currentSrcDoc.replace(/<script>[\s\S]*?manualcode-preview[\s\S]*?<\/script\s*>/, '');
		const blob = new Blob([stripped], { type: 'text/html;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		try {
			const a = document.createElement('a');
			a.href = url;
			a.download = 'manualcode-preview.html';
			document.body.appendChild(a);
			a.click();
			a.remove();
		} finally {
			setTimeout(() => URL.revokeObjectURL(url), 60_000);
		}
	}

	const VIEWPORTS: Array<{ id: PreviewViewport; label: string }> = [
		{ id: 'full', label: 'Desktop' },
		{ id: 'tablet', label: 'Tablet' },
		{ id: 'mobile', label: 'Mobile' }
	];
</script>

<div class="flex h-full min-h-0 flex-col bg-paper-50 dark:bg-ink-950">
	<div
		class="flex h-9 shrink-0 items-center gap-1.5 overflow-x-auto border-b border-paper-200 bg-paper-100/80 px-3 dark:border-ink-800 dark:bg-ink-900/80"
	>
		<span class="pane-label mr-1 shrink-0">Preview</span>
		<div class="flex shrink-0 items-center rounded-md bg-paper-200/70 p-0.5 dark:bg-ink-800">
			{#each VIEWPORTS as v (v.id)}
				<button
					type="button"
					class="rounded px-2 py-0.5 text-[11px] font-medium transition-colors {viewport === v.id
						? 'bg-paper-50 text-ink-900 shadow-xs dark:bg-ink-900 dark:text-ink-100'
						: 'text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100'}"
					onclick={() => (viewport = v.id)}
				>
					<span class="sm:hidden">{v.id === 'full' ? 'Desk' : v.id === 'tablet' ? 'Tab' : 'Mob'}</span>
					<span class="hidden sm:inline">{v.label}</span>
				</button>
			{/each}
		</div>
		<div class="flex-1"></div>
		<button
			type="button"
			class="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-ink-500 transition-colors hover:bg-paper-200/70 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
			title="Reload preview"
			aria-label="Reload preview"
			onclick={refresh}
		>
			<span>↻</span>
			<span class="hidden sm:inline">Refresh</span>
		</button>
		<button
			type="button"
			class="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-ink-500 transition-colors hover:bg-paper-200/70 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
			title="Download preview as .html (sandboxed export)"
			aria-label="Download preview as HTML file"
			onclick={downloadPreviewHtml}
		>
			<span>⭳</span>
			<span class="hidden sm:inline">HTML</span>
		</button>
		{#if ontoggleexpand}
			<button
				type="button"
				class="hidden shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors sm:flex {expanded
					? 'bg-paper-200 text-ink-900 dark:bg-ink-800 dark:text-ink-100'
					: 'text-ink-500 hover:bg-paper-200/70 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100'}"
				title={expanded ? 'Restore split layout (Esc)' : 'Expand preview to full window'}
				aria-label={expanded ? 'Restore split layout' : 'Expand preview'}
				aria-pressed={expanded}
				onclick={ontoggleexpand}
			>
				<span>{expanded ? '⤡' : '⤢'}</span>
				<span>{expanded ? 'Restore' : 'Expand'}</span>
			</button>
		{/if}
	</div>

	<div class="relative min-h-0 flex-1 bg-paper-100/70 dark:bg-ink-950">
		{#if status === 'stuck'}
			<div
				class="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 border-b border-signal-red/30 bg-signal-red/10 px-3 py-2 text-[12px] text-signal-red backdrop-blur-sm"
			>
				<span>Preview seems hung — no response {READY_TIMEOUT_MS / 1000}s after load.</span>
				<button
					type="button"
					class="rounded-md border border-signal-red/40 px-2.5 py-0.5 text-[11px] font-medium hover:bg-signal-red/20"
					onclick={refresh}
				>
					Reset preview
				</button>
			</div>
		{/if}
		<div class="flex h-full overflow-auto {viewport === 'full' ? '' : 'py-4'}">
			<iframe
				bind:this={iframe}
				title="Preview"
				sandbox="allow-scripts"
				allow="fullscreen"
				class="h-full border-paper-200 bg-white dark:border-ink-800 {viewport === 'full'
					? 'w-full'
					: 'm-auto shrink-0 rounded-lg border shadow-lg'}"
				style="width: {VIEWPORT_WIDTH[viewport]}"
				onload={onLoad}
			></iframe>
		</div>
	</div>
</div>
