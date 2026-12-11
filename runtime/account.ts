import type {Params} from './rpc.js';
import {connect, type Endpoint} from './database.js';
import {managementClient, ManagementError, optional, type ManagementClient} from './management.js';
import {projectRef, secret, slug, ValidationError} from './validation.js';

/** Account-scoped methods. account_import is invoked only by the host import operation. */
export const accountMethods = new Set([
    'account_projects',
    'account_project',
    'account_import',
    'account_overview',
    'account_branches',
    'account_functions',
    'account_buckets',
    'account_advisors',
]);

export const ACCESS_TOKEN = 'SUPABASE_ACCESS_TOKEN';
export type ConnectionMode = 'session' | 'direct';
const healthServices = ['db', 'pooler', 'auth', 'rest', 'realtime', 'storage'];

interface Organization {
    id: string;
    slug: string;
    name: string;
}
interface Project {
    ref: string;
    name: string;
    region: string;
    status: string;
    created_at: string;
    organization_slug?: string;
    organization_id?: string;
    database?: {host?: string; version?: string; postgres_engine?: string};
}
interface PoolerConfig {
    database_type?: string;
    db_host?: string;
    db_port?: number;
    db_user?: string;
    db_name?: string;
    pool_mode?: string;
}

function summary(project: Project) {
    return {
        ref: project.ref,
        name: project.name,
        region: project.region,
        status: project.status,
        organization: project.organization_slug ?? project.organization_id ?? null,
        postgresVersion: project.database?.version ?? null,
        createdAt: project.created_at,
    };
}

const hostPattern = /^(?=.{1,253}$)[a-z0-9-]+(\.[a-z0-9-]+)*\.supabase\.(co|com)$/;
const userPattern = /^[A-Za-z0-9_.-]{1,128}$/;

/**
 * The Session pooler (Supavisor on port 5432) works over IPv4 and keeps one server
 * connection per client, so named prepared statements and cursors behave as on a direct
 * connection. The transaction pooler (port 6543) does not, and is never used here.
 */
export function sessionEndpoint(configs: PoolerConfig[]): Omit<Endpoint, 'password'> | null {
    const primary = configs.find(
        (config) => (config.database_type ?? 'PRIMARY') === 'PRIMARY' && config.db_host,
    );
    if (!primary?.db_host || !primary.db_user) return null;
    const host = primary.db_host.toLowerCase();
    if (!hostPattern.test(host) || !userPattern.test(primary.db_user))
        throw new ManagementError('Supabase returned an unexpected pooler endpoint');
    return {
        host,
        port: primary.pool_mode === 'session' && primary.db_port ? primary.db_port : 5432,
        user: primary.db_user,
        database: primary.db_name || 'postgres',
    };
}

/** Direct connections resolve to IPv6 unless the project has the IPv4 add-on. */
export function directEndpoint(project: Project): Omit<Endpoint, 'password'> | null {
    const host = project.database?.host?.toLowerCase();
    if (!host) return null;
    if (!hostPattern.test(host))
        throw new ManagementError('Supabase returned an unexpected database host');
    return {host, port: 5432, user: 'postgres', database: 'postgres'};
}

function mode(value: unknown): ConnectionMode {
    if (value !== 'session' && value !== 'direct')
        throw new ValidationError('Choose the Session pooler or a direct connection');
    return value;
}

async function project(client: ManagementClient, ref: string): Promise<Project> {
    const value = await client.get<Project>(`/v1/projects/${ref}`);
    if (value.ref !== ref) throw new ManagementError('Supabase returned a different project');
    return value;
}

async function endpoints(client: ManagementClient, value: Project) {
    const pooler = await optional(() =>
        client.get<PoolerConfig[]>(`/v1/projects/${value.ref}/config/database/pooler`),
    );
    return {
        session: pooler.available ? sessionEndpoint(pooler.value) : null,
        direct: directEndpoint(value),
        warnings: pooler.available ? [] : [`Session pooler: ${pooler.reason}`],
    };
}

