# ManualCode

ManualCode is a local-first web IDE and multi-language sandbox that runs in the browser at [editor.itskua.com](https://editor.itskua.com). It pairs Svelte 5, SvelteKit 2, CodeMirror 6, and an isolated sandbox iframe so you can write, preview, and test multi-file projects with no backend server, accounts, or cloud database.

![ManualCode workbench](static/screenshot.png)

## Quick start

ManualCode runs on [Bun](https://bun.sh) and builds as a static site with `@sveltejs/adapter-static`.

```sh
bun install
bun run dev
bun run build
bun run preview
bunx svelte-check --tsconfig ./tsconfig.json
```

> [!TIP]
> Run type checks directly with `bunx svelte-check --tsconfig ./tsconfig.json`. The `bun run check` script runs `svelte-kit sync` first, which regenerates internal files and reloads active Vite tabs.

## Capabilities

- **Code editor.** CodeMirror 6 supports 78 languages with syntax highlighting, bracket matching, autocomplete, code folding, and regex search. Tabs persist across reloads.
- **Starter templates and workspaces.** Switch between multiple local projects or start from 39 built-in templates across web, framework, data, systems, scripting, and DevOps categories.
- **Sandboxed preview.** HTML, CSS, JavaScript, TypeScript, TSX, SCSS, Less, Pug, and Markdown run inside an isolated iframe with a rate-limited console bridge, hang watchdog, and desktop, tablet, and mobile viewport presets.
- **In-browser SQL workbench.** SQLite runs inside a Web Worker using vendored `sql.js` WebAssembly with a 15-second execution timeout and paginated result tables.
- **GitHub Flavored Markdown.** Markdown files switch between editor and preview modes with syntax-highlighted code blocks, task lists, KaTeX math, footnotes, and GitHub alert callouts.
- **File tree and local assets.** Manage nested folders with drag-and-drop moves, zip import and export, and inline previews for images, video, audio, PDFs, and spreadsheets.
- **Local storage.** Projects and uploaded assets save automatically to IndexedDB, with manual saves via `Ctrl+S` or `Cmd+S` and quick navigation via `Ctrl+K` or `Cmd+K`.

## Project structure

```text
src/
├── lib/
│   ├── console/     # Console panel and log stream
│   ├── editor/      # CodeMirror setup, themes, diagnostics, and formatting
│   ├── files/       # File tree, asset preview, PDF viewer, and Excel viewer
│   ├── icons/       # Language and file icons
│   ├── languages/   # 78-language registry and lazy mode loaders
│   ├── layout/      # Header bar, splitters, toasts, and user guide modal
│   ├── palette/     # Command palette and project search
│   ├── preview/     # Sandbox iframe compiler, preprocessors, and Markdown renderer
│   ├── project/     # Local workspace store, 39 templates, zip import and export
│   ├── sql/         # Vendored sql.js Web Worker engine and result viewer
│   ├── workbench/   # Editor session, tabs, layout, and command state
│   ├── idb.ts       # IndexedDB storage layer for projects and asset blobs
│   └── types.ts     # TypeScript interfaces and state models
└── routes/
    ├── +layout.svelte   # Workbench shell and theme provider
    └── +page.svelte     # Main workbench workspace
```

## Storage keys

All state persists locally in the browser:

- `manualcode` in IndexedDB stores project files, revisions, timestamps, and binary asset blobs.
- `mc-open-tabs` in `localStorage` tracks open editor tabs.
- `mc-panes` in `localStorage` stores pane widths and console height.
- `mc-folders-collapsed` in `localStorage` stores collapsed folders in the file tree.
- `mc-theme` in `localStorage` stores the dark or light theme setting.
