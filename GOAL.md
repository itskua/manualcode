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

## 📍 WHERE TO RESUME (last updated: 2026-09-07)

**Next action:** browser smoke-test the post-security work on the dev server
(`bun run dev --port 5173`): asset preview modal (image/PDF-canvas/Excel/text),
text-upload auto-insert, PDF pager/zoom, spreadsheet tabs — then confirm the
Coolify deploy went green and cut over Cloudflare (grey → orange + Full Strict).

Quick resume commands:
```bash
cd /var/home/kowa/Documents/Website/manualcode
nohup bun run dev --port 5173 > /tmp/mc-dev.log 2>&1 &   # if dev server isn't running
tail -f /tmp/mc-dev.log                   # server logs land here
bunx svelte-check --tsconfig ./tsconfig.json   # check WITHOUT sync (sync reloads open tabs)
bun scripts/verify-security-fixes.ts      # F1–F10 + asset-viewer regression suite
```

No database, no containers, no env setup. (The old `mc-postgres` container is an
orphaned dev leftover — safe to `podman rm -f mc-postgres`.)

---

## What shipped (all verified — see matrix)

**Workbench shell** (`src/routes/+page.svelte`, `HeaderBar`, `Splitter`, `CommandPalette`)
- Universal device compatibility: phone (320px–430px), tablet (768px–1024px), desktop (1280px+).
- 4 resizable desktop panes with collapsible sidebar toggle / 4-tab mobile layout (`01 Files`, `02 Editor`, `03 Preview`, `04 Console`).
- Header: project name → yellow Save box → bordered Download box → ? guide
  (search box and header theme toggle removed; palette via Ctrl/⌘+K, theme via
  file-tree footer).
- Light-mode frame: every border is pure black @ 60% (`app.css` override + splitters
  as the single 1px dividers — no doubled lines); dark mode untouched.
- Theme toggle lives in the header (mobile and desktop) and file-tree footer.
- Touch-action and safe-area insets (`100dvh`, `viewport-fit=cover`, `touch-action: none` on splitters).

**Editor** (`src/lib/editor/*`)
- CodeMirror 6, ink/paper themes, autocomplete, folding, search/replace, line numbers.
- Native-style open tabs: click-to-open, ✕/middle-click close, open-order,
  session restore (`mc-open-tabs`), empty state. Deleting a file closes its tab.
- Markdown files get a Write/Preview toggle (editor stays mounted, undo kept).

**File tree** (`src/lib/files/FileTree.svelte`, `AssetPreview.svelte`, `asset-view.ts`)
- Boxed icon buttons (new file / new folder / upload); grouped collapsible tree
  for files AND assets (SvelteSet collapse state in `mc-folders-collapsed`);
  empty folders materialize as hidden `<dir>/.keep`; drag-drop moves (= renames,
  emptied folders auto-pruned); always-visible boxed rename/delete buttons.
- Folders rename in place (✎ moves every nested file + asset with up-front
  collision validation — no partial renames); whole-folder delete confirms once.
- Deletes ask first (`DeleteConfirm.svelte`): one popup per action (whole folder
  confirmed once, with file count) + "Don't ask again" persisted to
  `mc-skip-delete-confirm`; palette command toggles it back on.
- Upload routing: text/code uploads (MIME + extension + null-byte sniff, ≤512 KB)
  auto-insert as editable project files and open in the editor; images, PDFs,
  media, spreadsheets, office docs stay as assets.
- Clicking an asset opens a preview dialog (`AssetPreview.svelte`): images /
  video / audio play inline (object URLs); text shows capped source + "Open in
  editor"; PDFs render to canvas via vendored PDF.js (`PdfViewer.svelte`,
  pager + zoom, lazy chunk + same-origin worker); spreadsheets render as capped
  tables with sheet tabs via vendored SheetJS in a one-shot parse worker
  (`ExcelViewer.svelte`, `excel-worker.ts`); slides/documents (ppt/doc, no safe
  client renderer exists) get an info card. Every type offers Download + Delete.
- Path hardening (F7): `normalizePath` rejects `..`/`.`, empty, absolute,
  drive-letter, control-char, overlong segments (+ `%2e` decode round);
  `sanitizeZipEntry` drops escaping entries on export (legacy-data layer).

