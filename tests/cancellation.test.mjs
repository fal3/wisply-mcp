// Only synthetic tokens, requests and listeners on system-assigned loopback ports.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { createBridge } from '../lib/bridge.mjs';
import contract from '../lib/contract.mjs';
import { expectedProof } from '../lib/identity.mjs';
import { FAKE_TOKENS, startFakeWisply } from './fixtures/fake-wisply.mjs';
import { rpc, run } from './fixtures/run-cli.mjs';

const secret = 'synthetic cancellation reason';
const token = FAKE_TOKENS.full;
const options = port => ({ WISPLY_MCP_TOKEN: token, WISPLY_MCP_PORT: String(port), WISPLY_MCP_DEBUG: '1' });
const call = (id, name = 'start_recording') => rpc(id, 'tools/call', { name });
const cancel = requestId => ({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId, reason: secret } });

test('queued starts can be cancelled without suppressing a different ID or a later request', async t => {
  const fake = await startFakeWisply();
  t.after(fake.close);
  const { code, responses, stdout, stderr } = await run({ env: options(fake.port), lines: [
    rpc(0, 'initialize'), cancel(0), call(1, 'list_memos'), call(2), call('2', 'list_memos'),
    cancel(2), cancel(2), cancel(3), call(3, 'get_live_transcript'), rpc(4, 'ping'),
  ] });
  assert.equal(code, 0);
  assert.deepEqual(fake.state.calls.map(c => c.message.id), [1, '2', 3]);
  assert.deepEqual(responses.map(r => r.id), [0, 1, '2', 3, 4]);
  for (const value of [secret, token]) assert.ok(!(stdout + stderr).includes(value));
});

test('malformed cancellation cannot suppress responses or dispatch a duplicate start', async t => {
  const fake = await startFakeWisply();
  t.after(fake.close);
  const { responses } = await run({ env: options(fake.port), lines: [
    call(1, 'list_memos'), call(2), { ...cancel(2), params: { requestId: 2, reason: {} } },
    cancel(null), { ...cancel(2), id: 9 }, { ...cancel(2), jsonrpc: '1.0' }, rpc(3, 'ping'),
  ] });
  assert.deepEqual(fake.state.calls.map(c => c.message.id), [1, 2]);
  assert.deepEqual(responses.map(r => r.id), [1, 2, 9, null, 3]);
  assert.equal(responses[2].error.code, -32601);
});

test('a repeated in-flight ID cannot replace the original or send a second start', async t => {
  const fake = await startFakeWisply();
  t.after(fake.close);
  const { responses } = await run({ env: options(fake.port), lines: [
    call(1, 'list_memos'), call(2), call(2), cancel(2), rpc(3, 'ping'),
  ] });
  assert.deepEqual(fake.state.calls.map(c => c.message.id), [1]);
  assert.deepEqual(responses.map(r => r.id), [1, null, 3]);
  assert.equal(responses[1].error.code, -32600);
});

test('a full queue still accepts cancellation and refuses a new start', async t => {
  const fake = await startFakeWisply();
  t.after(fake.close);
  const pings = Array.from({ length: 126 }, (_, i) => rpc(i + 2, 'ping'));
  const { responses } = await run({ env: options(fake.port), lines: [
    call(0, 'list_memos'), call(1), ...pings, call(128), cancel(1),
  ] });
  assert.deepEqual(fake.state.calls.map(c => c.message.id), [0]);
  assert.equal(responses.find(r => r.id === 128).error.code, -32000);
  assert.equal(responses.some(r => r.id === 1), false);
  assert.equal(responses.length, 128);
});

