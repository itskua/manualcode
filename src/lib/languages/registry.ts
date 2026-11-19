import type { IconId } from '$lib/icons/icons';

export type LanguageId =
	| 'html'
	| 'css'
	| 'scss'
	| 'sass'
	| 'less'
	| 'stylus'
	| 'javascript'
	| 'jsx'
	| 'typescript'
	| 'tsx'
	| 'svelte'
	| 'vue'
	| 'json'
	| 'yaml'
	| 'toml'
	| 'xml'
	| 'svg'
	| 'markdown'
	| 'pug'
	| 'python'
	| 'rust'
	| 'go'
	| 'c'
	| 'cpp'
	| 'csharp'
	| 'java'
	| 'kotlin'
	| 'scala'
	| 'dart'
	| 'swift'
	| 'objc'
	| 'objcpp'
	| 'php'
	| 'ruby'
	| 'lua'
	| 'perl'
	| 'r'
	| 'julia'
	| 'sql'
	| 'shell'
	| 'powershell'
	| 'dockerfile'
	| 'cmake'
	| 'diff'
	| 'properties'
	| 'nginx'
	| 'protobuf'
	| 'glsl'
	| 'haskell'
	| 'elm'
	| 'erlang'
	| 'clojure'
	| 'scheme'
	| 'commonlisp'
	| 'ocaml'
	| 'fsharp'
	| 'sml'
	| 'groovy'
	| 'coffeescript'
	| 'crystal'
	| 'd'
	| 'pascal'
	| 'fortran'
	| 'cobol'
	| 'latex'
	| 'verilog'
	| 'vhdl'
	| 'wat'
	| 'jinja2'
	| 'gherkin'
	| 'http'
	| 'vb'
	| 'cypher'
	| 'sparql'
	| 'tcl'
	| 'asm'
	| 'brainfuck'
	| 'plaintext';

export type LanguageCategory =
	| 'Web'
	| 'Systems'
	| 'Scripting'
	| 'JVM & .NET'
	| 'Functional'
	| 'Data & Config'
	| 'Markup & Docs'
	| 'Shell & DevOps'
	| 'Hardware & Other';

export interface LanguageSpec {
	readonly id: LanguageId;
	readonly name: string;
	readonly category: LanguageCategory;
	readonly extensions: readonly string[];
	readonly filenames?: readonly string[];
	readonly icon: IconId;
	readonly color: string;
}

