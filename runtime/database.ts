import pg from 'pg';
import {parsePostgresJson} from '@tabularis/explain';
import type {Params} from './rpc.js';
import {buildMutation} from './mutations.js';
import {executeSql} from './sqlPagination.js';
import {trustedCertificates} from './tls.js';
import {identifier, text, ValidationError} from './validation.js';

export const databaseMethods = new Set([
    'test_connection',
    'get_databases',
    'get_schemas',
    'get_tables',
    'get_columns',
    'get_indexes',
    'get_foreign_keys',
    'execute_query',
    'explain_query',
    'insert_record',
    'update_record',
    'delete_record',
    'get_views',
    'get_view_definition',
    'get_view_columns',
    'get_routines',
    'get_routine_parameters',
    'get_routine_definition',
    'get_triggers',
    'get_trigger_definition',
    'get_schema_snapshot',
    'get_all_columns_batch',
    'get_all_foreign_keys_batch',
]);

export interface Endpoint {
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
}

/** A saved connection always uses its own endpoint; there is no environment fallback. */
export function endpoint(params: Params): Endpoint {
    const port = Number(params.port ?? 5432);
    if (!Number.isInteger(port) || port < 1 || port > 65535)
        throw new ValidationError('Invalid database port');
    return {
        host: text(params.host, 'host'),
        port,
        user: text(params.username, 'username'),
        password: text(params.password, 'password'),
        database: text(
            Array.isArray(params.database) ? params.database[0] : params.database,
            'database',
        ),
    };
}

/**
 * Connection failures get fixed, actionable messages. Driver messages can echo the host
 * or user, and the pooler's own wording is not meaningful to most people.
 */
export function connectionFailure(error: unknown): Error {
    const code =
        error && typeof error === 'object' && 'code' in error ? String(error.code) : undefined;
    const message = error instanceof Error ? error.message : '';
    if (code === '28P01' || code === '28000')
        return new Error('Supabase rejected the database password for this user');
    if (code === '3D000') return new Error('The database does not exist in this project');
    if (/tenant(?: or |\/)user\b.*\bnot found/i.test(message))
        return new Error(
            'The Supabase pooler does not recognise this project user; check the project reference in the username',
        );
    if (code === 'ENOTFOUND' || code === 'EAI_AGAIN')
        return new Error('The database host name could not be resolved');
    if (code === 'ENETUNREACH' || code === 'EHOSTUNREACH')
        return new Error(
            'The database host is unreachable. Direct connections need IPv6 or the IPv4 add-on; use the Session pooler instead',
        );
    if (code === 'ECONNREFUSED') return new Error('The database endpoint refused the connection');
    if (code === 'ETIMEDOUT' || /timeout/i.test(message))
        return new Error(
            'Connecting to the database timed out. Paused projects must be restored first',
        );
    if (/certificate|self[- ]signed|altnames/i.test(message))
        return new Error(
            'The database endpoint presented a certificate that could not be verified',
        );
    return new Error('Could not connect to the Supabase database');
}

export async function connect(target: Endpoint): Promise<pg.Client> {
    const client = new pg.Client({
        ...target,
        ssl: {ca: trustedCertificates(), rejectUnauthorized: true},
        application_name: 'Tabularis',
        connectionTimeoutMillis: 15000,
        statement_timeout: 30000,
    });
    // A failed connection still emits 'error'; keep it from crashing the shared process.
    client.on('error', () => undefined);
    try {
        await client.connect();
    } catch (error) {
        await client.end().catch(() => undefined);
        throw connectionFailure(error);
    }
    return client;
}

export async function database(method: string, args: Params): Promise<unknown> {
    if (!databaseMethods.has(method)) throw new Error(`Unsupported database method: ${method}`);
    const client = await connect(endpoint((args.params ?? {}) as Params));
    try {
        return await run(client, method, args);
    } finally {
        await client.end().catch(() => undefined);
    }
}

