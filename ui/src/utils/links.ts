/** Remediation links open only when they point at the Supabase documentation. */
export function remediationUrl(value: string): string | undefined {
    try {
        const url = new URL(value);
        return url.protocol === 'https:' && url.hostname === 'supabase.com' ? url.href : undefined;
    } catch {
        return undefined;
    }
}