**Preview** (`src/lib/preview/*`)
- Sandboxed iframe (`allow-scripts` only, never `allow-same-origin`), console
  bridge first in `<head>` with rate limiting (100/s, burst 200, 200 KB/s,
  rAF-batched, drop accounting), 3 s / 4.5 s watchdog + stuck banner +
  kill-switch refresh, viewport presets, Export-download (blob New-tab removed,
  F2 — blob docs inherit app origin).
- Pug (F1): app thread runs only `compileClient` (parse, no user-code exec);
  `template({})` executes inside the sandboxed doc via `buildPugDoc`.
  `build-doc.ts`: entry pick (index.html → *.html → *.pug → *.md → shell);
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
  official github-markdown-css per theme, code-span sheltering so
  `$HOME`/`:smile:` stay literal. App-path DOMPurify hardened (F6): `style`,
  `form`, active/embedding tags stripped; external `<img>` beacons stripped;
  inputs limited to disabled checkboxes; external links forced
  `target=_blank rel=noopener`. Sandbox `compileMd` intentionally unsanitized.

**SQL workbench** (`src/lib/sql/*`, F3/F5)
- sql.js 1.12.0 vendored same-origin (`static/sql-wasm.{js,wasm}` — zero
  privileged CDN scripts). Execution in a Web Worker (`worker.ts`) with 15 s
  timeout + terminate/restart + cancel; 2000 rows/result-set cap, 200/page UI
  pagination (`SqlResults.svelte`). Bun path (`bun:sqlite`) kept for tests.
