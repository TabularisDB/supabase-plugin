import {useState} from 'react';
import {openUrl, usePluginTranslation} from '@tabularis/plugin-api';
import {Feedback} from '../components/Feedback';
import {remediationUrl} from '../utils/links';
import {codeSegments} from '../utils/text';
import {PanelSection} from '../components/PanelSection';
import {RefreshButton} from './RefreshButton';
import type {Optional, Project} from './types';
import {Unavailable} from './Unavailable';
import {useServiceData} from './useServiceData';

type Kind = 'security' | 'performance';
interface Lint {
    key: string;
    name: string;
    title: string;
    level: string;
    categories: string[];
    detail: string;
    remediation: string;
}
const tones: Record<string, string> = {ERROR: 'is-error', WARN: 'is-warning', INFO: ''};

export function Advisors({project}: {project: Project}) {
    const t = usePluginTranslation('supabase');
    const [kind, setKind] = useState<Kind>('security');
    return (
        <>
            <div className="sb-row" role="group" aria-label={t('advisors.kind')}>
                {(['security', 'performance'] as Kind[]).map((value) => (
                    <button
                        key={value}
                        type="button"
                        className={`sb-button${kind === value ? ' sb-button-primary' : ''}`}
                        aria-pressed={kind === value}
                        onClick={() => setKind(value)}
                    >
                        {t(`advisors.${value}`)}
                    </button>
                ))}
            </div>
            <AdvisorList key={kind} project={project} kind={kind} />
        </>
    );
}

function AdvisorList({project, kind}: {project: Project; kind: Kind}) {
    const t = usePluginTranslation('supabase');
    const result = useServiceData<Optional<{lints: Lint[]}>>(project, 'account_advisors', {kind});
    const data = result.data;
    return (
        <PanelSection
            title={t(`advisors.${kind}`)}
            hint={t('advisors.hint')}
            actions={<RefreshButton pending={result.pending} onClick={() => void result.load()} />}
        >
            <Feedback pending={result.pending} error={result.error} />
            {data && !data.available && <Unavailable reason={data.reason} />}
            {data?.available && !data.lints.length && (
                <p className="sb-hint">{t('advisors.empty')}</p>
            )}
            {data?.available &&
                data.lints.map((lint) => {
                    const url = remediationUrl(lint.remediation);
                    return (
                        <article key={lint.key} className="sb-lint">
                            <div className="sb-lint-title">
                                <span className={`sb-badge ${tones[lint.level] ?? ''}`}>
                                    {lint.level}
                                </span>
                                <strong>{lint.title}</strong>
                            </div>
                            <p>
                                {codeSegments(lint.detail).map((segment, index) =>
                                    segment.code ? (
                                        <code key={index}>{segment.text}</code>
                                    ) : (
                                        <span key={index}>{segment.text}</span>
                                    ),
                                )}
                            </p>
                            {url && (
                                <button
                                    type="button"
                                    className="sb-link"
                                    onClick={() => void openUrl(url)}
                                >
                                    {t('advisors.remediation')}
                                </button>
                            )}
                        </article>
                    );
                })}
        </PanelSection>
    );
}
