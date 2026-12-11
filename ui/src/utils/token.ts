/** Personal access tokens start with sbp_; anything else is most likely an API key. */
export function tokenProblem(value: string): 'empty' | 'apiKey' | 'format' | null {
    const token = value.trim();
    if (!token) return 'empty';
    if (/^(sb_(secret|publishable)_|eyJ)/.test(token)) return 'apiKey';
    if (!/^[A-Za-z0-9._-]{16,4096}$/.test(token)) return 'format';
    return null;
}
