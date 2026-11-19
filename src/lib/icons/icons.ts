import { detectLanguage, PLAINTEXT_LANGUAGE } from '$lib/languages/registry';

export type IconId =
	| 'html'
	| 'css'
	| 'scss'
	| 'javascript'
	| 'typescript'
	| 'jsx'
	| 'tsx'
	| 'svelte'
	| 'vue'
	| 'json'
	| 'yaml'
	| 'markdown'
	| 'python'
	| 'rust'
	| 'go'
	| 'cpp'
	| 'c'
	| 'java'
	| 'php'
	| 'sql'
	| 'shell'
	| 'git'
	| 'docker'
	| 'config'
	| 'svg'
	| 'image'
	| 'font'
	| 'audio'
	| 'video'
	| 'pdf'
	| 'text'
	| 'file';

export interface IconDefinition {
	id: IconId;
	label: string;
	color: string;
}

const EXT_MAP: Record<string, IconDefinition> = {
	html: { id: 'html', label: 'HTML', color: '#e34f26' },
	htm: { id: 'html', label: 'HTML', color: '#e34f26' },
	css: { id: 'css', label: 'CSS', color: '#264de4' },
	scss: { id: 'scss', label: 'SCSS', color: '#cf649a' },
	sass: { id: 'scss', label: 'Sass', color: '#cf649a' },
	less: { id: 'scss', label: 'Less', color: '#1d365d' },
	js: { id: 'javascript', label: 'JavaScript', color: '#eab308' },
	mjs: { id: 'javascript', label: 'JavaScript', color: '#eab308' },
	cjs: { id: 'javascript', label: 'JavaScript', color: '#eab308' },
	ts: { id: 'typescript', label: 'TypeScript', color: '#3178c6' },
	jsx: { id: 'jsx', label: 'JSX', color: '#06b6d4' },
	tsx: { id: 'tsx', label: 'TSX', color: '#38bdf8' },
	svelte: { id: 'svelte', label: 'Svelte', color: '#ff3e00' },
	vue: { id: 'vue', label: 'Vue', color: '#42b883' },
	json: { id: 'json', label: 'JSON', color: '#f59e0b' },
	jsonc: { id: 'json', label: 'JSON with Comments', color: '#f59e0b' },
	yaml: { id: 'yaml', label: 'YAML', color: '#f43f5e' },
	yml: { id: 'yaml', label: 'YAML', color: '#f43f5e' },
	md: { id: 'markdown', label: 'Markdown', color: '#64748b' },
	markdown: { id: 'markdown', label: 'Markdown', color: '#64748b' },
	mdx: { id: 'markdown', label: 'MDX', color: '#38bdf8' },
	py: { id: 'python', label: 'Python', color: '#3b82f6' },
	pyw: { id: 'python', label: 'Python', color: '#3b82f6' },
	rs: { id: 'rust', label: 'Rust', color: '#f97316' },
	go: { id: 'go', label: 'Go', color: '#00add8' },
	cpp: { id: 'cpp', label: 'C++', color: '#2563eb' },
	cc: { id: 'cpp', label: 'C++', color: '#2563eb' },
	cxx: { id: 'cpp', label: 'C++', color: '#2563eb' },
	hpp: { id: 'cpp', label: 'C++ Header', color: '#2563eb' },
	c: { id: 'c', label: 'C', color: '#6366f1' },
	h: { id: 'c', label: 'C Header', color: '#6366f1' },
	java: { id: 'java', label: 'Java', color: '#d97706' },
	php: { id: 'php', label: 'PHP', color: '#777bb4' },
	sql: { id: 'sql', label: 'SQL', color: '#14b8a6' },
	sh: { id: 'shell', label: 'Shell', color: '#22c55e' },
	bash: { id: 'shell', label: 'Bash', color: '#22c55e' },
	zsh: { id: 'shell', label: 'Zsh', color: '#22c55e' },
	svg: { id: 'svg', label: 'SVG', color: '#f59e0b' },
	png: { id: 'image', label: 'PNG Image', color: '#a855f7' },
	jpg: { id: 'image', label: 'JPEG Image', color: '#a855f7' },
	jpeg: { id: 'image', label: 'JPEG Image', color: '#a855f7' },
	webp: { id: 'image', label: 'WebP Image', color: '#a855f7' },
	gif: { id: 'image', label: 'GIF Image', color: '#a855f7' },
	ico: { id: 'image', label: 'Icon', color: '#a855f7' },
	bmp: { id: 'image', label: 'Bitmap Image', color: '#a855f7' },
	avif: { id: 'image', label: 'AVIF Image', color: '#a855f7' },
	woff: { id: 'font', label: 'Font', color: '#0284c7' },
	woff2: { id: 'font', label: 'Font', color: '#0284c7' },
	ttf: { id: 'font', label: 'Font', color: '#0284c7' },
	otf: { id: 'font', label: 'Font', color: '#0284c7' },
	mp3: { id: 'audio', label: 'Audio', color: '#8b5cf6' },
	wav: { id: 'audio', label: 'Audio', color: '#8b5cf6' },
	ogg: { id: 'audio', label: 'Audio', color: '#8b5cf6' },
	flac: { id: 'audio', label: 'Audio', color: '#8b5cf6' },
	mp4: { id: 'video', label: 'Video', color: '#ec4899' },
	webm: { id: 'video', label: 'Video', color: '#ec4899' },
	mov: { id: 'video', label: 'Video', color: '#ec4899' },
	pdf: { id: 'pdf', label: 'PDF Document', color: '#ef4444' },
	txt: { id: 'text', label: 'Plain Text', color: '#7d879e' },
	log: { id: 'text', label: 'Log File', color: '#7d879e' }
};

