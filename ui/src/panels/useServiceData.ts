import {useCallback, useEffect} from 'react';
import {useTask} from '../hooks/useTask';
import type {Project} from './types';

/** Load one account-scoped resource for the bound project, and reload it on demand. */
export function useServiceData<T>(
    project: Project,
    method: string,
    args: Record<string, unknown> = {},
) {
    const task = useTask<T>();
    const {run} = task;
    const {call} = project;
    const key = JSON.stringify(args);
    const load = useCallback(
        () => run(() => call<T>(method, JSON.parse(key) as Record<string, unknown>)),
        [call, key, method, run],
    );
    useEffect(() => {
        void Promise.resolve().then(load);
    }, [load]);
    return {...task, load};
}
