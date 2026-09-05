# ManualCode — Build Progress

Fast, minimal, developer-focused coding playground (Svelte 5 + SvelteKit + CodeMirror 6, runs on Bun).
This file tracks what is done, what is verified, and what remains. **Read this first when resuming.**

> **DIRECTION (2026-09-05): local-only.** Accounts, server persistence,
> publishing, and social were cut. No backend: no Postgres, no API, no
> sessions. Everything is stored in the browser (IndexedDB via `src/lib/idb.ts`).
> The retired server code (Hono API, Drizzle schema/migrations, auth, cloud sync)
> was deleted; `bun run build` passes with zero backend deps. Publish as a plain
> Node app — no env vars, no database, nothing to provision.

---

## 📍 WHERE TO RESUME (last updated: 2026-09-06)

**Next action:** pick from "What needs doing" below — recommended order: KaTeX
fonts → mobile theme toggle → cross-file SCSS imports. Or run the interactive
browser pass (still open for the newer tree/tabs/download work).

Quick resume commands:
```bash
cd /var/home/kowa/Documents/Website/manualcode
nohup bun run dev --port 5173 > /tmp/mc-dev.log 2>&1 &   # if dev server isn't running
tail -f /tmp/mc-dev.log                   # server logs land here
bunx svelte-check --tsconfig ./tsconfig.json   # check WITHOUT sync (sync reloads open tabs)
```

No database, no containers, no env setup. (The old `mc-postgres` container is an
orphaned dev leftover — safe to `podman rm -f mc-postgres`.)

---

## What shipped (all verified — see matrix)

**Workbench shell** (`src/routes/+page.svelte`, `HeaderBar`, `Splitter`, `CommandPalette`)
- 4 resizable desktop panes (sizes in `mc-panes`) / tabbed mobile layout.
- Header: search box (palette trigger) → yellow Save box → bordered Download box.
- Light-mode frame: every border is pure black @ 60% (`app.css` override + splitters
  as the single 1px dividers — no doubled lines); dark mode untouched.
- Theme toggle lives in the file-tree footer (desktop); palette covers mobile.

**Editor** (`src/lib/editor/*`)
- CodeMirror 6, ink/paper themes, autocomplete, folding, search/replace, line numbers.
- Native-style open tabs: click-to-open, ✕/middle-click close, open-order,
  session restore (`mc-open-tabs`), empty state. Deleting a file closes its tab.
- Markdown files get a Write/Preview toggle (editor stays mounted, undo kept).

**File tree** (`src/lib/files/FileTree.svelte`)
- Boxed icon buttons (new file / new folder / upload); grouped collapsible tree
  for files AND assets (SvelteSet collapse state in `mc-folders-collapsed`);
  empty folders materialize as hidden `<dir>/.keep`; drag-drop moves (= renames,
  emptied folders auto-pruned); hover-delete per file/asset/folder.

**Preview** (`src/lib/preview/*`)
- Sandboxed iframe (`allow-scripts` only), console bridge first in `<head>`,
  3 s / 4.5 s watchdog + stuck banner + kill-switch refresh, presets, new tab.
- `build-doc.ts`: entry pick (index.html → *.html → *.pug → *.md → shell);
  manual link/script inlining (assets → data: URLs); CodePen-style auto-attach
  (`style.css`, `script.js`… by basename); ESM detection → `type="module"`;
  importmap hoisting; `<meta charset>` + utf-8 blob (fixes mojibake);
  TSX/odd-content guidance stubs (TS detection, bare-specifier check, css-in-script guard).
- `transform.ts` (sucrase, lazy chunk): `.ts/.tsx/.jsx/.mts/.cts` compile in place
  (classic JSX runtime); gated `.js` support (interface/as/annotation signals only —
  `a < B > c` comparisons can never trigger); failures become console stubs.
- `preprocess.ts` (one lazy chunk each): Markdown, SCSS+Sass, Less, Pug.
  Single-file scope (cross-file imports error visibly). `.scss/.less` work
  everywhere `.css` does; failures keep content + report to console.
