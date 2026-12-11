import {test} from 'node:test';
import assert from 'node:assert/strict';
import {X509Certificate} from 'node:crypto';
import {readFileSync} from 'node:fs';
import net from 'node:net';
import tls from 'node:tls';
import {SUPABASE_ROOT_CA_SHA256, trustedCertificates} from '../dist/tls.js';
import {connectionFailure} from '../dist/database.js';

test('the bundled Supabase root CA matches its pinned fingerprint and extends the system roots', () => {
    const pem = readFileSync(
        new URL('../certs/supabase-root-2021-ca.crt', import.meta.url),
        'utf8',
    );
    const certificate = new X509Certificate(pem);
    assert.equal(certificate.fingerprint256, SUPABASE_ROOT_CA_SHA256);
    assert.match(certificate.subject, /CN=Supabase Root 2021 CA/);
    assert(certificate.ca);
    const trusted = trustedCertificates();
    assert.equal(trusted.at(-1), pem);
    assert.equal(trusted.length, tls.rootCertificates.length + 1);
});

test('connection failures map to fixed messages without hosts, users or passwords', () => {
    const cases = [
        [
            {code: '28P01', message: 'password authentication failed for user "postgres.abc"'},
            /password/,
        ],
        [{code: 'XX000', message: 'Tenant or user not found'}, /does not recognise/],
        [
            {code: 'XX000', message: '(ENOTFOUND) tenant/user postgres.abc not found'},
            /does not recognise/,
        ],
        [{code: 'ENETUNREACH', message: 'connect ENETUNREACH 2a05:d014::1:5432'}, /IPv6/],
        [{code: 'ENOTFOUND', message: 'getaddrinfo ENOTFOUND db.abc.supabase.co'}, /resolved/],
        [{message: 'self-signed certificate in certificate chain'}, /certificate/],
        [{message: 'Connection terminated due to connection timeout'}, /timed out/],
    ];
    for (const [cause, pattern] of cases) {
        const error = connectionFailure(Object.assign(new Error(cause.message), cause));
        assert.match(error.message, pattern);
        assert.doesNotMatch(error.message, /postgres\.abc|supabase\.co|2a05/);
    }
});

/**
 * Opt-in: complete a real PostgreSQL TLS handshake with a Supabase pooler, using only the
 * bundled trust anchors and full host name verification. It needs no credentials.
 */
test(
    'a live Supabase pooler certificate verifies against the bundled CA',
    {skip: !process.env.SUPABASE_LIVE_TLS},
    async () => {
        const host = process.env.SUPABASE_LIVE_TLS_HOST ?? 'aws-0-eu-central-1.pooler.supabase.com';
        const socket = net.connect(5432, host);
        await new Promise((resolve, reject) => {
            socket.once('connect', resolve);
            socket.once('error', reject);
        });
        // SSLRequest: length 8, code 80877103. The server answers 'S' before the TLS handshake.
        const request = Buffer.alloc(8);
        request.writeInt32BE(8, 0);
        request.writeInt32BE(80877103, 4);
        socket.write(request);
        const answer = await new Promise((resolve) => socket.once('data', resolve));
        assert.equal(String.fromCharCode(answer[0]), 'S');
        const secure = tls.connect({socket, servername: host, ca: trustedCertificates()});
        await new Promise((resolve, reject) => {
            secure.once('secureConnect', resolve);
            secure.once('error', reject);
        });
        assert.equal(secure.authorized, true);
        assert.match(secure.getPeerCertificate(true).issuerCertificate.subject.CN, /Supabase/);
        secure.destroy();
    },
);

/**
 * Opt-in: run the runtime's own connect() against a real pooler with a made-up project user.
 * Reaching the pooler's "unknown tenant" answer proves TLS and host name checks passed.
 */
test(
    'the runtime reaches a live Supabase pooler over verified TLS',
    {skip: !process.env.SUPABASE_LIVE_TLS},
    async () => {
        const {connect} = await import('../dist/database.js');
        await assert.rejects(
            connect({
                host:
                    process.env.SUPABASE_LIVE_TLS_HOST ?? 'aws-0-eu-central-1.pooler.supabase.com',
                port: 5432,
                user: 'postgres.aaaaaaaaaaaaaaaaaaaa',
                password: 'not-a-real-password',
                database: 'postgres',
            }),
            /does not recognise this project user/,
        );
    },
);
