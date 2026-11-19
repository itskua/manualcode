import assert from 'node:assert';
import fs from 'node:fs';
import { EditorState, Transaction } from '@codemirror/state';
import { history, undoDepth } from '@codemirror/commands';
import {
	detectLanguage,
	getLanguageById,
	isMarkdownPath,
	isSqlPath,
	isTextLanguageExtension,
	isTextLanguagePath,
	listLanguages
} from '../src/lib/languages/registry';
import { loadLanguageExtension, loadLanguageForPath } from '../src/lib/languages/loaders';
import { categorizeAsset } from '../src/lib/files/asset-view';
import {
	collectFolderItems,
	deconflictPath,
	deleteFolderItems,
	renameFolderInProject
} from '../src/lib/workbench/project-ops';
import { buildWorkbenchCommands } from '../src/lib/workbench/commands';
import { getIconForPath } from '../src/lib/icons/icons';
import { buildPreviewDoc } from '../src/lib/preview/build-doc';
import { transformSourceFiles } from '../src/lib/preview/transform';
import { buildImportMapEntries, parsePackageDependencies } from '../src/lib/preview/import-map';
import { resolveLocalModulePath } from '../src/lib/preview/local-modules';
import { normalizePath } from '../src/lib/project/local-project';
import { PROJECT_TEMPLATES, TEMPLATE_CATEGORIES } from '../src/lib/project/templates';
import { buildProjectZip } from '../src/lib/project/download';
import { parseZipToProject } from '../src/lib/project/import-zip';
import { decodeProjectFromHash, encodeProjectToHash } from '../src/lib/project/share-url';
import { parseCompilerDiagnostic } from '../src/lib/editor/diagnostics';
import { formatCode } from '../src/lib/editor/format';
import { searchProjectFiles } from '../src/lib/workbench/search';
import type { LocalProject, ProjectFile } from '../src/lib/types';

console.log('=== 1. Language Registry & Detection ===');
const all = listLanguages();
assert(all.length >= 75, `Expected at least 75 languages, got ${all.length}`);

const seenIds = new Set<string>();
for (const lang of all) {
	assert(!seenIds.has(lang.id), `Duplicate language id: ${lang.id}`);
	seenIds.add(lang.id);
	assert(lang.name.length > 0, `Empty name for ${lang.id}`);
	assert.strictEqual(getLanguageById(lang.id).id, lang.id, `Lookup failed for ${lang.id}`);
}

const detectionCases: Array<[string, string]> = [
	['index.html', 'html'],
	['style.css', 'css'],
	['theme.scss', 'scss'],
	['vars.sass', 'sass'],
	['legacy.less', 'less'],
	['app.styl', 'stylus'],
	['main.js', 'javascript'],
	['App.jsx', 'jsx'],
	['index.ts', 'typescript'],
	['types.mts', 'typescript'],
	['config.cts', 'typescript'],
	['Component.tsx', 'tsx'],
	['App.svelte', 'svelte'],
	['Widget.vue', 'vue'],
	['index.pug', 'pug'],
	['README.md', 'markdown'],
	['icon.svg', 'svg'],
	['feed.xml', 'xml'],
	['paper.tex', 'latex'],
	['data.json', 'json'],
	['ci.yml', 'yaml'],
	['Cargo.toml', 'toml'],
	['.env.local', 'properties'],
	['query.sql', 'sql'],
	['service.proto', 'protobuf'],
	['main.py', 'python'],
	['Gemfile', 'ruby'],
	['app.rb', 'ruby'],
	['index.php', 'php'],
	['script.lua', 'lua'],
	['tool.pl', 'perl'],
	['analysis.r', 'r'],
	['sim.jl', 'julia'],
	['main.rs', 'rust'],
	['server.go', 'go'],
	['kernel.c', 'c'],
	['engine.cpp', 'cpp'],
	['App.swift', 'swift'],
	['shader.glsl', 'glsl'],
	['module.wat', 'wat'],
	['Main.java', 'java'],
	['App.kt', 'kotlin'],
	['Core.scala', 'scala'],
	['Program.cs', 'csharp'],
	['Script.fsx', 'fsharp'],
	['main.dart', 'dart'],
	['Main.hs', 'haskell'],
	['Main.elm', 'elm'],
	['server.erl', 'erlang'],
	['core.clj', 'clojure'],
	['eval.scm', 'scheme'],
	['core.ml', 'ocaml'],
	['deploy.sh', 'shell'],
	['Makefile', 'shell'],
	['build.ps1', 'powershell'],
	['Dockerfile', 'dockerfile'],
	['Dockerfile.prod', 'dockerfile'],
	['CMakeLists.txt', 'cmake'],
	['nginx.conf', 'nginx'],
	['fix.patch', 'diff'],
	['alu.sv', 'verilog'],
	['cpu.vhd', 'vhdl'],
	['notes.txt', 'plaintext'],
	['unknown.xyz123', 'plaintext']
];

