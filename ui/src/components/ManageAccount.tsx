import {useState} from 'react';
import {usePluginAccount, usePluginTranslation} from '@tabularis/plugin-api';
import {ACCESS_TOKEN} from '../utils/accountState';
import {AccessTokenForm} from './AccessTokenForm';
import {Feedback} from './Feedback';
import {styles} from '../styles';

/** Store or replace the account token without importing a new connection. */
export function ManageAccount({onConnected}: {onConnected: () => void}) {
    const t = usePluginTranslation('supabase');
    const account = usePluginAccount('supabase');
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string>();
    return (
        <div className="sb-panel sb-account">
            <style>{styles}</style>
            <p className="sb-description">{t('account.manageDescription')}</p>
            <AccessTokenForm
                pending={pending}
                onSubmit={async (token) => {
                    setPending(true);
                    setError(undefined);
                    try {
                        await account.connect({[ACCESS_TOKEN]: token});
                        // Fail early if the token cannot read the account.
                        await account.call('account_projects');
                        onConnected();
                    } catch (cause) {
                        setError(cause instanceof Error ? cause.message : t('requestFailed'));
                    } finally {
                        setPending(false);
                    }
                }}
            />
            <Feedback error={error} />
        </div>
    );
}
