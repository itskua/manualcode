/**
 * Lazy PDF.js loader (Mozilla pdf.js, vendored via npm — no CDN).
 * Both the library and its worker are fetched on demand, so projects
 * without PDFs never download them. The worker runs same-origin
 * (Vite-emitted asset, covered by worker-src 'self').
 */
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type * as PdfjsLib from 'pdfjs-dist';

let configured = false;

export async function loadPdfLib(): Promise<typeof PdfjsLib> {
	const pdfjs = (await import('pdfjs-dist')) as typeof PdfjsLib;
	if (!configured) {
		pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
		configured = true;
	}
	return pdfjs;
}

/**
 * Opens a PDF from bytes. pdf.js v6 has no eval-based fallback anymore
 * (`isEvalSupported` was removed upstream) — document content is parsed,
 * never codegen'd. PDF JavaScript actions are not executed by the viewer.
 */
export async function openPdfDocument(data: Uint8Array) {
	const pdfjs = await loadPdfLib();
	const task = pdfjs.getDocument({ data });
	const doc = await task.promise;
	return { doc, destroy: () => task.destroy() };
}
