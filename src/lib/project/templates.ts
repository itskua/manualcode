import type { ProjectFile } from '$lib/types';
import { defaultFiles, newId } from '$lib/project/template';

export const TEMPLATE_CATEGORIES = [
	'Web & UI',
	'Frameworks & 3D',
	'WASM & Data',
	'Systems & JVM',
	'Scripting & Functional',
	'DevOps & Specs'
] as const;

export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

interface ProjectTemplateSpec {
	readonly id: string;
	readonly name: string;
	readonly badge: string;
	readonly category: TemplateCategory;
	readonly runnable: boolean;
	readonly description: string;
	readonly defaultName: string;
	createFiles(): ProjectFile[];
}

function makeFile(prefix: string, path: string, content: string): ProjectFile {
	return { id: newId(prefix), path, content, updatedAt: Date.now() };
}

export const PROJECT_TEMPLATES = [
	// ── Web & UI ────────────────────────────────────────────────────────
	{
		id: 'web',
		name: 'HTML / CSS / JS',
		badge: 'WEB',
		category: 'Web & UI',
		runnable: true,
		description: 'Standard web playground with HTML, CSS, JavaScript, and README.',
		defaultName: 'Web Starter',
		createFiles: () => defaultFiles()
	},
	{
		id: 'scss',
		name: 'SCSS / Sass',
		badge: 'SCSS',
		category: 'Web & UI',
		runnable: true,
		description: 'Nested SCSS with variables and mixins compiled live in the browser.',
		defaultName: 'SCSS Starter',
		createFiles: () => [
			makeFile(
				'html',
				'index.html',
				`<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<title>SCSS Starter</title>
		<link rel="stylesheet" href="style.scss" />
	</head>
	<body>
		<main class="card">
			<span class="pill">SCSS</span>
			<h1>Compiled live</h1>
			<p>Edit <code>style.scss</code> to test variables, nesting, and mixins.</p>
			<button class="btn">Primary Action</button>
		</main>
	</body>
</html>
`
			),
			makeFile(
				'scss',
				'style.scss',
				`$bg: #111318;
$surface: #1b1f27;
$border: #2c3340;
$accent: #f59e0b;
$text: #eef1f6;

@mixin flex-center {
	display: flex;
	align-items: center;
	justify-content: center;
}

body {
	@include flex-center;
	min-height: 100vh;
	margin: 0;
	background: $bg;
	color: $text;
	font-family: system-ui, sans-serif;
}

.card {
	width: min(360px, 90vw);
	padding: 28px;
	border-radius: 14px;
	background: $surface;
	border: 1px solid $border;

	.pill {
		display: inline-block;
		padding: 3px 9px;
		border-radius: 999px;
		font: 600 11px/1 ui-monospace, monospace;
		background: rgba($accent, 0.16);
		color: $accent;
	}

	h1 {
		margin: 14px 0 8px;
		font-size: 22px;
	}

	p {
		margin: 0 0 20px;
		color: rgba($text, 0.72);
		line-height: 1.5;
	}

	.btn {
		padding: 9px 16px;
		border: 0;
		border-radius: 8px;
		background: $accent;
		color: #111318;
		font-weight: 600;
		cursor: pointer;

		&:hover {
			filter: brightness(1.08);
		}
	}
}
`
			)
		]
	},
	{
		id: 'less',
		name: 'Less CSS',
		badge: 'LESS',
		category: 'Web & UI',
		runnable: true,
		description: 'Less stylesheet with variables and parametric mixins.',
		defaultName: 'Less Starter',
		createFiles: () => [
			makeFile(
				'html',
				'index.html',
				`<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<title>Less Starter</title>
		<link rel="stylesheet" href="style.less" />
	</head>
	<body>
		<section class="panel">
			<h1>Less Stylesheet</h1>
			<p>Parametric mixins and nested selectors compiled in the browser.</p>
			<div class="swatches">
				<span class="swatch primary"></span>
				<span class="swatch accent"></span>
				<span class="swatch muted"></span>
			</div>
		</section>
	</body>
</html>
`
			),
			makeFile(
				'less',
				'style.less',
				`@bg: #0f1419;
@card: #182028;
@primary: #38bdf8;
@accent: #f59e0b;
@muted: #64748b;

.rounded(@radius: 10px) {
	border-radius: @radius;
}

body {
	margin: 0;
	min-height: 100vh;
	display: grid;
	place-items: center;
	background: @bg;
	color: #e2e8f0;
	font-family: system-ui, sans-serif;
}

.panel {
	width: min(360px, 90vw);
	padding: 28px;
	background: @card;
	border: 1px solid fade(#fff, 10%);
	.rounded(14px);

	h1 {
		margin: 0 0 8px;
		font-size: 20px;
	}

	p {
		margin: 0 0 18px;
		color: #94a3b8;
		font-size: 14px;
	}

	.swatches {
		display: flex;
		gap: 10px;
	}

	.swatch {
		width: 34px;
		height: 34px;
		.rounded(8px);
		&.primary { background: @primary; }
		&.accent { background: @accent; }
		&.muted { background: @muted; }
	}
}
`
			)
		]
	},
	{
		id: 'pug',
		name: 'Pug Template',
		badge: 'PUG',
		category: 'Web & UI',
		runnable: true,
		description: 'Indentation-based Pug markup rendered live with CSS.',
		defaultName: 'Pug Page',
		createFiles: () => [
			makeFile(
				'pug',
				'index.pug',
				`doctype html
html(lang="en")
	head
		meta(charset="utf-8")
		meta(name="viewport", content="width=device-width, initial-scale=1")
		title Pug Starter
		link(rel="stylesheet", href="style.css")
	body
		main.wrap
			p.tag PUG TEMPLATE
			h1 Clean indentation markup
			ul.list
				li Zero closing tags
				li Inline attributes
				li Live preview on every keystroke
`
			),
			makeFile(
				'css',
				'style.css',
				`body {
	margin: 0;
	min-height: 100vh;
	display: grid;
	place-items: center;
	background: #14161b;
	color: #e6eaf2;
	font-family: system-ui, sans-serif;
}
.wrap {
	width: min(380px, 90vw);
	padding: 28px;
	border-radius: 14px;
	background: #1c2028;
	border: 1px solid #2d3340;
}
.tag {
	margin: 0;
	font: 600 11px ui-monospace, monospace;
	letter-spacing: 0.12em;
	color: #f59e0b;
}
h1 {
	margin: 10px 0 14px;
	font-size: 22px;
}
.list {
	margin: 0;
	padding-left: 18px;
	color: #a9b2c3;
	line-height: 1.7;
}
`
			)
		]
	},
	{
		id: 'svg',
		name: 'SVG Vector Art',
		badge: 'SVG',
		category: 'Web & UI',
		runnable: true,
		description: 'Scalable vector graphic rendered on a checkerboard canvas.',
		defaultName: 'Vector Graphic',
		createFiles: () => [
			makeFile(
				'svg',
				'graphic.svg',
				`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" width="320" height="220">
	<defs>
		<linearGradient id="amber" x1="0%" y1="0%" x2="100%" y2="100%">
			<stop offset="0%" stop-color="#fbbf24" />
			<stop offset="100%" stop-color="#d97706" />
		</linearGradient>
	</defs>
	<rect width="320" height="220" rx="18" fill="#181b22" />
	<circle cx="110" cy="110" r="56" fill="url(#amber)" opacity="0.92" />
	<rect x="148" y="64" width="102" height="92" rx="16" fill="none" stroke="#e2e8f0" stroke-width="4" />
	<circle cx="199" cy="110" r="14" fill="#38bdf8" />
</svg>
`
			)
		]
	},
	{
		id: 'canvas',
		name: 'Canvas 2D',
		badge: '2D',
		category: 'Web & UI',
		runnable: true,
		description: 'Interactive HTML5 Canvas 2D particle field with mouse repulsion.',
		defaultName: 'Canvas Sketch',
		createFiles: () => [
			makeFile(
				'html',
				'index.html',
				`<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<title>Canvas 2D</title>
		<link rel="stylesheet" href="style.css" />
	</head>
	<body>
		<canvas id="stage"></canvas>
		<script src="sketch.js"></script>
	</body>
</html>
`
			),
			makeFile(
				'css',
				'style.css',
				`html, body {
	margin: 0;
	width: 100%;
	height: 100%;
	overflow: hidden;
	background: #111318;
}
canvas {
	display: block;
	width: 100%;
	height: 100%;
}
`
			),
			makeFile(
				'js',
				'sketch.js',
				`const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const pointer = { x: -999, y: -999 };
let w = 0;
let h = 0;

function resize() {
	w = canvas.width = innerWidth;
	h = canvas.height = innerHeight;
}
resize();
addEventListener('resize', resize);
addEventListener('pointermove', (e) => {
	pointer.x = e.clientX;
	pointer.y = e.clientY;
});

const nodes = Array.from({ length: 56 }, () => ({
	x: Math.random() * w,
	y: Math.random() * h,
	vx: (Math.random() - 0.5) * 1.2,
	vy: (Math.random() - 0.5) * 1.2
}));

function frame() {
	ctx.fillStyle = 'rgba(17, 19, 24, 0.25)';
	ctx.fillRect(0, 0, w, h);

	for (const p of nodes) {
		const dx = p.x - pointer.x;
		const dy = p.y - pointer.y;
		const d = Math.hypot(dx, dy);
		if (d < 110 && d > 0) {
			p.vx += (dx / d) * 0.25;
			p.vy += (dy / d) * 0.25;
		}
		p.x += p.vx;
		p.y += p.vy;
		p.vx *= 0.99;
		p.vy *= 0.99;
		if (p.x < 0 || p.x > w) p.vx *= -1;
		if (p.y < 0 || p.y > h) p.vy *= -1;

		ctx.fillStyle = '#f59e0b';
		ctx.beginPath();
		ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
		ctx.fill();
	}

	requestAnimationFrame(frame);
}
frame();
`
			)
		]
	},
	{
		id: 'tailwind',
		name: 'Tailwind CSS',
		badge: 'TW',
		category: 'Web & UI',
		runnable: true,
		description: 'Tailwind CSS v4 browser build for rapid utility-first prototyping.',
		defaultName: 'Tailwind Page',
		createFiles: () => [
			makeFile(
				'html',
				'index.html',
				`<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<title>Tailwind Starter</title>
		<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
	</head>
	<body class="grid min-h-screen place-items-center bg-zinc-950 p-6 text-zinc-100">
		<main class="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/80 p-7 shadow-xl">
			<span class="inline-block rounded-full bg-amber-500/15 px-2.5 py-0.5 font-mono text-xs font-medium text-amber-400">
				Tailwind CSS v4
			</span>
			<h1 class="mt-4 text-2xl font-semibold tracking-tight">Utility-first prototyping</h1>
			<p class="mt-2 text-sm leading-relaxed text-zinc-400">
				Edit classes directly in <code class="text-zinc-200">index.html</code> and watch the preview update live.
			</p>
			<div class="mt-6 flex gap-2.5">
				<button class="rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-zinc-950 hover:bg-amber-400">
					Get started
				</button>
				<button class="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-800">
					Learn more
				</button>
			</div>
		</main>
	</body>
</html>
`
			)
		]
	},

	// ── Frameworks & 3D ─────────────────────────────────────────────────
	{
		id: 'typescript',
		name: 'TypeScript',
		badge: 'TS',
		category: 'Frameworks & 3D',
		runnable: true,
		description: 'Multi-file TypeScript with instant browser transpilation.',
		defaultName: 'TypeScript App',
		createFiles: () => [
			makeFile(
				'html',
				'index.html',
				`<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<title>TypeScript Starter</title>
		<link rel="stylesheet" href="style.css" />
	</head>
	<body>
		<main>
			<h1>TypeScript</h1>
			<pre id="out"></pre>
		</main>
		<script type="module" src="main.ts"></script>
	</body>
</html>
`
			),
			makeFile(
				'css',
				'style.css',
				`body {
	margin: 0;
	min-height: 100vh;
	display: grid;
	place-items: center;
	background: #15181e;
	color: #e4e8f0;
	font-family: ui-monospace, monospace;
}
pre {
	background: #1f242e;
	border: 1px solid #303846;
	padding: 14px 18px;
}
`
			),
			makeFile(
				'ts',
				'main.ts',
				`import { summarize, type Measurement } from './stats.ts';

const samples: Measurement[] = [
	{ label: 'parse', ms: 1.4 },
	{ label: 'compile', ms: 3.8 },
	{ label: 'render', ms: 2.1 }
];

const report = summarize(samples);
const out = document.getElementById('out');
if (out) out.textContent = JSON.stringify(report, null, 2);
console.log('Summary:', report);
`
			),
			makeFile(
				'ts',
				'stats.ts',
				`export interface Measurement {
	label: string;
	ms: number;
}

export function summarize(items: Measurement[]) {
	const totalMs = Number(items.reduce((sum, item) => sum + item.ms, 0).toFixed(2));
	const avgMs = items.length ? Number((totalMs / items.length).toFixed(2)) : 0;
	return { count: items.length, totalMs, avgMs };
}
`
			)
		]
	},
	{
		id: 'react',
		name: 'React (TSX)',
		badge: 'TSX',
		category: 'Frameworks & 3D',
		runnable: true,
		description: 'React 18 + TypeScript JSX via package.json import map.',
		defaultName: 'React TSX App',
		createFiles: () => [
			makeFile(
				'pkg',
				'package.json',
				JSON.stringify(
					{
						dependencies: {
							react: '^18.3.1',
							'react-dom': '^18.3.1'
						}
					},
					null,
					2
				) + '\n'
			),
			makeFile(
				'html',
				'index.html',
				`<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<title>React TSX</title>
		<link rel="stylesheet" href="style.css" />
	</head>
	<body>
		<div id="root"></div>
		<script type="module" src="App.tsx"></script>
	</body>
</html>
`
			),
			makeFile(
				'css',
				'style.css',
				`body {
	margin: 0;
	min-height: 100vh;
	display: grid;
	place-items: center;
	background: #12151c;
	color: #edf1f7;
	font-family: system-ui, sans-serif;
}
.card {
	width: min(360px, 90vw);
	padding: 24px;
	border-radius: 14px;
	background: #1b202b;
	border: 1px solid #2b3242;
}
.row {
	display: flex;
	gap: 8px;
	margin-top: 16px;
}
button {
	padding: 8px 14px;
	border: 1px solid #394154;
	border-radius: 8px;
	background: #252c3b;
	color: #edf1f7;
	cursor: pointer;
}
button:hover {
	background: #30394d;
}
`
			),
			makeFile(
				'tsx',
				'App.tsx',
				`import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';

function App() {
	const [count, setCount] = useState<number>(0);

	return (
		<main className="card">
			<p style={{ margin: 0, fontSize: 11, letterSpacing: '0.12em', color: '#38bdf8' }}>
				REACT 18 + TSX
			</p>
			<h1 style={{ margin: '10px 0 4px', fontSize: 24 }}>Count: {count}</h1>
			<p style={{ margin: 0, color: '#94a3b8', fontSize: 13 }}>
				Doubled value: {count * 2}
			</p>
			<div className="row">
				<button onClick={() => setCount((c) => c - 1)}>-1</button>
				<button onClick={() => setCount((c) => c + 1)}>+1</button>
				<button onClick={() => setCount(0)}>Reset</button>
			</div>
		</main>
	);
}

const el = document.getElementById('root');
if (el) createRoot(el).render(<App />);
`
			)
		]
	},
	{
		id: 'svelte',
		name: 'Svelte 5',
		badge: 'SVELTE',
		category: 'Frameworks & 3D',
		runnable: true,
		description: 'Reactive Svelte 5 component compiled live in the browser.',
		defaultName: 'Svelte 5 App',
		createFiles: () => [
			makeFile(
				'svelte',
				'App.svelte',
				`<script>
	let count = $state(0);
	const doubled = $derived(count * 2);
</script>

<main>
	<p class="eyebrow">SVELTE 5 RUNES</p>
	<h1>Count: {count}</h1>
	<p>Doubled: {doubled}</p>
	<div class="row">
		<button onclick={() => (count -= 1)}>-</button>
		<button onclick={() => (count += 1)}>+</button>
		<button onclick={() => (count = 0)}>Reset</button>
	</div>
</main>

<style>
	main {
		font-family: ui-monospace, monospace;
		max-width: 360px;
		margin: 48px auto;
		padding: 24px;
		border: 1px solid #d6d3c9;
	}
	.eyebrow {
		font-size: 11px;
		letter-spacing: 0.14em;
		color: #b45309;
	}
	.row {
		display: flex;
		gap: 8px;
		margin-top: 16px;
	}
	button {
		padding: 6px 14px;
		font: inherit;
		cursor: pointer;
	}
</style>
`
			)
		]
	},
	{
		id: 'vue',
		name: 'Vue 3',
		badge: 'VUE',
		category: 'Frameworks & 3D',
		runnable: true,
		description: 'Vue 3 Composition API app powered by package.json ESM import map.',
		defaultName: 'Vue 3 App',
		createFiles: () => [
			makeFile(
				'pkg',
				'package.json',
				JSON.stringify({ dependencies: { vue: '^3.5.13' } }, null, 2) + '\n'
			),
			makeFile(
				'html',
				'index.html',
				`<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<title>Vue 3 Starter</title>
		<link rel="stylesheet" href="style.css" />
	</head>
	<body>
		<div id="app"></div>
		<script type="module" src="app.js"></script>
	</body>
</html>
`
			),
			makeFile(
				'css',
				'style.css',
				`body {
	margin: 0;
	min-height: 100vh;
	display: grid;
	place-items: center;
	background: #11161b;
	color: #e6edf3;
	font-family: system-ui, sans-serif;
}
.card {
	width: min(360px, 90vw);
	padding: 24px;
	border-radius: 14px;
	background: #182028;
	border: 1px solid #283542;
}
.tag {
	margin: 0;
	font: 600 11px ui-monospace, monospace;
	letter-spacing: 0.12em;
	color: #42b883;
}
button {
	margin-top: 14px;
	padding: 8px 14px;
	border: 0;
	border-radius: 8px;
	background: #42b883;
	color: #0b1410;
	font-weight: 600;
	cursor: pointer;
}
`
			),
			makeFile(
				'js',
				'app.js',
				`import { createApp, ref, computed } from 'vue/dist/vue.esm-bundler.js';

createApp({
	setup() {
		const count = ref(1);
		const squared = computed(() => count.value * count.value);
		return { count, squared };
	},
	template: \`
		<main class="card">
			<p class="tag">VUE 3 COMPOSITION API</p>
			<h1>{{ count }}² = {{ squared }}</h1>
			<button @click="count++">Increment</button>
		</main>
	\`
}).mount('#app');
`
			)
		]
	},
	{
		id: 'three',
		name: 'Three.js 3D',
		badge: '3D',
		category: 'Frameworks & 3D',
		runnable: true,
		description: 'Interactive WebGL scene using package.json and multi-file ES imports.',
		defaultName: 'Three.js Scene',
		createFiles: () => [
			makeFile(
				'pkg',
				'package.json',
				JSON.stringify({ dependencies: { three: '^0.187.0' } }, null, 2) + '\n'
			),
			makeFile(
				'html',
				'index.html',
				`<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<title>Three.js Scene</title>
		<link rel="stylesheet" href="style.css" />
	</head>
	<body>
		<div id="hud">Drag to orbit · Scroll to zoom</div>
		<script type="module" src="script.js"></script>
	</body>
</html>
`
			),
			makeFile(
				'css',
				'style.css',
				`html, body {
	margin: 0;
	width: 100%;
	height: 100%;
	overflow: hidden;
	background: #15181e;
}
#hud {
	position: fixed;
	top: 14px;
	left: 14px;
	padding: 6px 10px;
	background: rgba(21, 24, 30, 0.78);
	border: 1px solid rgba(251, 191, 78, 0.35);
	color: #e4e8f0;
	font: 11px ui-monospace, monospace;
	pointer-events: none;
}
`
			),
			makeFile(
				'js',
				'script.js',
				`import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { addStudioLights } from './scene/lights.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color('#15181e');

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
camera.position.set(3.2, 2.4, 3.8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

addStudioLights(scene);

const cube = new THREE.Mesh(
	new THREE.BoxGeometry(1.4, 1.4, 1.4),
	new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.35, metalness: 0.2 })
);
scene.add(cube);

const grid = new THREE.GridHelper(10, 10, '#3a4250', '#232833');
grid.position.y = -1;
scene.add(grid);

addEventListener('resize', () => {
	camera.aspect = innerWidth / innerHeight;
	camera.updateProjectionMatrix();
	renderer.setSize(innerWidth, innerHeight);
});

function animate() {
	requestAnimationFrame(animate);
	cube.rotation.y += 0.008;
	cube.rotation.x += 0.004;
	controls.update();
	renderer.render(scene, camera);
}
animate();
`
			),
			makeFile(
				'js',
				'scene/lights.js',
				`import * as THREE from 'three';

export function addStudioLights(scene) {
	scene.add(new THREE.HemisphereLight('#dce8ff', '#2a241b', 1.4));
	const key = new THREE.DirectionalLight('#ffe4b5', 2.4);
	key.position.set(5, 8, 6);
	scene.add(key);
}
`
			)
		]
	},
	{
		id: 'glsl',
		name: 'WebGL GLSL Shader',
		badge: 'GLSL',
		category: 'Frameworks & 3D',
		runnable: true,
		description: 'Animated full-screen WebGL fragment shader playground.',
		defaultName: 'GLSL Shader',
		createFiles: () => [
			makeFile(
				'html',
				'index.html',
				`<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<title>GLSL Shader</title>
		<style>
			html, body, canvas { margin: 0; width: 100%; height: 100%; display: block; background: #000; }
		</style>
	</head>
	<body>
		<canvas id="gl"></canvas>
		<script type="module" src="shader.js"></script>
	</body>
</html>
`
			),
			makeFile(
				'js',
				'shader.js',
				`const canvas = document.getElementById('gl');
const gl = canvas.getContext('webgl');

const vert = \`
attribute vec2 pos;
void main() {
	gl_Position = vec4(pos, 0.0, 1.0);
}
\`;

const frag = \`
precision highp float;
uniform vec2 u_res;
uniform float u_time;

void main() {
	vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
	float d = length(uv);
	float wave = sin(d * 14.0 - u_time * 3.0) * 0.5 + 0.5;
	vec3 col = mix(vec3(0.08, 0.11, 0.16), vec3(0.96, 0.62, 0.04), wave * smoothstep(0.9, 0.05, d));
	gl_FragColor = vec4(col, 1.0);
}
\`;

function compile(type, src) {
	const s = gl.createShader(type);
	gl.shaderSource(s, src);
	gl.compileShader(s);
	return s;
}

const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, vert));
gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, frag));
gl.linkProgram(prog);
gl.useProgram(prog);

const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
const loc = gl.getAttribLocation(prog, 'pos');
gl.enableVertexAttribArray(loc);
gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

const uRes = gl.getUniformLocation(prog, 'u_res');
const uTime = gl.getUniformLocation(prog, 'u_time');

function render(t) {
	canvas.width = innerWidth;
	canvas.height = innerHeight;
	gl.viewport(0, 0, canvas.width, canvas.height);
	gl.uniform2f(uRes, canvas.width, canvas.height);
	gl.uniform1f(uTime, t * 0.001);
	gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	requestAnimationFrame(render);
}
requestAnimationFrame(render);
`
			)
		]
	},

	// ── WASM & Data ─────────────────────────────────────────────────────
	{
		id: 'python',
		name: 'Python 3',
		badge: 'PY',
		category: 'WASM & Data',
		runnable: true,
		description: 'In-browser Python 3.12 (Pyodide WASM) with multi-file virtual FS.',
		defaultName: 'Python Script',
		createFiles: () => [
			makeFile(
				'py',
				'main.py',
				`from helpers import fibonacci

nums = fibonacci(10)
print("First 10 Fibonacci numbers:", nums)
print("Sum:", sum(nums))
`
			),
			makeFile(
				'py',
				'helpers.py',
				`def fibonacci(n: int) -> list[int]:
    seq = [0, 1]
    while len(seq) < n:
        seq.append(seq[-1] + seq[-2])
    return seq[:n]
`
			)
		]
	},
	{
		id: 'lua',
		name: 'Lua 5.3',
		badge: 'LUA',
		category: 'WASM & Data',
		runnable: true,
		description: 'In-browser Lua 5.3 runtime (Fengari) with tables and iterators.',
		defaultName: 'Lua Script',
		createFiles: () => [
			makeFile(
				'lua',
				'main.lua',
				`local function map(tbl, fn)
	local out = {}
	for i, v in ipairs(tbl) do
		out[i] = fn(v)
	end
	return out
end

local scores = { 12, 18, 25, 31, 44 }
local doubled = map(scores, function(n) return n * 2 end)

print("Original:", table.concat(scores, ", "))
print("Doubled: ", table.concat(doubled, ", "))
`
			)
		]
	},
	{
		id: 'sql',
		name: 'SQLite SQL',
		badge: 'SQL',
		category: 'WASM & Data',
		runnable: true,
		description: 'In-memory SQLite workbench with schema browser and table results.',
		defaultName: 'SQLite Queries',
		createFiles: () => [
			makeFile(
				'sql',
				'query.sql',
				`CREATE TABLE IF NOT EXISTS tools (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	name TEXT NOT NULL,
	category TEXT NOT NULL,
	stars INTEGER NOT NULL
);

DELETE FROM tools;

INSERT INTO tools (name, category, stars) VALUES
	('CodeMirror 6', 'Editor', 98),
	('Svelte 5', 'Framework', 96),
	('SQLite WASM', 'Database', 94),
	('Three.js', '3D', 99);

SELECT category, name, stars
FROM tools
ORDER BY stars DESC;
`
			)
		]
	},
	{
		id: 'markdown',
		name: 'Markdown + Math',
		badge: 'MD',
		category: 'WASM & Data',
		runnable: true,
		description: 'GitHub Flavored Markdown with tables, callouts, and KaTeX math.',
		defaultName: 'Technical Note',
		createFiles: () => [
			makeFile(
				'md',
				'README.md',
				`# Technical Note

> [!TIP]
> Click **Preview** in the editor bar to view rendered Markdown with KaTeX math.

## Equations

Inline math like $a^2 + b^2 = c^2$ and block equations:

$$
\\sum_{k=1}^{n} k = \\frac{n(n + 1)}{2}
$$

## Checklist

- [x] Write draft
- [ ] Review diagrams
`
			)
		]
	},

	// ── Systems & JVM ───────────────────────────────────────────────────
	{
		id: 'rust',
		name: 'Rust',
		badge: 'RS',
		category: 'Systems & JVM',
		runnable: false,
		description: 'Rust crate starter with Cargo.toml, structs, and iterator chains.',
		defaultName: 'Rust Crate',
		createFiles: () => [
			makeFile(
				'rs',
				'main.rs',
				`#[derive(Debug)]
struct Task {
    title: &'static str,
    done: bool,
}

fn main() {
    let tasks = vec![
        Task { title: "Parse config", done: true },
        Task { title: "Compile shaders", done: true },
        Task { title: "Ship release", done: false },
    ];

    let pending: Vec<_> = tasks.iter().filter(|t| !t.done).collect();
    println!("Pending ({}): {:?}", pending.len(), pending);
}
`
			),
			makeFile(
				'toml',
				'Cargo.toml',
				`[package]
name = "manualcode-rust"
version = "0.1.0"
edition = "2021"

[dependencies]
`
			)
		]
	},
	{
		id: 'go',
		name: 'Go',
		badge: 'GO',
		category: 'Systems & JVM',
		runnable: false,
		description: 'Go module starter with goroutines, channels, and go.mod.',
		defaultName: 'Go Module',
		createFiles: () => [
			makeFile(
				'go',
				'main.go',
				`package main

import (
	"fmt"
	"sync"
)

func worker(id int, jobs <-chan int, wg *sync.WaitGroup) {
	defer wg.Done()
	for j := range jobs {
		fmt.Printf("worker %d processed job %d\\n", id, j)
	}
}

func main() {
	jobs := make(chan int, 6)
	var wg sync.WaitGroup

	for w := 1; w <= 2; w++ {
		wg.Add(1)
		go worker(w, jobs, &wg)
	}
	for j := 1; j <= 6; j++ {
		jobs <- j
	}
	close(jobs)
	wg.Wait()
}
`
			),
			makeFile(
				'mod',
				'go.mod',
				`module example.com/manualcode

go 1.23
`
			)
		]
	},
	{
		id: 'c',
		name: 'C',
		badge: 'C',
		category: 'Systems & JVM',
		runnable: false,
		description: 'ISO C17 starter with structs, pointer arithmetic, and Makefile.',
		defaultName: 'C Project',
		createFiles: () => [
			makeFile(
				'c',
				'main.c',
				`#include <stdio.h>

typedef struct {
	double x;
	double y;
} Vec2;

static Vec2 vec2_add(Vec2 a, Vec2 b) {
	return (Vec2){ a.x + b.x, a.y + b.y };
}

int main(void) {
	Vec2 a = { 3.0, 4.0 };
	Vec2 b = { 1.5, -2.0 };
	Vec2 sum = vec2_add(a, b);
	printf("sum = (%.2f, %.2f)\\n", sum.x, sum.y);
	return 0;
}
`
			),
			makeFile(
				'mk',
				'Makefile',
				`CC = cc
CFLAGS = -std=c17 -Wall -Wextra -O2

app: main.c
	$(CC) $(CFLAGS) -o app main.c

clean:
	rm -f app
`
			)
		]
	},
	{
		id: 'cpp',
		name: 'C++',
		badge: 'C++',
		category: 'Systems & JVM',
		runnable: false,
		description: 'Modern C++20 starter with ranges, templates, and CMakeLists.txt.',
		defaultName: 'C++ Project',
		createFiles: () => [
			makeFile(
				'cpp',
				'main.cpp',
				`#include <algorithm>
#include <iostream>
#include <numeric>
#include <vector>

int main() {
	std::vector<int> values{ 5, 2, 9, 1, 7 };
	std::sort(values.begin(), values.end());

	int total = std::accumulate(values.begin(), values.end(), 0);
	std::cout << "Sorted:";
	for (int v : values) std::cout << ' ' << v;
	std::cout << "\\nTotal: " << total << '\\n';
	return 0;
}
`
			),
			makeFile(
				'cmake',
				'CMakeLists.txt',
				`cmake_minimum_required(VERSION 3.20)
project(manualcode_cpp LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

add_executable(app main.cpp)
`
			)
		]
	},
	{
		id: 'csharp',
		name: 'C#',
		badge: 'C#',
		category: 'Systems & JVM',
		runnable: false,
		description: 'Modern C# starter with records and LINQ queries.',
		defaultName: 'C# Console App',
		createFiles: () => [
			makeFile(
				'cs',
				'Program.cs',
				`using System;
using System.Linq;

record Metric(string Name, double LatencyMs);

var metrics = new[]
{
	new Metric("parse", 1.2),
	new Metric("compile", 3.4),
	new Metric("render", 1.9)
};

var avg = metrics.Average(m => m.LatencyMs);
foreach (var m in metrics.OrderBy(m => m.LatencyMs))
{
	Console.WriteLine($"{m.Name,-10} {m.LatencyMs:F2} ms");
}
Console.WriteLine($"Average:   {avg:F2} ms");
`
			)
		]
	},
	{
		id: 'java',
		name: 'Java',
		badge: 'JAVA',
		category: 'Systems & JVM',
		runnable: false,
		description: 'Java 21 starter with records and streams.',
		defaultName: 'Java App',
		createFiles: () => [
			makeFile(
				'java',
				'Main.java',
				`import java.util.List;

public class Main {
	record Item(String name, int price) {}

	public static void main(String[] args) {
		var cart = List.of(
			new Item("Keyboard", 120),
			new Item("Cable", 18),
			new Item("Stand", 45)
		);

		int total = cart.stream().mapToInt(Item::price).sum();
		cart.forEach(item -> System.out.printf("%-10s $%d%n", item.name(), item.price()));
		System.out.println("Total: $" + total);
	}
}
`
			)
		]
	},
	{
		id: 'kotlin',
		name: 'Kotlin',
		badge: 'KT',
		category: 'Systems & JVM',
		runnable: false,
		description: 'Kotlin starter with data classes, extension functions, and collections.',
		defaultName: 'Kotlin App',
		createFiles: () => [
			makeFile(
				'kt',
				'Main.kt',
				`data class Release(val version: String, val stable: Boolean)

fun List<Release>.latestStable(): Release? = lastOrNull { it.stable }

fun main() {
	val releases = listOf(
		Release("1.0.0", true),
		Release("1.1.0", true),
		Release("1.2.0-rc1", false)
	)
	println("Latest stable: \${releases.latestStable()}")
}
`
			)
		]
	},
	{
		id: 'swift',
		name: 'Swift',
		badge: 'SWIFT',
		category: 'Systems & JVM',
		runnable: false,
		description: 'Swift starter with structs, protocols, and value semantics.',
		defaultName: 'Swift Package',
		createFiles: () => [
			makeFile(
				'swift',
				'main.swift',
				`struct Point {
	var x: Double
	var y: Double

	func distance(to other: Point) -> Double {
		let dx = x - other.x
		let dy = y - other.y
		return (dx * dx + dy * dy).squareRoot()
	}
}

let a = Point(x: 0, y: 0)
let b = Point(x: 3, y: 4)
print("Distance:", a.distance(to: b))
`
			)
		]
	},
	{
		id: 'dart',
		name: 'Dart',
		badge: 'DART',
		category: 'Systems & JVM',
		runnable: false,
		description: 'Dart 3 starter with records, pattern matching, and async streams.',
		defaultName: 'Dart App',
		createFiles: () => [
			makeFile(
				'dart',
				'main.dart',
				`(int, int) minMax(List<int> items) {
	items.sort();
	return (items.first, items.last);
}

void main() {
	final (low, high) = minMax([14, 3, 29, 8, 19]);
	print('Range: $low .. $high');
}
`
			)
		]
	},

	// ── Scripting & Functional ──────────────────────────────────────────
	{
		id: 'ruby',
		name: 'Ruby',
		badge: 'RB',
		category: 'Scripting & Functional',
		runnable: false,
		description: 'Idiomatic Ruby starter with blocks, hashes, and Enumerable.',
		defaultName: 'Ruby Script',
		createFiles: () => [
			makeFile(
				'rb',
				'app.rb',
				`words = %w[ruby crystal elixir rust go ruby go]
counts = words.tally.sort_by { |_, n| -n }

counts.each do |word, count|
  puts format("%-10s %d", word, count)
end
`
			)
		]
	},
	{
		id: 'php',
		name: 'PHP',
		badge: 'PHP',
		category: 'Scripting & Functional',
		runnable: false,
		description: 'Modern PHP 8.3 starter with typed properties and match expressions.',
		defaultName: 'PHP Script',
		createFiles: () => [
			makeFile(
				'php',
				'index.php',
				`<?php
declare(strict_types=1);

readonly class Status {
	public function __construct(public int $code) {}

	public function label(): string {
		return match ($this->code) {
			200 => 'OK',
			201 => 'Created',
			404 => 'Not Found',
			default => 'Unknown',
		};
	}
}

$status = new Status(200);
echo "{$status->code} {$status->label()}" . PHP_EOL;
`
			)
		]
	},
	{
		id: 'shell',
		name: 'Shell / Bash',
		badge: 'SH',
		category: 'Scripting & Functional',
		runnable: false,
		description: 'Strict-mode Bash automation script with argument parsing.',
		defaultName: 'Shell Script',
		createFiles: () => [
			makeFile(
				'sh',
				'deploy.sh',
				`#!/usr/bin/env bash
set -euo pipefail

ENV="\${1:-staging}"
TIMESTAMP="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

log() {
	printf '[%s] %s\\n' "$TIMESTAMP" "$1"
}

log "Preparing build for environment: $ENV"
log "Running checks..."
log "Done."
`
			)
		]
	},
	{
		id: 'powershell',
		name: 'PowerShell',
		badge: 'PS1',
		category: 'Scripting & Functional',
		runnable: false,
		description: 'PowerShell script with typed parameters and pipeline objects.',
		defaultName: 'PowerShell Script',
		createFiles: () => [
			makeFile(
				'ps1',
				'script.ps1',
				`param(
	[string]$Target = "."
)

Get-ChildItem -Path $Target -File |
	Sort-Object Length -Descending |
	Select-Object -First 10 Name, @{Name='KB';Expression={[math]::Round($_.Length / 1KB, 2)}} |
	Format-Table -AutoSize
`
			)
		]
	},
	{
		id: 'haskell',
		name: 'Haskell',
		badge: 'HS',
		category: 'Scripting & Functional',
		runnable: false,
		description: 'Pure functional Haskell with algebraic data types and recursion.',
		defaultName: 'Haskell Module',
		createFiles: () => [
			makeFile(
				'hs',
				'Main.hs',
				`module Main where

quicksort :: Ord a => [a] -> [a]
quicksort [] = []
quicksort (p:xs) =
  quicksort [x | x <- xs, x <= p] ++ [p] ++ quicksort [x | x <- xs, x > p]

main :: IO ()
main = print (quicksort [12, 4, 19, 1, 8, 15 :: Int])
`
			)
		]
	},
	{
		id: 'clojure',
		name: 'Clojure',
		badge: 'CLJ',
		category: 'Scripting & Functional',
		runnable: false,
		description: 'Clojure namespace with threading macros and immutable maps.',
		defaultName: 'Clojure Namespace',
		createFiles: () => [
			makeFile(
				'clj',
				'core.clj',
				`(ns manualcode.core)

(def events
  [{:type :click :ms 14}
   {:type :paint :ms 32}
   {:type :click :ms 9}])

(defn click-total [xs]
  (->> xs
       (filter #(= (:type %) :click))
       (map :ms)
       (reduce + 0)))

(println "Total click ms:" (click-total events))
`
			)
		]
	},
	{
		id: 'julia',
		name: 'Julia',
		badge: 'JL',
		category: 'Scripting & Functional',
		runnable: false,
		description: 'Scientific Julia script with multiple dispatch and broadcasting.',
		defaultName: 'Julia Simulation',
		createFiles: () => [
			makeFile(
				'jl',
				'sim.jl',
				`struct Body
	mass::Float64
	velocity::Float64
end

kinetic_energy(b::Body) = 0.5 * b.mass * b.velocity^2

bodies = [Body(2.0, 3.0), Body(1.5, 4.0), Body(5.0, 1.2)]
energies = kinetic_energy.(bodies)
println("Energies: ", round.(energies; digits=2))
println("Total J:  ", round(sum(energies); digits=2))
`
			)
		]
	},
	{
		id: 'r',
		name: 'R',
		badge: 'R',
		category: 'Scripting & Functional',
		runnable: false,
		description: 'R data analysis script with data frames and summary statistics.',
		defaultName: 'R Analysis',
		createFiles: () => [
			makeFile(
				'r',
				'analysis.r',
				`samples <- data.frame(
  group = c("A", "A", "B", "B", "C", "C"),
  score = c(84, 91, 76, 82, 95, 89)
)

means <- aggregate(score ~ group, data = samples, FUN = mean)
print(means)
`
			)
		]
	},

	// ── DevOps & Specs ──────────────────────────────────────────────────
	{
		id: 'docker',
		name: 'Docker + Compose',
		badge: 'DOCKER',
		category: 'DevOps & Specs',
		runnable: false,
		description: 'Multi-stage Node/Bun Dockerfile paired with docker-compose.yml.',
		defaultName: 'Docker Setup',
		createFiles: () => [
			makeFile(
				'docker',
				'Dockerfile',
				`FROM oven/bun:1-alpine AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/build ./build
COPY --from=build /app/package.json ./
EXPOSE 3000
CMD ["node", "build"]
`
			),
			makeFile(
				'yml',
				'docker-compose.yml',
				`services:
  web:
    build: .
    ports:
      - "3000:3000"
    environment:
      NODE_ENV: production
    restart: unless-stopped
`
			)
		]
	},
	{
		id: 'protobuf',
		name: 'Protocol Buffers',
		badge: 'PROTO',
		category: 'DevOps & Specs',
		runnable: false,
		description: 'Proto3 gRPC service and message schema definition.',
		defaultName: 'Protobuf Schema',
		createFiles: () => [
			makeFile(
				'proto',
				'service.proto',
				`syntax = "proto3";

package manualcode.v1;

service ProjectService {
  rpc GetProject (GetProjectRequest) returns (Project);
}

message GetProjectRequest {
  string id = 1;
}

message Project {
  string id = 1;
  string name = 2;
  repeated string file_paths = 3;
}
`
			)
		]
	},
	{
		id: 'latex',
		name: 'LaTeX Document',
		badge: 'TEX',
		category: 'DevOps & Specs',
		runnable: false,
		description: 'LaTeX article starter with AMS math and sections.',
		defaultName: 'LaTeX Paper',
		createFiles: () => [
			makeFile(
				'tex',
				'paper.tex',
				`\\documentclass[11pt]{article}
\\usepackage{amsmath, amssymb}

\\title{Notes on Discrete Transforms}
\\author{ManualCode}
\\date{\\today}

\\begin{document}
\\maketitle

\\section{Definition}
For a sequence $x_0, \\dots, x_{N-1}$, the discrete Fourier transform is
\\begin{equation}
  X_k = \\sum_{n=0}^{N-1} x_n e^{-i 2\\pi k n / N}.
\\end{equation}

\\end{document}
`
			)
		]
	},
	{
		id: 'nginx',
		name: 'Nginx Config',
		badge: 'NGINX',
		category: 'DevOps & Specs',
		runnable: false,
		description: 'Reverse proxy server block with gzip and security headers.',
		defaultName: 'Nginx Config',
		createFiles: () => [
			makeFile(
				'nginx',
				'nginx.conf',
				`server {
    listen 80;
    server_name example.com;

    gzip on;
    gzip_types text/plain text/css application/javascript application/json;

    add_header X-Content-Type-Options nosniff always;
    add_header X-Frame-Options SAMEORIGIN always;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
`
			)
		]
	},
	{
		id: 'wat',
		name: 'WebAssembly Text',
		badge: 'WAT',
		category: 'DevOps & Specs',
		runnable: false,
		description: 'Low-level WebAssembly Text (.wat) module exporting functions.',
		defaultName: 'WASM Module',
		createFiles: () => [
			makeFile(
				'wat',
				'add.wat',
				`(module
  (func $add (param $a i32) (param $b i32) (result i32)
    local.get $a
    local.get $b
    i32.add)
  (export "add" (func $add))
)
`
			)
		]
	}
] as const satisfies readonly ProjectTemplateSpec[];

export type TemplateId = (typeof PROJECT_TEMPLATES)[number]['id'];
export type ProjectTemplate = (typeof PROJECT_TEMPLATES)[number];

export function getTemplate(id: TemplateId): ProjectTemplate {
	return PROJECT_TEMPLATES.find((t) => t.id === id) ?? PROJECT_TEMPLATES[0];
}
