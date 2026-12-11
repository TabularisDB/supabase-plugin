const DASHBOARD = 'https://supabase.com/dashboard';
export const ACCESS_TOKENS_URL = `${DASHBOARD}/account/tokens`;

export type DashboardSection =
    | 'overview'
    | 'branches'
    | 'functions'
    | 'storage'
    | 'advisors/security'
    | 'advisors/performance'
    | 'database-settings';

const paths: Record<DashboardSection, string> = {
    overview: '',
    branches: '/branches',
    functions: '/functions',
    storage: '/storage/buckets',
    'advisors/security': '/advisors/security',
    'advisors/performance': '/advisors/performance',
    'database-settings': '/database/settings',
};

/** Dashboard links are built from a validated project reference only, never from API data. */
export function dashboardUrl(projectRef: unknown, section: DashboardSection = 'overview') {
    if (typeof projectRef !== 'string' || !/^[a-z]{20}$/.test(projectRef)) return undefined;
    return `${DASHBOARD}/project/${projectRef}${paths[section]}`;
}
