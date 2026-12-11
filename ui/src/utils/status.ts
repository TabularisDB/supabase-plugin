import type {PluginTranslator} from '@tabularis/plugin-api';

const known = new Set([
    'ACTIVE_HEALTHY',
    'ACTIVE_UNHEALTHY',
    'COMING_UP',
    'GOING_DOWN',
    'INACTIVE',
    'INIT_FAILED',
    'PAUSING',
    'RESTORING',
    'UPGRADING',
    'UNKNOWN',
]);

/** Translate known project states; unknown states from newer API versions are shown as is. */
export function statusLabel(t: PluginTranslator, status: string): string {
    return known.has(status) ? t(`status.${status}`) : status;
}

export function statusTone(status: string): 'ok' | 'warning' | 'error' {
    if (status === 'ACTIVE_HEALTHY') return 'ok';
    if (status === 'ACTIVE_UNHEALTHY' || status === 'INIT_FAILED') return 'error';
    return 'warning';
}