export const LANGUAGES: readonly LanguageSpec[] = [
	// Web
	{ id: 'html', name: 'HTML', category: 'Web', extensions: ['html', 'htm', 'xhtml'], icon: 'html', color: '#e34f26' },
	{ id: 'css', name: 'CSS', category: 'Web', extensions: ['css'], icon: 'css', color: '#264de4' },
	{ id: 'scss', name: 'SCSS', category: 'Web', extensions: ['scss'], icon: 'scss', color: '#cf649a' },
	{ id: 'sass', name: 'Sass', category: 'Web', extensions: ['sass'], icon: 'scss', color: '#cf649a' },
	{ id: 'less', name: 'Less', category: 'Web', extensions: ['less'], icon: 'scss', color: '#1d365d' },
	{ id: 'stylus', name: 'Stylus', category: 'Web', extensions: ['styl', 'stylus'], icon: 'scss', color: '#ff6347' },
	{
		id: 'javascript',
		name: 'JavaScript',
		category: 'Web',
		extensions: ['js', 'mjs', 'cjs'],
		icon: 'javascript',
		color: '#eab308'
	},
	{ id: 'jsx', name: 'JSX', category: 'Web', extensions: ['jsx'], icon: 'jsx', color: '#06b6d4' },
	{
		id: 'typescript',
		name: 'TypeScript',
		category: 'Web',
		extensions: ['ts', 'mts', 'cts'],
		icon: 'typescript',
		color: '#3178c6'
	},
	{ id: 'tsx', name: 'TSX', category: 'Web', extensions: ['tsx'], icon: 'tsx', color: '#38bdf8' },
	{ id: 'svelte', name: 'Svelte', category: 'Web', extensions: ['svelte'], icon: 'svelte', color: '#ff3e00' },
	{ id: 'vue', name: 'Vue', category: 'Web', extensions: ['vue'], icon: 'vue', color: '#42b883' },
	{ id: 'pug', name: 'Pug', category: 'Web', extensions: ['pug', 'jade'], icon: 'html', color: '#a86454' },
	{ id: 'coffeescript', name: 'CoffeeScript', category: 'Web', extensions: ['coffee'], icon: 'javascript', color: '#b45309' },
	{ id: 'jinja2', name: 'Jinja2', category: 'Web', extensions: ['j2', 'jinja', 'jinja2'], icon: 'html', color: '#b91c1c' },

	// Markup & Docs
	{
		id: 'markdown',
		name: 'Markdown',
		category: 'Markup & Docs',
		extensions: ['md', 'markdown', 'mdx'],
		filenames: ['readme', 'readme.md', 'changelog.md'],
		icon: 'markdown',
		color: '#64748b'
	},
	{ id: 'svg', name: 'SVG', category: 'Markup & Docs', extensions: ['svg'], icon: 'svg', color: '#f59e0b' },
	{
		id: 'xml',
		name: 'XML',
		category: 'Markup & Docs',
		extensions: ['xml', 'xsl', 'xslt', 'xsd', 'plist', 'xaml', 'rss', 'atom'],
		icon: 'html',
		color: '#f97316'
	},
	{ id: 'latex', name: 'LaTeX', category: 'Markup & Docs', extensions: ['tex', 'sty', 'cls', 'bib'], icon: 'text', color: '#0f766e' },

	// Data & Config
	{ id: 'json', name: 'JSON', category: 'Data & Config', extensions: ['json', 'jsonc', 'json5'], icon: 'json', color: '#f59e0b' },
	{ id: 'yaml', name: 'YAML', category: 'Data & Config', extensions: ['yaml', 'yml'], icon: 'yaml', color: '#f43f5e' },
	{
		id: 'toml',
		name: 'TOML',
		category: 'Data & Config',
		extensions: ['toml'],
		filenames: ['cargo.toml', 'pyproject.toml'],
		icon: 'config',
		color: '#9c4221'
	},
	{
		id: 'properties',
		name: 'INI / Properties',
		category: 'Data & Config',
		extensions: ['ini', 'properties', 'cfg', 'conf', 'env'],
		filenames: ['.env', '.editorconfig', '.npmrc'],
		icon: 'config',
		color: '#eab308'
	},
	{ id: 'sql', name: 'SQL', category: 'Data & Config', extensions: ['sql', 'ddl', 'dml'], icon: 'sql', color: '#14b8a6' },
	{ id: 'protobuf', name: 'Protocol Buffers', category: 'Data & Config', extensions: ['proto'], icon: 'config', color: '#2563eb' },
	{ id: 'cypher', name: 'Cypher', category: 'Data & Config', extensions: ['cypher', 'cql'], icon: 'sql', color: '#0ea5e9' },
	{ id: 'sparql', name: 'SPARQL', category: 'Data & Config', extensions: ['rq', 'sparql'], icon: 'sql', color: '#0284c7' },
	{ id: 'http', name: 'HTTP', category: 'Data & Config', extensions: ['http', 'rest'], icon: 'text', color: '#10b981' },

	// Scripting
	{ id: 'python', name: 'Python', category: 'Scripting', extensions: ['py', 'pyw', 'pyi'], icon: 'python', color: '#3b82f6' },
	{
		id: 'ruby',
		name: 'Ruby',
		category: 'Scripting',
		extensions: ['rb', 'rake', 'gemspec'],
		filenames: ['gemfile', 'rakefile'],
		icon: 'file',
		color: '#dc2626'
	},
	{ id: 'php', name: 'PHP', category: 'Scripting', extensions: ['php', 'phtml'], icon: 'php', color: '#777bb4' },
	{ id: 'lua', name: 'Lua', category: 'Scripting', extensions: ['lua'], icon: 'file', color: '#2563eb' },
	{ id: 'perl', name: 'Perl', category: 'Scripting', extensions: ['pl', 'pm', 't'], icon: 'file', color: '#0284c7' },
	{ id: 'r', name: 'R', category: 'Scripting', extensions: ['r', 'rmd'], icon: 'file', color: '#2563eb' },
	{ id: 'julia', name: 'Julia', category: 'Scripting', extensions: ['jl'], icon: 'file', color: '#9333ea' },
	{ id: 'crystal', name: 'Crystal', category: 'Scripting', extensions: ['cr'], icon: 'file', color: '#64748b' },
	{ id: 'tcl', name: 'Tcl', category: 'Scripting', extensions: ['tcl'], icon: 'file', color: '#ea580c' },

	// Systems
	{ id: 'rust', name: 'Rust', category: 'Systems', extensions: ['rs'], icon: 'rust', color: '#f97316' },
	{ id: 'go', name: 'Go', category: 'Systems', extensions: ['go'], icon: 'go', color: '#00add8' },
	{ id: 'c', name: 'C', category: 'Systems', extensions: ['c', 'h'], icon: 'c', color: '#6366f1' },
	{
		id: 'cpp',
		name: 'C++',
		category: 'Systems',
		extensions: ['cpp', 'cc', 'cxx', 'hpp', 'hh', 'hxx'],
		icon: 'cpp',
		color: '#2563eb'
	},
	{ id: 'swift', name: 'Swift', category: 'Systems', extensions: ['swift'], icon: 'file', color: '#f97316' },
	{ id: 'objc', name: 'Objective-C', category: 'Systems', extensions: ['m'], icon: 'c', color: '#3b82f6' },
	{ id: 'objcpp', name: 'Objective-C++', category: 'Systems', extensions: ['mm'], icon: 'cpp', color: '#2563eb' },
	{ id: 'd', name: 'D', category: 'Systems', extensions: ['d'], icon: 'file', color: '#b91c1c' },
	{ id: 'pascal', name: 'Pascal', category: 'Systems', extensions: ['pas', 'pp', 'dpr'], icon: 'file', color: '#0d9488' },
	{ id: 'fortran', name: 'Fortran', category: 'Systems', extensions: ['f', 'f90', 'f95', 'for'], icon: 'file', color: '#7c3aed' },
	{ id: 'cobol', name: 'COBOL', category: 'Systems', extensions: ['cob', 'cbl'], icon: 'file', color: '#0369a1' },
	{ id: 'glsl', name: 'GLSL / Shader', category: 'Systems', extensions: ['glsl', 'vert', 'frag', 'wgsl'], icon: 'cpp', color: '#14b8a6' },
	{ id: 'wat', name: 'WebAssembly Text', category: 'Systems', extensions: ['wat', 'wast'], icon: 'file', color: '#6366f1' },
	{ id: 'asm', name: 'Assembly', category: 'Systems', extensions: ['asm', 's'], icon: 'file', color: '#64748b' },

	// JVM & .NET
	{ id: 'java', name: 'Java', category: 'JVM & .NET', extensions: ['java'], icon: 'java', color: '#d97706' },
	{ id: 'kotlin', name: 'Kotlin', category: 'JVM & .NET', extensions: ['kt', 'kts'], icon: 'java', color: '#7c3aed' },
	{ id: 'scala', name: 'Scala', category: 'JVM & .NET', extensions: ['scala', 'sc'], icon: 'java', color: '#dc2626' },
	{ id: 'groovy', name: 'Groovy', category: 'JVM & .NET', extensions: ['groovy', 'gradle'], icon: 'java', color: '#0284c7' },
	{ id: 'csharp', name: 'C#', category: 'JVM & .NET', extensions: ['cs'], icon: 'cpp', color: '#16a34a' },
	{ id: 'fsharp', name: 'F#', category: 'JVM & .NET', extensions: ['fs', 'fsi', 'fsx'], icon: 'file', color: '#0284c7' },
	{ id: 'vb', name: 'Visual Basic', category: 'JVM & .NET', extensions: ['vb'], icon: 'file', color: '#2563eb' },
	{ id: 'dart', name: 'Dart', category: 'JVM & .NET', extensions: ['dart'], icon: 'file', color: '#06b6d4' },

	// Functional
	{ id: 'haskell', name: 'Haskell', category: 'Functional', extensions: ['hs', 'lhs'], icon: 'file', color: '#7c3aed' },
	{ id: 'elm', name: 'Elm', category: 'Functional', extensions: ['elm'], icon: 'file', color: '#06b6d4' },
	{ id: 'erlang', name: 'Erlang', category: 'Functional', extensions: ['erl', 'hrl'], icon: 'file', color: '#b91c1c' },
	{ id: 'clojure', name: 'Clojure', category: 'Functional', extensions: ['clj', 'cljs', 'cljc', 'edn'], icon: 'file', color: '#16a34a' },
	{ id: 'scheme', name: 'Scheme', category: 'Functional', extensions: ['scm', 'ss', 'rkt'], icon: 'file', color: '#dc2626' },
	{ id: 'commonlisp', name: 'Common Lisp', category: 'Functional', extensions: ['lisp', 'lsp', 'cl'], icon: 'file', color: '#0284c7' },
	{ id: 'ocaml', name: 'OCaml', category: 'Functional', extensions: ['ml', 'mli'], icon: 'file', color: '#ea580c' },
	{ id: 'sml', name: 'Standard ML', category: 'Functional', extensions: ['sml'], icon: 'file', color: '#d97706' },

	// Shell & DevOps
	{
		id: 'shell',
		name: 'Shell / Bash',
		category: 'Shell & DevOps',
		extensions: ['sh', 'bash', 'zsh', 'fish', 'ksh'],
		filenames: ['.bashrc', '.zshrc', '.profile', 'makefile'],
		icon: 'shell',
		color: '#22c55e'
	},
	{ id: 'powershell', name: 'PowerShell', category: 'Shell & DevOps', extensions: ['ps1', 'psm1', 'psd1'], icon: 'shell', color: '#2563eb' },
	{
		id: 'dockerfile',
		name: 'Dockerfile',
		category: 'Shell & DevOps',
		extensions: ['dockerfile'],
		filenames: ['dockerfile'],
		icon: 'docker',
		color: '#2496ed'
	},
	{
		id: 'cmake',
		name: 'CMake',
		category: 'Shell & DevOps',
		extensions: ['cmake'],
		filenames: ['cmakelists.txt'],
		icon: 'config',
		color: '#06b6d4'
	},
	{
		id: 'nginx',
		name: 'Nginx',
		category: 'Shell & DevOps',
		extensions: ['nginx'],
		filenames: ['nginx.conf'],
		icon: 'config',
		color: '#16a34a'
	},
	{ id: 'diff', name: 'Diff / Patch', category: 'Shell & DevOps', extensions: ['diff', 'patch'], icon: 'git', color: '#f05032' },

	// Hardware & Other
	{ id: 'verilog', name: 'Verilog', category: 'Hardware & Other', extensions: ['v', 'sv'], icon: 'file', color: '#0d9488' },
	{ id: 'vhdl', name: 'VHDL', category: 'Hardware & Other', extensions: ['vhd', 'vhdl'], icon: 'file', color: '#0284c7' },
	{ id: 'gherkin', name: 'Gherkin', category: 'Hardware & Other', extensions: ['feature'], icon: 'text', color: '#16a34a' },
	{ id: 'brainfuck', name: 'Brainfuck', category: 'Hardware & Other', extensions: ['bf'], icon: 'file', color: '#a855f7' },
	{
		id: 'plaintext',
		name: 'Plain Text',
		category: 'Markup & Docs',
		extensions: ['txt', 'log', 'csv', 'tsv'],
		filenames: ['license'],
		icon: 'text',
		color: '#7d879e'
	}
] as const;