for (const [path, expected] of detectionCases) {
	const actual = detectLanguage(path).id;
	assert.strictEqual(actual, expected, `detectLanguage("${path}") expected "${expected}", got "${actual}"`);
}
console.log(`✓ Verified ${all.length} registered languages and ${detectionCases.length} path detections.`);

console.log('=== 2. CodeMirror 6 Dynamic Language Loaders & Real EditorState ===');
for (const lang of all) {
	const ext = await loadLanguageExtension(lang.id);
	assert(ext !== null && ext !== undefined, `Loader returned null/undefined for ${lang.id}`);
	const state = EditorState.create({ doc: `// ${lang.name}\nconst x = 1;`, extensions: [ext] });
	assert.strictEqual(state.doc.lines, 2, `EditorState failed to mount language ${lang.id}`);
}
const cachedA = loadLanguageExtension('rust');
const cachedB = loadLanguageExtension('rust');
assert.strictEqual(cachedA, cachedB, 'loadLanguageExtension must cache loader promises');

const tsxExt = await loadLanguageForPath('App.tsx');
assert(tsxExt !== null, 'TSX loader must return an extension');

// Verify per-file EditorState undo isolation and non-history external sync
let stateA = EditorState.create({ doc: 'file A', extensions: [history()] });
let stateB = EditorState.create({ doc: 'file B', extensions: [history()] });
stateA = stateA.update({ changes: { from: 6, insert: ' edited' } }).state;
assert(undoDepth(stateA) > 0, 'Editing file A records undo history');
assert.strictEqual(undoDepth(stateB), 0, 'File B undo history remains isolated');
stateB = stateB.update({
	changes: { from: 0, to: stateB.doc.length, insert: 'external sync' },
	annotations: Transaction.addToHistory.of(false)
}).state;
assert.strictEqual(undoDepth(stateB), 0, 'Programmatic sync must not pollute undo stack');
console.log(`✓ Dynamically loaded and mounted all ${all.length} CodeMirror language extensions.`);

