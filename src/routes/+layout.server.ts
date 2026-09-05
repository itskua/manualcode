import type { LayoutServerLoad } from './$types';

// The theme is stored in a plain (non-sensitive) cookie so the correct class
// can be rendered server-side — no inline scripts needed to avoid a flash.
// Local-only app: no session, no user — everything lives in the browser.
export const load: LayoutServerLoad = async ({ cookies }) => {
	const stored = cookies.get('mc-theme');
	return {
		theme: stored === 'light' ? 'light' : 'dark'
	};
};
