import type { ProjectFile } from '$lib/types';
import { defaultFiles, newId } from '$lib/project/template';

export type TemplateId = 'web' | 'three' | 'typescript' | 'svelte' | 'python' | 'sql' | 'markdown';

export interface ProjectTemplate {
	readonly id: TemplateId;
	readonly name: string;
	readonly badge: string;
	readonly description: string;
	readonly defaultName: string;
	createFiles(): ProjectFile[];
}

function makeFile(prefix: string, path: string, content: string): ProjectFile {
	return { id: newId(prefix), path, content, updatedAt: Date.now() };
}

export const PROJECT_TEMPLATES: readonly ProjectTemplate[] = [
	{
		id: 'web',
		name: 'HTML / CSS / JS',
		badge: 'WEB',
		description: 'Standard web playground with HTML, CSS, JavaScript, and README.',
		defaultName: 'Web Starter',
		createFiles: () => defaultFiles()
	},
	{
		id: 'three',
		name: 'Three.js 3D',
		badge: '3D',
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
		id: 'typescript',
		name: 'TypeScript',
		badge: 'TS',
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
		id: 'svelte',
		name: 'Svelte 5',
		badge: 'SVELTE',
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
		id: 'python',
		name: 'Python 3',
		badge: 'PY',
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
		id: 'sql',
		name: 'SQLite SQL',
		badge: 'SQL',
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
	}
];

export function getTemplate(id: TemplateId): ProjectTemplate {
	return PROJECT_TEMPLATES.find((t) => t.id === id) ?? PROJECT_TEMPLATES[0];
}
