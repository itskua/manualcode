import { buildPreviewDoc } from '../src/lib/preview/build-doc';
import { preprocessMarkupFiles } from '../src/lib/preview/preprocess';
import { buildSvgDoc, buildPythonDoc, buildLuaDoc } from '../src/lib/preview/runners';
import type { ProjectFile } from '../src/lib/types';

function assert(condition: boolean, msg: string) {
	if (!condition) {
		console.error(`[FAIL] ${msg}`);
		process.exit(1);
	}
	console.log(`[PASS] ${msg}`);
}

async function runTests() {
	console.log('--- Verifying Multi-Language Live Preview Support ---');

	const dummyOrigin = 'http://localhost:5173';

	// 1. Direct SVG Runner
	const svgFile: ProjectFile = {
		id: '1',
		path: 'icon.svg',
		content: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="red"/></svg>'
	};
	const svgDoc = buildSvgDoc(svgFile, '/* bridge */');
	assert(svgDoc.includes('<svg viewBox="0 0 100 100">'), 'buildSvgDoc contains SVG element');
	assert(svgDoc.includes('info-badge">icon.svg'), 'buildSvgDoc contains file metadata badge');
	assert(svgDoc.includes('/* bridge */'), 'buildSvgDoc includes console bridge');

	// 2. Direct Python Runner
	const pyFile: ProjectFile = {
		id: '2',
		path: 'main.py',
		content: 'print("Hello from Python WASM!")',
		updatedAt: Date.now()
	};
	const pyDoc = buildPythonDoc(pyFile, [pyFile], '/* bridge */');
	assert(pyDoc.includes('Python 3.12 (Pyodide WASM)'), 'buildPythonDoc has Python header');
	assert(pyDoc.includes('loadPyodide'), 'buildPythonDoc contains loadPyodide runtime script');
	assert(pyDoc.includes('Hello from Python WASM!'), 'buildPythonDoc embeds Python script');

	// 3. Direct Lua Runner
	const luaFile: ProjectFile = {
		id: '4',
		path: 'main.lua',
		content: 'print("Hello from Lua 5.3!")',
		updatedAt: Date.now()
	};
	const luaDoc = buildLuaDoc(luaFile, [luaFile], '/* bridge */');
	assert(luaDoc.includes('Lua 5.3 (Fengari Runtime)'), 'buildLuaDoc has Lua header');
	assert(luaDoc.includes('fengari-web.js'), 'buildLuaDoc includes Fengari script');

	// 4. Automatic dispatch in buildPreviewDoc for SVG project
	const previewSvg = buildPreviewDoc([svgFile], dummyOrigin);
	assert(previewSvg.includes('<svg viewBox="0 0 100 100">'), 'buildPreviewDoc routes standalone SVG to SVG viewer');

	// 5. Automatic dispatch in buildPreviewDoc for Python project
	const previewPy = buildPreviewDoc([pyFile], dummyOrigin);
	assert(previewPy.includes('Python 3.12 (Pyodide WASM)'), 'buildPreviewDoc routes standalone Python to Python runner');

	// 6. SQL is excluded from auto-preview iframe dispatch (handled by dedicated SQL editor)
	const sqlFile: ProjectFile = {
		id: '3',
		path: 'query.sql',
		content: 'SELECT 1;',
		updatedAt: Date.now()
	};
	const previewSql = buildPreviewDoc([sqlFile], dummyOrigin);
	assert(!previewSql.includes('sql-wasm.js'), 'buildPreviewDoc excludes SQL from auto-preview');

	// 7. Automatic dispatch in buildPreviewDoc for Lua project
	const previewLua = buildPreviewDoc([luaFile], dummyOrigin);
	assert(previewLua.includes('Lua 5.3 (Fengari Runtime)'), 'buildPreviewDoc routes standalone Lua to Lua runner');

	// 9. Svelte Component Preprocessing & Compilation
	const svelteFile: ProjectFile = {
		id: '5',
		path: 'App.svelte',
		content: `<script>
	let count = $state(0);
</script>
<button onclick={() => count++}>Count: {count}</button>
<style>
	button { color: #f59e0b; font-weight: bold; }
</style>`
	};

	const preprocessed = await preprocessMarkupFiles([svelteFile]);
	assert(preprocessed.errors.length === 0, 'Svelte component compiles with 0 errors');
	const virtualIndex = preprocessed.files.find((f) => f.path === 'index.html');
	assert(virtualIndex !== undefined, 'Synthesized index.html exists for Svelte component');
	assert(virtualIndex!.content.includes('import { mount } from \'svelte\''), 'Mount script injected into index.html');
	assert(virtualIndex!.content.includes('button.svelte-'), 'Compiled Svelte CSS injected into style');

	const sveltePreviewDoc = buildPreviewDoc(preprocessed.files, dummyOrigin);
	assert(sveltePreviewDoc.includes('type="importmap"'), 'Importmap hoisted for Svelte runtime');
	assert(sveltePreviewDoc.includes('https://esm.sh/svelte@5'), 'Svelte 5 runtime mapped');

	// 10. Inline Python inside HTML
	const htmlWithPython: ProjectFile = {
		id: '6',
		path: 'index.html',
		content: '<!doctype html><html><body><h1>Python test</h1><script type="text/python">print("in-page")</script></body></html>'
	};
	const inlinePyDoc = buildPreviewDoc([htmlWithPython], dummyOrigin);
	assert(inlinePyDoc.includes('pyodide.js'), 'Inline script[type="text/python"] auto-injects Pyodide loader');

	console.log('\nAll 10 multi-language live preview checks PASSED successfully!');
}

runTests().catch((err) => {
	console.error('Fatal test error:', err);
	process.exit(1);
});
