import { Marked } from 'marked';
import katex from 'katex';
import { highlightCode, tagHighlighter, tags as t } from '@lezer/highlight';
import {
	javascriptLanguage,
	typescriptLanguage,
	jsxLanguage,
	tsxLanguage
} from '@codemirror/lang-javascript';
import { htmlLanguage } from '@codemirror/lang-html';
import { cssLanguage } from '@codemirror/lang-css';
import { jsonLanguage } from '@codemirror/lang-json';
import { yamlLanguage } from '@codemirror/lang-yaml';
import { pythonLanguage } from '@codemirror/lang-python';
import { rustLanguage } from '@codemirror/lang-rust';
import { cppLanguage } from '@codemirror/lang-cpp';
import { goLanguage } from '@codemirror/lang-go';
import { javaLanguage } from '@codemirror/lang-java';
import { phpLanguage } from '@codemirror/lang-php';
import { StandardSQL } from '@codemirror/lang-sql';
import { markdownLanguage } from '@codemirror/lang-markdown';
import { StreamLanguage } from '@codemirror/language';
import { shell } from '@codemirror/legacy-modes/mode/shell';

const shellLanguage = StreamLanguage.define(shell);

/**
 * Maps Lezer syntax tokens to GitHub's PrettyLights syntax classes
 * defined in github-markdown-css (github-markdown-light.css / github-markdown-dark.css).
 */
const githubHighlighter = tagHighlighter([
	{ tag: t.keyword, class: 'pl-k' },
	{ tag: t.operatorKeyword, class: 'pl-k' },
	{ tag: t.controlKeyword, class: 'pl-k' },
	{ tag: t.definitionKeyword, class: 'pl-k' },
	{ tag: t.moduleKeyword, class: 'pl-k' },
	{ tag: t.operator, class: 'pl-k' },
	{ tag: t.function(t.variableName), class: 'pl-en' },
	{ tag: t.function(t.propertyName), class: 'pl-en' },
	{ tag: t.definition(t.function(t.variableName)), class: 'pl-en' },
	{ tag: t.definition(t.variableName), class: 'pl-smi' },
	{ tag: t.variableName, class: 'pl-smi' },
	{ tag: t.propertyName, class: 'pl-smi' },
	{ tag: t.number, class: 'pl-c1' },
	{ tag: t.bool, class: 'pl-c1' },
	{ tag: t.null, class: 'pl-c1' },
	{ tag: t.atom, class: 'pl-c1' },
	{ tag: t.string, class: 'pl-s' },
	{ tag: t.special(t.string), class: 'pl-s' },
	{ tag: t.lineComment, class: 'pl-c' },
	{ tag: t.blockComment, class: 'pl-c' },
	{ tag: t.comment, class: 'pl-c' },
	{ tag: t.tagName, class: 'pl-ent' },
	{ tag: t.attributeName, class: 'pl-e' },
	{ tag: t.attributeValue, class: 'pl-s' },
	{ tag: t.regexp, class: 'pl-sr' },
	{ tag: t.typeName, class: 'pl-c1' },
	{ tag: t.className, class: 'pl-en' },
	{ tag: t.heading, class: 'pl-mh' },
	{ tag: t.link, class: 'pl-corl' }
]);

