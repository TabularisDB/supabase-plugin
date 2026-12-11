import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handleLine, redact} from '../dist/rpc.js';
import {start} from './rpc.mjs';

test('the stdio driver answers lifecycle requests and rejects unknown methods', async () => {
    const plugin = start();
    try {
        assert.equal(await plugin.call('initialize'), null);
        assert.equal(await plugin.call('ping'), null);
        await assert.rejects(plugin.call('unknown_method'), {code: -32601});
    } finally {
        plugin.close();
    }
});

test('malformed envelopes return parse and invalid-request errors', async () => {
    const handlers = new Map([['ping', async () => null]]);
    const parse = JSON.parse(await handleLine('{not json', handlers));
    assert.equal(parse.error.code, -32700);
    const invalid = JSON.parse(
        await handleLine('{"jsonrpc":"1.0","id":4,"method":"ping"}', handlers),
    );
    assert.equal(invalid.error.code, -32600);
    assert.equal(await handleLine('   ', handlers), null);
});

test('error messages never carry connection URIs, access tokens or API keys', () => {
    const message = redact(
        'failed postgresql://postgres.abc:secret@host:5432/postgres with sbp_0123456789abcdef and sb_secret_abc-DEF and eyJhbGciOi.eyJzdWIiOi.c2lnbmF0dXJl',
    );
    assert.doesNotMatch(message, /secret@|sbp_0123|sb_secret_abc|eyJhbGciOi/);
});