for (const phase of ['token', 'identity', 'rotation', 'second proof', 'posted']) {
  test('cancellation at ' + phase + ' does not send or repeat a recording change', async () => {
    const controller = new AbortController();
    const steps = [];
    const enter = name => {
      steps.push(name);
      if (phase === name) controller.abort();
    };
    const bridge = createBridge({
      contract,
      resolveToken: async () => {
        enter(steps.length ? 'rotation' : 'token');
        return { token, problem: null };
      },
      loopback: {
        identity: async () => {
          const again = steps.includes('identity');
          enter(again ? 'second proof' : 'identity');
          return { outcome: again ? 'ok' : 'not-wisply' };
        },
        call: async () => {
          enter('posted');
          return { status: 200, text: JSON.stringify({ jsonrpc: '2.0', id: 4, result: { content: [] } }) };
        },
      },
    });
    const reply = await bridge.handle(call(4), { signal: controller.signal });
    assert.equal(reply, undefined);
    assert.ok(steps.includes(phase));
    assert.deepEqual(steps, ['token', 'identity', 'rotation', 'second proof', 'posted'].slice(0, steps.indexOf(phase) + 1));
    assert.deepEqual((await bridge.handle(rpc(5, 'ping'))).result, {});
  });
}

for (const phase of ['identity', 'reading', 'posted']) {
  test('stdio still processes cancellation while waiting for ' + phase, { timeout: 8000 }, async t => {
    const methods = [];
    const server = http.createServer((req, res) => {
      methods.push(req.method);
      if (phase !== 'identity' && req.method === 'GET') {
        const nonce = new URL(req.url, 'http://127.0.0.1').searchParams.get('nonce');
        const proof = expectedProof(token, port, nonce).toString('hex');
        res.end(JSON.stringify({ server: 'wisply', scheme: 'wisply-mcp-identity-v1', port, nonce, proofs: { full: proof } }));
        return;
      }
      // Send the cancellation only after the OS has delivered this request.
      child.stdin.end([cancel(7), rpc(8, 'ping')].map(m => JSON.stringify(m) + '\n').join(''));
      if (phase === 'posted') {
        // Hold the response until the child consumes the cancellation. The
        // connector must neither retry the start nor guess it should stop.
        child.stderr.on('data', () => {
          if (stderr.includes('method=notifications/cancelled') && !res.writableEnded) {
            res.end(JSON.stringify({ jsonrpc: '2.0', id: 7, result: { content: [] } }));
          }
        });
      }
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address();
    const bin = fileURLToPath(new URL('../bin/wisply-mcp.mjs', import.meta.url));
    const child = spawn(process.execPath, [bin], { env: options(port) });
    t.after(() => {
      if (child.exitCode === null) child.kill();
      server.closeAllConnections();
      server.close();
    });
    let stdout = '', stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.stdin.write(JSON.stringify(call(7, phase === 'reading' ? 'list_memos' : 'start_recording')) + '\n');
    const [code] = await once(child, 'close');
    assert.equal(code, 0);
    assert.deepEqual(methods, phase === 'identity' ? ['GET'] : ['GET', 'POST']);
    assert.deepEqual(JSON.parse(stdout), { jsonrpc: '2.0', id: 8, result: {} });
    assert.ok(!stderr.includes(secret) && !stderr.includes(token));
  });
}

test('an ambiguous recording outcome prompts a local check, without a blind retry', async () => {
  for (const name of ['start_recording', 'stop_recording']) {
    for (const response of [null, { status: 502 }, { status: 200, text: secret },
      { status: 200, text: '{"jsonrpc":"2.0","id":8,"result":{"content":[]}}' },
      { status: 200, text: '{"jsonrpc":"2.0","id":7,"result":{}}' }]) {
      let calls = 0;
      const bridge = createBridge({
        contract, resolveToken: async () => ({ token, problem: null }),
        loopback: {
          identity: async () => ({ outcome: 'ok' }),
          call: async () => {
            calls++;
            if (!response) throw new Error(secret);
            return response;
          },
        },
      });
      const { result } = await bridge.handle(call(7, name));
      assert.equal(result.isError, true);
      assert.match(result.content[0].text, /check .*Wisply.*before/i);
      assert.ok(!result.content[0].text.includes(secret));
      assert.equal(calls, 1);
    }
  }
});
