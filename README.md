# ManualCode

Fast, minimal, local-only coding playground. Svelte 5 + SvelteKit + CodeMirror 6 + Bun. No accounts, no backend, no database — everything lives in your browser (IndexedDB).

## Run it

Requires [Bun](https://bun.sh).

```sh
bun install
bun run dev        # http://localhost:5173
bun run build      # production build (adapter-node)
bun run preview    # preview the production build
bunx svelte-check --tsconfig ./tsconfig.json   # typecheck (no svelte-kit sync: sync reloads open dev tabs)
```

## What it does

- **Editor** — CodeMirror 6 with syntax highlighting, autocomplete, folding, search/replace, dark/light themes. Native-style tabs: click-to-open, close, middle-click close, session restore.
- **Preview** — sandboxed iframe (`allow-scripts` only) with a console bridge, hang watchdog, desktop/tablet/mobile presets, open-in-new-tab.
- **Files** — grouped folder tree with drag-drop moves, new file/folder, asset uploads (images, fonts). Referenced assets inline as data URLs.
- **Languages** — paste-and-run TypeScript/TSX/JSX (sucrase, lazy), Markdown/SCSS/Less/Pug (lazy compilers), full GFM markdown rendering with alerts, footnotes, math, and syntax highlighting.
- **Save / Download** — autosaves to IndexedDB; explicit Save; one-click `.zip` export of the whole project.
- **Console + command palette** (`Ctrl/Cmd+K`) — preview logs, errors with line numbers, run/save/navigate commands.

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

Browser storage keys: `mc-theme`, `mc-panes`, `mc-folders-collapsed`, `mc-open-tabs` (localStorage) + the `manualcode` IndexedDB database. See `GOAL.md` for build progress and `src/lib/preview/*` headers for pipeline rules (auto-attach, module detection, sanitization).
