import {usePluginTranslation} from '@tabularis/plugin-api';

export function Feedback({pending, error}: {pending?: boolean; error?: string}) {
    const t = usePluginTranslation('supabase');
    return (
        <>
            {pending && (
                <p role="status" className="sb-feedback sb-pending">
                    {t('loading')}
                </p>
            )}
            {error && (
                <p role="alert" className="sb-feedback is-error">
                    {error}
                </p>
            )}
        </>
    );
}
