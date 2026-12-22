import { test } from 'node:test';
import assert from 'node:assert/strict';
import { probeRelease } from './release-probe.mjs';

const reply = (status, body) => ({ status, json: async () => body });
const fakeFetch = ({ health = reply(200, { ok: true, version: '2.1.1' }), capabilities = reply(401, { ok: false, code: 'AUTH_ERROR' }) } = {}) => {
  const calls = [];
  const impl = async url => {
    calls.push(url);
    if (url.endsWith('/api/health')) { if (health instanceof Error) throw health; return health; }
    if (url.endsWith('/api/hosting/v1/capabilities')) return capabilities;
    throw Error('unexpected ' + url);
  };
  return { impl, calls };
};

test('passes when the backend answers with the installed version and mounts the provider API', async () => {
  const { impl, calls } = fakeFetch();
  assert.deepEqual(await probeRelease({ base: 'http://127.0.0.1:8080/', expectedVersion: '2.1.1', fetchImpl: impl, delayMs: 0 }), { version: '2.1.1' });
  assert.deepEqual(calls, ['http://127.0.0.1:8080/api/health', 'http://127.0.0.1:8080/api/hosting/v1/capabilities']);
});

test('fails at once when the running version differs from the installed artifact', async () => {
  const { impl, calls } = fakeFetch({ health: reply(200, { ok: true, version: '2.0.3' }) });
  await assert.rejects(probeRelease({ expectedVersion: '2.1.1', fetchImpl: impl, delayMs: 0 }), /release_probe_version_mismatch/);
  assert.equal(calls.length, 1);
});

test('fails when the hosting provider API is no longer mounted', async () => {
  const { impl } = fakeFetch({ capabilities: reply(404, { ok: false, code: 'NOT_FOUND' }) });
  await assert.rejects(probeRelease({ fetchImpl: impl, delayMs: 0 }), /release_probe_provider_api_missing/);
});

test('retries while the backend starts and fails if it never answers', async () => {
  const { impl, calls } = fakeFetch({ health: new Error('ECONNREFUSED') });
  await assert.rejects(probeRelease({ fetchImpl: impl, attempts: 3, delayMs: 0 }), /ECONNREFUSED/);
  assert.equal(calls.length, 3);
});