function escapeHtml(str: string): string {
	return str
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

const languages: Record<string, any> = {
	javascript: javascriptLanguage,
	js: javascriptLanguage,
	mjs: javascriptLanguage,
	cjs: javascriptLanguage,
	node: javascriptLanguage,
	typescript: typescriptLanguage,
	ts: typescriptLanguage,
	jsx: jsxLanguage,
	tsx: tsxLanguage,
	html: htmlLanguage,
	htm: htmlLanguage,
	xml: htmlLanguage,
	svg: htmlLanguage,
	css: cssLanguage,
	scss: cssLanguage,
	sass: cssLanguage,
	less: cssLanguage,
	json: jsonLanguage,
	json5: jsonLanguage,
	jsonc: jsonLanguage,
	yaml: yamlLanguage,
	yml: yamlLanguage,
	python: pythonLanguage,
	py: pythonLanguage,
	rust: rustLanguage,
	rs: rustLanguage,
	cpp: cppLanguage,
	c: cppLanguage,
	h: cppLanguage,
	hpp: cppLanguage,
	cc: cppLanguage,
	cxx: cppLanguage,
	go: goLanguage,
	golang: goLanguage,
	java: javaLanguage,
	sql: StandardSQL.language,
	php: phpLanguage,
	markdown: markdownLanguage,
	md: markdownLanguage,
	shell: shellLanguage,
	bash: shellLanguage,
	sh: shellLanguage,
	zsh: shellLanguage
};

function highlightDiff(code: string): string {
	return code
		.split('\n')
		.map((line) => {
			if (line.startsWith('+')) return `<span class="pl-mi1">${escapeHtml(line)}</span>`;
			if (line.startsWith('-')) return `<span class="pl-md">${escapeHtml(line)}</span>`;
			if (line.startsWith('@')) return `<span class="pl-mdr">${escapeHtml(line)}</span>`;
			return escapeHtml(line);
		})
		.join('\n');
}

function highlight(code: string, langName?: string): string {
	const cleanLang = langName ? langName.toLowerCase().trim() : '';
	if (cleanLang === 'diff') {
		return highlightDiff(code);
	}
	const lang = cleanLang ? languages[cleanLang] : undefined;
	if (!lang) {
		return escapeHtml(code);
	}
	try {
		const tree = lang.parser.parse(code);
		let out = '';
		highlightCode(
			code,
			tree,
			githubHighlighter,
			(text, cls) => {
				out += cls ? `<span class="${cls}">${escapeHtml(text)}</span>` : escapeHtml(text);
			},
			() => {
				out += '\n';
			}
		);
		return out;
	} catch {
		return escapeHtml(code);
	}
}

/** Official GitHub Alert Octicon SVG icons */
const ALERT_ICONS: Record<string, string> = {
	note: `<svg class="octicon octicon-info" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8-6.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM6.5 7.75A.75.75 0 0 1 7.25 7h1a.75.75 0 0 1 .75.75v2.75h.25a.75.75 0 0 1 0 1.5h-2a.75.75 0 0 1 0-1.5h.25v-2h-.25a.75.75 0 0 1-.75-.75ZM8 6a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"></path></svg>`,
	tip: `<svg class="octicon octicon-light-bulb" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 1.5c-2.363 0-4 1.69-4 3.75 0 .761.218 1.54.673 2.194.39.559.78 1.134.78 1.806 0 .584.416 1 1 1h3.1c.584 0 1-.416 1-1 0-.672.39-1.247.78-1.806.455-.654.673-1.433.673-2.194 0-2.06-1.637-3.75-4-3.75ZM6 11.25a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 0 1.5h-2.5a.75.75 0 0 1-.75-.75Zm.75 2.25a.75.75 0 0 0 0 1.5h1.5a.75.75 0 0 0 0-1.5h-1.5Z"></path></svg>`,
	important: `<svg class="octicon octicon-report" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M0 1.75C0 .784.784 0 1.75 0h12.5C15.216 0 16 .784 16 1.75v9.5A1.75 1.75 0 0 1 14.25 13H8.06l-2.573 2.573A1.458 1.458 0 0 1 3 14.543V13H1.75A1.75 1.75 0 0 1 0 11.25Zm1.75-.25a.25.25 0 0 0-.25.25v9.5c0 .138.112.25.25.25h2a.75.75 0 0 1 .75.75v2.19l2.72-2.72a.749.749 0 0 1 .53-.22h6.5a.25.25 0 0 0 .25-.25v-9.5a.25.25 0 0 0-.25-.25Zm7 2.25v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"></path></svg>`,
	warning: `<svg class="octicon octicon-alert" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6.457 1.047c.659-1.234 2.427-1.234 3.086 0l6.082 11.37A1.75 1.75 0 0 1 14.082 15H1.918a1.75 1.75 0 0 1-1.543-2.583Zm1.763.707a.25.25 0 0 0-.44 0L1.698 13.124a.25.25 0 0 0 .22.376h12.164a.25.25 0 0 0 .22-.376Zm.78 4.996v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"></path></svg>`,
	caution: `<svg class="octicon octicon-stop" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4.47.047A1.75 1.75 0 0 1 5.707 0h4.586c.464 0 .909.184 1.237.513l3.966 3.966c.329.328.514.773.514 1.237v4.586c0 .464-.185.909-.514 1.237l-3.966 3.966a1.75 1.75 0 0 1-1.237.513H5.707a1.75 1.75 0 0 1-1.237-.513L.504 11.539A1.75 1.75 0 0 1 0 10.302V5.716c0-.464.184-.909.513-1.237L4.47.047ZM5.707 1.5a.25.25 0 0 0-.177.073L1.573 5.539a.25.25 0 0 0-.073.177v4.586c0 .066.026.13.073.177l3.957 3.957c.047.047.111.073.177.073h4.586c.066 0 .13-.026.177-.073l3.957-3.957a.25.25 0 0 0 .073-.177V5.716a.25.25 0 0 0-.073-.177L9.47 1.573A.25.25 0 0 0 9.293 1.5H5.707ZM8 4a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 4Zm0 8a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"></path></svg>`
};

/** Common GitHub emoji shortcodes */
const EMOJI_MAP: Record<string, string> = {
	':smile:': '😄',
	':rocket:': '🚀',
	':tada:': '🎉',
	':heart:': '❤️',
	':+1:': '👍',
	':-1:': '👎',
	':fire:': '🔥',
	':warning:': '⚠️',
	':bug:': '🐛',
	':coffee:': '☕',
	':shipit:': '🐿️',
	':sparkles:': '✨',
	':star:': '⭐',
	':check:': '✅',
	':x:': '❌',
	':eyes:': '👀',
	':memo:': '📝',
	':bulb:': '💡',
	':zap:': '⚡',
	':100:': '💯',
	':thinking:': '🤔',
	':clap:': '👏',
	':pray:': '🙏',
	':heart_eyes:': '😍',
	':joy:': '😂',
	':sob:': '😭',
	':sunglasses:': '😎'
};

function renderMathKatex(formula: string, display: boolean): string {
	try {
		return katex.renderToString(formula.trim(), {
			displayMode: display,
			throwOnError: false
		});
	} catch {
		return escapeHtml(formula);
	}
}

function createMarked(): Marked {
	const marked = new Marked();
	marked.use({
		gfm: true,
		breaks: false,
		renderer: {
			list(token) {
				const tag = token.ordered ? 'ol' : 'ul';
				const startAttr =
					token.ordered && token.start && Number(token.start) !== 1
						? ` start="${token.start}"`
						: '';
				const isTaskList = token.items.some((it) => it.task);
				const classAttr = isTaskList ? ' class="contains-task-list"' : '';
				let body = '';
				for (const item of token.items) {
					body += this.listitem(item);
				}
				return `<${tag}${classAttr}${startAttr}>\n${body}</${tag}>\n`;
			},
			listitem(token) {
				const classAttr = token.task ? ' class="task-list-item"' : '';
				return `<li${classAttr}>${this.parser.parse(token.tokens)}</li>\n`;
			},
			checkbox({ checked }) {
				return `<input class="task-list-item-checkbox" type="checkbox"${checked ? ' checked=""' : ''} disabled="" /> `;
			},
			blockquote(token) {
				const firstToken = token.tokens?.[0];
				if (firstToken && firstToken.type === 'paragraph') {
					const match = firstToken.text.match(
						/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:[ \t]*\r?\n)?(.*)$/is
					);
					if (match) {
						const type = match[1].toLowerCase();
						const title = match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase();
						const rest = match[2]?.trim();
						const newTokens = [...token.tokens];
						if (rest) {
							newTokens[0] = {
								...firstToken,
								text: rest,
								raw: rest,
								tokens: [{ type: 'text', raw: rest, text: rest }]
							};
						} else {
							newTokens.shift();
						}
						const icon = ALERT_ICONS[type] || '';
						const body = this.parser.parse(newTokens);
						return `<div class="markdown-alert markdown-alert-${type}">\n<p class="markdown-alert-title">${icon}${title}</p>\n${body}</div>\n`;
					}
				}
				return false;
			},
			code({ text, lang }) {
				const rawLang = (lang || '').match(/\S*/)?.[0] || '';
				const highlighted = highlight(text, rawLang);
				const langClass = rawLang ? ` language-${escapeHtml(rawLang)}` : '';
				const wrapperClass = rawLang
					? `highlight highlight-source-${escapeHtml(rawLang)}`
					: 'highlight';
				return `<div class="${wrapperClass}"><pre><code class="${langClass}">${highlighted}</code></pre></div>\n`;
			}
		}
	});
	return marked;
}

