import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extension} from '../dist/scope.js';
import {start} from './rpc.mjs';

const ref = 'abcdefghijklmnopqrst';
const connection = {plugin_id: 'supabase', connection_id: 'conn-1'};

test('extension requests need the trusted Supabase context', async () => {
    await assert.rejects(extension({method: 'supabase_context', args: {}}), /extension context/);
    await assert.rejects(
        extension({
            method: 'supabase_context',
            args: {},
            context: {plugin_id: 'neon', connection_id: 'conn-1'},
            params: {driver: 'supabase'},
        }),
        /trusted Supabase extension context/,
    );
    await assert.rejects(
        extension({method: 'supabase_context', args: {}, context: {plugin_id: 'supabase'}}),
        /connection context/,
    );
});

test('connection scope exposes only Supabase methods on Supabase connections', async () => {
    await assert.rejects(
        extension({
            method: 'execute_query',
            args: {},
            context: connection,
            params: {driver: 'supabase'},
        }),
        /Unsupported/,
    );
    await assert.rejects(
        extension({
            method: 'account_projects',
            args: {},
            context: connection,
            params: {driver: 'supabase'},
        }),
        /Unsupported/,
    );
    await assert.rejects(
        extension({
            method: 'supabase_context',
            args: {},
            context: connection,
            params: {driver: 'postgres'},
        }),
        /Supabase connection is required/,
    );
});

test('the connection binding comes from the saved provider metadata', async () => {
    assert.deepEqual(
        await extension({
            method: 'supabase_context',
            args: {},
            context: connection,
            params: {driver: 'supabase', password: 'never returned'},
            secrets: {
                SUPABASE_PROJECT_REF: ref,
                SUPABASE_PROJECT_NAME: 'Shop',
                SUPABASE_CONNECTION_MODE: 'session',
            },
        }),
        {projectRef: ref, projectName: 'Shop', organization: null, mode: 'session'},
    );
    const legacy = await extension({
        method: 'supabase_context',
        args: {},
        context: connection,
        params: {driver: 'supabase'},
        secrets: {SUPABASE_PROJECT_REF: '../../etc'},
    });
    assert.equal(legacy.projectRef, null);
});

test('account scope requires the stored token and cannot target a connection', async () => {
    await assert.rejects(
        extension({
            method: 'account_projects',
            args: {},
            secrets: {},
            context: {plugin_id: 'supabase', scope: 'account'},
        }),
        /access token/,
    );
    await assert.rejects(
        extension({
            method: 'account_projects',
            args: {},
            secrets: {SUPABASE_ACCESS_TOKEN: 'sbp_x'},
            context: {plugin_id: 'supabase', scope: 'account', connection_id: 'conn-1'},
        }),
        /cannot include a connection/,
    );
    await assert.rejects(
        extension({
            method: 'account_projects',
            args: {},
            secrets: {},
            context: {plugin_id: 'supabase', scope: 'account-setup'},
        }),
        /no pre-connection methods/,
    );
});

test('the stdio driver routes extension and database methods', async () => {
    const plugin = start();
    try {
        await assert.rejects(plugin.call('extension', {method: 'supabase_context', args: {}}), {
            code: -32000,
        });
        await assert.rejects(plugin.call('get_tables', {params: {}}), /host must be/);
        await assert.rejects(plugin.call('get_create_table_sql'), {code: -32601});
    } finally {
        plugin.close();
    }
});