console.log('=== 3. Icons, Path Helpers & Editable Text Upload Integration ===');
for (const ext of ['rs', 'lua', 'rb', 'kt', 'swift', 'cs', 'pug', 'svelte', 'vue', 'toml', 'proto', 'hs']) {
	assert(isTextLanguageExtension(ext), `isTextLanguageExtension("${ext}") must be true`);
	assert.strictEqual(
		categorizeAsset('', `sample.${ext}`),
		'text',
		`categorizeAsset("", "sample.${ext}") must be "text"`
	);
}
for (const special of ['Dockerfile', 'Dockerfile.prod', 'Makefile', 'Gemfile', 'CMakeLists.txt', 'nginx.conf', '.env.local']) {
	assert(isTextLanguagePath(special), `isTextLanguagePath("${special}") must be true`);
	assert.strictEqual(categorizeAsset('', special), 'text', `categorizeAsset("", "${special}") must be "text"`);
}
assert(isSqlPath('query.sql') && isSqlPath('schema.ddl') && isSqlPath('seed.dml'));
assert(isMarkdownPath('README.md') && isMarkdownPath('README') && isMarkdownPath('post.mdx'));
assert.strictEqual(categorizeAsset('', 'photo.png'), 'image');
assert.strictEqual(categorizeAsset('', 'doc.pdf'), 'pdf');
assert.strictEqual(categorizeAsset('', 'sheet.xlsx'), 'excel');
assert.strictEqual(getIconForPath('script.lua').label, 'Lua');
assert.strictEqual(getIconForPath('index.pug').label, 'Pug');
assert.strictEqual(getIconForPath('App.kt').label, 'Kotlin');
console.log('✓ Editable text upload classification and extended icons verified.');

console.log('=== 4. Separated Workbench Ops & Command Builder ===');
assert.strictEqual(deconflictPath(['app.js', 'app-2.js'], 'app.js'), 'app-3.js');
assert.strictEqual(deconflictPath(['README'], 'README'), 'README-2');

const mockProject: LocalProject = {
	id: 'test',
	name: 'Test',
	files: [
		{ id: '1', path: 'src/a.ts', content: '', updatedAt: 1 },
		{ id: '2', path: 'src/sub/b.ts', content: '', updatedAt: 1 },
		{ id: '3', path: 'other/c.ts', content: '', updatedAt: 1 }
	],
	assets: [],
	savedAt: 1,
	rev: 1
};

const badRename = renameFolderInProject(mockProject, 'src', '../escape');
assert.strictEqual(badRename.ok, false, 'Path traversal folder rename must fail');
assert.strictEqual(mockProject.files[0].path, 'src/a.ts', 'Failed rename must not mutate files');

const okRename = renameFolderInProject(mockProject, 'src', '  lib/  ');
assert.strictEqual(okRename.ok, true, 'Normalized folder rename with spaces/trailing slash must succeed');
assert.strictEqual(mockProject.files[0].path, 'lib/a.ts');
assert.strictEqual(mockProject.files[1].path, 'lib/sub/b.ts');
assert.strictEqual(collectFolderItems(mockProject, 'lib').files.length, 2);

const closedIds: string[] = [];
const singleFileProject: LocalProject = {
	id: 'single',
	name: 'Single',
	files: [{ id: 'only', path: 'dir/index.html', content: '', updatedAt: 1 }],
	assets: [],
	savedAt: 1,
	rev: 1
};
deleteFolderItems(singleFileProject, [...singleFileProject.files], [], (id) => closedIds.push(id));
assert.strictEqual(singleFileProject.files.length, 1, 'Last remaining file must not be deleted');
assert.strictEqual(closedIds.length, 0, 'Last remaining file tab must not be closed');

const noop = () => {};
const sqlCmds = buildWorkbenchCommands({
	project: mockProject,
	activeFile: { id: 'q', path: 'query.sql', content: 'SELECT 1;', updatedAt: 1 },
	theme: 'dark',
	mdPreview: false,
	previewExpanded: false,
	sidebarCollapsed: false,
	consoleCollapsed: false,
	isMobile: false,
	deleteConfirmSkipped: false,
	runNow: noop,
	saveNow: noop,
	downloadProject: noop,
	shareProject: noop,
	formatActiveFile: noop,
	toggleMdPreview: noop,
	togglePreviewExpanded: noop,
	toggleSidebar: noop,
	toggleConsole: noop,
	runSqlQuery: noop,
	resetSqlDb: noop,
	openFile: noop,
	promptNewFile: noop,
	toggleTheme: noop,
	clearConsole: noop,
	toggleDeleteConfirm: noop,
	setMobileTab: noop,
	openSearch: noop,
	openProjects: noop,
	openAbout: noop
});
assert(sqlCmds.some((c) => c.id === 'sql-run'), 'SQL file must expose sql-run command');
assert(sqlCmds.some((c) => c.id === 'search-files'), 'Workbench commands must include project search');
assert(sqlCmds.some((c) => c.id === 'projects'), 'Workbench commands must include projects switcher');
assert(!sqlCmds.some((c) => c.id === 'md-preview'), 'SQL file must not expose md-preview command');
assert(sqlCmds.some((c) => c.id === 'about'), 'Workbench commands must include about command');
console.log('✓ Separated workbench ops and command builder verified.');

