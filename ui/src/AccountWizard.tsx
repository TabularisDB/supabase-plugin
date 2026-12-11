import {useId, useState, type FormEvent} from 'react';
import {PluginSelect, openUrl, usePluginTranslation} from '@tabularis/plugin-api';
import {AccessTokenForm} from './components/AccessTokenForm';
import {Feedback} from './components/Feedback';
import {useAccountBrowser, type ConnectionMode} from './hooks/useAccountBrowser';
import {dashboardUrl} from './utils/dashboard';
import {submitPluginForm} from './utils/form';
import {statusLabel} from './utils/status';
import {styles} from './styles';

const pausedStatuses = new Set(['INACTIVE', 'PAUSING']);

export function AccountWizard({
    onConnected,
    onClose,
    showDescription = true,
}: {
    onConnected?: () => void | Promise<void>;
    onClose: () => void;
    /** The connection setup already introduces the flow above the wizard. */
    showDescription?: boolean;
}) {
    const t = usePluginTranslation('supabase');
    const id = useId();
    const browser = useAccountBrowser(onConnected);
    const {state} = browser;
    const [password, setPassword] = useState('');
    const details = state.details?.project.ref === state.projectRef ? state.details : undefined;
    const paused = !!details && pausedStatuses.has(details.project.status);
    const endpoint = details?.[state.mode];
    const ready = !!endpoint && !paused && !!password && !state.pending;
    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (ready) void browser.importProject(password, () => setPassword(''));
    };

    if (state.imported)
        return (
            <div className="sb-panel sb-account">
                <style>{styles}</style>
                <h3>{t('account.imported', {name: state.imported.name})}</h3>
                <p className="sb-description">{t('account.importedHint')}</p>
                {state.imported.warnings.length > 0 && (
                    <ul className="sb-warnings">
                        {state.imported.warnings.map((warning, index) => (
                            <li key={index}>{warning}</li>
                        ))}
                    </ul>
                )}
                <Feedback error={state.error} />
                <div className="sb-row">
                    <button type="button" className="sb-button sb-button-primary" onClick={onClose}>
                        {t('account.done')}
                    </button>
                </div>
            </div>
        );

    return (
        <div className="sb-panel sb-account">
            <style>{styles}</style>
            {showDescription && <p className="sb-description">{t('account.description')}</p>}
            {state.connected === false && (
                <AccessTokenForm pending={state.pending} onSubmit={browser.connect} />
            )}
            {state.connected && (
                <>
                    <div className="sb-connected">
                        <span className="sb-badge is-ok">
                            <span className="sb-dot is-ok" />
                            {t('account.connected')}
                        </span>
                        <button
                            type="button"
                            className="sb-button sb-button-quiet"
                            disabled={state.pending}
                            onClick={() => void browser.disconnect()}
                        >
                            {t('account.disconnect')}
                        </button>
                    </div>
                    <form className="sb-form" onSubmit={submit}>
                        <div className="sb-columns">
                            <div>
                                <label className="sb-label" htmlFor={`${id}-org`}>
                                    {t('account.organization')}
                                </label>
                                <PluginSelect
                                    id={`${id}-org`}
                                    value={state.organization}
                                    disabled={state.pending}
                                    onChange={(value) => void browser.selectOrganization(value)}
                                    options={[
                                        {value: '', label: t('account.allOrganizations')},
                                        ...state.organizations.map((org) => ({
                                            value: org.slug,
                                            label: org.name,
                                        })),
                                    ]}
                                />
                            </div>
                            <div>
                                <label className="sb-label" htmlFor={`${id}-project`}>
                                    {t('account.project')}
                                </label>
                                <PluginSelect
                                    id={`${id}-project`}
                                    value={state.projectRef}
                                    placeholder={t('account.chooseProject')}
                                    loading={state.loading === 'projects'}
                                    loadingLabel={t('account.loadingProjects')}
                                    disabled={state.pending || !state.projects.length}
                                    onChange={(value) => void browser.selectProject(value)}
                                    options={state.projects.map((project) => ({
                                        value: project.ref,
                                        label: project.name,
                                        description: `${project.region} · ${statusLabel(t, project.status)}`,
                                    }))}
                                />
                            </div>
                        </div>
                        {!state.pending && !state.error && state.projects.length === 0 && (
                            <p className="sb-hint">{t('account.noProjects')}</p>
                        )}
                        {paused && details && (
                            <p role="alert" className="sb-feedback is-error">
                                {t('account.paused')}{' '}
                                <button
                                    type="button"
                                    className="sb-link"
                                    onClick={() => {
                                        const url = dashboardUrl(details.project.ref);
                                        if (url) void openUrl(url);
                                    }}
                                >
                                    {t('openDashboard')}
                                </button>
                            </p>
                        )}
                        {details && !paused && (
                            <>
                                <fieldset className="sb-choices">
                                    <legend>{t('account.mode.label')}</legend>
                                    {(['session', 'direct'] as ConnectionMode[]).map((mode) => {
                                        const target = details[mode];
                                        return (
                                            <label key={mode} className="sb-choice">
                                                <input
                                                    type="radio"
                                                    name={`${id}-mode`}
                                                    value={mode}
                                                    checked={state.mode === mode}
                                                    disabled={state.pending || !target}
                                                    onChange={() => browser.selectMode(mode)}
                                                />
                                                <div>
                                                    <strong>{t(`account.mode.${mode}`)}</strong>
                                                    <span>
                                                        {target
                                                            ? `${target.host}:${target.port} · ${target.user}`
                                                            : t('account.mode.unavailable')}
                                                    </span>
                                                    <br />
                                                    <span>{t(`account.mode.${mode}Hint`)}</span>
                                                </div>
                                            </label>
                                        );
                                    })}
                                </fieldset>
                                <div>
                                    <label className="sb-label" htmlFor={`${id}-password`}>
                                        {t('account.password.label')}
                                    </label>
                                    <input
                                        id={`${id}-password`}
                                        className="sb-field"
                                        type="password"
                                        autoComplete="off"
                                        required
                                        maxLength={1024}
                                        value={password}
                                        disabled={state.pending}
                                        aria-describedby={`${id}-password-hint`}
                                        onChange={(event) => setPassword(event.target.value)}
                                    />
                                    <p id={`${id}-password-hint`} className="sb-hint">
                                        {t('account.password.hint')}{' '}
                                        <button
                                            type="button"
                                            className="sb-link"
                                            onClick={() => {
                                                const url = dashboardUrl(
                                                    details.project.ref,
                                                    'database-settings',
                                                );
                                                if (url) void openUrl(url);
                                            }}
                                        >
                                            {t('account.password.reset')}
                                        </button>
                                    </p>
                                </div>
                                {details.warnings.length > 0 && (
                                    <ul className="sb-warnings">
                                        {details.warnings.map((warning, index) => (
                                            <li key={index}>{warning}</li>
                                        ))}
                                    </ul>
                                )}
                            </>
                        )}
                        <div className="sb-actions">
                            <button
                                type="button"
                                className="sb-button sb-button-quiet"
                                disabled={state.pending}
                                onClick={() => void browser.reload()}
                            >
                                {t('refresh')}
                            </button>
                            <button
                                type="submit"
                                className="sb-button sb-button-primary"
                                disabled={!ready}
                                onClick={submitPluginForm}
                            >
                                {state.loading === 'import'
                                    ? t('account.importing')
                                    : t('account.import')}
                            </button>
                        </div>
                    </form>
                </>
            )}
            <Feedback
                pending={
                    state.pending && state.loading !== 'projects' && state.loading !== 'import'
                }
                error={state.error}
            />
        </div>
    );
}
