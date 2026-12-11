import {useCallback, useEffect, useReducer, useState} from 'react';
import {
    usePluginAccount,
    usePluginModal,
    usePluginRpc,
    usePluginTranslation,
} from '@tabularis/plugin-api';
import {ManageAccount} from '../components/ManageAccount';
import {errorMessage} from '../utils/data';
import {ACCESS_TOKEN} from '../utils/accountState';

export interface Binding {
    projectRef: string | null;
    projectName: string | null;
    organization: string | null;
    mode: string | null;
}
interface Resolution {
    connectionId: string;
    binding?: Binding;
    pending: boolean;
    error?: string;
    needsAccount?: boolean;
}

/**
 * Resolve the connection's project once, then bind every account call to it. The account
 * token itself never reaches this code; the host adds it to account-scope requests.
 */
export function useProject(connectionId: string) {
    const t = usePluginTranslation('supabase');
    const account = usePluginAccount('supabase');
    const rpc = usePluginRpc('supabase', connectionId);
    const {openModal, closeModal} = usePluginModal();
    const [revision, reload] = useReducer((value: number) => value + 1, 0);
    const [resolution, setResolution] = useState<Resolution>({connectionId, pending: true});
    useEffect(() => {
        let active = true;
        void Promise.resolve()
            .then(async () => {
                if (active) setResolution({connectionId, pending: true});
                const binding = await rpc.call<Binding>('supabase_context');
                if (!binding.projectRef) throw new Error(t('project.missingBinding'));
                const stored = (await account.secretFields()).includes(ACCESS_TOKEN);
                if (active)
                    setResolution({
                        connectionId,
                        binding,
                        pending: false,
                        needsAccount: !stored,
                        error: stored ? undefined : t('project.connectAccount'),
                    });
            })
            .catch((cause: unknown) => {
                if (active)
                    setResolution({
                        connectionId,
                        pending: false,
                        error: errorMessage(cause, t('requestFailed')),
                    });
            });
        return () => {
            active = false;
        };
    }, [account, connectionId, revision, rpc, t]);
    const current = resolution.connectionId === connectionId ? resolution : undefined;
    const projectRef = current?.needsAccount ? null : (current?.binding?.projectRef ?? null);
    const call = useCallback(
        <T,>(method: string, args: Record<string, unknown> = {}) =>
            projectRef
                ? account.call<T>(method, {...args, projectRef})
                : Promise.reject(new Error(t('project.connectAccount'))),
        [account, projectRef, t],
    );
    const connectAccount = useCallback(
        () =>
            openModal({
                title: t('account.title'),
                size: 'sm',
                content: (
                    <ManageAccount
                        onConnected={() => {
                            closeModal();
                            reload();
                        }}
                    />
                ),
            }),
        [closeModal, openModal, t],
    );
    return {
        binding: current?.binding,
        projectRef,
        call,
        reload,
        connectAccount,
        needsAccount: !!current?.needsAccount,
        pending: !current || current.pending,
        error: current?.error,
    };
}
