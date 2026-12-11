import type {PluginAccountImportResult} from '@tabularis/plugin-api';

export const ACCESS_TOKEN = 'SUPABASE_ACCESS_TOKEN';

export interface Organization {
    slug: string;
    name: string;
}
export interface ProjectSummary {
    ref: string;
    name: string;
    region: string;
    status: string;
    organization: string | null;
    postgresVersion: string | null;
}
interface Endpoint {
    host: string;
    port: number;
    user: string;
    database: string;
}
export interface ProjectDetails {
    project: ProjectSummary;
    session: Endpoint | null;
    direct: Endpoint | null;
    warnings: string[];
}
export type ConnectionMode = 'session' | 'direct';

export interface AccountState {
    connected: boolean | null;
    pending: boolean;
    loading?: 'projects' | 'project' | 'import';
    error?: string;
    organizations: Organization[];
    projects: ProjectSummary[];
    organization: string;
    projectRef: string;
    details?: ProjectDetails;
    mode: ConnectionMode;
    imported?: PluginAccountImportResult;
}

export const initialAccountState: AccountState = {
    connected: null,
    pending: false,
    organizations: [],
    projects: [],
    organization: '',
    projectRef: '',
    mode: 'session',
};

/** A new selection resets everything that depends on it, so stale choices cannot be imported. */
export function selectionReducer(state: AccountState, update: Partial<AccountState>): AccountState {
    const next = {...state, ...update};
    if ('organization' in update && update.organization !== state.organization)
        Object.assign(next, {projectRef: '', details: undefined, mode: 'session'});
    if ('projectRef' in update && update.projectRef !== state.projectRef)
        Object.assign(next, {details: undefined, mode: 'session'});
    return next;
}
