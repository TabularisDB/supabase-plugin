import {test} from 'node:test';
import assert from 'node:assert/strict';
import {account, directEndpoint, sessionEndpoint} from '../dist/account.js';

const ref = 'abcdefghijklmnopqrst';
const token = {SUPABASE_ACCESS_TOKEN: 'sbp_0123456789abcdef0123456789abcdef'};
const project = {
    id: ref,
    ref,
    name: 'Shop',
    region: 'eu-central-1',
    status: 'ACTIVE_HEALTHY',
    created_at: '2026-01-01T00:00:00Z',
    organization_id: 'org-id',
    organization_slug: 'acme',
    database: {host: `db.${ref}.supabase.co`, version: '17.4.1', postgres_engine: '17'},
};
const pooler = [
    {
        identifier: ref,
        database_type: 'PRIMARY',
        db_user: `postgres.${ref}`,
        db_host: 'aws-0-eu-central-1.pooler.supabase.com',
        db_port: 6543,
        db_name: 'postgres',
        pool_mode: 'transaction',
        connection_string: 'postgresql://postgres.abc:[YOUR-PASSWORD]@host:6543/postgres',
    },
];

function api(routes = {}) {
    const calls = [];
    const bodies = {
        '/v1/organizations': [
            {id: 'org-2', slug: 'zeta', name: 'Zeta'},
            {id: 'org-id', slug: 'acme', name: 'Acme', billing: 'hidden'},
        ],
        '/v1/projects': [
            project,
            {...project, ref: 'zzzzzzzzzzzzzzzzzzzz', name: 'Other', organization_slug: 'zeta'},
            {...project, ref: 'yyyyyyyyyyyyyyyyyyyy', name: 'Gone', status: 'REMOVED'},
        ],
        [`/v1/projects/${ref}`]: project,
        [`/v1/projects/${ref}/config/database/pooler`]: pooler,
        ...routes,
    };
    const fetcher = async (url, init) => {
        const target = new URL(url);
        calls.push({path: target.pathname, search: target.search, init});
        assert.equal(target.origin, 'https://api.supabase.com');
        assert.equal(init.headers.authorization, `Bearer ${token.SUPABASE_ACCESS_TOKEN}`);
        assert.equal(init.redirect, 'error');
        const body = bodies[target.pathname];
        if (typeof body === 'number')
            return new Response(`{"message":"secret ${token.SUPABASE_ACCESS_TOKEN}"}`, {
                status: body,
            });
        if (body === undefined) return new Response('{}', {status: 404});
        return Response.json(body);
    };
    return {calls, fetcher};
}

test('projects list organizations and live projects, sorted and filtered', async () => {
    const {fetcher} = api();
    const all = await account('account_projects', {}, token, fetcher);
    assert.deepEqual(
        all.organizations.map((org) => org.slug),
        ['acme', 'zeta'],
    );
    assert.deepEqual(
        all.projects.map((item) => item.name),
        ['Other', 'Shop'],
    );
    assert.equal(JSON.stringify(all).includes('hidden'), false);
    const scoped = await account('account_projects', {organization: 'acme'}, token, fetcher);
    assert.deepEqual(
        scoped.projects.map((item) => item.ref),
        [ref],
    );
});

test('the Session pooler uses port 5432 even when the shared pooler reports transaction mode', () => {
    assert.deepEqual(sessionEndpoint(pooler), {
        host: 'aws-0-eu-central-1.pooler.supabase.com',
        port: 5432,
        user: `postgres.${ref}`,
        database: 'postgres',
    });
    assert.equal(sessionEndpoint([{...pooler[0], pool_mode: 'session', db_port: 5433}]).port, 5433);
    assert.equal(sessionEndpoint([]), null);
    assert.equal(sessionEndpoint([{...pooler[0], database_type: 'READ_REPLICA'}]), null);
    assert.throws(
        () => sessionEndpoint([{...pooler[0], db_host: 'pooler.attacker.example'}]),
        /unexpected pooler endpoint/,
    );
    assert.deepEqual(directEndpoint(project), {
        host: `db.${ref}.supabase.co`,
        port: 5432,
        user: 'postgres',
        database: 'postgres',
    });
});

