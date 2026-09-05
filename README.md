# ManualCode

![version](https://img.shields.io/badge/version-0.0.1-amber)
![bun](https://img.shields.io/badge/runtime-Bun-black)
![svelte](https://img.shields.io/badge/Svelte-5-orange)
![sveltekit](https://img.shields.io/badge/SvelteKit-2-orange)

A coding playground that runs entirely in your browser. Svelte 5, SvelteKit, CodeMirror 6, Bun. No accounts. No backend. No database. Projects and asset blobs sit in IndexedDB.

## Contents

- [Run it](#run-it)
- [What it does](#what-it-does)
- [Project layout](#project-layout)

## Run it

You need [Bun](https://bun.sh).

```sh
bun install
bun run dev        # http://localhost:5173
bun run build      # production build (adapter-node)
bun run preview    # preview the production build
bunx svelte-check --tsconfig ./tsconfig.json
```

> [!TIP]
> Run the typecheck directly as above, not via `bun run check`. The `check` script runs `svelte-kit sync` first, which rewrites generated files and triggers a full Vite reload in any open dev tab.

## What it does

**Editor.** CodeMirror 6 with highlighting, autocomplete, folding, and search/replace. Tabs open on click, close individually, and restore after reload.

**Preview.** Your page runs in a sandboxed iframe with a console bridge, hang watchdog, and desktop/tablet/mobile sizes.

**Files.** Folder tree with drag-drop moves, file and folder creation, and asset uploads. Referenced assets inline as data URLs so the sandbox can reach them.

**Languages.** Paste TypeScript, TSX, Markdown, SCSS, Less, or Pug and it runs. Markdown renders GitHub-style with alerts, footnotes, math, and highlighting.

**Save and export.** Autosave plus explicit Save go to IndexedDB. Download exports the project as a `.zip`.

**Console and palette.** Preview logs and errors land here with line numbers. `Ctrl/Cmd+K` runs commands and jumps to files.

## Project layout

```
src/lib/editor/    CodeMirror setup, themes, language modes
src/lib/preview/   sandbox doc builder, bridge, TS/preprocessors, markdown, panes
src/lib/files/     file tree (+ drag-drop, folders, assets)
src/lib/console/   console panel
src/lib/layout/    header, splitters
src/lib/palette/   command palette
src/lib/project/   local project model, templates, .zip export
src/lib/idb.ts     IndexedDB wrapper (projects + asset blobs)
src/routes/        workbench page (+page.svelte), theme-only layout load
```

Browser storage uses `mc-theme`, `mc-panes`, `mc-folders-collapsed`, and `mc-open-tabs` in localStorage, plus the `manualcode` IndexedDB database. `GOAL.md` tracks build progress. Pipeline rules (auto-attach, module detection, sanitization) live in comments at the top of `src/lib/preview/*`.
