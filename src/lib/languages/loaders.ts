import type { Extension } from '@codemirror/state';
import type { StreamParser } from '@codemirror/language';
import { detectLanguage, type LanguageId } from '$lib/languages/registry';

type LanguageLoader = () => Promise<Extension>;

async function legacy(load: () => Promise<StreamParser<unknown>>): Promise<Extension> {
	const [{ StreamLanguage }, parser] = await Promise.all([import('@codemirror/language'), load()]);
	return StreamLanguage.define(parser);
}

const LOADERS = {
	html: async () => {
		const { html } = await import('@codemirror/lang-html');
		return html({ autoCloseTags: true, matchClosingTags: true });
	},
	svelte: async () => {
		const { html } = await import('@codemirror/lang-html');
		return html({ autoCloseTags: true, matchClosingTags: true });
	},
	vue: async () => {
		const { html } = await import('@codemirror/lang-html');
		return html({ autoCloseTags: true, matchClosingTags: true });
	},
	css: async () => {
		const { css } = await import('@codemirror/lang-css');
		return css();
	},
	scss: () => legacy(() => import('@codemirror/legacy-modes/mode/css').then((m) => m.sCSS)),
	sass: () => legacy(() => import('@codemirror/legacy-modes/mode/sass').then((m) => m.sass)),
	less: () => legacy(() => import('@codemirror/legacy-modes/mode/css').then((m) => m.less)),
	stylus: () => legacy(() => import('@codemirror/legacy-modes/mode/stylus').then((m) => m.stylus)),
	javascript: async () => {
		const { javascript } = await import('@codemirror/lang-javascript');
		return javascript();
	},
	jsx: async () => {
		const { javascript } = await import('@codemirror/lang-javascript');
		return javascript({ jsx: true });
	},
	typescript: async () => {
		const { javascript } = await import('@codemirror/lang-javascript');
		return javascript({ typescript: true });
	},
	tsx: async () => {
		const { javascript } = await import('@codemirror/lang-javascript');
		return javascript({ typescript: true, jsx: true });
	},
	json: async () => {
		const { json } = await import('@codemirror/lang-json');
		return json();
	},
	yaml: async () => {
		const { yaml } = await import('@codemirror/lang-yaml');
		return yaml();
	},
	toml: () => legacy(() => import('@codemirror/legacy-modes/mode/toml').then((m) => m.toml)),
	xml: () => legacy(() => import('@codemirror/legacy-modes/mode/xml').then((m) => m.xml)),
	svg: () => legacy(() => import('@codemirror/legacy-modes/mode/xml').then((m) => m.xml)),
	markdown: async () => {
		const { markdown } = await import('@codemirror/lang-markdown');
		return markdown();
	},
	pug: () => legacy(() => import('@codemirror/legacy-modes/mode/pug').then((m) => m.pug)),
	python: async () => {
		const { python } = await import('@codemirror/lang-python');
		return python();
	},
	rust: async () => {
		const { rust } = await import('@codemirror/lang-rust');
		return rust();
	},
	go: async () => {
		const { go } = await import('@codemirror/lang-go');
		return go();
	},
	c: async () => {
		const { cpp } = await import('@codemirror/lang-cpp');
		return cpp();
	},
	cpp: async () => {
		const { cpp } = await import('@codemirror/lang-cpp');
		return cpp();
	},
	csharp: () => legacy(() => import('@codemirror/legacy-modes/mode/clike').then((m) => m.csharp)),
	java: async () => {
		const { java } = await import('@codemirror/lang-java');
		return java();
	},
	kotlin: () => legacy(() => import('@codemirror/legacy-modes/mode/clike').then((m) => m.kotlin)),
	scala: () => legacy(() => import('@codemirror/legacy-modes/mode/clike').then((m) => m.scala)),
	dart: () => legacy(() => import('@codemirror/legacy-modes/mode/clike').then((m) => m.dart)),
	swift: () => legacy(() => import('@codemirror/legacy-modes/mode/swift').then((m) => m.swift)),
	objc: () => legacy(() => import('@codemirror/legacy-modes/mode/clike').then((m) => m.objectiveC)),
	objcpp: () => legacy(() => import('@codemirror/legacy-modes/mode/clike').then((m) => m.objectiveCpp)),
	php: async () => {
		const { php } = await import('@codemirror/lang-php');
		return php();
	},
	ruby: () => legacy(() => import('@codemirror/legacy-modes/mode/ruby').then((m) => m.ruby)),
	lua: () => legacy(() => import('@codemirror/legacy-modes/mode/lua').then((m) => m.lua)),
	perl: () => legacy(() => import('@codemirror/legacy-modes/mode/perl').then((m) => m.perl)),
	r: () => legacy(() => import('@codemirror/legacy-modes/mode/r').then((m) => m.r)),
	julia: () => legacy(() => import('@codemirror/legacy-modes/mode/julia').then((m) => m.julia)),
	sql: async () => {
		const { sql } = await import('@codemirror/lang-sql');
		return sql();
	},
	shell: () => legacy(() => import('@codemirror/legacy-modes/mode/shell').then((m) => m.shell)),
	powershell: () => legacy(() => import('@codemirror/legacy-modes/mode/powershell').then((m) => m.powerShell)),
	dockerfile: () => legacy(() => import('@codemirror/legacy-modes/mode/dockerfile').then((m) => m.dockerFile)),
	cmake: () => legacy(() => import('@codemirror/legacy-modes/mode/cmake').then((m) => m.cmake)),
	diff: () => legacy(() => import('@codemirror/legacy-modes/mode/diff').then((m) => m.diff)),
	properties: () => legacy(() => import('@codemirror/legacy-modes/mode/properties').then((m) => m.properties)),
	nginx: () => legacy(() => import('@codemirror/legacy-modes/mode/nginx').then((m) => m.nginx)),
	protobuf: () => legacy(() => import('@codemirror/legacy-modes/mode/protobuf').then((m) => m.protobuf)),
	glsl: () => legacy(() => import('@codemirror/legacy-modes/mode/clike').then((m) => m.shader)),
	haskell: () => legacy(() => import('@codemirror/legacy-modes/mode/haskell').then((m) => m.haskell)),
	elm: () => legacy(() => import('@codemirror/legacy-modes/mode/elm').then((m) => m.elm)),
	erlang: () => legacy(() => import('@codemirror/legacy-modes/mode/erlang').then((m) => m.erlang)),
	clojure: () => legacy(() => import('@codemirror/legacy-modes/mode/clojure').then((m) => m.clojure)),
	scheme: () => legacy(() => import('@codemirror/legacy-modes/mode/scheme').then((m) => m.scheme)),
	commonlisp: () => legacy(() => import('@codemirror/legacy-modes/mode/commonlisp').then((m) => m.commonLisp)),
	ocaml: () => legacy(() => import('@codemirror/legacy-modes/mode/mllike').then((m) => m.oCaml)),
	fsharp: () => legacy(() => import('@codemirror/legacy-modes/mode/mllike').then((m) => m.fSharp)),
	sml: () => legacy(() => import('@codemirror/legacy-modes/mode/mllike').then((m) => m.sml)),
	groovy: () => legacy(() => import('@codemirror/legacy-modes/mode/groovy').then((m) => m.groovy)),
	coffeescript: () => legacy(() => import('@codemirror/legacy-modes/mode/coffeescript').then((m) => m.coffeeScript)),
	crystal: () => legacy(() => import('@codemirror/legacy-modes/mode/crystal').then((m) => m.crystal)),
	d: () => legacy(() => import('@codemirror/legacy-modes/mode/d').then((m) => m.d)),
	pascal: () => legacy(() => import('@codemirror/legacy-modes/mode/pascal').then((m) => m.pascal)),
	fortran: () => legacy(() => import('@codemirror/legacy-modes/mode/fortran').then((m) => m.fortran)),
	cobol: () => legacy(() => import('@codemirror/legacy-modes/mode/cobol').then((m) => m.cobol)),
	latex: () => legacy(() => import('@codemirror/legacy-modes/mode/stex').then((m) => m.stex)),
	verilog: () => legacy(() => import('@codemirror/legacy-modes/mode/verilog').then((m) => m.verilog)),
	vhdl: () => legacy(() => import('@codemirror/legacy-modes/mode/vhdl').then((m) => m.vhdl)),
	wat: () => legacy(() => import('@codemirror/legacy-modes/mode/wast').then((m) => m.wast)),
	jinja2: () => legacy(() => import('@codemirror/legacy-modes/mode/jinja2').then((m) => m.jinja2)),
	gherkin: () => legacy(() => import('@codemirror/legacy-modes/mode/gherkin').then((m) => m.gherkin)),
	http: () => legacy(() => import('@codemirror/legacy-modes/mode/http').then((m) => m.http)),
	vb: () => legacy(() => import('@codemirror/legacy-modes/mode/vb').then((m) => m.vb)),
	cypher: () => legacy(() => import('@codemirror/legacy-modes/mode/cypher').then((m) => m.cypher)),
	sparql: () => legacy(() => import('@codemirror/legacy-modes/mode/sparql').then((m) => m.sparql)),
	tcl: () => legacy(() => import('@codemirror/legacy-modes/mode/tcl').then((m) => m.tcl)),
	asm: () => legacy(() => import('@codemirror/legacy-modes/mode/gas').then((m) => m.gas)),
	brainfuck: () => legacy(() => import('@codemirror/legacy-modes/mode/brainfuck').then((m) => m.brainfuck)),
	plaintext: async () => []
} satisfies Record<LanguageId, LanguageLoader>;

const extensionCache = new Map<LanguageId, Promise<Extension>>();

export function loadLanguageExtension(id: LanguageId): Promise<Extension> {
	const cached = extensionCache.get(id);
	if (cached) return cached;
	const pending = LOADERS[id]().catch((err) => {
		extensionCache.delete(id);
		throw err;
	});
	extensionCache.set(id, pending);
	return pending;
}

export function loadLanguageForPath(path: string): Promise<Extension> {
	return loadLanguageExtension(detectLanguage(path).id);
}
