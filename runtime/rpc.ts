export type Params = Record<string, unknown>;
export type Handler = (params: Params) => Promise<unknown>;

/** JSON-RPC 2.0 error codes used by the Tabularis plugin host. */
export const ErrorCode = {
    parse: -32700,
    invalidRequest: -32600,
    methodNotFound: -32601,
    failed: -32000,
} as const;

/**
 * Remove values that may carry credentials before an error leaves the process:
 * connection URIs, Supabase personal access tokens and API keys.
 */
export function redact(message: string): string {
    return message
        .replace(/postgres(?:ql)?:\/\/\S+/gi, '[database URL]')
        .replace(/\bsbp_[A-Za-z0-9_]+/g, '[access token]')
        .replace(/\bsb_(?:secret|publishable)_[A-Za-z0-9_-]+/g, '[API key]')
        .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[JWT]');
}

function reply(id: unknown, body: {result: unknown} | {error: {code: number; message: string}}) {
    return `${JSON.stringify({jsonrpc: '2.0', id, ...body})}\n`;
}

/** Handle one newline-delimited JSON-RPC request and return the serialized response line. */
export async function handleLine(
    line: string,
    handlers: ReadonlyMap<string, Handler>,
): Promise<string | null> {
    if (!line.trim()) return null;
    let id: unknown = null;
    let code: number = ErrorCode.parse;
    try {
        const request: unknown = JSON.parse(line);
        code = ErrorCode.invalidRequest;
        if (
            !request ||
            typeof request !== 'object' ||
            Array.isArray(request) ||
            !('jsonrpc' in request) ||
            request.jsonrpc !== '2.0' ||
            !('method' in request) ||
            typeof request.method !== 'string'
        )
            throw new Error('Invalid JSON-RPC request');
        id = 'id' in request ? request.id : null;
        const params =
            'params' in request &&
            request.params &&
            typeof request.params === 'object' &&
            !Array.isArray(request.params)
                ? (request.params as Params)
                : {};
        const handler = handlers.get(request.method);
        code = ErrorCode.methodNotFound;
        if (!handler) throw new Error(`Method '${request.method}' is not implemented`);
        code = ErrorCode.failed;
        return reply(id, {result: (await handler(params)) ?? null});
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Plugin request failed';
        return reply(id, {error: {code, message: redact(message)}});
    }
}
