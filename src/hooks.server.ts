import type { Handle } from '@sveltejs/kit';

/**
 * Security headers (F9).
 *
 * Conservative by design: ManualCode intentionally executes untrusted code,
 * but ONLY inside the sandboxed opaque-origin preview iframe
 * (`sandbox="allow-scripts"`, no `allow-same-origin`). That iframe's content
 * is not governed by this document's `script-src` — the policy below protects
 * the PRIVILEGED app document (workbench, MarkdownView `{@html}`, IndexedDB).
 *
 * CSP notes (verified against the architecture):
 * - `script-src 'unsafe-inline'` is required by SvelteKit hydration +
 *   CodeMirror; there is no nonce plumbing for a manual header. XSS defense
 *   in the app document rests on Svelte escaping + tightened DOMPurify (F6),
 *   not on script-src purity.
 * - `'wasm-unsafe-eval'` allows sql.js WebAssembly instantiation (F5 worker).
 * - `img-src` deliberately omits `https:` — external markdown images are
 *   stripped by DOMPurify (F6); this header is the second layer.
 * - `frame-src 'self'` + `frame-ancestors 'self'`: preview uses `srcdoc`
 *   (allowed), the app cannot be iframed by others (clickjacking).
 * - `srcdoc` iframes inherit the parent document's CSP list in Chromium/Firefox.
 *   Allowing `https://esm.sh`, `https://cdn.jsdelivr.net`, and `https://unpkg.com`
 *   in `script-src` and `connect-src` lets sandboxed preview projects load npm
 *   packages (`package.json` import maps, Three.js, Svelte 5, Pyodide, Fengari)
 *   while the app itself never loads external scripts.
 */
export const handle: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);

	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'no-referrer');
	response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
	response.headers.set('X-Frame-Options', 'SAMEORIGIN');

	// HSTS is ignored by browsers on plain HTTP (incl. localhost dev) and
	// enforced on HTTPS. Set unconditionally: behind a TLS-terminating proxy
	// (Coolify/Traefik/Cloudflare) the Node server may itself see `http:`,
	// so gating on `event.url.protocol` would silently disable HSTS in prod.
	response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

	response.headers.set(
		'Content-Security-Policy',
		[
			"default-src 'self'",
			"script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: data: https://esm.sh https://cdn.jsdelivr.net https://unpkg.com",
			"style-src 'self' 'unsafe-inline'",
			"img-src 'self' data: blob:",
			"media-src 'self' data: blob:",
			"font-src 'self' data: blob:",
			"worker-src 'self' blob:",
			"child-src 'self'",
			// No blob:/data: frames: nothing in the app frames them (PDFs open
			// top-level via forced-type blob navigation, never framed).
			// object-src stays 'none' so <object>/<embed> cannot execute.
			"frame-src 'self'",
			"frame-ancestors 'self'",
			"connect-src 'self' blob: data: https://esm.sh https://cdn.jsdelivr.net https://unpkg.com",
			"object-src 'none'",
			"base-uri 'self'",
			"form-action 'self'"
		].join('; ')
	);

	return response;
};
