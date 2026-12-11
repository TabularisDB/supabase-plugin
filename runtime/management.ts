import {ValidationError} from './validation.js';

export const MANAGEMENT_API = 'https://api.supabase.com';
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

/** Messages are fixed text: Management API bodies can echo tokens or connection details. */
export class ManagementError extends Error {
    constructor(
        message: string,
        readonly status?: number,
    ) {
        super(message);
    }
}

export function accessToken(value: unknown): string {
    if (typeof value !== 'string' || !/^[A-Za-z0-9._-]{16,4096}$/.test(value))
        throw new ValidationError(
            'A Supabase access token is required; create one under Account › Access Tokens',
        );
    return value;
}

function failure(status: number): ManagementError {
    if (status === 401)
        return new ManagementError('The Supabase access token is invalid or has expired', status);
    if (status === 403)
        return new ManagementError(
            'The Supabase access token does not have permission for this resource',
            status,
        );
    if (status === 404)
        return new ManagementError(
            'The Supabase resource was not found or is unavailable to this token',
            status,
        );
    if (status === 429)
        return new ManagementError(
            'The Supabase Management API rate limit was reached; try again in a minute',
            status,
        );
    if (status >= 500)
        return new ManagementError(
            `The Supabase Management API is unavailable (HTTP ${status})`,
            status,
        );
    return new ManagementError(`The Supabase Management API returned HTTP ${status}`, status);
}

export interface ManagementClient {
    get<T>(path: string, query?: Record<string, string>): Promise<T>;
}

export function managementClient(
    token: string,
    fetcher: typeof fetch = globalThis.fetch,
): ManagementClient {
    const authorization = `Bearer ${accessToken(token)}`;
    return {
        async get<T>(path: string, query?: Record<string, string>): Promise<T> {
            if (!path.startsWith('/v1/')) throw new ManagementError('Invalid Management API path');
            const url = new URL(path, MANAGEMENT_API);
            for (const [key, value] of Object.entries(query ?? {}))
                url.searchParams.set(key, value);
            let response: Response;
            try {
                response = await fetcher(url, {
                    headers: {authorization, accept: 'application/json'},
                    redirect: 'error',
                    signal: AbortSignal.timeout(15000),
                });
            } catch (error) {
                if (error instanceof Error && error.name === 'TimeoutError')
                    throw new ManagementError('The Supabase Management API request timed out');
                throw new ManagementError('The Supabase Management API could not be reached');
            }
            if (!response.ok) {
                await response.body?.cancel().catch(() => undefined);
                throw failure(response.status);
            }
            const length = Number(response.headers.get('content-length') ?? 0);
            if (length > MAX_RESPONSE_BYTES)
                throw new ManagementError('The Supabase Management API response is too large');
            const body = await response.text();
            if (body.length > MAX_RESPONSE_BYTES)
                throw new ManagementError('The Supabase Management API response is too large');
            try {
                return JSON.parse(body) as T;
            } catch {
                throw new ManagementError('The Supabase Management API returned invalid JSON');
            }
        },
    };
}

/** Optional (beta or plan-dependent) endpoints report unavailability instead of failing. */
export async function optional<T>(
    action: () => Promise<T>,
): Promise<{value: T; available: true} | {available: false; reason: string}> {
    try {
        return {value: await action(), available: true};
    } catch (error) {
        if (error instanceof ManagementError && error.status === 401) throw error;
        return {
            available: false,
            reason: error instanceof ManagementError ? error.message : 'The service is unavailable',
        };
    }
}
