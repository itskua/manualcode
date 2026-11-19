import type { ProjectFile } from '$lib/types';

export interface SearchMatch {
	fileId: string;
	path: string;
	line: number;
	col: number;
	matchLength: number;
	lineText: string;
}

export interface SearchOptions {
	caseSensitive?: boolean;
	regex?: boolean;
	limit?: number;
}

export interface SearchResult {
	matches: SearchMatch[];
	truncated: boolean;
	error?: string;
}

const DEFAULT_LIMIT = 200;

export function searchProjectFiles(
	files: readonly ProjectFile[],
	rawQuery: string,
	opts: SearchOptions = {}
): SearchResult {
	const query = rawQuery;
	if (!query) return { matches: [], truncated: false };

	const limit = opts.limit ?? DEFAULT_LIMIT;
	const caseSensitive = opts.caseSensitive ?? false;

	let matcher: RegExp;
	try {
		const source = opts.regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		matcher = new RegExp(source, caseSensitive ? 'g' : 'gi');
	} catch (err) {
		return {
			matches: [],
			truncated: false,
			error: err instanceof Error ? err.message : 'Invalid regular expression'
		};
	}

	const matches: SearchMatch[] = [];
	let truncated = false;

	for (const file of files) {
		const lines = file.content.split(/\r?\n/);
		for (let i = 0; i < lines.length; i++) {
			const lineText = lines[i];
			matcher.lastIndex = 0;
			let m: RegExpExecArray | null;
			while ((m = matcher.exec(lineText)) !== null) {
				if (matches.length >= limit) {
					truncated = true;
					return { matches, truncated };
				}
				const matchLen = m[0].length;
				matches.push({
					fileId: file.id,
					path: file.path,
					line: i + 1,
					col: m.index + 1,
					matchLength: Math.max(1, matchLen),
					lineText
				});
				// Guard against zero-width regex matches (e.g. `^`, `a*`) spinning forever.
				if (matchLen === 0) {
					matcher.lastIndex += 1;
					if (matcher.lastIndex > lineText.length) break;
				}
			}
		}
	}

	return { matches, truncated };
}
