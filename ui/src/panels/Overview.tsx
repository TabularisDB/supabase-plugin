import {useEffect} from 'react';
import {usePluginRpc, usePluginTranslation} from '@tabularis/plugin-api';
import {Feedback} from '../components/Feedback';
import {PanelSection} from '../components/PanelSection';
import {useTask} from '../hooks/useTask';
import {statusLabel, statusTone} from '../utils/status';
import {RefreshButton} from './RefreshButton';
import type {Optional, Project} from './types';
import {Unavailable} from './Unavailable';
import {useServiceData} from './useServiceData';

const healthServices = new Set(['db', 'pooler', 'auth', 'rest', 'realtime', 'storage']);

interface OverviewData {
    project: {
        ref: string;
        name: string;
        region: string;
        status: string;
        postgresVersion: string | null;
    };
    health: Optional<{services: {name: string; healthy: boolean; status: string}[]}>;
}
interface Status {
    database: string | null;
    user: string | null;
    version: string | null;
}

export function Overview({connectionId, project}: {connectionId: string; project: Project}) {
    const t = usePluginTranslation('supabase');
    const overview = useServiceData<OverviewData>(project, 'account_overview');
    const {call} = usePluginRpc('supabase', connectionId);
    const status = useTask<Status>();
    const {run} = status;
    useEffect(() => {
        void Promise.resolve().then(() => run(() => call<Status>('supabase_status')));
    }, [call, run]);
    const data = overview.data;
    return (
        <>
            <Feedback pending={overview.pending} error={overview.error} />
            {data && (
                <>
                    <dl className="sb-summary">
                        <div>
                            <dt>{t('project.status')}</dt>
                            <dd>
                                <span className={`sb-badge is-${statusTone(data.project.status)}`}>
                                    {statusLabel(t, data.project.status)}
                                </span>
                            </dd>
                        </div>
                        <div>
                            <dt>{t('project.region')}</dt>
                            <dd>{data.project.region}</dd>
                        </div>
                        <div>
                            <dt>{t('project.postgres')}</dt>
                            <dd>{data.project.postgresVersion ?? '—'}</dd>
                        </div>
                        <div>
                            <dt>{t('project.mode')}</dt>
                            <dd>
                                {project.binding?.mode === 'direct'
                                    ? t('account.mode.direct')
                                    : t('account.mode.session')}
                            </dd>
                        </div>
                    </dl>
                    <PanelSection
                        title={t('overview.health')}
                        hint={t('overview.healthHint')}
                        actions={
                            <RefreshButton
                                pending={overview.pending}
                                onClick={() => void overview.load()}
                            />
                        }
                    >
                        {data.health.available ? (
                            <ul className="sb-list">
                                {data.health.services.map((service) => (
                                    <li key={service.name}>
                                        <span
                                            className={`sb-dot ${service.healthy ? 'is-ok' : 'is-warning'}`}
                                        />
                                        <span className="sb-grow">
                                            {healthServices.has(service.name)
                                                ? t(`overview.services.${service.name}`)
                                                : service.name}
                                        </span>
                                        <span className="sb-badge">
                                            {service.healthy
                                                ? t('overview.healthy')
                                                : statusLabel(t, service.status)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <Unavailable reason={data.health.reason} />
                        )}
                    </PanelSection>
                </>
            )}
            <PanelSection title={t('overview.connection')} hint={t('overview.connectionHint')}>
                <Feedback pending={status.pending} error={status.error} />
                {status.data && (
                    <dl className="sb-meta">
                        <div>
                            <dt>{t('project.ref')}</dt>
                            <dd>
                                <code>{project.projectRef}</code>
                            </dd>
                        </div>
                        <div>
                            <dt>{t('overview.database')}</dt>
                            <dd>{status.data.database ?? '—'}</dd>
                        </div>
                        <div>
                            <dt>{t('overview.user')}</dt>
                            <dd>
                                <code>{status.data.user ?? '—'}</code>
                            </dd>
                        </div>
                        <div>
                            <dt>{t('overview.server')}</dt>
                            <dd>{status.data.version ?? '—'}</dd>
                        </div>
                    </dl>
                )}
            </PanelSection>
        </>
    );
}
