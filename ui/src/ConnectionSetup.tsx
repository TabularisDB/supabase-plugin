import {usePluginTranslation} from '@tabularis/plugin-api';
import {AccountWizard} from './AccountWizard';
import {Feedback} from './components/Feedback';
import {useProject} from './hooks/useProject';
import {SupabaseMark} from './SupabaseMark';
import {styles} from './styles';

/** Supabase owns sign-in and project selection, instead of a raw host/user/password form. */
export function ConnectionSetup({
    connectionId,
    isEditing,
    onConnectionCreated,
    onClose,
}: {
    connectionId: string | null;
    isEditing: boolean;
    onConnectionCreated: () => void | Promise<void>;
    onClose: () => void;
}) {
    const t = usePluginTranslation('supabase');
    return (
        <div className="sb-panel">
            <style>{styles}</style>
            <div className="sb-provider-intro">
                <h3>
                    <SupabaseMark size={18} />
                    {t('connectionSetup.title')}
                </h3>
                <p className="sb-description">{t('connectionSetup.description')}</p>
            </div>
            {isEditing && connectionId ? (
                <LinkedProject key={connectionId} connectionId={connectionId} />
            ) : (
                <AccountWizard
                    onConnected={onConnectionCreated}
                    onClose={onClose}
                    showDescription={false}
                />
            )}
        </div>
    );
}

function LinkedProject({connectionId}: {connectionId: string}) {
    const t = usePluginTranslation('supabase');
    const project = useProject(connectionId);
    return (
        <div className="sb-account">
            <h3>{t('connectionSetup.linkedTitle')}</h3>
            {project.binding && (
                <dl className="sb-meta">
                    <div>
                        <dt>{t('project.name')}</dt>
                        <dd>{project.binding.projectName ?? '—'}</dd>
                    </div>
                    <div>
                        <dt>{t('project.ref')}</dt>
                        <dd>
                            <code>{project.binding.projectRef}</code>
                        </dd>
                    </div>
                    <div>
                        <dt>{t('project.mode')}</dt>
                        <dd>
                            {project.binding.mode === 'direct'
                                ? t('account.mode.direct')
                                : t('account.mode.session')}
                        </dd>
                    </div>
                </dl>
            )}
            <p className="sb-hint">{t('connectionSetup.manageHint')}</p>
            <Feedback pending={project.pending} error={project.error} />
            {(project.needsAccount || project.projectRef) && (
                <div className="sb-row">
                    <button type="button" className="sb-button" onClick={project.connectAccount}>
                        {project.needsAccount
                            ? t('project.connectAccountAction')
                            : t('connectionSetup.replaceToken')}
                    </button>
                </div>
            )}
        </div>
    );
}