console.log('=== 5. package.json Dependency Resolution & Import Map ===');
const pkgProject: ProjectFile[] = [
	{
		id: 'pkg',
		path: 'package.json',
		content: JSON.stringify({ dependencies: { three: '^0.187.0', '@types/ignored': 'latest' } }),
		updatedAt: 1
	},
	{
		id: 'html',
		path: 'index.html',
		content: '<!doctype html><html><head></head><body><canvas id="c"></canvas></body></html>',
		updatedAt: 1
	},
	{
		id: 'js',
		path: 'script.js',
		content: "import * as THREE from 'three';\nimport { OrbitControls } from 'three/addons/controls/OrbitControls.js';\nconsole.log(THREE.REVISION, OrbitControls);",
		updatedAt: 1
	}
];

const parsed = parsePackageDependencies(pkgProject);
assert.strictEqual(parsed.error, undefined);
assert.strictEqual(parsed.deps.three, '^0.187.0');

const entries = buildImportMapEntries(parsed.deps);
assert.strictEqual(entries.three, 'https://esm.sh/three@^0.187.0');
assert.strictEqual(entries['three/'], 'https://esm.sh/three@^0.187.0/');

const builtDoc = buildPreviewDoc(pkgProject, 'http://localhost:5173');
assert(builtDoc.includes('type="importmap"'), 'Generated importmap must be injected');
assert(builtDoc.includes('"three": "https://esm.sh/three@^0.187.0"'), 'three must map to esm.sh');
assert(builtDoc.includes('"three/": "https://esm.sh/three@^0.187.0/"'), 'three/ subpath must map to esm.sh');
assert(builtDoc.includes('<script type="module"'), 'Module script must be upgraded and not stubbed');
assert(!builtDoc.includes('data-manualcode-note="skipped'), 'Bare specifier must not be stubbed when package.json provides it');

const jsOnlyDoc = buildPreviewDoc(
	pkgProject.filter((f) => f.path !== 'index.html'),
	'http://localhost:5173'
);
assert(jsOnlyDoc.includes('"three": "https://esm.sh/three@^0.187.0"'), 'JS-only project with package.json must also get importmap');

const mergedDoc = buildPreviewDoc(
	[
		pkgProject[0],
		{
			id: 'html-manual',
			path: 'index.html',
			content:
				'<!doctype html><html><head><script type="importmap">{"imports":{"three":"https://cdn.example/custom-three.js"}}</script></head><body></body></html>',
			updatedAt: 1
		}
	],
	'http://localhost:5173'
);
assert(mergedDoc.includes('https://cdn.example/custom-three.js'), 'Manual importmap entry must take precedence over package.json');
assert(mergedDoc.includes('"three/": "https://esm.sh/three@^0.187.0/"'), 'Non-conflicting package.json entries must merge in');

const hostileParsed = parsePackageDependencies([
	{
		id: 'bad',
		path: 'package.json',
		content: JSON.stringify({
			dependencies: {
				'../evil': '1.0.0',
				'<script>': '1.0.0',
				three: '0.187.0</script><script>alert(1)</script>',
				lodash: '^4.17.21'
			}
		}),
		updatedAt: 1
	}
]);
assert.deepStrictEqual(hostileParsed.deps, { lodash: '^4.17.21' }, 'Hostile package names and versions must be rejected');