const EXACT_NAME_MAP: Record<string, IconDefinition> = {
	'.gitignore': { id: 'git', label: 'Git Ignore', color: '#f05032' },
	'.gitattributes': { id: 'git', label: 'Git Attributes', color: '#f05032' },
	'.gitmodules': { id: 'git', label: 'Git Modules', color: '#f05032' },
	dockerfile: { id: 'docker', label: 'Dockerfile', color: '#2496ed' },
	'.dockerignore': { id: 'docker', label: 'Docker Ignore', color: '#2496ed' },
	'package.json': { id: 'config', label: 'Node Package Config', color: '#cb3837' },
	'package-lock.json': { id: 'config', label: 'npm Lockfile', color: '#cb3837' },
	'bun.lockb': { id: 'config', label: 'Bun Lockfile', color: '#fbf0df' },
	'bun.lock': { id: 'config', label: 'Bun Lockfile', color: '#fbf0df' },
	'yarn.lock': { id: 'config', label: 'Yarn Lockfile', color: '#2c8ebb' },
	'pnpm-lock.yaml': { id: 'config', label: 'pnpm Lockfile', color: '#f69220' },
	'tsconfig.json': { id: 'typescript', label: 'TypeScript Config', color: '#3178c6' },
	'jsconfig.json': { id: 'javascript', label: 'JavaScript Config', color: '#eab308' },
	'vite.config.ts': { id: 'config', label: 'Vite Config', color: '#bd34fe' },
	'vite.config.js': { id: 'config', label: 'Vite Config', color: '#bd34fe' },
	'svelte.config.js': { id: 'svelte', label: 'Svelte Config', color: '#ff3e00' },
	'tailwind.config.js': { id: 'css', label: 'Tailwind Config', color: '#38bdf8' },
	'tailwind.config.ts': { id: 'css', label: 'Tailwind Config', color: '#38bdf8' },
	'.env': { id: 'config', label: 'Environment Config', color: '#eab308' },
	'.env.local': { id: 'config', label: 'Environment Config', color: '#eab308' },
	'.env.development': { id: 'config', label: 'Environment Config', color: '#eab308' },
	'.env.production': { id: 'config', label: 'Environment Config', color: '#eab308' },
	readme: { id: 'markdown', label: 'README', color: '#64748b' },
	'readme.md': { id: 'markdown', label: 'README', color: '#64748b' },
	license: { id: 'text', label: 'License', color: '#7d879e' },
	'license.md': { id: 'markdown', label: 'License', color: '#64748b' }
};

const DEFAULT_FILE_ICON: IconDefinition = {
	id: 'file',
	label: 'File',
	color: '#7d879e'
};

/** Resolves a path or filename to its corresponding icon definition and metadata. */
export function getIconForPath(filePath: string): IconDefinition {
	if (!filePath) return DEFAULT_FILE_ICON;
	const parts = filePath.split('/');
	const name = (parts[parts.length - 1] ?? '').trim().toLowerCase();
	if (!name) return DEFAULT_FILE_ICON;

	if (EXACT_NAME_MAP[name]) {
		return EXACT_NAME_MAP[name];
	}

	if (name.startsWith('.env.')) {
		return { id: 'config', label: 'Environment Config', color: '#eab308' };
	}

	const lastDot = name.lastIndexOf('.');
	if (lastDot > 0 && lastDot < name.length - 1) {
		const ext = name.slice(lastDot + 1);
		if (EXT_MAP[ext]) {
			return EXT_MAP[ext];
		}
	}

	const detected = detectLanguage(filePath);
	if (detected.id !== PLAINTEXT_LANGUAGE.id) {
		return { id: detected.icon, label: detected.name, color: detected.color };
	}

	return DEFAULT_FILE_ICON;
}
