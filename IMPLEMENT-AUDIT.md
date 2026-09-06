# Remediation Report — ManualCode (`AUDIT.md` findings F1–F10)

**Date (UTC):** 2026-09-06
**Source of truth:** `AUDIT.md` (2026-09-06). No generic re-audit was performed first; every change below maps to a numbered finding.
**Constraints honored:** local-first architecture kept; sandbox model never weakened (`sandbox="allow-scripts"`, no `allow-same-origin` added anywhere); no warnings-instead-of-fixes; no new third-party dependencies; no auth/backend invented; no secrets added.

---

## Remediation Summary

| Finding | Severity | Status | Fix |
| ------- | -------- | ------ | --- |
| F1 | HIGH | Fixed | Pug `compile()(locals)` removed from app thread; `compileClient` (parse-only) in app + `template({})` executes only in sandboxed iframe via `buildPugDoc` |
| F2 | HIGH | Fixed | Blob-URL "New tab" removed; replaced with sandboxed download-export (bridge stripped, `file://` has no app-origin storage) |
| F3 | MEDIUM | Fixed | sql.js vendored same-origin (`static/sql-wasm.{js,wasm}`, pinned 1.12.0); zero runtime CDN in privileged path; sandbox CDN (Pyodide/Fengari/esm.sh) pinned + documented as opaque-origin-only |
| F4 | MEDIUM | Fixed | Console bridge token-bucket (100/s, burst 200, 200 KB/s) + rAF batching + dropped-message accounting |
| F5 | MEDIUM | Fixed | SQLite moved to Web Worker (`src/lib/sql/worker.ts`) with 15 s timeout, terminate/restart, cancel; worker row caps (2000/set) + UI pagination (200/page) |
| F6 | MEDIUM | Fixed | App-path DOMPurify deny-list: `style`/`form`/active tags stripped, external `<img>` beacons stripped, inputs restricted to disabled checkboxes, external links forced `target=_blank rel=noopener`; sandbox `compileMd` unchanged |
| F7 | LOW | Fixed | `normalizePath` rejects `..`/`.`/empty/absolute/drive/control-char/overlong segments (+ single `%2e` decode round); `sanitizeZipEntry` second layer drops escaping entries |
| F8 | LOW | Fixed | Asset budgets (15 MB/file, 100 files, 100 MB total) with rollback on quota failure; preview inline budgets (8 MB/asset, 48 MB total) + LRU data-URL cache (50); quota guidance messages |
| F9 | LOW | Fixed | `src/hooks.server.ts`: CSP, `frame-ancestors 'self'`, nosniff, `no-referrer`, COOP, HSTS, `X-Frame-Options` (verified live via `curl -sI`) |
| F10 | INFO | Fixed | `Secure` added to `mc-theme` cookie on HTTPS only; strict light/dark validation untouched; `HttpOnly` correctly absent |

Per-finding verdicts (evidence in §4): **F1 — PASS, F2 — PASS, F3 — PASS, F4 — PASS, F5 — PASS, F6 — PASS, F7 — PASS, F8 — PASS, F9 — PASS, F10 — PASS.**

---

## 1. Files changed

- `src/lib/preview/preprocess.ts` — F1: `compilePug` (exec) → `compilePugToClient` (`compileClient`, no exec) + `PUG_CLIENT_PREFIX` envelope; svelte-mount JSON `<`-encoding.
- `src/lib/preview/runners.ts` — F1: `PUG_CLIENT_PREFIX`, `buildPugDoc` (sandbox-only execution, placeholder-replace injection to avoid build-time `${}`/backtick hazards), `buildPugErrorDoc`; F3: Pyodide/Fengari pin + sandbox-containment notes; defense: `<`-encoding of JSON-embedded Python/Lua/Svelte sources.
- `src/lib/preview/build-doc.ts` — F1: pug-entry intercept (client → `buildPugDoc`, raw → error doc); F8: preview inline budgets + LRU cache + `skippedPreviewAssets`; defense: `stubScript` `<`/quote escaping.
- `src/lib/preview/transform.ts` — defense: `stubError` `<`-escaping (sandbox-only).
- `src/lib/preview/PreviewPane.svelte` — F2: `openInNewTab` → `downloadPreviewHtml` (Export button); F4: rate-limit + rAF batching.
- `src/lib/sql/engine.ts` — F3: CDN loader deleted; F5: worker client (timeout/cancel/terminate), Bun path preserved (+ row-cap parity, error-outcome parity fix).
- `src/lib/sql/worker.ts` — **new** (F5): classic worker, vendored sql.js, exec/schema/reset handlers, row caps, identifier validation.
- `src/lib/sql/SqlResults.svelte` — F5: pagination (200/page), truncation notices.
- `src/lib/preview/markdown.ts` — F6: app-path `FORBID_TAGS`/`FORBID_ATTR`, checkbox-only inputs, external-img strip, external-link `noopener` (one-time hooks).
- `src/lib/project/local-project.ts` — F7: strict `normalizePath`; F8: budgets, quota messages, addAsset rollback, persist quota handling.
- `src/lib/project/download.ts` — F7: `sanitizeZipEntry` + hostile-entry drop.
- `src/hooks.server.ts` — **new** (F9): all headers + documented CSP.
- `src/routes/+page.svelte` — F8: large-asset preview notice; F10: conditional `Secure`.
- `static/sql-wasm.js`, `static/sql-wasm.wasm` — **new** (F3): vendored sql.js 1.12.0.
- `scripts/verify-security-fixes.ts` — **new**: 80+ regression assertions, exit non-zero on failure.