const markedEngine = createMarked();

/**
 * Robust GFM Footnotes & KaTeX Math pre/post processor:
 * - Extracted definitions are removed from main body
 * - Inline references [^label] are replaced with superscripts
 * - Footnote section is cleanly generated at the bottom with backlinks
 * - Math ($...$ and $$...$$) is pre-rendered via KaTeX
 * - Emoji shortcodes (:rocket:, :+1:, etc.) are transformed
 */
function processAdvancedGfm(raw: string, marked: Marked): string {
	// 0. Shelter fenced code blocks + inline code spans behind placeholders.
	// Math ($…$), emoji (:…:) and footnote syntax must not fire inside code —
	// e.g. `$HOME` or `:smile:` in a shell snippet is literal text.
	const sheltered: string[] = [];
	const shelter = (code: string): string => {
		sheltered.push(code);
		return `<!--mc-gfm-code-${sheltered.length - 1}-->`;
	};
	const restore = (text: string): string =>
		text.replace(/<!--mc-gfm-code-(\d+)-->/g, (_, i) => sheltered[Number(i)] ?? '');
	let shelteredText = raw.replace(/```[\s\S]*?(?:```|$)/g, (m) => shelter(m));
	shelteredText = shelteredText.replace(/`[^`\n]+`/g, (m) => shelter(m));

	// 1. Extract and render Math block ($$ ... $$)
	let text = shelteredText.replace(/\$\$([\s\S]+?)\$\$/g, (_, math) => {
		return `\n\n<div class="katex-display">${renderMathKatex(math, true)}</div>\n\n`;
	});

	// 2. Extract and render Inline Math ($...$)
	text = text.replace(/(^|[^\\])\$([^\$\n]+?)\$/g, (_, prefix, math) => {
		return `${prefix}<span class="katex-inline">${renderMathKatex(math, false)}</span>`;
	});

	// 3. Process Emoji Shortcodes
	text = text.replace(/:[a-zA-Z0-9_+-]+:/g, (match) => {
		return EMOJI_MAP[match] || match;
	});

	// 4. Robust Footnote Extraction & Processing
	const lines = text.split('\n');
	const defs = new Map<string, string>();
	const outLines: string[] = [];
	let currentLabel: string | null = null;
	let currentContent: string[] = [];

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const match = line.match(/^\[\^([^\]\n]+)\]:[ \t]*(.*)$/);
		if (match) {
			if (currentLabel) {
				defs.set(currentLabel, currentContent.join('\n').trim());
			}
			currentLabel = match[1];
			currentContent = [match[2]];
		} else if (currentLabel) {
			if (
				line.startsWith('    ') ||
				line.startsWith('\t') ||
				(line.trim() === '' &&
					i + 1 < lines.length &&
					(lines[i + 1].startsWith('    ') || lines[i + 1].startsWith('\t')))
			) {
				currentContent.push(line.replace(/^( {4}|\t)/, ''));
			} else {
				defs.set(currentLabel, currentContent.join('\n').trim());
				currentLabel = null;
				currentContent = [];
				outLines.push(line);
			}
		} else {
			outLines.push(line);
		}
	}
	if (currentLabel) {
		defs.set(currentLabel, currentContent.join('\n').trim());
	}

	const usedLabels: string[] = [];
	let body = restore(
		outLines.join('\n').replace(/\[\^([^\]\n]+)\]/g, (match, label) => {
			if (!defs.has(label)) return match;
			if (!usedLabels.includes(label)) usedLabels.push(label);
			const index = usedLabels.indexOf(label) + 1;
			const safeLabel = encodeURIComponent(label);
			return `<sup><a id="footnote-ref-${safeLabel}" href="#footnote-${safeLabel}" data-footnote-ref aria-describedby="footnote-label">${index}</a></sup>`;
		})
	);

	let parsedBody = marked.parse(body) as string;

	if (usedLabels.length > 0) {
		let section =
			'\n<section class="footnotes" data-footnotes>\n<h2 id="footnote-label" class="sr-only">Footnotes</h2>\n<ol>\n';
		for (const label of usedLabels) {
			const defContent = defs.get(label) || '';
			const safeLabel = encodeURIComponent(label);
			const parsedDef = (marked.parse(restore(defContent)) as string).trim();
			const backref = ` <a href="#footnote-ref-${safeLabel}" data-footnote-backref class="data-footnote-backref" aria-label="Back to reference ${usedLabels.indexOf(label) + 1}">↩</a>`;

			let itemContent = parsedDef;
			if (itemContent.endsWith('</p>')) {
				itemContent = itemContent.slice(0, -4) + backref + '</p>';
			} else {
				itemContent += backref;
			}
			section += `<li id="footnote-${safeLabel}">\n${itemContent}\n</li>\n`;
		}
		section += '</ol>\n</section>\n';
		parsedBody += section;
	}

	return parsedBody;
}

/**
 * Compiles raw markdown into sanitized HTML with full GitHub Flavored Markdown
 * formatting, including syntax highlighted code blocks, KaTeX math, alert callouts,
 * task lists, footnotes, tables, and autolinks.
 *
 * SECURITY (F6): this HTML lands in the PRIVILEGED app document (not the
 * sandbox), so the profile is deny-by-default for app-abusable capabilities:
 * - `style` attributes are stripped (blocks `position:fixed` overlay phishing;
 *   KaTeX still renders via classes from the bundled stylesheet).
 * - `<form>` (+ `action`/`formaction`) is stripped (blocks credential harvest
 *   under the trusted app URL).
 * - External `<img>` (`http(s)://`, `//`) is stripped (blocks tracking pixels;
 *   `data:`/relative images still render). External `<a href>` is kept but
 *   forced to `target=_blank rel=noopener` (user click still required).
 * - Active/embedding tags (`iframe/object/embed/link/meta/base/style/form`)
 *   are stripped. The sandbox pipeline (`compileMd`, unsanitized) is
 *   unchanged — rich embeds still work in the isolated preview iframe.
 * - `<input>` is restricted to disabled checkboxes (task lists); text,
 *   password, submit, and button inputs are removed.
 */