const BY_ID = new Map<LanguageId, LanguageSpec>();
const BY_EXT = new Map<string, LanguageSpec>();
const BY_FILENAME = new Map<string, LanguageSpec>();

for (const lang of LANGUAGES) {
	BY_ID.set(lang.id, lang);
	for (const ext of lang.extensions) {
		if (!BY_EXT.has(ext)) BY_EXT.set(ext, lang);
	}
	if (lang.filenames) {
		for (const name of lang.filenames) {
			if (!BY_FILENAME.has(name)) BY_FILENAME.set(name, lang);
		}
	}
}

export const PLAINTEXT_LANGUAGE: LanguageSpec = BY_ID.get('plaintext')!;

export function getLanguageById(id: LanguageId): LanguageSpec {
	return BY_ID.get(id) ?? PLAINTEXT_LANGUAGE;
}

export function listLanguages(): readonly LanguageSpec[] {
	return LANGUAGES;
}

export function detectLanguage(filePath: string): LanguageSpec {
	if (!filePath) return PLAINTEXT_LANGUAGE;
	const base = (filePath.split('/').pop() ?? '').trim().toLowerCase();
	if (!base) return PLAINTEXT_LANGUAGE;

	const exact = BY_FILENAME.get(base);
	if (exact) return exact;

	if (base.startsWith('dockerfile.')) return BY_ID.get('dockerfile')!;
	if (base.startsWith('.env.')) return BY_ID.get('properties')!;

	const dot = base.lastIndexOf('.');
	if (dot > 0 && dot < base.length - 1) {
		const ext = base.slice(dot + 1);
		const byExt = BY_EXT.get(ext);
		if (byExt) return byExt;
	}

	return PLAINTEXT_LANGUAGE;
}

export function isTextLanguageExtension(ext: string): boolean {
	return BY_EXT.has(ext.toLowerCase());
}

export function isTextLanguagePath(filePath: string): boolean {
	if (!filePath) return false;
	const base = (filePath.split('/').pop() ?? '').trim().toLowerCase();
	if (!base) return false;
	if (BY_FILENAME.has(base)) return true;
	if (base.startsWith('dockerfile.') || base.startsWith('.env.')) return true;
	const dot = base.lastIndexOf('.');
	if (dot > 0 && dot < base.length - 1) {
		return BY_EXT.has(base.slice(dot + 1));
	}
	return false;
}

export function isMarkdownPath(path: string): boolean {
	return detectLanguage(path).id === 'markdown';
}

export function isSqlPath(path: string): boolean {
	return detectLanguage(path).id === 'sql';
}
