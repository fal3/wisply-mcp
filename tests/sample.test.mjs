import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('the sample ignores external connector settings and returns only the synthetic citation', () => {
  const output = execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/try-sample.mjs', import.meta.url))], {
    env: { WISPLY_MCP_PORT: 'invalid', WISPLY_MCP_TOKEN: 'invalid', WISPLY_MCP_ALLOW_CLAUDE_SETUP: '1' },
    encoding: 'utf8', timeout: 15000,
  });
  assert.equal(output, [
    'Synthetic Wisply verified on loopback. 4 read-only tools.',
    '“The pricing draft is due Friday.” — Synthetic planning sync, 2026-10-20 UTC',
    '',
  ].join('\n'));
});
