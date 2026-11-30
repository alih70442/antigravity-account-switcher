import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { CdpBridge } from '../src/sidecar/cdp-bridge.js';

test('logout waits for the Antigravity response and uses the renderer session token', async () => {
  const cdp = new CdpBridge();
  const window = { localStorage: { getItem: () => 'stored-session' } };
  let status = 200;
  let request;

  cdp.evaluate = (expression, awaitPromise) => {
    assert.equal(awaitPromise, true);
    return vm.runInNewContext(expression, {
      window,
      AbortSignal,
      fetch: async (url, options) => {
        request = { url, options };
        return new Response(null, { status });
      }
    });
  };

  await cdp.requestLogout();
  assert.equal(request.url, '/exa.language_server_pb.LanguageServerService/AuthLogout');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.headers['x-codeium-csrf-token'], 'stored-session');

  window.__APP_CONFIG__ = { csrfToken: 'configured-session' };
  status = 403;
  await assert.rejects(cdp.requestLogout(), /HTTP 403/);
  assert.equal(request.options.headers['x-codeium-csrf-token'], 'configured-session');

  delete window.__APP_CONFIG__;
  window.localStorage.getItem = () => null;
  request = null;
  await assert.rejects(cdp.requestLogout(), /session token is unavailable/);
  assert.equal(request, null);
});
