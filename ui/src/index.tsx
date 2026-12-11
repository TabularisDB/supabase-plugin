import {useState} from 'react';
import {
    PluginExplorerSection,
    usePluginConnection,
    usePluginModal,
    usePluginTranslation,
    usePluginWorkspace,
    type SlotComponentProps,
} from '@tabularis/plugin-api';
import {AccountWizard} from './AccountWizard';
import {ConnectionSetup} from './ConnectionSetup';
import {serviceIcons, serviceIds} from './services';
import {SupabaseMark} from './SupabaseMark';
import {styles} from './styles';

const PLUGIN_ID = 'supabase';

/** One bundle serves the connection modal, the Explorer rows and the plugin settings actions. */
export default function SupabaseSlot({context}: SlotComponentProps) {
    const t = usePluginTranslation(PLUGIN_ID);
    if (context.targetPluginId && context.targetPluginId !== PLUGIN_ID) return null;
    if (!context.targetPluginId && context.driver !== PLUGIN_ID) return null;
    if (
        typeof context.isEditing === 'boolean' &&
        typeof context.onConnectionCreated === 'function' &&
        typeof context.onClose === 'function'
    )
        return (
            <ConnectionSetup
                connectionId={
                    typeof context.connectionId === 'string' ? context.connectionId : null
                }
                isEditing={context.isEditing}
                onConnectionCreated={context.onConnectionCreated as () => void | Promise<void>}
                onClose={context.onClose as () => void}
            />
        );
    if (context.targetPluginId) return <SettingsActions />;
    return (
        <PluginExplorerSection
            pluginId={PLUGIN_ID}
            providerName="Supabase"
            connectionId={
                typeof context.connectionId === 'string' ? context.connectionId : undefined
            }
            icon={<SupabaseMark size={14} />}
            items={serviceIds.map((id) => ({
                id,
                label: t(`services.${id}`),
                icon: serviceIcons[id],
            }))}
        />
    );
}

function SettingsActions() {
    const t = usePluginTranslation(PLUGIN_ID);
    const active = usePluginConnection();
    const {openWorkspace} = usePluginWorkspace(PLUGIN_ID);
    const {openModal, closeModal} = usePluginModal();
    const [error, setError] = useState<string>();
    const connectionId = active.driver === PLUGIN_ID ? active.connectionId : null;
    return (
        <>
            <style>{styles}</style>
            <button
                type="button"
                className="sb-settings-action"
                onClick={() =>
                    openModal({
                        title: t('account.title'),
                        size: 'md',
                        content: <AccountWizard onClose={closeModal} />,
                    })
                }
            >
                <SupabaseMark size={16} />
                {t('account.connectSupabase')}
            </button>
            {connectionId && (
                <button
                    type="button"
                    className="sb-settings-action"
                    onClick={() => {
                        try {
                            openWorkspace({
                                id: 'overview',
                                title: `Supabase · ${t('services.overview')}`,
                                connectionId,
                            });
                            setError(undefined);
                        } catch (cause) {
                            setError(cause instanceof Error ? cause.message : t('requestFailed'));
                        }
                    }}
                >
                    <SupabaseMark size={16} />
                    {t('manage')}
                </button>
            )}
            {error && (
                <p role="alert" className="sb-feedback is-error">
                    {error}
                </p>
            )}
        </>
    );
}
