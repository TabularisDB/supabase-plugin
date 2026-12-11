import {usePluginTranslation} from '@tabularis/plugin-api';

export function Unavailable({reason}: {reason: string}) {
    const t = usePluginTranslation('supabase');
    return (
        <p role="status" className="sb-feedback">
            {t('unavailable')} {reason}
        </p>
    );
}