async function run(client: pg.Client, method: string, args: Params): Promise<unknown> {
    const schema = typeof args.schema === 'string' ? args.schema : 'public';
    switch (method) {
        case 'test_connection':
            await client.query('SELECT 1');
            return {success: true};
        case 'get_databases':
            return (
                await client.query(
                    'SELECT datname FROM pg_database WHERE datallowconn AND NOT datistemplate ORDER BY datname',
                )
            ).rows.map((row) => row.datname);
        case 'get_schemas':
            return (
                await client.query(
                    "SELECT schema_name FROM information_schema.schemata WHERE schema_name NOT LIKE 'pg\\_%' AND schema_name <> 'information_schema' ORDER BY schema_name",
                )
            ).rows.map((row) => row.schema_name);
        case 'get_tables':
            return (
                await client.query(
                    "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = $1 AND table_type = 'BASE TABLE' ORDER BY table_name",
                    [schema],
                )
            ).rows;
        case 'get_columns':
            return (
                await client.query(
                    `SELECT c.column_name AS name, c.data_type, c.is_nullable = 'YES' AS is_nullable,
        c.is_identity = 'YES' OR coalesce(c.column_default LIKE 'nextval(%', false) AS is_auto_increment,
        c.column_default AS default_value, c.character_maximum_length,
        EXISTS (SELECT 1 FROM information_schema.key_column_usage k JOIN information_schema.table_constraints t
        USING (constraint_catalog, constraint_schema, constraint_name) WHERE t.constraint_type = 'PRIMARY KEY'
        AND k.table_schema = c.table_schema AND k.table_name = c.table_name AND k.column_name = c.column_name) AS is_pk
        FROM information_schema.columns c WHERE table_schema = $1 AND table_name = $2 ORDER BY ordinal_position`,
                    [schema, text(args.table, 'table')],
                )
            ).rows;
        case 'get_indexes':
            return (
                await client.query(
                    `SELECT idx.relname AS name,
        pg_get_indexdef(i.indexrelid, key.ordinality::int, true) AS column_name,
        i.indisunique AS is_unique, i.indisprimary AS is_primary,
        key.ordinality::int AS seq_in_index, key.attnum = 0 AS is_expression
        FROM pg_index i JOIN pg_class tbl ON tbl.oid = i.indrelid
        JOIN pg_namespace ns ON ns.oid = tbl.relnamespace JOIN pg_class idx ON idx.oid = i.indexrelid
        CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY AS key(attnum, ordinality)
        WHERE ns.nspname = $1 AND tbl.relname = $2 ORDER BY idx.relname, key.ordinality`,
                    [schema, text(args.table, 'table')],
                )
            ).rows;
        case 'get_foreign_keys':
            return (
                await client.query(
                    `SELECT con.conname AS name, col.attname AS column_name,
        ref.relname AS ref_table, refcol.attname AS ref_column,
        CASE con.confdeltype WHEN 'c' THEN 'CASCADE' WHEN 'n' THEN 'SET NULL' WHEN 'r' THEN 'RESTRICT' WHEN 'd' THEN 'SET DEFAULT' ELSE 'NO ACTION' END AS on_delete,
        CASE con.confupdtype WHEN 'c' THEN 'CASCADE' WHEN 'n' THEN 'SET NULL' WHEN 'r' THEN 'RESTRICT' WHEN 'd' THEN 'SET DEFAULT' ELSE 'NO ACTION' END AS on_update
        FROM pg_constraint con JOIN pg_class tbl ON tbl.oid = con.conrelid
        JOIN pg_namespace ns ON ns.oid = tbl.relnamespace JOIN pg_class ref ON ref.oid = con.confrelid
        CROSS JOIN LATERAL unnest(con.conkey, con.confkey) AS keys(local, remote)
        JOIN pg_attribute col ON col.attrelid = tbl.oid AND col.attnum = keys.local
        JOIN pg_attribute refcol ON refcol.attrelid = ref.oid AND refcol.attnum = keys.remote
        WHERE con.contype = 'f' AND ns.nspname = $1 AND tbl.relname = $2`,
                    [schema, text(args.table, 'table')],
                )
            ).rows;
        case 'get_views':
            return (
                await client.query(
                    'SELECT table_name AS name, view_definition AS definition FROM information_schema.views WHERE table_schema = $1 ORDER BY table_name',
                    [schema],
                )
            ).rows;
        case 'get_view_definition':
            return (
                (
                    await client.query(
                        'SELECT view_definition FROM information_schema.views WHERE table_schema = $1 AND table_name = $2',
                        [schema, text(args.view_name, 'view_name')],
                    )
                ).rows[0]?.view_definition ?? ''
            );
        case 'get_view_columns':
            return run(client, 'get_columns', {...args, table: args.view_name});
        case 'get_routines':
            return (
                await client.query(
                    'SELECT routine_name AS name, routine_type, routine_definition AS definition FROM information_schema.routines WHERE routine_schema = $1 ORDER BY routine_name',
                    [schema],
                )
            ).rows;
        case 'get_routine_parameters':
            return (
                await client.query(
                    `SELECT coalesce(parameter_name, '$' || ordinal_position) AS name, data_type, parameter_mode AS mode, ordinal_position::int
        FROM information_schema.parameters WHERE specific_schema = $1 AND specific_name IN (SELECT specific_name FROM information_schema.routines WHERE routine_schema = $1 AND routine_name = $2) ORDER BY ordinal_position`,
                    [schema, text(args.routine_name, 'routine_name')],
                )
            ).rows;
        case 'get_triggers':
            return (
                await client.query(
                    `SELECT t.trigger_name AS name, t.event_object_table AS table_name,
        string_agg(t.event_manipulation, ' OR ' ORDER BY t.event_manipulation) AS event,
        t.action_timing AS timing, NULL AS definition
        FROM information_schema.triggers t WHERE t.trigger_schema = $1
        GROUP BY t.trigger_name, t.event_object_table, t.action_timing ORDER BY t.trigger_name`,
                    [schema],
                )
            ).rows;
        case 'get_trigger_definition': {
            const row = (
                await client.query(
                    `SELECT pg_get_triggerdef(t.oid, true) AS definition FROM pg_trigger t
        JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace ns ON ns.oid = c.relnamespace
        WHERE t.tgname = $1 AND c.relname = $2 AND ns.nspname = $3 AND NOT t.tgisinternal LIMIT 1`,
                    [
                        text(args.trigger_name, 'trigger_name'),
                        text(args.table_name, 'table_name'),
                        schema,
                    ],
                )
            ).rows[0];
            if (!row) throw new Error('Trigger not found');
            return row.definition;
        }
        case 'get_routine_definition': {
            const rows = (
                await client.query(
                    'SELECT pg_get_functiondef(p.oid) AS definition FROM pg_proc p JOIN pg_namespace ns ON ns.oid = p.pronamespace WHERE ns.nspname = $1 AND p.proname = $2 ORDER BY p.oid',
                    [schema, text(args.routine_name, 'routine_name')],
                )
            ).rows;
            if (rows.length !== 1)
                throw new Error(
                    'Routine not found or overloaded; select an exact signature in the SQL editor',
                );
            return rows[0].definition;
        }
        case 'get_schema_snapshot':
        case 'get_all_columns_batch':
        case 'get_all_foreign_keys_batch': {
            const tables = (
                await client.query(
                    "SELECT table_name FROM information_schema.tables WHERE table_schema = $1 AND table_type = 'BASE TABLE' ORDER BY table_name",
                    [schema],
                )
            ).rows;
            const snapshots = [];
            for (const row of tables) {
                const scope = {...args, table: row.table_name};
                const columns =
                    method === 'get_all_foreign_keys_batch'
                        ? []
                        : await run(client, 'get_columns', scope);
                const foreign_keys =
                    method === 'get_all_columns_batch'
                        ? []
                        : await run(client, 'get_foreign_keys', scope);
                snapshots.push({name: row.table_name, columns, foreign_keys});
            }
            if (method === 'get_schema_snapshot') return snapshots;
            return Object.fromEntries(
                snapshots.map((table) => [
                    table.name,
                    method === 'get_all_columns_batch' ? table.columns : table.foreign_keys,
                ]),
            );
        }
        case 'insert_record':
        case 'update_record':
        case 'delete_record':
            return (await client.query(buildMutation(method, args, schema))).rowCount ?? 0;
        case 'explain_query': {
            const query = text(args.query, 'query');
            await client.query(`SET search_path TO ${identifier(schema)}`);
            const result = await client.query(
                `EXPLAIN (FORMAT JSON, ANALYZE ${args.analyze === true ? 'TRUE' : 'FALSE'}) ${query}`,
            );
            const plan = parsePostgresJson(JSON.stringify(result.rows[0]['QUERY PLAN']));
            return {...plan, original_query: query};
        }
        case 'execute_query':
            await client.query(`SET search_path TO ${identifier(schema)}`);
            return executeSql(client, text(args.query, 'query'), args.limit, args.page);
        default:
            throw new Error(`Unsupported database method: ${method}`);
    }
}