- SQLite dialect (not MySQL — different parser; MySQL server can't run in a
  tab and IndexedDB can't host it). In-memory only: reload/reset wipes tables.
  Run lives in the editor tab bar (+ Ctrl/⌘+Enter); results pane keeps Reset/Clear.

**Storage & export** (`src/lib/idb.ts`, `local-project.ts`, `download.ts`)
- IndexedDB autosave (500 ms) + explicit Save; budgets enforced (F8): 15 MB /
  asset, 100 assets, 100 MB asset total, quota-error guidance with rollback.
  Preview inline budgets (8 MB/asset, 48 MB total) + LRU data-URL cache.
- Download: whole project (files+assets, folders preserved) as dependency-free
  stored `.zip` (hand-rolled CRC32, verified byte-identical round-trip).

**Security headers** (`src/hooks.server.ts`, F9/F10)
- CSP (incl. `wasm-unsafe-eval` for the SQL worker, no `https:` img-src as F6
  second layer, `frame-ancestors 'self'`), nosniff, `no-referrer`, COOP,
  HSTS, `SAMEORIGIN`. Theme cookie `Secure`-on-HTTPS (JS-managed, no HttpOnly).
- Full audit in `AUDIT.md`, remediation + regression suite in
  `IMPLEMENT-AUDIT.md` / `scripts/verify-security-fixes.ts` (F1–F10 all PASS).

**Deployability** (Coolify, in progress 2026-09-06)
- Private repo `ShinkaiPH2/manualcode`, GitHub-App source, branch `main`,
  Railpack build pack, port 3000, no env vars / DB / volumes.
- `"start": "node ./build/index.js"` in `package.json` (`36fda25`, verified
  locally serving 200) — Railpack detected *no start command* before this and
  the container exit-looped (Traefik had no backend → Cloudflare 526).
- Dockerfile was written, verified (`podman build` + run → 200), then removed
  per user call — Nixpacks/Railpack auto-detect instead; recreate if it flakes.
- Cutover sequence: grey-cloud DNS → force rebuild → container Up 7+ s →
  `curl -H "Host: editor.itskua.com"` → 200 → orange cloud + Full (Strict).
  Coolify env `HOST=0.0.0.0` recommended.

**Knowledge graph** (graphify, added 2026-09-07)
- `graphify-out/` holds `graph.json`, `graph.html`, `GRAPH_REPORT.md` (476 nodes,
  730 edges, 38 communities). Git-ignored (`graphify-out/`); rebuild locally.
- `.graphifyignore` excludes vendored `static/sql-wasm.js` (+ `*.wasm`),
  `bun.lock`, `.vscode/` — the minified bundle contributed ~104 noise symbols
  (`a()`/`c()`/`e()` topped the god-node list) plus every graph integrity
  warning; pruning cleared both. `node_modules/` was already covered via
  `.gitignore` (graphify respects it).
- Refresh: `/graphify update` (incremental, no LLM for code-only changes);
  full rebuild `/graphify` trips the shrink-guard after pruning, so pass
  `--force` only when the reduction is verified legitimate. Query without
  rebuilding: `graphify query "<question>"`.

## Verification matrix (all passing at last check)

- `bunx svelte-check`: **0 errors**, 2 warnings (FileTree tabindex, `data` state hint).
- `bun run build`: passes (incl. sql + excel worker chunks, vendored wasm). `/` SSR: 200.
- `bun scripts/verify-security-fixes.ts`: **ALL PASS** (F1–F10 + asset/PDF/Excel guards).
- `bun audit`: 1 pre-existing low (`cookie@0.6.0`, unexploitable here) + 2 HIGH in
  `xlsx@0.18.5` (proto-pollution GHSA-4r6h-8v6p-xvw6, ReDoS GHSA-5pgg-2g8v-p4x9) —
  registry mirror carries nothing newer, so both are **contained, not just
  recorded**: SheetJS parses only in a one-shot terminable worker (15 s
  timeout), pollution dies with the worker, cells cross as inert strings.
  `pdfjs-dist@6.3.289` is audit-clean.
- Headless harnesses (~60 cases, `/tmp/test-*.ts`): build-doc auto-attach (7),
  modules/importmap (8), TSX/bare guards (6), charset (3), sucrase transform (6),
  TS-in-JS safety incl. byte-identical passthrough (5), preprocessors (10),
  markdown sanitize/render (3), GFM pipeline incl. alerts/math/tasks (9),
  code-sheltering (3), zip round-trip via python zipfile.
- Browser-verified (earlier sessions): preview rebuild, console bridge + line
  numbers, watchdog, palette, theme, IndexedDB round-trips, asset data-URLs.
- NOT yet browser-verified: grouped tree, drag-drop, tabs, download button,
  markdown toggle, TSX/preprocessor previews (code-reviewed + harness-verified),
  asset preview modal (PDF canvas, Excel tables, office cards), text-upload
  auto-insert, SQL worker timeout/pagination, console flood throttle.

## What needs doing (in suggested order)

1. **Interactive browser pass** — exercise tree/tabs/download/markdown/TSX plus
   the new asset modal, auto-insert uploads, PDF pager/zoom, spreadsheet tabs,
   and a 5M-row CTE timeout in a real tab; confirm no console errors.
2. **Confirm production deploy** — container green, Cloudflare cutover done,
   smoke-test `editor.itskua.com` (see resume block).
2. **KaTeX fonts** — `katex.min.css` is inlined via `?raw`, so its relative
   `url(fonts/…)` 404s and math falls back to system serif. Fix: vendor fonts to
   `static/` + rewrite URLs. (Offered, awaiting go-ahead.)
3. **Cross-file style imports** — `@import`/`@use` (scss/less) and pug
   `include`/`extends` currently error (single-file scope). Needs custom
   importer/file-manager wiring per compiler.
4. **Pug editor highlighting** — plaintext today (no lightweight CodeMirror mode).
5. **Interactive browser pass** — exercise the newer tree/tabs/download/markdown/
   TSX flows in a real tab; confirm no console errors.
6. **Declined (documented):** Babel/CoffeeScript/LiveScript, Haml/Slim/Stylus/
   PostCSS-as-language, S3/Valkey, auth/server/social, MySQL-in-browser (a MySQL
   server cannot run in a tab; IndexedDB is an object store, not a SQL backend —
   discussed 2026-09-07). (Deployment is ACTIVE — see Deployability above, not
   declined.)
7. **Offered, awaiting go-ahead:** persist the SQLite DB bytes into IndexedDB so
   tables survive reloads (discussed 2026-09-07); PGlite (Postgres/WASM) if a
   server-class dialect is ever wanted — still not MySQL syntax.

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
- **Railpack needs a `start` script:** no `start` in package.json → image with no
  start command → container exit-loops → Traefik has no backend → Cloudflare 526.
  Fix was `"start": "node ./build/index.js"` (adapter output, prefer node over
  bun). Prefer the Coolify UI Start Command field over hand-editing its DB.
- **Blocked-frame debugging needs the live headers:** PDF iframe failures looked
  identical for three different causes (sandbox fetch rules, CSP `frame-src`,
  viewer refusal). Fix: `curl -sI` the actual serving instance first — a stale
  dev server / undeployed build mimics every framing bug. Lesson: verify which
  code serves the browser before changing any.
- **Template literals + user content:** a `` ` `` inside an in-literal comment
  terminated the literal (TS2322 boolean/string). Never interpolate raw user
  content into a template literal — use placeholder-replace with a function.