const brokenJsonDoc = buildPreviewDoc(
	[
		{ id: 'badjson', path: 'package.json', content: '{ broken', updatedAt: 1 },
		pkgProject[1]
	],
	'http://localhost:5173'
);
assert(brokenJsonDoc.includes('Invalid package.json'), 'Malformed package.json must report to console');
console.log('✓ package.json dependency resolution, merging, and sanitization verified.');

console.log('=== 6. Multi-File Local ES Module Resolution ===');
const modSet = new Set(['script.js', 'scene/animals.js', 'lib/math.ts', 'utils/index.js']);
assert.strictEqual(resolveLocalModulePath('./scene/animals.js', 'script.js', modSet), 'scene/animals.js');
assert.strictEqual(resolveLocalModulePath('./scene/animals', 'script.js', modSet), 'scene/animals.js');
assert.strictEqual(resolveLocalModulePath('../lib/math.js', 'scene/animals.js', modSet), 'lib/math.ts');
assert.strictEqual(resolveLocalModulePath('./utils', 'script.js', modSet), 'utils/index.js');
assert.strictEqual(resolveLocalModulePath('three', 'script.js', modSet), null);

const multiFiles: ProjectFile[] = [
	{
		id: 'pkg',
		path: 'package.json',
		content: JSON.stringify({ dependencies: { three: '^0.187.0' } }),
		updatedAt: 1
	},
	{
		id: 'html',
		path: 'index.html',
		content: '<!doctype html><html><head></head><body><script type="module" src="script.js"></script></body></html>',
		updatedAt: 1
	},
	{
		id: 'main',
		path: 'script.js',
		content: "import * as THREE from 'three';\nimport { spawnHorse } from './scene/animals.js';\nconsole.log(THREE, spawnHorse());",
		updatedAt: 1
	},
	{
		id: 'animals',
		path: 'scene/animals.js',
		content: "import { clamp } from '../lib/math';\nexport function spawnHorse() { return clamp(5, 0, 10); }",
		updatedAt: 1
	},
	{
		id: 'math',
		path: 'lib/math.ts',
		content: 'export function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }',
		updatedAt: 1
	}
];

const multiDoc = buildPreviewDoc(multiFiles, 'http://localhost:5173');
assert(multiDoc.includes('"three": "https://esm.sh/three@^0.187.0"'), 'npm dependency preserved alongside local modules');
assert(multiDoc.includes('"__mc__/scene/animals.js": "data:text/javascript;charset=utf-8,'), 'local child module mapped to data: URL');
assert(multiDoc.includes('"__mc__/lib/math.ts": "data:text/javascript;charset=utf-8,'), 'nested local module mapped to data: URL');
assert(multiDoc.includes("from '__mc__/scene/animals.js'"), 'entry script relative import rewritten');
assert(multiDoc.includes(encodeURIComponent("'__mc__/lib/math.ts'")), 'nested module relative import rewritten inside data: URL');
assert(multiDoc.indexOf('type="importmap"') < multiDoc.indexOf("from '__mc__/scene/animals.js'"), 'import map hoisted before module script');

const simpleDoc = buildPreviewDoc(
	[
		{ id: 'h', path: 'index.html', content: '<!doctype html><html><head></head><body><script src="script.js"></script></body></html>', updatedAt: 1 },
		{ id: 's', path: 'script.js', content: 'console.log(1);', updatedAt: 1 }
	],
	'http://localhost:5173'
);
assert(!simpleDoc.includes('type="importmap"'), 'Single-file non-module project must not inject unused importmap');
console.log('✓ Multi-file local ES module imports verified.');