---

## 2. Security changes made (per finding)

**F1.** App thread never executes Pug user code (verified: `- globalThis.__pwned = true` leaves `__pwned` unset after `preprocessMarkupFiles`; no `compile()(locals)` in `preprocess.ts`). Normal templates still render (`template({})` → `Hello`). Build-time `${}`/backtick injection eliminated via placeholder-replace (regression-tested with `` `oops ${1+1}` `` payload).
**F2.** No `window.open`, no blob navigation; export strips the parent-targeted bridge; live preview stays `sandbox="allow-scripts"` opaque-origin.
**F3.** Privileged path has zero `https://` runtime loads (asserted). `/sql-wasm.js` + `/sql-wasm.wasm` served same-origin (200, correct MIME). Sandbox runtimes stay pinned CDN by explicit decision (15 MB Pyodide vendoring rejected as disproportionate; containment is the control).
**F4.** Flood of `setInterval(console.log(2000 chars),0)` is capped at 100/s + burst 200 + 200 KB/s; excess dropped with a single system notice; delivery per animation frame keeps Refresh usable.
**F5.** 5M-row CTE hangs only the worker; main thread times out at 15 s, terminates, recreates, and reports reset (no permanent freeze; Reset/Cancel works mid-run). DOM never mounts more than 200 rows/page (worker pre-truncates at 2000).
**F6.** `<img src=https://attacker>` → no beacon; `position:fixed` overlay → stripped (no `style=` survives); `<form>` harvest → stripped; `onerror`/`javascript:` → stripped (as before). Task checkboxes, headings, tables, links, KaTeX preserved (asserted).
**F7.** `../evil.js`, `a/../../b.js`, `..\evil.js`, `%2e%2e`, absolute, drive-letter, `.`, empty segments → `''` (rejected with UI warning); `sanitizeZipEntry` drops escaping entries from exports (legacy stored paths covered).
**F8.** 16 MB upload rejected with message and zero in-memory staging; quota failures roll back and explain (remove assets, zip first).
**F9.** Live headers verified: CSP (incl. `wasm-unsafe-eval` for the SQL worker, `img-src` without `https:` as F6 second layer, `frame-ancestors 'self'`), COOP, nosniff, `no-referrer`, HSTS, `SAMEORIGIN`. `/` → 200.
**F10.** `…; Secure` iff `location.protocol === 'https:'`; server allowlist unchanged.

---

## 3. Tests executed

- `bunx svelte-check --tsconfig ./tsconfig.json` → **0 errors**, 2 warnings (both pre-existing: FileTree tabindex, `data` state hint).
- `bunx tsc --noEmit -p tsconfig.json` → clean.
- `bun run build` → pass; worker emitted (`workers/worker-*.js`); live smoke (`node ./build/index.js` + curl) → 200 + all headers + vendored assets 200.
- `bun audit` → only pre-existing low `cookie@0.6.0` (GHSA-pxg6-pf52-xh8x; unexploitable here — no server cookie serialization).
- `bun scripts/verify-security-fixes.ts` → **ALL SECURITY TESTS PASSED** (F1–F10, incl. live jsdom DOMPurify vectors, live Bun SQLite CRUD/schema/reset, live Pug no-exec proof).
- Existing suites: `verify-sql-dedicated-editor.ts` PASS, `verify-multi-language-preview.ts` (10/10) PASS, `verify-language-icons.ts` (52/52) PASS, `verify-about-modal.ts` PASS.

---

## 4. Test results (per finding)

