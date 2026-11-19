<script lang="ts">
	import { onMount } from 'svelte';
	import { listLanguages } from '$lib/languages/registry';

	const languageCount = listLanguages().length;

	let {
		open = false,
		onclose
	}: {
		open: boolean;
		onclose: () => void;
	} = $props();

	let dontShowAgain = $state(false);

	onMount(() => {
		try {
			dontShowAgain = localStorage.getItem('mc-about-seen') === 'true';
		} catch {
			/* private mode */
		}
	});

	function handleClose() {
		try {
			if (dontShowAgain) {
				localStorage.setItem('mc-about-seen', 'true');
			} else {
				localStorage.removeItem('mc-about-seen');
			}
		} catch {
			/* private mode */
		}
		onclose();
	}

	function onKeydown(e: KeyboardEvent) {
		if (!open) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			handleClose();
		}
	}
</script>

<svelte:window onkeydown={onKeydown} />

{#if open}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/55 p-3 backdrop-blur-sm select-none sm:p-6"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) handleClose();
		}}
	>
		<div
			class="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-paper-200 bg-paper-50 shadow-2xl ring-1 ring-black/5 select-text dark:border-ink-800 dark:bg-ink-900 dark:ring-white/5"
			role="dialog"
			aria-modal="true"
			aria-labelledby="about-modal-title"
		>
			<!-- Header -->
			<div
				class="flex h-13 shrink-0 items-center justify-between border-b border-paper-200 bg-paper-50 px-5 dark:border-ink-800 dark:bg-ink-900"
			>
				<div class="flex items-baseline gap-2">
					<span class="text-[14px] font-semibold tracking-tight text-ink-900 dark:text-ink-100">
						Manual<span class="text-marker-600 dark:text-marker-400">Code</span>
					</span>
					<span class="text-[11px] text-ink-400 dark:text-ink-500">
						User Guide
					</span>
				</div>
				<button
					type="button"
					class="flex h-7 w-7 items-center justify-center rounded-md text-ink-400 transition-colors hover:bg-paper-200/70 hover:text-ink-900 dark:hover:bg-ink-800 dark:hover:text-ink-100"
					aria-label="Close user guide"
					onclick={handleClose}
				>
					✕
				</button>
			</div>

			<!-- Scrollable content -->
			<div class="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 text-[13px] leading-relaxed text-ink-700 dark:text-ink-200">
				<!-- What is ManualCode -->
				<section class="mb-5">
					<h2
						id="about-modal-title"
						class="text-[11px] font-bold uppercase tracking-[0.15em] text-marker-700 dark:text-marker-300"
					>
						01. What is ManualCode?
					</h2>
					<p class="mt-1 text-ink-800 dark:text-ink-100">
						ManualCode is a <strong>local-first, in-browser development workbench</strong> designed with the clean,
						disciplined aesthetic of a printed technical manual. It requires no server installs, no cloud account,
						and no telemetry.
					</p>
					<ul class="mt-2 list-disc pl-5 space-y-1 text-[12px] text-ink-600 dark:text-ink-300">
						<li><strong>100% Private:</strong> Everything executes inside your browser sandbox.</li>
						<li><strong>Local Storage:</strong> Files, assets, and layouts persist locally in IndexedDB.</li>
						<li><strong>Zero Toolchain Friction:</strong> Compiles and bundles client-side in sub-milliseconds.</li>
					</ul>
				</section>

				<!-- Supported Languages & Compilers -->
				<section class="mb-5 border-t border-paper-200 pt-4 dark:border-ink-800">
					<h2 class="text-[11px] font-bold uppercase tracking-[0.15em] text-marker-700 dark:text-marker-300">
						02. Supported Languages & Compilers
					</h2>
					<div class="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-[12px]">
						<div class="border border-paper-200 bg-paper-100/60 p-2.5 dark:border-ink-800 dark:bg-ink-850/60">
							<div class="font-bold text-ink-900 dark:text-ink-100">Markup & Graphics</div>
							<div class="text-ink-500 dark:text-ink-400">HTML5 · Pug · SVG Vector</div>
							<div class="mt-1 text-[11px] text-ink-400 dark:text-ink-500">Pug compiles to HTML. SVG renders on a transparency canvas.</div>
						</div>

						<div class="border border-paper-200 bg-paper-100/60 p-2.5 dark:border-ink-800 dark:bg-ink-850/60">
							<div class="font-bold text-ink-900 dark:text-ink-100">Stylesheets</div>
							<div class="text-ink-500 dark:text-ink-400">CSS · Sass / SCSS · Less</div>
							<div class="mt-1 text-[11px] text-ink-400 dark:text-ink-500">SCSS and Less preprocess client-side directly into preview styles.</div>
						</div>

						<div class="border border-paper-200 bg-paper-100/60 p-2.5 dark:border-ink-800 dark:bg-ink-850/60">
							<div class="font-bold text-ink-900 dark:text-ink-100">Scripts & Frameworks</div>
							<div class="text-ink-500 dark:text-ink-400">JavaScript · TypeScript · JSX · TSX · Svelte</div>
							<div class="mt-1 text-[11px] text-ink-400 dark:text-ink-500">Fast Sucrase transpilation plus native Svelte 5 compilation.</div>
						</div>

						<div class="border border-paper-200 bg-paper-100/60 p-2.5 dark:border-ink-800 dark:bg-ink-850/60">
							<div class="font-bold text-ink-900 dark:text-ink-100">WASM & Database</div>
							<div class="text-ink-500 dark:text-ink-400">Python · SQLite SQL · Lua</div>
							<div class="mt-1 text-[11px] text-ink-400 dark:text-ink-500">In-browser Pyodide, dedicated SQLite workbench, and Fengari Lua.</div>
						</div>

						<div class="border border-paper-200 bg-paper-100/60 p-2.5 dark:border-ink-800 dark:bg-ink-850/60 sm:col-span-2">
							<div class="font-bold text-ink-900 dark:text-ink-100">Documents & Math</div>
							<div class="text-ink-500 dark:text-ink-400">Markdown (.md) · KaTeX Math Equations</div>
							<div class="mt-1 text-[11px] text-ink-400 dark:text-ink-500">Full GitHub Markdown stylesheet with real LaTeX equation rendering.</div>
						</div>
					</div>
					<div class="mt-2 text-[11px] text-ink-500 dark:text-ink-400">
						CodeMirror 6 syntax highlighting, per-tab history, and a live language picker are included for <strong>{languageCount} languages</strong>: Python, Rust, Go, C, C++, C#, Java, Kotlin, Swift, Ruby, Lua, PHP, SQL, Shell, PowerShell, JSON, YAML, TOML, Dockerfile, LaTeX, and more.
					</div>
				</section>

				<!-- Sandbox & Preview -->
				<section class="mb-5 border-t border-paper-200 pt-4 dark:border-ink-800">
					<h2 class="text-[11px] font-bold uppercase tracking-[0.15em] text-marker-700 dark:text-marker-300">
						03. Sandbox, Console & Preview
					</h2>
					<ul class="mt-2 list-disc pl-5 space-y-1 text-[12px] text-ink-600 dark:text-ink-300">
						<li><strong>Isolated Iframe Sandbox:</strong> Scripts run safely with opaque origin isolation.</li>
						<li><strong>Console Panel:</strong> Real-time capture of <code>console.log</code>, <code>warn</code>, <code>error</code>, and <code>debug</code>.</li>
						<li><strong>Device Viewports:</strong> Switch instantly between Desktop (100%), Tablet (768px), and Mobile (375px) presets.</li>
						<li><strong>Watchdog Protection:</strong> Automatic hung script detector with a one-click Reset Preview kill switch.</li>
						<li><strong>Assets & Export:</strong> Upload local images, fonts, audio, and video; export complete offline projects as a single <code>.zip</code>.</li>
					</ul>
				</section>

				<!-- Shortcuts -->
				<section class="border-t border-paper-200 pt-4 dark:border-ink-800">
					<h2 class="text-[11px] font-bold uppercase tracking-[0.15em] text-marker-700 dark:text-marker-300">
						04. Key Shortcuts
					</h2>
					<div class="mt-2 grid grid-cols-2 gap-2 text-[11px] font-mono sm:grid-cols-3">
						<div class="flex items-center justify-between border border-paper-200 bg-paper-100/60 px-2 py-1 dark:border-ink-800 dark:bg-ink-850">
							<span class="text-ink-600 dark:text-ink-300">Command Palette</span>
							<kbd class="text-marker-700 dark:text-marker-300 font-bold">⌘K</kbd>
						</div>
						<div class="flex items-center justify-between border border-paper-200 bg-paper-100/60 px-2 py-1 dark:border-ink-800 dark:bg-ink-850">
							<span class="text-ink-600 dark:text-ink-300">Run Preview</span>
							<kbd class="text-marker-700 dark:text-marker-300 font-bold">⌘↵</kbd>
						</div>
						<div class="flex items-center justify-between border border-paper-200 bg-paper-100/60 px-2 py-1 dark:border-ink-800 dark:bg-ink-850">
							<span class="text-ink-600 dark:text-ink-300">Save Locally</span>
							<kbd class="text-marker-700 dark:text-marker-300 font-bold">⌘S</kbd>
						</div>
					</div>
				</section>
			</div>

			<!-- Footer -->
			<div
				class="flex h-14 shrink-0 items-center justify-between border-t border-paper-200 bg-paper-100/70 px-5 dark:border-ink-800 dark:bg-ink-900"
			>
				<label class="flex cursor-pointer items-center gap-2 text-[12px] text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100">
					<input
						type="checkbox"
						bind:checked={dontShowAgain}
						class="accent-marker-500 h-3.5 w-3.5 rounded"
					/>
					<span>Don’t show automatically on launch</span>
				</label>
				<button
					type="button"
					class="rounded-md bg-ink-900 px-4 py-1.5 text-[12px] font-medium text-paper-50 transition-colors hover:bg-ink-800 dark:bg-marker-500 dark:text-ink-950 dark:hover:bg-marker-400"
					onclick={handleClose}
				>
					Start Coding
				</button>
			</div>
		</div>
	</div>
{/if}