console.log('=== 7. Starter Project Templates ===');
assert(PROJECT_TEMPLATES.length >= 30, `Expected at least 30 starter templates, got ${PROJECT_TEMPLATES.length}`);
const seenTplIds = new Set<string>();
for (const tpl of PROJECT_TEMPLATES) {
	assert(!seenTplIds.has(tpl.id), `Duplicate template id: ${tpl.id}`);
	seenTplIds.add(tpl.id);
	assert(TEMPLATE_CATEGORIES.includes(tpl.category), `Template ${tpl.id} has unknown category ${tpl.category}`);
	const files = tpl.createFiles();
	assert(files.length > 0, `Template ${tpl.id} must produce at least one file`);
	for (const f of files) {
		assert.strictEqual(normalizePath(f.path), f.path, `Template ${tpl.id} file ${f.path} must be normalized`);
		assert(f.content.trim().length > 0, `Template ${tpl.id} file ${f.path} must be non-empty`);
	}
	assert(
		files.some((f) => detectLanguage(f.path).id !== 'plaintext'),
		`Template ${tpl.id} must have at least one recognized language file`
	);
	const transformed = await transformSourceFiles(files);
	for (const f of transformed) {
		assert(!f.content.includes('Could not compile'), `Template ${tpl.id} file ${f.path} failed TS/JSX transform`);
	}
	const preview = buildPreviewDoc(transformed, 'http://localhost:5173');
	assert(preview.length > 0, `Template ${tpl.id} must build a preview doc`);
}
const threeTpl = PROJECT_TEMPLATES.find((t) => t.id === 'three')!;
const threeDoc = buildPreviewDoc(threeTpl.createFiles(), 'http://localhost:5173');
assert(threeDoc.includes('"three": "https://esm.sh/three@^0.187.0"'), 'Three.js template must wire package.json importmap');
assert(threeDoc.includes('"__mc__/scene/lights.js"'), 'Three.js template must wire local module import');
const reactTpl = PROJECT_TEMPLATES.find((t) => t.id === 'react')!;
const reactDoc = buildPreviewDoc(await transformSourceFiles(reactTpl.createFiles()), 'http://localhost:5173');
assert(reactDoc.includes('"react": "https://esm.sh/react@^18.3.1"'), 'React template must wire react importmap');
assert(reactDoc.includes('React.createElement'), 'React TSX template must transpile JSX cleanly');
const vueTpl = PROJECT_TEMPLATES.find((t) => t.id === 'vue')!;
const vueDoc = buildPreviewDoc(vueTpl.createFiles(), 'http://localhost:5173');
assert(vueDoc.includes('"vue": "https://esm.sh/vue@^3.5.13"'), 'Vue template must wire vue importmap');
console.log(`✓ Verified all ${PROJECT_TEMPLATES.length} starter templates across ${TEMPLATE_CATEGORIES.length} categories.`);

console.log('=== 8. Project-Wide Search & .zip Round-Trip Import ===');
const searchFiles: ProjectFile[] = [
	{ id: 'f1', path: 'index.html', content: '<h1>Hello World</h1>\n<p>hello again</p>', updatedAt: 1 },
	{ id: 'f2', path: 'script.js', content: 'const greeting = "HELLO";\nconsole.log(greeting);', updatedAt: 1 }
];
const ciRes = searchProjectFiles(searchFiles, 'hello');
assert.strictEqual(ciRes.matches.length, 3, 'Case-insensitive search must find all 3 matches');
const csRes = searchProjectFiles(searchFiles, 'Hello', { caseSensitive: true });
assert.strictEqual(csRes.matches.length, 1, 'Case-sensitive search must find exact match');
assert.strictEqual(csRes.matches[0].line, 1);
assert.strictEqual(csRes.matches[0].col, 5);
const badRegex = searchProjectFiles(searchFiles, '[unclosed', { regex: true });
assert(badRegex.error, 'Invalid regex must return an error without throwing');
const zeroWidth = searchProjectFiles(searchFiles, 'a*', { regex: true, limit: 10 });
assert.strictEqual(zeroWidth.matches.length, 10, 'Zero-width regex must terminate cleanly at limit');