```text
F1 — PASS  (no-exec proof: __pwned unset; client-prefix emitted; sandbox doc renders Hello; tricky backtick/${} verbatim; no compile()(locals) in app thread)
F2 — PASS  (no window.open/openInNewTab; anchor-download export; sandbox attr intact; no allow-same-origin)
F3 — PASS  (no cdnjs/jsdelivr/https in engine; vendored files exist + served; worker uses same-origin paths)
F4 — PASS  (policy + burst + byte cap + accounting + drop notice + rAF all present)
F5 — PASS  (worker + timeout + terminate + cancel + row caps + pagination; live CRUD/schema/reset pass)
F6 — PASS  (beacon/overlay/form/XSS stripped; tasks/headings/links/tables/KaTeX kept; sandbox compileMd intact)
F7 — PASS  (10 hostile paths rejected; nesting/.keep/dotfiles kept; zip sanitizer drops escapes, keeps good)
F8 — PASS  (caps defined; preview LRU present; 16 MB upload rejected with no staging)
F9 — PASS  (CSP/frame-ancestors/nosniff/referrer/HSTS/COOP present; WASM allowed)
F10 — PASS (Secure conditional; no HttpOnly; server validation kept)
```

---

## 5. Remaining risks (honest, not blocking)

1. **No browser runtime test possible in this environment.** Worker classic/importScripts, sandbox Pug render, CSP `frame-src 'self'` vs `srcdoc`, and flood/Cancel UX need a real-tab smoke test post-deploy (see §7).
2. **Pug `include`/`extends`** resolve against nothing (pre-existing documented limit) — now surfaces as a console error + sandbox error doc. No traversal (no FS in browser bundle), but confirm in browser.
3. **Markdown KaTeX inline `style=`** is now stripped — math renders via classes (asserted) but tall/stretchy constructs may space imperfectly. Cosmetic; revisit with ancestor-scoped style allowlist if reported.
4. **MarkdownView has no render debounce** (pre-existing) — fast typing queues full renders; the `live` guard drops stale output, but sustained paste-storms cost CPU. No amplification (unlike F4 flood); consider 150 ms debounce later.
5. **Timeout resets the SQL DB** by design (hung worker cannot be salvaged). Documented in the error text; acceptable for an in-memory scratchpad, but users should export important `.sql` (already autosaved as files).
6. **`script-src 'unsafe-inline'`** remains (SvelteKit/CodeMirror requirement) — app-document XSS defense rests on Svelte escaping + F6 DOMPurify + `img-src` second layer, not on script-src purity. No new `{@html}` was added (single instance verified).

---

## 6. Newly discovered issues (second-pass review — all fixed)

1. **Pug runner never rendered (mine, fixed).** First `buildPugDoc` draft wrapped client code in `JSON.stringify` inside `new Function`, making the template an inert string (`template` always undefined). Rewrote to placeholder-replace injection; regression test now proves the doc carries runnable `function template(` and renders.
2. **Build-time interpolation hazard (mine, fixed).** Inlining client code via `${safeClient}` would evaluate user backticks/`${}` in the app thread. Switched to `shell.replace(marker, () => safeClient)` (only `</script` escaped); covered by `` `oops ${1+1}` `` test.
3. **SQL malformed-query regression (mine, fixed).** Refactoring the Bun path into `executeBun` turned caught throws into uncaught rejections (`SELECT NON_EXISTENT FROM;` crashed instead of returning an error outcome). Fixed with `return await`; existing `verify-sql-dedicated-editor.ts` caught it and now passes.
4. **Module-worker `importScripts` (mine, fixed).** Worker was declared `{type:'module'}` but runtime-loads UMD via `importScripts` (classic-only). Changed to `{type:'classic'}`.
5. **Template-literal backtick typo (mine, fixed).** A `` `<` `` in a code comment inside a template literal terminated the literal (TS2322 boolean/string). Removed backticks from in-literal comments.
6. **HSTS gating (mine, fixed).** `event.url.protocol` gating would silently disable HSTS behind TLS-terminating proxies; set unconditionally (browsers ignore HSTS on HTTP).

No new vulnerabilities in the shipped code were found beyond these self-caught implementation bugs. Post-fix sweep verified: one `{@html}` (hardened), zero `window.open`, zero privileged CDN loads, zero `allow-same-origin`, Svelte-blob imports confined to sandbox, zip/download blobs download-only.

---

## 7. Recommended next steps

1. **Browser smoke test (staging, before prod):** Pug `__pwned` + `fetch`/`indexedDB` canary (must not touch app origin); New-tab button gone (Export downloads `manualcode-preview.html`, opens via `file://` with no storage); 5M-row CTE → 15 s timeout + Reset works; console flood → drop notice + Refresh responsive; external-img markdown → no network request (devtools); overlay markdown → no overlay; confirm preview/srcdoc renders under the new CSP.
2. **Deploy:** `bun run build` artifact already validated locally (200 + headers). Re-verify headers at the public URL (Coolify/Cloudflare must preserve them; enable orange cloud + Full Strict per `GOAL.md`).
3. **Dependabot:** track `cookie@0.6.0` low (GHSA-pxg6-pf52-xh8x); harmless here but upgrade with SvelteKit.
4. **Later hardening (optional):** MarkdownView render debounce; ancestor-scoped KaTeX style allowlist; SRI for sandbox CDN scripts; `report-uri`/`report-to` for CSP telemetry.