test('import verifies the password, then returns a Session pooler connection and its binding', async () => {
    const {fetcher} = api();
    const verified = [];
    const imported = await account(
        'account_import',
        {projectRef: ref, mode: 'session', password: 'correct horse'},
        token,
        fetcher,
        async (target) => verified.push(target),
    );
    assert.deepEqual(verified, [
        {
            host: 'aws-0-eu-central-1.pooler.supabase.com',
            port: 5432,
            user: `postgres.${ref}`,
            database: 'postgres',
            password: 'correct horse',
        },
    ]);
    assert.equal(imported.name, 'Shop');
    assert.deepEqual(imported.params, {
        driver: 'supabase',
        host: 'aws-0-eu-central-1.pooler.supabase.com',
        port: 5432,
        username: `postgres.${ref}`,
        password: 'correct horse',
        database: 'postgres',
        ssl_mode: 'verify-full',
        save_in_keychain: true,
    });
    assert.deepEqual(imported.secrets, {
        SUPABASE_PROJECT_REF: ref,
        SUPABASE_PROJECT_NAME: 'Shop',
        SUPABASE_CONNECTION_MODE: 'session',
        SUPABASE_ORGANIZATION: 'acme',
    });
    assert.equal(
        JSON.stringify(imported.secrets).includes(token.SUPABASE_ACCESS_TOKEN),
        false,
        'The account token must never be copied into a connection',
    );
    assert.deepEqual(imported.warnings, []);
});

test('direct imports warn about IPv6 and failed verification saves nothing', async () => {
    const {fetcher} = api();
    const direct = await account(
        'account_import',
        {projectRef: ref, mode: 'direct', password: 'pw'},
        token,
        fetcher,
        async () => undefined,
    );
    assert.equal(direct.params.host, `db.${ref}.supabase.co`);
    assert.equal(direct.params.username, 'postgres');
    assert.equal(direct.name, 'Shop (direct)');
    assert.match(direct.warnings[0], /IPv6/);
    await assert.rejects(
        account(
            'account_import',
            {projectRef: ref, mode: 'session', password: 'wrong'},
            token,
            fetcher,
            async () => {
                throw new Error('Supabase rejected the database password for this user');
            },
        ),
        /rejected the database password/,
    );
});

test('import rejects paused projects, bad modes, empty passwords and unknown references', async () => {
    const paused = api({[`/v1/projects/${ref}`]: {...project, status: 'INACTIVE'}});
    const verify = async () => assert.fail('A rejected import must not connect');
    await assert.rejects(
        account(
            'account_import',
            {projectRef: ref, mode: 'session', password: 'pw'},
            token,
            paused.fetcher,
            verify,
        ),
        /paused/,
    );
    const {fetcher} = api();
    for (const args of [
        {projectRef: ref, mode: 'transaction', password: 'pw'},
        {projectRef: ref, mode: 'session', password: ''},
        {projectRef: ref, mode: 'session', password: 'line\nbreak'},
        {projectRef: 'not-a-ref', mode: 'session', password: 'pw'},
    ])
        await assert.rejects(account('account_import', args, token, fetcher, verify));
});

test('Management API failures use fixed messages and never echo response bodies', async () => {
    for (const [status, pattern] of [
        [401, /invalid or has expired/],
        [403, /permission/],
        [429, /rate limit/],
        [503, /unavailable/],
    ]) {
        const {fetcher} = api({'/v1/projects': status});
        await assert.rejects(account('account_projects', {}, token, fetcher), (error) => {
            assert.match(error.message, pattern);
            assert.doesNotMatch(error.message, /sbp_/);
            return true;
        });
    }
    await assert.rejects(
        account('account_projects', {}, {SUPABASE_ACCESS_TOKEN: 'short'}, api().fetcher),
        /access token is required/,
    );
});

