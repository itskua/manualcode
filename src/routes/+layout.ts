import type { LayoutLoad } from './$types';

export const prerender = true;
export const ssr = false;

export const load: LayoutLoad = () => {
	let theme: 'light' | 'dark' = 'dark';
	if (typeof document !== 'undefined') {
		const match = document.cookie.match(/(?:^|;\s*)mc-theme=([^;]+)/);
		if (match?.[1] === 'light') theme = 'light';
	}
	return { theme };
};