export async function renderMarkdown(md: string): Promise<string> {
	const dirty = processAdvancedGfm(md, markedEngine);
	const dompurifyMod = await import('dompurify');
	const exported =
		(dompurifyMod as unknown as { default?: unknown }).default ?? dompurifyMod;
	const purify = (
		typeof exported === 'function' &&
		typeof (exported as { sanitize?: unknown }).sanitize !== 'function'
			? (exported as (w: typeof window) => {
					sanitize: (s: string, o?: object) => string;
					addHook?: (h: string, cb: (...a: any[]) => void) => void;
				})(window)
			: (exported as {
					sanitize: (s: string, o?: object) => string;
					addHook?: (h: string, cb: (...a: any[]) => void) => void;
				})
	) as {
		sanitize: (s: string, o?: object) => string;
		addHook?: (h: string, cb: (...a: any[]) => void) => void;
	};

	// Install element/attribute guards once per DOMPurify instance (F6).
	const guard = purify as unknown as {
		__mcGuardsInstalled?: boolean;
		addHook?: (hook: string, cb: (...args: any[]) => void) => void;
	};
	if (!guard.__mcGuardsInstalled && typeof guard.addHook === 'function') {
		guard.addHook('uponSanitizeElement', (node: Element) => {
			const tag = (node.tagName || '').toLowerCase();
			if (tag === 'input') {
				const type = (node.getAttribute('type') || '').toLowerCase();
				// Task-list checkboxes only; everything else goes.
				if (type !== 'checkbox') {
					node.parentNode?.removeChild(node);
					return;
				}
				node.setAttribute('disabled', '');
				node.removeAttribute('formaction');
				node.removeAttribute('form');
			}
			if (tag === 'a') {
				const href = node.getAttribute('href') || '';
				if (/^(https?:)?\/\//i.test(href)) {
					node.setAttribute('target', '_blank');
					node.setAttribute('rel', 'noopener noreferrer');
				}
			}
		});
		guard.addHook('uponSanitizeAttribute', (node: Element, data: { attrName: string; attrValue: string; keepAttr: boolean }) => {
			const tag = (node.tagName || '').toLowerCase();
			if (data.attrName === 'srcset') {
				data.keepAttr = false; // responsive external candidates; src hook covers src
				return;
			}
			if ((tag === 'img' || tag === 'source') && data.attrName === 'src') {
				// Block external auto-load beacons; keep data:/blob:/relative.
				if (/^(https?:)?\/\//i.test(data.attrValue.trim())) data.keepAttr = false;
				return;
			}
			if ((tag === 'video' || tag === 'audio') && (data.attrName === 'src' || data.attrName === 'poster')) {
				if (/^(https?:)?\/\//i.test(data.attrValue.trim())) data.keepAttr = false;
			}
		});
		try {
			guard.__mcGuardsInstalled = true;
		} catch {
			/* non-extensible instance — hooks still apply to this call */
		}
	}

	return purify.sanitize(dirty, {
		USE_PROFILES: { html: true, svg: true, mathMl: true },
		FORBID_TAGS: [
			'form',
			'style',
			'iframe',
			'object',
			'embed',
			'link',
			'meta',
			'base',
			'script',
			'noscript',
			'template',
			'slot',
			'video',
			'audio',
			'source',
			'track'
		],
		FORBID_ATTR: ['style', 'action', 'formaction', 'xlink:href', 'poster', 'srcset'],
		ADD_TAGS: ['input', 'section', 'details', 'summary', 'mark', 'kbd', 'sub', 'sup', 'u'],
		ADD_ATTR: [
			'type',
			'checked',
			'disabled',
			'target',
			'rel',
			'data-footnote-ref',
			'data-footnote-backref',
			'data-footnotes',
			'align',
			'aria-describedby',
			'aria-hidden',
			'aria-label'
		]
	});
}

/**
 * Compiles markdown content for project files in the sandbox preview.
 */
export async function compileMd(content: string): Promise<string> {
	return processAdvancedGfm(content, markedEngine);
}
