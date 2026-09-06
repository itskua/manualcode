import { buildPreviewDoc } from '../src/lib/preview/build-doc';
import { executeSql, getSqlSchema, resetSqlDatabase } from '../src/lib/sql/engine';
import type { ProjectFile } from '../src/lib/types';

function assert(condition: boolean, msg: string) {
	if (!condition) {
		console.error(`[FAIL] ${msg}`);
		process.exit(1);
	}
	console.log(`[PASS] ${msg}`);
}

async function runTests() {
	console.log('--- Verifying Dedicated SQL Editor & Engine ---');

	// 1. Verify buildPreviewDoc does NOT auto-preview SQL in the iframe
	const sqlFile: ProjectFile = {
		id: '1',
		path: 'queries.sql',
		content: 'SELECT 1;',
		updatedAt: Date.now()
	};
	const previewDoc = buildPreviewDoc([sqlFile], 'http://localhost:5173');
	assert(
		!previewDoc.includes('sql-wasm.js') && !previewDoc.includes('SQLite In-Memory Database'),
		'SQL is excluded from real-time iframe auto-preview'
	);

	// 2. Reset database state before testing
	await resetSqlDatabase();

	// 3. Step 1: DDL Execution (CREATE TABLE)
	const ddlRes = await executeSql('CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price REAL);');
	assert(ddlRes.success, 'CREATE TABLE executed successfully');
	assert(ddlRes.tablesCreated.includes('products'), 'Detected table creation for "products"');

	// 4. Step 2: DML Execution (INSERT)
	const insertRes = await executeSql("INSERT INTO products (id, name, price) VALUES (101, 'Keyboard', 49.99), (102, 'Mouse', 24.50);");
	assert(insertRes.success, 'INSERT executed successfully');
	assert(insertRes.rowsAffected === 2, 'Inserted 2 rows');

	// 5. Step 3: State Persistence Verification (SELECT across distinct executions)
	const selectRes = await executeSql('SELECT id, name, price FROM products ORDER BY id ASC;');
	assert(selectRes.success, 'SELECT executed successfully across persistent in-memory session');
	assert(selectRes.results.length === 1, '1 result set returned');
	assert(selectRes.results[0].columns.length === 3, 'Columns match [id, name, price]');
	assert(selectRes.results[0].values.length === 2, '2 rows returned from persistent database');
	assert(selectRes.results[0].values[0][1] === 'Keyboard', 'Row 1 name is Keyboard');

	// 6. Schema Inspection
	const schemas = await getSqlSchema();
	assert(schemas.length === 1, 'Schema lists 1 user table');
	assert(schemas[0].name === 'products', 'Table name is products');
	assert(schemas[0].columns.some((c) => c.name === 'price'), 'Price column found in schema');
	assert(schemas[0].rowCount === 2, 'Schema row count reflects 2 rows');

	// 7. Error Handling on Malformed Query
	const errRes = await executeSql('SELECT NON_EXISTENT FROM;');
	assert(!errRes.success, 'Malformed SQL returns error outcome gracefully');
	assert(typeof errRes.error === 'string' && errRes.error.length > 0, 'Error message is populated');

	// 8. Reset Database Functionality
	await resetSqlDatabase();
	const postReset = await executeSql('SELECT * FROM products;');
	assert(!postReset.success, 'Table no longer exists after resetSqlDatabase()');
	const postResetSchema = await getSqlSchema();
	assert(postResetSchema.length === 0, 'Schema is empty after resetSqlDatabase()');

	console.log('\nAll dedicated SQL editor & engine checks PASSED successfully!');
}

runTests().catch((err) => {
	console.error('Fatal SQL verification error:', err);
	process.exit(1);
});
