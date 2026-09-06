<script lang="ts">
	import { untrack } from 'svelte';
	import type { ConsoleLevel, PreviewStatus, PreviewViewport } from '$lib/types';

	let {
		doc,
		runToken = 0,
		onconsole,
		onstatus
	}: {
		doc: string;
		/** bump to force a full iframe reload even if `doc` is unchanged */
		runToken?: number;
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
	$effect(() => {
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
				onconsole(level, data.parts.map((p) => String(p)));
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

	function openInNewTab() {
		if (!currentSrcDoc) return;
		// charset is load-bearing: without it the blob tab decodes as
		// windows-1252 and every non-ASCII glyph mojibakes (srcdoc panes are
		// always UTF-8 by spec, which is why only the new tab broke).
		const blob = new Blob([currentSrcDoc], { type: 'text/html;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		window.open(url, '_blank', 'noopener');
		setTimeout(() => URL.revokeObjectURL(url), 60_000);
	}

	const VIEWPORTS: Array<{ id: PreviewViewport; label: string }> = [
		{ id: 'full', label: 'Desktop' },
		{ id: 'tablet', label: 'Tablet' },
		{ id: 'mobile', label: 'Mobile' }
	];
</script>

<div class="flex h-full min-h-0 flex-col">
	<div
		class="flex h-8 shrink-0 items-center gap-1 overflow-x-auto border-b border-paper-200 bg-paper-100 px-2 dark:border-ink-800 dark:bg-ink-900"
	>
		<span class="pane-label mr-1 sm:mr-2 shrink-0">03 Preview</span>
		<div class="flex shrink-0 items-center border border-paper-300 dark:border-ink-700">
			{#each VIEWPORTS as v (v.id)}
				<button
					type="button"
					class="px-1.5 py-0.5 text-[11px] sm:px-2 {viewport === v.id
						? 'bg-marker-500 font-medium text-ink-950'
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
			class="flex shrink-0 items-center gap-1 px-1.5 py-0.5 text-[11px] text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100"
			title="Reload preview"
			aria-label="Reload preview"
			onclick={refresh}
		>
			<span>↻</span>
			<span class="hidden sm:inline">Refresh</span>
		</button>
		<button
			type="button"
			class="flex shrink-0 items-center gap-1 px-1.5 py-0.5 text-[11px] text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100"
			title="Open preview in a new tab"
			aria-label="Open preview in a new tab"
			onclick={openInNewTab}
		>
			<span>↗</span>
			<span class="hidden sm:inline">New tab</span>
		</button>
	</div>

	<div class="relative min-h-0 flex-1 bg-paper-200/50 dark:bg-ink-950">
		{#if status === 'stuck'}
			<div
				class="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 border-b border-signal-red/40 bg-signal-red/10 px-3 py-1.5 text-[12px] text-signal-red"
			>
				<span>Preview seems hung — no response {READY_TIMEOUT_MS / 1000}s after load.</span>
				<button
					type="button"
					class="border border-signal-red/60 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide hover:bg-signal-red/20"
					onclick={refresh}
				>
					Reset preview
				</button>
			</div>
		{/if}
		<div class="flex h-full justify-center overflow-auto {viewport === 'full' ? '' : 'py-3'}">
			<iframe
				bind:this={iframe}
				title="Preview"
				sandbox="allow-scripts"
				class="h-full border-paper-300 bg-white dark:border-ink-700 {viewport === 'full'
					? 'w-full border-r'
					: 'border shadow-sm'}"
				style="width: {VIEWPORT_WIDTH[viewport]}"
				onload={onLoad}
			></iframe>
		</div>
	</div>
</div>
