import type { ProjectFile } from '$lib/types';

let counter = 0;
export function newId(prefix = 'f'): string {
	counter += 1;
	return `${prefix}_${Date.now().toString(36)}_${counter.toString(36)}`;
}

const HTML_STarter = `<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<title>ManualCode</title>
		<link rel="stylesheet" href="style.css" />
	</head>
	<body>
		<main>
			<p class="tag">UNIT 01 — FIRST RUN</p>
			<h1>It works.</h1>
			<p id="out">Click the button.</p>
			<button id="go">Run</button>
		</main>
		<script src="script.js"></script>
	</body>
</html>
`;

const CSS_STARTER = `body {
	font-family: ui-monospace, monospace;
	background: #15181e;
	color: #e4e8f0;
	display: grid;
	place-items: center;
	min-height: 100vh;
	margin: 0;
}

.tag {
	color: #f59e0b;
	letter-spacing: 0.14em;
	font-size: 11px;
	text-transform: uppercase;
}

button {
	background: #f59e0b;
	color: #15181e;
	border: none;
	padding: 8px 22px;
	font: inherit;
	cursor: pointer;
}
button:hover {
	background: #fbbf4e;
}
`;

const JS_STARTER = `const out = document.getElementById('out');
let clicks = 0;

document.getElementById('go').addEventListener('click', () => {
	clicks += 1;
	out.textContent = \`Clicks: \${clicks}\`;
	console.log('clicked', clicks);
});

console.log('script.js loaded');
`;

const README_STARTER = `# ManualCode Workbench

A fast, client-first developer playground with full **GitHub Flavored Markdown (GFM)** support.

> [!NOTE]
> Switch between **Write** and **Preview** modes using the toggle buttons in the editor header above!

## Features

* Multi-file project structure with instant live preview
* Full **GitHub Markdown** styling:
  * Unordered and nested lists with clean bullet points
  * Numbered ordered lists and multi-level nesting
  * Interactive task lists with checkboxes
* **Syntax Highlighting** powered by CodeMirror & Lezer
* KaTeX mathematical formulas: $E = mc^2$
* GitHub alert callouts and custom blockquotes

### Tasks
- [x] CodeMirror 6 editor with theme support
- [x] Translucent active line highlighting
- [x] Full GitHub Flavored Markdown preview
- [ ] Deploy project to production

### Component Table
| Component | Status | Description |
| :--- | :---: | :--- |
| **Editor** | \`ready\` | CodeMirror 6 with syntax highlighting |
| **Preview** | \`ready\` | Isolated sandbox iframe |
| **Console** | \`ready\` | Intercepted console log stream |

### Code Block
\`\`\`javascript
function calculateSum(a, b) {
  return a + b;
}
console.log('Result:', calculateSum(10, 20));
\`\`\`

### Math
$$
f(x) = \\int_{-\\infty}^{\\infty} \\hat{f}(\\xi) e^{2 \\pi i \\xi x} d\\xi
$$

> [!TIP]
> Footnotes are also fully supported[^1].

[^1]: Verified with GitHub Flavored Markdown standards.
`;

export function defaultFiles(): ProjectFile[] {
	const now = Date.now();
	return [
		{ id: newId('html'), path: 'index.html', content: HTML_STarter, updatedAt: now },
		{ id: newId('css'), path: 'style.css', content: CSS_STARTER, updatedAt: now },
		{ id: newId('js'), path: 'script.js', content: JS_STARTER, updatedAt: now },
		{ id: newId('md'), path: 'README.md', content: README_STARTER, updatedAt: now }
	];
}
