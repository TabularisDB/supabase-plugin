import {useId, useState, type FormEvent} from 'react';
import {openUrl, usePluginTranslation} from '@tabularis/plugin-api';
import {ACCESS_TOKENS_URL} from '../utils/dashboard';
import {submitPluginForm} from '../utils/form';
import {tokenProblem} from '../utils/token';

/** The token is handed to the host secret store and the draft is cleared immediately. */
export function AccessTokenForm({
    pending,
    onSubmit,
}: {
    pending: boolean;
    onSubmit: (token: string) => Promise<void>;
}) {
    const t = usePluginTranslation('supabase');
    const id = useId();
    const [draft, setDraft] = useState('');
    const [problem, setProblem] = useState<string>();
    const submit = async (event: FormEvent) => {
        event.preventDefault();
        const issue = tokenProblem(draft);
        if (issue) {
            setProblem(t(`account.token.${issue}`));
            return;
        }
        setProblem(undefined);
        const token = draft.trim();
        setDraft('');
        await onSubmit(token);
    };
    return (
        <form className="sb-form" onSubmit={(event) => void submit(event)}>
            <div>
                <label className="sb-label" htmlFor={`${id}-token`}>
                    {t('account.token.label')}
                </label>
                <input
                    id={`${id}-token`}
                    className="sb-field"
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="sbp_…"
                    value={draft}
                    disabled={pending}
                    aria-invalid={!!problem}
                    aria-describedby={`${id}-token-hint`}
                    onChange={(event) => setDraft(event.target.value)}
                />
                <p id={`${id}-token-hint`} className="sb-hint">
                    {t('account.token.hint')}
                </p>
                {problem && (
                    <p role="alert" className="sb-feedback is-error">
                        {problem}
                    </p>
                )}
            </div>
            <div className="sb-row">
                <button
                    type="submit"
                    className="sb-button sb-button-primary"
                    disabled={pending || !draft.trim()}
                    onClick={submitPluginForm}
                >
                    {t('account.token.connect')}
                </button>
                <button
                    type="button"
                    className="sb-link"
                    onClick={() => void openUrl(ACCESS_TOKENS_URL)}
                >
                    {t('account.token.create')}
                </button>
            </div>
        </form>
    );
}
