import type { ConsoleLevel } from '$lib/types';
import {
	executeSql,
	getSqlSchema,
	resetSqlDatabase,
	type SqlExecutionOutcome,
	type TableSchema
} from '$lib/sql/engine';

export interface SqlSession {
	readonly outcome: SqlExecutionOutcome | null;
	readonly schemas: TableSchema[];
	readonly running: boolean;
	run(sql: string): Promise<void>;
	reset(): Promise<void>;
	clear(): void;
}

export function createSqlSession(pushConsole: (level: ConsoleLevel, parts: string[]) => void): SqlSession {
	let outcome = $state<SqlExecutionOutcome | null>(null);
	let schemas = $state<TableSchema[]>([]);
	let running = $state(false);

	async function run(sql: string) {
		if (running) return;
		running = true;
		try {
			outcome = await executeSql(sql);
			schemas = await getSqlSchema();
			if (!outcome.success) {
				pushConsole('error', [`[SQL Error] ${outcome.error}`]);
			} else if (outcome.results.length > 0) {
				pushConsole('info', [
					`[SQL Success] ${outcome.results.length} result set(s) (${outcome.durationMs}ms)`
				]);
			} else {
				pushConsole('info', [`[SQL Success] Statement executed in ${outcome.durationMs}ms`]);
			}
		} catch (err) {
			const msg = err instanceof Error ? err.message : String(err);
			pushConsole('error', [`[SQL Exception] ${msg}`]);
		} finally {
			running = false;
		}
	}

	async function reset() {
		await resetSqlDatabase();
		outcome = null;
		schemas = [];
		pushConsole('info', ['[SQL] In-memory SQLite database reset.']);
	}

	function clear() {
		outcome = null;
	}

	return {
		get outcome() {
			return outcome;
		},
		get schemas() {
			return schemas;
		},
		get running() {
			return running;
		},
		run,
		reset,
		clear
	};
}