// Round-trip: buildProjectZip -> parseZipToProject
const exportProj: LocalProject = {
	id: 'exp',
	name: 'Round Trip Demo',
	files: [
		{ id: '1', path: 'index.html', content: '<h1>Hi</h1>', updatedAt: 1 },
		{ id: '2', path: 'src/app.ts', content: 'export const n: number = 42;', updatedAt: 1 }
	],
	assets: [
		{
			id: 'a1',
			path: 'img/dot.bin',
			mime: 'application/octet-stream',
			size: 4,
			blob: new Blob([new Uint8Array([0, 1, 2, 3])]),
			updatedAt: 1
		}
	],
	savedAt: 1,
	rev: 1
};
const zipBlob = await buildProjectZip(exportProj);
const imported = await parseZipToProject(await zipBlob.arrayBuffer(), 'round-trip-demo.zip');
assert.strictEqual(imported.project.name, 'round trip demo');
assert.strictEqual(imported.project.files.length, 2);
assert.strictEqual(imported.project.assets.length, 1);
assert.strictEqual(imported.project.files.find((f) => f.path === 'src/app.ts')?.content, 'export const n: number = 42;');
console.log('✓ Project-wide search and .zip round-trip import verified.');

console.log('=== 9. Diagnostics, Formatter, URL Sharing & PWA ===');
const d1 = parseCompilerDiagnostic("Could not compile 'style.scss' (scss): Expected \"}\" on line 14");
assert.deepStrictEqual(d1, { path: 'style.scss', line: 14, message: 'Expected "}" on line 14', severity: 'error' });
const d2 = parseCompilerDiagnostic("console.error('[ManualCode] Could not compile main.ts: Unexpected token (7:4) — fix the syntax');");
assert.strictEqual(d2?.path, 'main.ts');
assert.strictEqual(d2?.line, 7);
const d3 = parseCompilerDiagnostic('Invalid package.json: Unexpected token');
assert.strictEqual(d3?.path, 'package.json');

const fmtJson = formatCode('{"a":1,"b":[2,3]}', 'package.json');
assert(fmtJson.ok && fmtJson.content.includes('\n  "a": 1'), 'JSON formatter must pretty-print');
const fmtBadJson = formatCode('{bad', 'package.json');
assert(!fmtBadJson.ok, 'Invalid JSON must return format error');
const fmtJs = formatCode('function f(){\nreturn 1;\n}', 'script.js');
assert(fmtJs.ok && fmtJs.content === 'function f(){\n  return 1;\n}\n', 'JS formatter must indent blocks');
const fmtSql = formatCode('select id from users where id = 1', 'query.sql');
assert(fmtSql.ok && fmtSql.content.startsWith('SELECT id FROM users WHERE'), 'SQL formatter must uppercase keywords');

const { hash, omittedAssets } = await encodeProjectToHash(exportProj);
assert(hash.startsWith('#mc='), 'Share hash must carry #mc= prefix');
assert.strictEqual(omittedAssets, 1, 'Binary assets must be counted as omitted');
const decoded = await decodeProjectFromHash(hash);
assert(decoded !== null && decoded.name === 'Round Trip Demo');
assert.strictEqual(decoded.files.length, 2);
assert.strictEqual(decoded.files.find((f) => f.path === 'src/app.ts')?.content, 'export const n: number = 42;');

const manifest = JSON.parse(fs.readFileSync('static/manifest.webmanifest', 'utf-8'));
assert.strictEqual(manifest.name, 'ManualCode');
assert(fs.existsSync('src/service-worker.ts'), 'Service worker must exist for offline PWA');
console.log('✓ Diagnostics, formatter, URL sharing, and PWA manifest/SW verified.');

console.log('\n=== ALL EDITOR & MULTI-LANGUAGE VERIFICATIONS PASSED ===');