test('optional services report unavailability instead of failing the workspace', async () => {
    const {fetcher, calls} = api({
        [`/v1/projects/${ref}/health`]: [
            {name: 'db', healthy: true, status: 'ACTIVE_HEALTHY', info: {secret: 'x'}},
        ],
        [`/v1/projects/${ref}/branches`]: 422,
        [`/v1/projects/${ref}/functions`]: [
            {
                id: 'f1',
                slug: 'hello',
                name: 'hello',
                status: 'ACTIVE',
                version: 3,
                created_at: 0,
                updated_at: 1767225600000,
                verify_jwt: true,
            },
        ],
        [`/v1/projects/${ref}/storage/buckets`]: [
            {
                id: 'avatars',
                name: 'avatars',
                owner: '',
                public: true,
                created_at: '',
                updated_at: '',
            },
        ],
        [`/v1/projects/${ref}/advisors/security`]: {
            lints: [
                {
                    name: 'rls_disabled_in_public',
                    title: 'RLS Disabled in Public',
                    level: 'ERROR',
                    facing: 'EXTERNAL',
                    categories: ['SECURITY'],
                    description: 'd',
                    detail: 'Table \\`public.orders\\` has RLS disabled',
                    remediation: 'https://supabase.com/docs/guides/database/database-linter',
                    cache_key: 'rls_disabled_in_public_public_orders',
                },
            ],
        },
    });
    const overview = await account('account_overview', {projectRef: ref}, token, fetcher);
    assert.deepEqual(overview.health.services, [
        {name: 'db', healthy: true, status: 'ACTIVE_HEALTHY'},
    ]);
    assert.match(
        calls.find((call) => call.path.endsWith('/health')).search,
        /services=db%2Cpooler/,
    );
    assert.doesNotMatch(calls.find((call) => call.path.endsWith('/health')).search, /timeout_ms/);
    const branches = await account('account_branches', {projectRef: ref}, token, fetcher);
    assert.equal(branches.available, false);
    const functions = await account('account_functions', {projectRef: ref}, token, fetcher);
    assert.equal(functions.functions[0].updatedAt, '2026-01-01T00:00:00.000Z');
    const buckets = await account('account_buckets', {projectRef: ref}, token, fetcher);
    assert.deepEqual(buckets.buckets[0].public, true);
    const security = await account(
        'account_advisors',
        {projectRef: ref, kind: 'security'},
        token,
        fetcher,
    );
    assert.equal(security.lints[0].level, 'ERROR');
    assert.equal(security.lints[0].detail, 'Table `public.orders` has RLS disabled');
    const performance = await account(
        'account_advisors',
        {projectRef: ref, kind: 'performance'},
        token,
        fetcher,
    );
    assert.equal(performance.available, false);
    await assert.rejects(
        account('account_advisors', {projectRef: ref, kind: 'all'}, token, fetcher),
        /security or performance/,
    );
});

test('an expired token still fails optional services instead of reporting them unavailable', async () => {
    const {fetcher} = api({[`/v1/projects/${ref}/functions`]: 401});
    await assert.rejects(
        account('account_functions', {projectRef: ref}, token, fetcher),
        /invalid or has expired/,
    );
});

test('service panels of a paused project say it is paused instead of reporting HTTP errors', async () => {
    const paused = {...project, status: 'INACTIVE'};
    const {fetcher, calls} = api({
        [`/v1/projects/${ref}`]: paused,
        [`/v1/projects/${ref}/config/database/pooler`]: [],
        [`/v1/projects/${ref}/health`]: 400,
        [`/v1/projects/${ref}/storage/buckets`]: 500,
    });
    const overview = await account('account_overview', {projectRef: ref}, token, fetcher);
    assert.equal(overview.health.available, false);
    assert.match(overview.health.reason, /paused/);
    assert.equal(calls.filter((call) => call.path.endsWith('/health')).length, 0);
    const buckets = await account('account_buckets', {projectRef: ref}, token, fetcher);
    assert.deepEqual(buckets, {
        available: false,
        reason: 'This project is paused. Restore it from the Supabase dashboard to see its services',
    });
    const details = await account('account_project', {projectRef: ref}, token, fetcher);
    assert.equal(details.session, null);
    assert.equal(details.project.status, 'INACTIVE');
});
