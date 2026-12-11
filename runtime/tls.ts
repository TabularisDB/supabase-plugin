import {X509Certificate} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {rootCertificates} from 'node:tls';

/** SHA-256 fingerprint of the public "Supabase Root 2021 CA" certificate in certs/. */
export const SUPABASE_ROOT_CA_SHA256 =
    '80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA';

let cached: string[] | undefined;

/**
 * Trust anchors for Supabase Postgres endpoints: the system roots plus the pinned Supabase
 * root CA, which signs the pooler and database certificates. Verification is never disabled.
 */
export function trustedCertificates(): string[] {
    if (cached) return cached;
    const pem = readFileSync(
        new URL('../certs/supabase-root-2021-ca.crt', import.meta.url),
        'utf8',
    );
    if (new X509Certificate(pem).fingerprint256 !== SUPABASE_ROOT_CA_SHA256)
        throw new Error(
            'The bundled Supabase root certificate does not match its pinned fingerprint',
        );
    cached = [...rootCertificates, pem];
    return cached;
}
