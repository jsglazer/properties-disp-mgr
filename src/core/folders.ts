// Ranking for the folder-rule suggester. Imports nothing from obsidian.

/**
 * Folders containing `query` (case-insensitive): exact match first, then paths
 * starting with it, then the rest, alphabetical within each group. The limit is
 * applied after ranking, so the best matches are never cut off.
 */
export function rankFolders(paths: readonly string[], query: string, limit: number): string[] {
	const needle = query.trim().toLowerCase();
	const matches: { path: string; rank: number }[] = [];
	for (const path of paths) {
		const lower = path.toLowerCase();
		if (!lower.includes(needle)) continue;
		matches.push({ path, rank: lower === needle ? 0 : lower.startsWith(needle) ? 1 : 2 });
	}
	matches.sort((a, b) => a.rank - b.rank || a.path.localeCompare(b.path));
	return matches.slice(0, limit).map((match) => match.path);
}