const pausedStatuses = new Set(['INACTIVE', 'PAUSING']);
const PAUSED_SERVICES =
    'This project is paused. Restore it from the Supabase dashboard to see its services';

function requireActive(value: Project) {
    if (pausedStatuses.has(value.status))
        throw new ManagementError(
            'This project is paused. Restore it from the Supabase dashboard, then import it',
        );
    if (value.status === 'REMOVED' || value.status === 'INIT_FAILED')
        throw new ManagementError('This project is not available for connections');
}

/**
 * Paused projects answer service endpoints with bare HTTP 400 or 500 errors. When a
 * service call fails, look the project up once so the panel can say why.
 */
async function service<T>(client: ManagementClient, ref: string, action: () => Promise<T>) {
    const result = await optional(action);
    if (result.available) return result;
    const paused = await optional(() => project(client, ref));
    return paused.available && pausedStatuses.has(paused.value.status)
        ? {available: false as const, reason: PAUSED_SERVICES}
        : result;
}

/** Account calls receive only the credential the host stored for this provider. */
export async function account(
    method: string,
    args: Params,
    secrets: Record<string, string>,
    fetcher: typeof fetch = globalThis.fetch,
    verify: (target: Endpoint) => Promise<void> = verifyEndpoint,
): Promise<unknown> {
    if (!accountMethods.has(method))
        throw new ValidationError('Unsupported Supabase account method');
    const client = managementClient(secrets[ACCESS_TOKEN], fetcher);
    if (method === 'account_projects') {
        const organization =
            args.organization === undefined || args.organization === ''
                ? undefined
                : slug(args.organization, 'organization');
        const [organizations, projects] = await Promise.all([
            client.get<Organization[]>('/v1/organizations'),
            client.get<Project[]>('/v1/projects'),
        ]);
        return {
            organizations: organizations
                .map(({slug, name}) => ({slug, name}))
                .sort((a, b) => a.name.localeCompare(b.name)),
            projects: projects
                .filter(
                    (item) =>
                        item.status !== 'REMOVED' &&
                        (!organization || item.organization_slug === organization),
                )
                .map(summary)
                .sort((a, b) => a.name.localeCompare(b.name)),
        };
    }
    const ref = projectRef(args.projectRef);
    switch (method) {
        case 'account_project': {
            const value = await project(client, ref);
            const resolved = await endpoints(client, value);
            return {project: summary(value), ...resolved};
        }
        case 'account_import': {
            const selected = mode(args.mode);
            const password = secret(args.password, 'database password');
            const value = await project(client, ref);
            requireActive(value);
            const resolved = await endpoints(client, value);
            const target = resolved[selected];
            if (!target)
                throw new ManagementError(
                    selected === 'session'
                        ? 'This project has no Session pooler endpoint; choose a direct connection'
                        : 'This project has no direct database endpoint',
                );
            // Saving a connection that cannot log in would only fail later in the Explorer.
            await verify({...target, password});
            const warnings = [...resolved.warnings];
            if (selected === 'direct')
                warnings.push(
                    'Direct connections need IPv6 connectivity or the IPv4 add-on. Switch to the Session pooler if connecting fails on another network.',
                );
            return {
                name: selected === 'direct' ? `${value.name} (direct)` : value.name,
                params: {
                    driver: 'supabase',
                    host: target.host,
                    port: target.port,
                    username: target.user,
                    password,
                    database: target.database,
                    ssl_mode: 'verify-full',
                    save_in_keychain: true,
                },
                secrets: {
                    SUPABASE_PROJECT_REF: value.ref,
                    SUPABASE_PROJECT_NAME: value.name,
                    SUPABASE_CONNECTION_MODE: selected,
                    ...(value.organization_slug
                        ? {SUPABASE_ORGANIZATION: value.organization_slug}
                        : {}),
                },
                warnings,
            };
        }
        case 'account_overview': {
            const value = await project(client, ref);
            const health = pausedStatuses.has(value.status)
                ? {available: false as const, reason: PAUSED_SERVICES}
                : await optional(() =>
                      client.get<
                          {name: string; healthy: boolean; status: string; error?: string}[]
                      >(
                          // timeout_ms is not sent: the API rejects it as a query string.
                          `/v1/projects/${ref}/health`,
                          {services: healthServices.join(',')},
                      ),
                  );
            return {
                project: summary(value),
                health: health.available
                    ? {
                          available: true,
                          services: health.value.map(({name, healthy, status}) => ({
                              name,
                              healthy,
                              status,
                          })),
                      }
                    : health,
            };
        }
        case 'account_branches': {
            const result = await service(client, ref, () =>
                client.get<
                    {
                        id: string;
                        name: string;
                        project_ref: string;
                        is_default: boolean;
                        persistent: boolean;
                        status: string;
                        git_branch?: string;
                        pr_number?: number;
                        created_at: string;
                        updated_at: string;
                    }[]
                >(`/v1/projects/${ref}/branches`),
            );
            if (!result.available) return result;
            return {
                available: true,
                branches: result.value.map((branch) => ({
                    id: branch.id,
                    name: branch.name,
                    projectRef: branch.project_ref,
                    isDefault: branch.is_default,
                    persistent: branch.persistent,
                    status: branch.status,
                    gitBranch: branch.git_branch ?? null,
                    pullRequest: branch.pr_number ?? null,
                    updatedAt: branch.updated_at,
                })),
            };
        }
        case 'account_functions': {
            const result = await service(client, ref, () =>
                client.get<
                    {
                        id: string;
                        slug: string;
                        name: string;
                        status: string;
                        version: number;
                        updated_at: number;
                        verify_jwt?: boolean;
                    }[]
                >(`/v1/projects/${ref}/functions`),
            );
            if (!result.available) return result;
            return {
                available: true,
                functions: result.value.map((item) => ({
                    slug: item.slug,
                    name: item.name,
                    status: item.status,
                    version: item.version,
                    verifyJwt: item.verify_jwt ?? null,
                    updatedAt: new Date(item.updated_at).toISOString(),
                })),
            };
        }
        case 'account_buckets': {
            const result = await service(client, ref, () =>
                client.get<
                    {
                        id: string;
                        name: string;
                        public: boolean;
                        created_at: string;
                        updated_at: string;
                    }[]
                >(`/v1/projects/${ref}/storage/buckets`),
            );
            if (!result.available) return result;
            return {
                available: true,
                buckets: result.value.map((bucket) => ({
                    id: bucket.id,
                    name: bucket.name,
                    public: bucket.public,
                    updatedAt: bucket.updated_at,
                })),
            };
        }
        case 'account_advisors': {
            const kind = args.kind === 'performance' ? 'performance' : 'security';
            if (args.kind !== kind)
                throw new ValidationError('Choose security or performance advisors');
            const result = await service(client, ref, () =>
                client.get<{
                    lints: {
                        name: string;
                        title: string;
                        level: string;
                        facing: string;
                        categories: string[];
                        description: string;
                        detail: string;
                        remediation: string;
                        cache_key: string;
                    }[];
                }>(`/v1/projects/${ref}/advisors/${kind}`),
            );
            if (!result.available) return result;
            return {
                available: true,
                lints: result.value.lints.map((lint) => ({
                    key: lint.cache_key,
                    name: lint.name,
                    title: lint.title,
                    level: lint.level,
                    categories: lint.categories,
                    // The linter escapes the backticks around object names.
                    detail: lint.detail.replace(/\\`/g, '`'),
                    remediation: lint.remediation,
                })),
            };
        }
        default:
            throw new ValidationError('Unsupported Supabase account method');
    }
}

async function verifyEndpoint(target: Endpoint): Promise<void> {
    const client = await connect(target);
    try {
        await client.query('SELECT 1');
    } finally {
        await client.end().catch(() => undefined);
    }
}
