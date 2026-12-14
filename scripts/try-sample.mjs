// A complete read-only request, using the real connector with a synthetic
// loopback server. No saved credentials, installed app or AI client needed.
import assert from 'node:assert/strict';
import { startFakeWisply } from '../tests/fixtures/fake-wisply.mjs';
import { rpc, run } from '../tests/fixtures/run-cli.mjs';

const app = await startFakeWisply();
try {
  const fixture = app.state.payloads.search_transcripts;
  app.state.payloads.search_transcripts = {
    ...fixture,
    matches: [{ ...fixture.matches[0], excerpt: 'The pricing draft is due Friday.' }],
  };
  const { code, responses } = await run({
    args: ['--read-only'],
    env: { WISPLY_MCP_PORT: String(app.port), WISPLY_MCP_TOKEN: app.tokens.connector },
    lines: [
      rpc(1, 'initialize', {
        protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'sample', version: '1' },
      }),
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      rpc(2, 'tools/list', {}),
      rpc(3, 'tools/call', { name: 'search_transcripts', arguments: { query: 'pricing' } }),
    ],
  });
  assert.equal(code, 0);
  assert.equal(responses[0].result.protocolVersion, '2025-06-18');
  const tools = responses[1].result.tools.map(tool => tool.name).sort();
  assert.deepEqual(tools, ['get_action_items', 'get_live_transcript', 'list_memos', 'search_transcripts']);
  assert.ok(app.state.challenges.length > 0);
  assert.deepEqual(app.state.calls.map(call => call.message.params), [
    { name: 'search_transcripts', arguments: { query: 'pricing' } },
  ]);
  const [match] = responses[2].result.structuredContent.matches;
  console.log(`Synthetic Wisply verified on loopback. ${tools.length} read-only tools.`);
  console.log(`“${match.excerpt}” — ${match.title}, ${match.created_at.slice(0, 10)} UTC`);
} finally {
  await app.close();
}