- `markdown.ts` + `MarkdownView.svelte`: full GFM — list restoration over Tailwind
  preflight, zero-dep footnotes, 5 alert callouts w/ octicons, Lezer→PrettyLights
  highlighting (20+ langs + diff), KaTeX math, emoji, kbd/mark/sub/sup/details,
  DOMPurify (svg+mathml profiles), official github-markdown-css per theme,
  code-span sheltering so `$HOME`/`:smile:` stay literal.

**Storage & export** (`src/lib/idb.ts`, `local-project.ts`, `download.ts`)
- IndexedDB autosave (500 ms) + explicit Save; no size/count caps.
- Download: whole project (files+assets, folders preserved) as dependency-free
  stored `.zip` (hand-rolled CRC32, verified byte-identical round-trip).

## Verification matrix (all passing at last check)

- `bunx svelte-check`: **0 errors**, 2 warnings (intentional `data.theme` reads).
- `bun run build`: passes. `/` SSR: 200.
- Headless harnesses (~60 cases, `/tmp/test-*.ts`): build-doc auto-attach (7),
  modules/importmap (8), TSX/bare guards (6), charset (3), sucrase transform (6),
  TS-in-JS safety incl. byte-identical passthrough (5), preprocessors (10),
  markdown sanitize/render (3), GFM pipeline incl. alerts/math/tasks (9),
  code-sheltering (3), zip round-trip via python zipfile.
- Browser-verified (earlier sessions): preview rebuild, console bridge + line
  numbers, watchdog, palette, theme, IndexedDB round-trips, asset data-URLs.
- NOT yet browser-verified: grouped tree, drag-drop, tabs, download button,
  markdown toggle, TSX/preprocessor previews (code-reviewed + harness-verified).

## What needs doing (in suggested order)

1. **KaTeX fonts** — `katex.min.css` is inlined via `?raw`, so its relative
   `url(fonts/…)` 404s and math falls back to system serif. Fix: vendor fonts to
   `static/` + rewrite URLs. (Offered, awaiting go-ahead.)
2. **Mobile theme toggle** — sidebar footer is desktop-only; mobile relies on the
   palette command. Add a toggle to the mobile tab bar if wanted.
3. **Cross-file style imports** — `@import`/`@use` (scss/less) and pug
   `include`/`extends` currently error (single-file scope). Needs custom
   importer/file-manager wiring per compiler.
4. **Pug editor highlighting** — plaintext today (no lightweight CodeMirror mode).
5. **Interactive browser pass** — exercise the newer tree/tabs/download/markdown/
   TSX flows in a real tab; confirm no console errors.
6. **Declined (documented):** Babel/CoffeeScript/LiveScript, Haml/Slim/Stylus/
   PostCSS-as-language, S3/Valkey/deployment stages, auth/server/social.

## Retained bug notes (fixed, kept for reference)

- **Preview refresh loop:** srcdoc `$effect` read `status` via `setStatus()` → every
  load re-ran the effect → self-sustaining reload (proven 534 writes vs 7 builds
  in 30 s). Fix: `untrack(() => startWatchdog())` + skip byte-identical writes.
  Lesson: never read UI status inside the effect that drives the iframe.
- **Active line masked single-line selections:** CM6 paints the selection layer
  *behind* lines, so opaque `.cm-activeLine` hid single-line highlights (spec
  reading said otherwise — browser won). Fix: translucent active-line bgs.
- **`$state<Set>` is not reactive:** collapse toggles silently dead. Use
  `SvelteSet` from `svelte/reactivity`.
- **`bun run check` reloads open dev tabs:** `svelte-kit sync` rewrites generated
  files → Vite full reload. Use `bunx svelte-check` while iterating.
- **Interpolated values in Drizzle `check()`** emit illegal `$1` (historical).
- **Theme edits don't hot-apply** to open editors (compartment holds old object):
  toggle theme or reload to see theme.ts changes.
