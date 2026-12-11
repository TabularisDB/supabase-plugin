import {describe, expect, it} from 'vitest';
import {initialAccountState, selectionReducer} from '../src/utils/accountState';
import {dashboardUrl} from '../src/utils/dashboard';
import {objectRows} from '../src/utils/data';
import {remediationUrl} from '../src/utils/links';
import {statusTone} from '../src/utils/status';
import {codeSegments} from '../src/utils/text';
import {tokenProblem} from '../src/utils/token';

const ref = 'abcdefghijklmnopqrst';

describe('dashboard links', () => {
    it('builds links only from a valid project reference', () => {
        expect(dashboardUrl(ref)).toBe(`https://supabase.com/dashboard/project/${ref}`);
        expect(dashboardUrl(ref, 'advisors/security')).toBe(
            `https://supabase.com/dashboard/project/${ref}/advisors/security`,
        );
        for (const value of ['../../account', `${ref}/x`, 'ABCDEFGHIJKLMNOPQRST', null, 7])
            expect(dashboardUrl(value)).toBeUndefined();
    });

    it('opens advisor remediation only on the Supabase website', () => {
        expect(remediationUrl('https://supabase.com/docs/guides/database/database-linter')).toBe(
            'https://supabase.com/docs/guides/database/database-linter',
        );
        for (const value of [
            'http://supabase.com/docs',
            'https://supabase.com.evil.example/docs',
            'javascript:alert(1)',
            'not a url',
        ])
            expect(remediationUrl(value)).toBeUndefined();
    });
});

describe('access tokens', () => {
    it('accepts personal access tokens and explains API keys', () => {
        expect(tokenProblem('  sbp_0123456789abcdef0123456789abcdef ')).toBeNull();
        expect(tokenProblem('')).toBe('empty');
        expect(tokenProblem('sb_secret_abc123')).toBe('apiKey');
        expect(tokenProblem('eyJhbGciOiJIUzI1NiJ9.e30.sig')).toBe('apiKey');
        expect(tokenProblem('has spaces in the middle of it')).toBe('format');
    });
});

describe('account selection', () => {
    it('clears the project and endpoint choice when the organization changes', () => {
        const selected = {
            ...initialAccountState,
            organization: 'acme',
            projectRef: ref,
            mode: 'direct' as const,
            details: {
                project: {
                    ref,
                    name: 'Shop',
                    region: 'eu',
                    status: 'ACTIVE_HEALTHY',
                    organization: 'acme',
                    postgresVersion: '17',
                },
                session: null,
                direct: null,
                warnings: [],
            },
        };
        const next = selectionReducer(selected, {organization: 'zeta'});
        expect(next.projectRef).toBe('');
        expect(next.details).toBeUndefined();
        expect(next.mode).toBe('session');
        expect(selectionReducer(selected, {pending: true}).details).toBe(selected.details);
        expect(
            selectionReducer(selected, {projectRef: 'zzzzzzzzzzzzzzzzzzzz'}).details,
        ).toBeUndefined();
    });
});

describe('data helpers', () => {
    it('keeps the requested column order and joins arrays', () => {
        expect(objectRows([{b: 2, a: ['x', 'y']}, {a: null}], ['a', 'b'])).toEqual({
            columns: ['a', 'b'],
            rows: [
                ['x, y', 2],
                [null, null],
            ],
        });
        expect(statusTone('ACTIVE_HEALTHY')).toBe('ok');
        expect(statusTone('INACTIVE')).toBe('warning');
        expect(statusTone('INIT_FAILED')).toBe('error');
    });
});

describe('linter text', () => {
    it('marks backtick-quoted names as code', () => {
        expect(codeSegments('Table `public.orders` has RLS disabled')).toEqual([
            {text: 'Table ', code: false},
            {text: 'public.orders', code: true},
            {text: ' has RLS disabled', code: false},
        ]);
    });
    it('keeps text with an unmatched backtick as plain text', () => {
        expect(codeSegments('a ` b')).toEqual([{text: 'a ` b', code: false}]);
        expect(codeSegments('plain')).toEqual([{text: 'plain', code: false}]);
    });
});
