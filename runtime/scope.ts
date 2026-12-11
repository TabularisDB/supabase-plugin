import type {Params} from './rpc.js';
import {account, ACCESS_TOKEN} from './account.js';
import {database} from './database.js';
import {object, stringRecord, text, ValidationError} from './validation.js';

const PLUGIN_ID = 'supabase';
export const connectionMethods = new Set(['supabase_context', 'supabase_status']);

/** Provider metadata saved with an imported connection. It is not a credential. */
function binding(secrets: Record<string, string>) {
    const ref = secrets.SUPABASE_PROJECT_REF;
    return {
        projectRef: ref && /^[a-z]{20}$/.test(ref) ? ref : null,
        projectName: secrets.SUPABASE_PROJECT_NAME ?? null,
        organization: secrets.SUPABASE_ORGANIZATION ?? null,
        mode: secrets.SUPABASE_CONNECTION_MODE ?? null,
    };
}

/**
 * Route a host `extension` request by its trusted context. The host sets `context`; the
 * plugin UI cannot choose another connection's credentials or the account scope.
 */
export async function extension(request: Params): Promise<unknown> {
    const context = object(request.context, 'extension context');
    if (context.plugin_id !== PLUGIN_ID)
        throw new ValidationError('A trusted Supabase extension context is required');
    const method = text(request.method, 'method');
    const args = object(request.args ?? {}, 'extension arguments');
    if (context.scope === 'account-setup')
        throw new ValidationError('Supabase account setup has no pre-connection methods');
    if (context.scope === 'account') {
        if (context.connection_id !== undefined || request.params !== undefined)
            throw new ValidationError('Account scope cannot include a connection');
        const secrets = stringRecord(request.secrets, 'account credentials');
        if (!secrets[ACCESS_TOKEN])
            throw new ValidationError('Connect a Supabase account with an access token first');
        return account(method, args, secrets);
    }
    if (typeof context.connection_id !== 'string' || !context.connection_id)
        throw new ValidationError('A trusted Supabase connection context is required');
    if (!connectionMethods.has(method))
        throw new ValidationError('Unsupported Supabase extension method');
    const params = object(request.params, 'connection');
    if (params.driver !== PLUGIN_ID) throw new ValidationError('A Supabase connection is required');
    const secrets =
        request.secrets === undefined ? {} : stringRecord(request.secrets, 'connection metadata');
    if (method === 'supabase_context') return binding(secrets);
    const result = (await database('execute_query', {
        params,
        query: 'SELECT current_database() AS database, current_user AS "user", version() AS version',
    })) as {columns: string[]; rows: unknown[][]};
    const row = result.rows[0] ?? [];
    const value = (column: string) => row[result.columns.indexOf(column)] ?? null;
    return {
        ...binding(secrets),
        database: value('database'),
        user: value('user'),
        version: value('version'),
    };
}
