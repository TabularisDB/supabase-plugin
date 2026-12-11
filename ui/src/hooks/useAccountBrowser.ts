import {useCallback, useEffect, useReducer, useRef} from 'react';
import {usePluginAccount} from '@tabularis/plugin-api';
import {errorMessage} from '../utils/data';
import {
    ACCESS_TOKEN,
    initialAccountState,
    selectionReducer,
    type AccountState,
    type ConnectionMode,
    type Organization,
    type ProjectDetails,
    type ProjectSummary,
} from '../utils/accountState';

export {ACCESS_TOKEN, type ConnectionMode} from '../utils/accountState';

/** Each request invalidates older ones, including those still in flight. */
export function useAccountBrowser(onImported?: () => void | Promise<void>) {
    const account = usePluginAccount('supabase');
    const {secretFields, call, connect: store, disconnect: forget, importConnection} = account;
    const [state, patch] = useReducer(selectionReducer, initialAccountState);
    const epoch = useRef(0);
    const mounted = useRef(true);
    const run = useCallback(
        async (
            operation: (current: () => boolean) => Promise<Partial<AccountState>>,
            loading?: AccountState['loading'],
        ) => {
            const request = ++epoch.current;
            const current = () => mounted.current && epoch.current === request;
            patch({pending: true, loading, error: undefined});
            try {
                const update = await operation(current);
                if (current()) patch(update);
            } catch (cause) {
                if (current()) patch({error: errorMessage(cause, 'Request failed')});
            } finally {
                if (current()) patch({pending: false, loading: undefined});
            }
        },
        [],
    );
    const listProjects = useCallback(
        (organization: string) =>
            call<{organizations: Organization[]; projects: ProjectSummary[]}>(
                'account_projects',
                organization ? {organization} : {},
            ),
        [call],
    );
    const reload = useCallback(
        () =>
            run(async (current) => {
                if (!(await secretFields()).includes(ACCESS_TOKEN))
                    return {...initialAccountState, connected: false};
                if (current()) patch({connected: true});
                return {...initialAccountState, connected: true, ...(await listProjects(''))};
            }, 'projects'),
        [listProjects, run, secretFields],
    );
    useEffect(() => {
        mounted.current = true;
        void Promise.resolve().then(reload);
        return () => {
            mounted.current = false;
            epoch.current += 1;
        };
    }, [reload]);
    const connect = useCallback(
        (token: string) =>
            run(async (current) => {
                await store({[ACCESS_TOKEN]: token});
                // The token is stored even if listing projects is then refused.
                if (current()) patch({connected: true});
                return {...initialAccountState, connected: true, ...(await listProjects(''))};
            }, 'projects'),
        [listProjects, run, store],
    );
    const disconnect = useCallback(
        () =>
            run(async () => {
                await forget();
                return {...initialAccountState, connected: false};
            }),
        [forget, run],
    );
    const selectOrganization = useCallback(
        (organization: string) => {
            patch({organization, projects: []});
            return run(
                async () => ({...(await listProjects(organization)), organization}),
                'projects',
            );
        },
        [listProjects, run],
    );
    const selectProject = useCallback(
        (projectRef: string) => {
            patch({projectRef});
            if (!projectRef) return Promise.resolve();
            return run(async () => {
                const details = await call<ProjectDetails>('account_project', {projectRef});
                return {details, mode: details.session ? 'session' : 'direct'};
            }, 'project');
        },
        [call, run],
    );
    const importProject = useCallback(
        (password: string, clearPassword: () => void) => {
            const {projectRef, mode} = state;
            return run(async (current) => {
                const imported = await importConnection({projectRef, mode, password});
                clearPassword();
                // A refresh failure must not invite a second import of a saved connection.
                if (current()) {
                    patch({imported});
                    await onImported?.();
                }
                return {imported};
            }, 'import');
        },
        [importConnection, onImported, run, state],
    );
    return {
        state,
        reload,
        connect,
        disconnect,
        selectOrganization,
        selectProject,
        selectMode: (mode: ConnectionMode) => patch({mode}),
        importProject,
    };
}
