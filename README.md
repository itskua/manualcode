# ManualCode

![version](https://img.shields.io/badge/version-0.0.1-amber)
![runtime](https://img.shields.io/badge/runtime-Bun-black)
![svelte](https://img.shields.io/badge/Svelte-5-orange)
![sveltekit](https://img.shields.io/badge/SvelteKit-2-orange)

ManualCode is a local-first web playground that runs entirely in the browser. It combines Svelte 5, CodeMirror 6, and an isolated sandbox iframe to execute HTML, CSS, JavaScript, TypeScript, and Markdown without an external backend, accounts, or database servers.

![ManualCode workbench](static/screenshot.png)

## Quick start

ManualCode runs on [Bun](https://bun.sh).

```sh
bun install
bun run dev        # opens http://localhost:5173
bun run build      # production build with adapter-node
bun run preview    # preview the production build
bunx svelte-check --tsconfig ./tsconfig.json
```

> [!TIP]
> Run type checks directly with `bunx svelte-check --tsconfig ./tsconfig.json`. The `bun run check` script invokes `svelte-kit sync` first, which regenerates internal files and triggers a full Vite reload in active browser tabs.

## Features

- [x] **Code editor.** CodeMirror 6 provides syntax highlighting, bracket matching, autocomplete, code folding, and regex search. Tabs open on selection, close independently, and persist across page reloads.
- [x] **Sandboxed preview.** Code executes inside an isolated iframe with an intercepting console bridge and hang watchdog. Switch between desktop, tablet, and mobile viewport presets at any time.
- [x] **File tree.** Manage multi-file projects with drag-and-drop reordering, nested folders, and local asset uploads. Uploaded images and media convert to data URLs so the sandbox renders them without external network requests.
- [x] **Preprocessors.** Write TypeScript, TSX, Markdown, SCSS, Less, and Pug. The browser transpiles them on the fly.
- [x] **GitHub Flavored Markdown.** Markdown files support both code editing and rich preview. Rendering includes syntax-highlighted code blocks, task lists, KaTeX math expressions, table alignment, footnotes, and GitHub alert callouts.
- [x] **Local persistence.** Changes save automatically to IndexedDB with support for manual saves via `Ctrl+S` or `Cmd+S`. Export the entire project as a zip archive at any time.
- [x] **Console and command palette.** The bottom console captures runtime logs, warnings, and uncaught errors with source line locations. Press `Ctrl+K` or `Cmd+K` to open the palette for quick file navigation and editor actions.

## Project structure

```
src/
├── lib/
│   ├── console/     # Console panel and log stream
│   ├── editor/      # CodeMirror setup, themes, and language modes
│   ├── files/       # File tree, drag-and-drop, and asset storage
│   ├── layout/      # Header bar, panes, and splitter components
│   ├── palette/     # Command palette
│   ├── preview/     # Sandbox iframe document compiler and Markdown renderer
│   ├── project/     # Local project store, starter templates, and zip export
│   ├── idb.ts       # IndexedDB storage layer for projects and asset blobs
│   └── types.ts     # TypeScript interfaces and state models
└── routes/
    ├── +layout.svelte   # Workbench shell and theme provider
    └── +page.svelte     # Main workbench workspace
```

## Storage and state

All state persists locally in the browser:

* `manualcode` (IndexedDB): Stores project files, revisions, timestamps, and binary asset blobs.
* `mc-open-tabs` (localStorage): Tracks active and open editor tabs.
* `mc-panes` (localStorage): Saves custom pane widths and console panel heights.
* `mc-folders-collapsed` (localStorage): Remembers collapsed state in the file tree.
* `mc-theme` (localStorage): Preserves dark or light theme preference.
