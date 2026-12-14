import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

const BIN = fileURLToPath(new URL('../../bin/wisply-mcp.mjs', import.meta.url));

/**
 * Runs the connector with `lines` on stdin (then closes it) and returns
 * every stdout line parsed, the raw stdout and stderr, and the exit code.
 */
export async function run({ args = [], env = {}, lines = [] } = {}) {
  const child = spawn(process.execPath, [BIN, ...args], {
    env: { PATH: process.env.PATH, HOME: process.env.HOME ?? '/tmp', ...env },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk) => { stdout += chunk; });
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  for (const line of lines) child.stdin.write(`${typeof line === 'string' ? line : JSON.stringify(line)}\n`);
  child.stdin.end();
  const [code] = await once(child, 'close');
  // A line that isn't JSON stays a string, so protocol checks fail on it.
  const responses = stdout.split('\n').filter(Boolean).map((line) => { try { return JSON.parse(line); } catch { return line; } });
  return { code, stdout, stderr, responses };
}

export const rpc = (id, method, params) => (params === undefined ? { jsonrpc: '2.0', id, method } : { jsonrpc: '2.0', id, method, params });
