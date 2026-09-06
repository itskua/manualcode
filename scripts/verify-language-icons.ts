import assert from 'node:assert';
import { getIconForPath } from '../src/lib/icons/icons';

console.log('=== Test 1: Verifying Language & File Icon Mappings ===');

const testCases: Array<{ path: string; expectedId: string; expectedLabel: string }> = [
	{ path: 'index.html', expectedId: 'html', expectedLabel: 'HTML' },
	{ path: 'src/pages/about.htm', expectedId: 'html', expectedLabel: 'HTML' },
	{ path: 'styles/app.css', expectedId: 'css', expectedLabel: 'CSS' },
	{ path: 'theme.scss', expectedId: 'scss', expectedLabel: 'SCSS' },
	{ path: 'vars.sass', expectedId: 'scss', expectedLabel: 'Sass' },
	{ path: 'legacy.less', expectedId: 'scss', expectedLabel: 'Less' },
	{ path: 'main.js', expectedId: 'javascript', expectedLabel: 'JavaScript' },
	{ path: 'utils.mjs', expectedId: 'javascript', expectedLabel: 'JavaScript' },
	{ path: 'server.cjs', expectedId: 'javascript', expectedLabel: 'JavaScript' },
	{ path: 'index.ts', expectedId: 'typescript', expectedLabel: 'TypeScript' },
	{ path: 'Button.jsx', expectedId: 'jsx', expectedLabel: 'JSX' },
	{ path: 'Header.tsx', expectedId: 'tsx', expectedLabel: 'TSX' },
	{ path: 'App.svelte', expectedId: 'svelte', expectedLabel: 'Svelte' },
	{ path: 'Widget.vue', expectedId: 'vue', expectedLabel: 'Vue' },
	{ path: 'data.json', expectedId: 'json', expectedLabel: 'JSON' },
	{ path: 'settings.jsonc', expectedId: 'json', expectedLabel: 'JSON with Comments' },
	{ path: 'workflow.yaml', expectedId: 'yaml', expectedLabel: 'YAML' },
	{ path: 'ci.yml', expectedId: 'yaml', expectedLabel: 'YAML' },
	{ path: 'README.md', expectedId: 'markdown', expectedLabel: 'README' },
	{ path: 'docs/guide.markdown', expectedId: 'markdown', expectedLabel: 'Markdown' },
	{ path: 'post.mdx', expectedId: 'markdown', expectedLabel: 'MDX' },
	{ path: 'script.py', expectedId: 'python', expectedLabel: 'Python' },
	{ path: 'main.rs', expectedId: 'rust', expectedLabel: 'Rust' },
	{ path: 'server.go', expectedId: 'go', expectedLabel: 'Go' },
	{ path: 'core.cpp', expectedId: 'cpp', expectedLabel: 'C++' },
	{ path: 'math.hpp', expectedId: 'cpp', expectedLabel: 'C++ Header' },
	{ path: 'entry.c', expectedId: 'c', expectedLabel: 'C' },
	{ path: 'header.h', expectedId: 'c', expectedLabel: 'C Header' },
	{ path: 'App.java', expectedId: 'java', expectedLabel: 'Java' },
	{ path: 'api.php', expectedId: 'php', expectedLabel: 'PHP' },
	{ path: 'migrations/001.sql', expectedId: 'sql', expectedLabel: 'SQL' },
	{ path: 'deploy.sh', expectedId: 'shell', expectedLabel: 'Shell' },
	{ path: 'setup.bash', expectedId: 'shell', expectedLabel: 'Bash' },
	{ path: 'icon.svg', expectedId: 'svg', expectedLabel: 'SVG' },
	{ path: 'avatar.png', expectedId: 'image', expectedLabel: 'PNG Image' },
	{ path: 'photo.jpg', expectedId: 'image', expectedLabel: 'JPEG Image' },
	{ path: 'hero.webp', expectedId: 'image', expectedLabel: 'WebP Image' },
	{ path: 'font.woff2', expectedId: 'font', expectedLabel: 'Font' },
	{ path: 'track.mp3', expectedId: 'audio', expectedLabel: 'Audio' },
	{ path: 'clip.mp4', expectedId: 'video', expectedLabel: 'Video' },
	{ path: 'manual.pdf', expectedId: 'pdf', expectedLabel: 'PDF Document' },
	{ path: 'notes.txt', expectedId: 'text', expectedLabel: 'Plain Text' },
	{ path: 'app.log', expectedId: 'text', expectedLabel: 'Log File' },
	{ path: '.gitignore', expectedId: 'git', expectedLabel: 'Git Ignore' },
	{ path: '.gitattributes', expectedId: 'git', expectedLabel: 'Git Attributes' },
	{ path: 'Dockerfile', expectedId: 'docker', expectedLabel: 'Dockerfile' },
	{ path: '.dockerignore', expectedId: 'docker', expectedLabel: 'Docker Ignore' },
	{ path: 'package.json', expectedId: 'config', expectedLabel: 'Node Package Config' },
	{ path: 'tsconfig.json', expectedId: 'typescript', expectedLabel: 'TypeScript Config' },
	{ path: '.env', expectedId: 'config', expectedLabel: 'Environment Config' },
	{ path: '.env.local', expectedId: 'config', expectedLabel: 'Environment Config' },
	{ path: 'random.unknown', expectedId: 'file', expectedLabel: 'File' }
];

for (const tc of testCases) {
	const info = getIconForPath(tc.path);
	assert.strictEqual(
		info.id,
		tc.expectedId,
		`Path ${tc.path} expected id "${tc.expectedId}", got "${info.id}"`
	);
	assert.strictEqual(
		info.label,
		tc.expectedLabel,
		`Path ${tc.path} expected label "${tc.expectedLabel}", got "${info.label}"`
	);
	assert(info.color, `Path ${tc.path} must have a color defined`);
	console.log(`  ✓ ${tc.path} -> [${info.id}] ${info.label} (${info.color})`);
}

console.log(`\nAll ${testCases.length} language icon mappings verified successfully!`);
