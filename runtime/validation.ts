import type {Params} from './rpc.js';

/** Validation errors carry only fixed text, never user input or remote response bodies. */
export class ValidationError extends Error {}

export function text(value: unknown, label: string): string {
    if (typeof value !== 'string' || !value.trim())
        throw new ValidationError(`${label} must be a non-empty string`);
    return value;
}

export function identifier(value: string): string {
    return `"${value.replaceAll('"', '""')}"`;
}

/** Supabase project references are 20 lowercase letters. */
export function projectRef(value: unknown): string {
    if (typeof value !== 'string' || !/^[a-z]{20}$/.test(value))
        throw new ValidationError('Invalid Supabase project reference');
    return value;
}

export function slug(value: unknown, label: string): string {
    if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,96}$/.test(value))
        throw new ValidationError(`Invalid ${label}`);
    return value;
}

export function object(value: unknown, label: string): Params {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        throw new ValidationError(`Invalid ${label}`);
    return value as Params;
}

/** Secrets arrive from the host as a flat object of non-empty strings. */
export function stringRecord(value: unknown, label: string): Record<string, string> {
    const result: Record<string, string> = {};
    for (const [key, entry] of Object.entries(object(value, label))) {
        if (typeof entry !== 'string') throw new ValidationError(`Invalid ${label}`);
        result[key] = entry;
    }
    return result;
}

/** A credential typed by a person: no control characters, bounded length. */
export function secret(value: unknown, label: string, maxLength = 1024): string {
    if (
        typeof value !== 'string' ||
        !value ||
        value.length > maxLength ||
        // eslint-disable-next-line no-control-regex -- control characters are never valid here.
        /[\x00-\x1f\x7f]/.test(value)
    )
        throw new ValidationError(`Invalid ${label}`);
    return value;
}
