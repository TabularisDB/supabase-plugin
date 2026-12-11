import {
    PluginWorkspaceShell,
    openUrl,
    usePluginTranslation,
    type SlotComponentProps,
} from '@tabularis/plugin-api';
import type {ReactNode} from 'react';
import {Feedback} from './components/Feedback';
import {useProject} from './hooks/useProject';
import {Advisors} from './panels/Advisors';
import {Branches} from './panels/Branches';
import {Functions} from './panels/Functions';
import {Overview} from './panels/Overview';
import {Storage} from './panels/Storage';
import {isServiceId, type ServiceId} from './services';
import {dashboardUrl, type DashboardSection} from './utils/dashboard';
import {styles} from './styles';

const sections: Record<ServiceId, DashboardSection> = {
    overview: 'overview',
    branches: 'branches',
    functions: 'functions',
    storage: 'storage',
    advisors: 'advisors/security',
};

export default function SupabaseWorkspace({context}: SlotComponentProps) {
    const t = usePluginTranslation('supabase');
    if (context.driver !== 'supabase') return null;
    const service = context.workspaceId;
    const connectionId = typeof context.connectionId === 'string' ? context.connectionId : null;
    if (!isServiceId(service)) return <p role="status">{t('unknownService')}</p>;
    if (!connectionId) return <p role="status">{t('noConnection')}</p>;
    return (
        <Workspace
            key={`${connectionId}:${service}`}
            connectionId={connectionId}
            connectionName={
                typeof context.connectionName === 'string' ? context.connectionName : undefined
            }
            service={service}
        />
    );
}

function Workspace({
    connectionId,
    connectionName,
    service,
}: {
    connectionId: string;
    connectionName?: string;
    service: ServiceId;
}) {
    const t = usePluginTranslation('supabase');
    const project = useProject(connectionId);
    const url = dashboardUrl(project.binding?.projectRef, sections[service]);
    let content: ReactNode;
    if (!project.projectRef)
        content = (
            <>
                <Feedback pending={project.pending} error={project.error} />
                {project.needsAccount && (
                    <button type="button" className="sb-button" onClick={project.connectAccount}>
                        {t('project.connectAccountAction')}
                    </button>
                )}
            </>
        );
    else if (service === 'overview')
        content = <Overview connectionId={connectionId} project={project} />;
    else if (service === 'branches') content = <Branches project={project} />;
    else if (service === 'functions') content = <Functions project={project} />;
    else if (service === 'storage') content = <Storage project={project} />;
    else content = <Advisors project={project} />;
    return (
        <div className="sb-panel">
            <style>{styles}</style>
            <PluginWorkspaceShell
                title={t(`services.${service}`)}
                subtitle={project.binding?.projectName ?? connectionName ?? t('selectedConnection')}
                actions={
                    url ? (
                        <button type="button" className="sb-link" onClick={() => void openUrl(url)}>
                            {t('openDashboard')}
                        </button>
                    ) : undefined
                }
            >
                {content}
            </PluginWorkspaceShell>
        </div>
    );
}
