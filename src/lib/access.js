/**
 * Verifies Cloudflare Access application tokens (RS256 JWTs) with WebCrypto, so it runs unchanged in the Worker and
 * in Node tests. Access already blocks unauthenticated visitors at the edge; checking the token here as well means the
 * private dashboard fails closed if the Access application is ever removed or misconfigured.
 *
 * Workers with static assets don't receive `ctx.access`, hence verifying the `Cf-Access-Jwt-Assertion` header directly:
 * https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
 */

const ALG = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const LEEWAY_S = 60;
const KEYS_TTL_MS = 60 * 60 * 1000;
const UNKNOWN_KID_REFETCH_MS = 60 * 1000;
const HOST = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

/** `igac`, `igac.cloudflareaccess.com` or `https://igac.cloudflareaccess.com/` → `https://igac.cloudflareaccess.com`. */
export const teamOrigin = (value) => {
  if (typeof value !== 'string') return null;
  let host = value.trim().toLowerCase().replace(/^https:\/\//, '').replace(/\/$/, '');
  if (/^[a-z0-9-]+$/.test(host)) host = `${host}.cloudflareaccess.com`;
  return HOST.test(host) ? `https://${host}` : null;
};

const decode = (part) => {
  const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4)), (c) => c.charCodeAt(0));
};
const decodeJson = (part) => JSON.parse(new TextDecoder().decode(decode(part)));

/**
 * Returns `verify(token)`, which resolves to the token's claims when it was issued by this Access team for this
 * application and is currently valid, or `null` otherwise. Rejects only when the signing keys can't be fetched.
 */
export const createAccessVerifier = ({ teamDomain, audience, fetch = globalThis.fetch, now = () => Date.now() }) => {
  const issuer = teamOrigin(teamDomain);
  if (!issuer || !audience) throw new Error('Access team domain and audience are required');
  let cache = { at: -Infinity, keys: new Map() };

  const loadKeys = async () => {
    const response = await fetch(`${issuer}/cdn-cgi/access/certs`);
    if (!response.ok) throw new Error(`Access signing keys unavailable (${response.status})`);
    const { keys = [] } = await response.json();
    const entries = await Promise.all(
      keys
        .filter((k) => k.kty === 'RSA' && typeof k.kid === 'string')
        .map(async (k) => [k.kid, await crypto.subtle.importKey('jwk', { kty: 'RSA', n: k.n, e: k.e }, ALG, false, ['verify'])]),
    );
    cache = { at: now(), keys: new Map(entries) };
  };

  const keyFor = async (kid) => {
    const age = now() - cache.at;
    if (age > KEYS_TTL_MS || (!cache.keys.has(kid) && age > UNKNOWN_KID_REFETCH_MS)) await loadKeys();
    return cache.keys.get(kid);
  };

  return async (token) => {
    const parts = typeof token === 'string' ? token.split('.') : [];
    if (parts.length !== 3 || parts.some((p) => !/^[\w-]+$/.test(p))) return null;
    let header;
    let claims;
    let signature;
    try {
      header = decodeJson(parts[0]);
      claims = decodeJson(parts[1]);
      signature = decode(parts[2]);
    } catch {
      return null;
    }
    if (header?.alg !== 'RS256' || typeof header.kid !== 'string' || !claims || typeof claims !== 'object') return null;

    const key = await keyFor(header.kid);
    if (!key) return null;
    const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    if (!(await crypto.subtle.verify(ALG, key, signature, signed))) return null;

    const seconds = now() / 1000;
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (claims.iss !== issuer || !audiences.includes(audience)) return null;
    if (typeof claims.exp !== 'number' || claims.exp < seconds - LEEWAY_S) return null;
    if (claims.nbf != null && !(claims.nbf <= seconds + LEEWAY_S)) return null;
    return claims;
  };
};
