import {usePluginTranslation} from '@tabularis/plugin-api';

export function RefreshButton({pending, onClick}: {pending: boolean; onClick: () => void}) {
    const t = usePluginTranslation('supabase');
    return (
        <button type="button" className="sb-button" disabled={pending} onClick={onClick}>
            {t('refresh')}
        </button>
    );
}
