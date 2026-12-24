import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { createAccessVerifier, teamOrigin } from '../src/lib/access.js';

const TEAM = 'igac.cloudflareaccess.com';
const AUD = 'aud-tag-123';
const NOW = Date.UTC(2026, 11, 24, 12, 0, 0);
const ALG = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };

const b64url = (bytes) => Buffer.from(bytes).toString('base64url');
const json64 = (value) => b64url(new TextEncoder().encode(JSON.stringify(value)));

let keys;
let rogue;
before(async () => {
  const generate = () =>
    crypto.subtle.generateKey({ ...ALG, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
  [keys, rogue] = await Promise.all([generate(), generate()]);
});

const sign = async (payload, { kid = 'k1', alg = 'RS256', key = keys.privateKey } = {}) => {
  const head = `${json64({ alg, kid, typ: 'JWT' })}.${json64(payload)}`;
  const sig = await crypto.subtle.sign(ALG, key, new TextEncoder().encode(head));
  return `${head}.${b64url(new Uint8Array(sig))}`;
};

const claims = (over = {}) => ({
  aud: [AUD],
  email: 'owner@example.com',
  iss: `https://${TEAM}`,
  iat: NOW / 1000 - 60,
  nbf: NOW / 1000 - 60,
  exp: NOW / 1000 + 3600,
  ...over,
});

/** A fake JWKS endpoint that counts how often it is hit. */
const jwks = (kid = 'k1') => {
  const calls = [];
  const fetch = async (url) => {
    calls.push(String(url));
    const jwk = await crypto.subtle.exportKey('jwk', keys.publicKey);
    return Response.json({ keys: [{ ...jwk, kid, alg: 'RS256', use: 'sig' }] });
  };
  return { calls, fetch };
};

const verifier = (endpoint = jwks(), over = {}) =>
  createAccessVerifier({ teamDomain: TEAM, audience: AUD, fetch: endpoint.fetch, now: () => NOW, ...over });

describe('teamOrigin', () => {
  it('accepts a team name, a team domain or a pasted URL', () => {
    assert.equal(teamOrigin('igac'), 'https://igac.cloudflareaccess.com');
    assert.equal(teamOrigin('igac.cloudflareaccess.com'), 'https://igac.cloudflareaccess.com');
    assert.equal(teamOrigin(' https://IGAC.cloudflareaccess.com/ '), 'https://igac.cloudflareaccess.com');
  });

  it('rejects anything that is not a plain hostname', () => {
    for (const bad of ['', 'igac.cloudflareaccess.com/evil', 'user@host.com', 'http://igac.cloudflareaccess.com:444', undefined]) {
      assert.equal(teamOrigin(bad), null, String(bad));
    }
  });
});

describe('createAccessVerifier', () => {
  it('returns the identity claims for a valid Access token', async () => {
    const endpoint = jwks();
    const payload = await verifier(endpoint)(await sign(claims()));
    assert.equal(payload.email, 'owner@example.com');
    assert.deepEqual(endpoint.calls, [`https://${TEAM}/cdn-cgi/access/certs`]);
  });

  it('accepts a single-string audience', async () => {
    assert.ok(await verifier()(await sign(claims({ aud: AUD }))));
  });

  it('rejects tokens for another application, issuer or time window', async () => {
    const check = verifier();
    const leeway = 60;
    for (const [name, over] of [
      ['other app', { aud: ['someone-else'] }],
      ['other team', { iss: 'https://evil.cloudflareaccess.com' }],
      ['expired', { exp: NOW / 1000 - leeway - 1 }],
      ['not yet valid', { nbf: NOW / 1000 + leeway + 1 }],
      ['no expiry', { exp: undefined }],
    ]) {
      assert.equal(await check(await sign(claims(over))), null, name);
    }
  });

  it('tolerates small clock skew', async () => {
    assert.ok(await verifier()(await sign(claims({ exp: NOW / 1000 - 30, nbf: NOW / 1000 + 30 }))));
  });

  it('rejects forged, tampered, unsigned and malformed tokens', async () => {
    const check = verifier();
    const good = await sign(claims());
    const [h, , s] = good.split('.');
    const tampered = `${h}.${json64(claims({ email: 'attacker@example.com' }))}.${s}`;
    for (const [name, token] of [
      ['wrong key', await sign(claims(), { key: rogue.privateKey })],
      ['tampered payload', tampered],
      ['alg none', `${json64({ alg: 'none', kid: 'k1' })}.${json64(claims())}.`],
      ['HS256', await sign(claims(), { alg: 'HS256' })],
      ['unknown kid', await sign(claims(), { kid: 'nope' })],
      ['garbage', 'not.a.jwt'],
      ['two parts', 'abc.def'],
      ['empty', ''],
      ['missing', null],
    ]) {
      assert.equal(await check(token), null, name);
    }
  });

  it('caches the signing keys, and refetches at most once a minute for an unknown key id', async () => {
    const endpoint = jwks();
    let clock = NOW;
    const check = verifier(endpoint, { now: () => clock });
    await check(await sign(claims()));
    await check(await sign(claims()));
    assert.equal(endpoint.calls.length, 1, 'known key served from cache');
    clock += 5_000;
    await check(await sign(claims(), { kid: 'rotated' }));
    await check(await sign(claims(), { kid: 'rotated' }));
    assert.equal(endpoint.calls.length, 1, 'unknown keys cannot force a refetch storm');
    clock += 61_000;
    await check(await sign(claims({ exp: clock / 1000 + 600 }), { kid: 'rotated' }));
    assert.equal(endpoint.calls.length, 2, 'refetches after a minute to pick up rotated keys');
  });

  it('throws (rather than letting anyone in) when the signing keys cannot be fetched', async () => {
    const check = verifier({ fetch: async () => new Response('down', { status: 502 }) });
    await assert.rejects(check(await sign(claims())));
  });
});
