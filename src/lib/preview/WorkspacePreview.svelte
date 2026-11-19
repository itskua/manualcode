<script lang="ts">
	import type { ConsoleLevel, PreviewStatus, ProjectFile } from '$lib/types';
	import { isSqlPath } from '$lib/languages/registry';
	import PreviewPane from '$lib/preview/PreviewPane.svelte';
	import SqlResults from '$lib/sql/SqlResults.svelte';
	import type { SqlExecutionOutcome, TableSchema } from '$lib/sql/engine';

	let {
		activeFile,
		doc,
		runToken,
		expanded = false,
		ontoggleexpand,
		sqlOutcome,
		sqlSchemas,
		sqlRunning,
		onconsole,
		onstatus,
		onrunsql,
		onresetsql,
		onclearsql,
		onquicksql
	}: {
		activeFile: ProjectFile | null;
		doc: string;
		runToken: number;
		expanded?: boolean;
		ontoggleexpand?: () => void;
		sqlOutcome: SqlExecutionOutcome | null;
		sqlSchemas: TableSchema[];
		sqlRunning: boolean;
		onconsole: (level: ConsoleLevel, parts: string[]) => void;
		onstatus: (status: PreviewStatus) => void;
		onrunsql: () => void;
		onresetsql: () => void;
		onclearsql: () => void;
		onquicksql: (query: string) => void;
	} = $props();
</script>

{#if activeFile && isSqlPath(activeFile.path)}
	<SqlResults
		outcome={sqlOutcome}
		schemas={sqlSchemas}
		isRunning={sqlRunning}
		onrun={onrunsql}
		onreset={onresetsql}
		onclear={onclearsql}
		onquickquery={onquicksql}
	/>
{:else}
	<PreviewPane {doc} {runToken} {expanded} {ontoggleexpand} {onconsole} {onstatus} />
{/if}
