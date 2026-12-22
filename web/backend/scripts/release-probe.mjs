// Local release probe: loopback only, no provider credentials.
// It proves the restarted backend answers, runs the installed version and still mounts the hosting provider API.
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function readJson(fetchImpl, url) {
  const response = await fetchImpl(url, { headers: { connection: 'close' }, signal: AbortSignal.timeout(10000) });
  let body = null;
  try { body = await response.json(); } catch { body = null; }
  return { status: response.status, body };
}

async function checkOnce(base, expectedVersion, fetchImpl) {
  const health = await readJson(fetchImpl, base + '/api/health');
  if (health.status !== 200 || !health.body?.ok || typeof health.body.version !== 'string') throw Error('release_probe_health_failed');
  if (expectedVersion && health.body.version !== expectedVersion) throw Error('release_probe_version_mismatch');
  const capabilities = await readJson(fetchImpl, base + '/api/hosting/v1/capabilities');
  if (capabilities.status !== 401 || capabilities.body?.code !== 'AUTH_ERROR') throw Error('release_probe_provider_api_missing');
  return { version: health.body.version };
}

export async function probeRelease({
  base = process.env.LUXIPANEL_RELEASE_HEALTH_BASE || 'http://127.0.0.1:8080',
  expectedVersion = null,
  attempts = 12,
  delayMs = 5000,
  fetchImpl = fetch,
} = {}) {
  const root = base.replace(/\/$/, '');
  let last = Error('release_probe_health_failed');
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await checkOnce(root, expectedVersion, fetchImpl);
    } catch (error) {
      last = error;
      // A wrong version or a missing provider API will not fix itself by waiting.
      if (error?.message === 'release_probe_version_mismatch' || error?.message === 'release_probe_provider_api_missing') throw error;
      if (attempt < attempts) await sleep(delayMs);
    }
  }
  throw last;
}
