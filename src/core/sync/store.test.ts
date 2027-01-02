import { execFileSync, spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { connect } from 'node:net';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { read, remove, write } from '../../../api/_store';

const SERVER = '/usr/bin/redis-server';
const PORT = 6391;
/** The same checks against the stand-in used on a computer and, where there is one, a real Redis asked the way Upstash is. */
function checks() {
  it('saves only over what’s been seen', async () => {
    const p = `t/${Math.random()}`;
    expect(await read(p)).toBeNull();
    const tag = await write(p, 'one\ntwo é🎧', null);
    expect(await write(p, 'x', null)).toBeNull();
    expect(await read(p)).toEqual({ text: 'one\ntwo é🎧', tag });
    expect(await write(p, 'three', tag, '7')).toBe('7');
    expect(await write(p, 'x', tag)).toBeNull();
    expect(await read(p)).toEqual({ text: 'three', tag: '7' });
  });
  it('lets only one in when several save at once', async () => {
    const p = `t/${Math.random()}`;
    expect((await Promise.all(Array.from({ length: 20 }, () => write(p, 'x', null)))).filter(Boolean)).toHaveLength(1);
  });
  it('remembers that something was deleted', async () => {
    const p = `t/${Math.random()}`;
    await write(p, 'x', null);
    await remove(p);
    expect(await read(p)).toBe('gone');
    expect(await write(p, 'x', null)).toBeNull();
  });
}
describe('on a computer', checks);
describe.skipIf(!existsSync(SERVER))('on Redis', () => {
  let redis: ChildProcess;
  let http: Server;
  beforeAll(async () => {
    redis = spawn(SERVER, ['--port', String(PORT), '--save', '', '--bind', '127.0.0.1'], { stdio: 'ignore' });
    for (let i = 0; i < 50; i++) {
      const up = await new Promise<boolean>((ok) => { const s = connect(PORT, '127.0.0.1', () => (s.end(), ok(true))).on('error', () => ok(false)); });
      if (up) break;
      await new Promise((ok) => setTimeout(ok, 100));
    }
    http = createServer(async (q, r) => {
      let body = '';
      for await (const part of q.setEncoding('utf8')) body += part;
      if (q.headers.authorization !== 'Bearer t') return void r.writeHead(401).end('{"error":"WRONGPASS"}');
      const out = execFileSync('redis-cli', ['-p', String(PORT), '--json', ...(JSON.parse(body) as unknown[]).map(String)]).toString();
      r.end(JSON.stringify({ result: JSON.parse(out) as unknown }));
    });
    await new Promise<void>((ok) => http.listen(0, '127.0.0.1', ok));
    vi.stubEnv('VERCEL', '1');
    vi.stubEnv('KV_REST_API_URL', `http://127.0.0.1:${(http.address() as AddressInfo).port}`);
    vi.stubEnv('KV_REST_API_TOKEN', 't');
  }, 15_000);
  afterAll(() => {
    vi.unstubAllEnvs();
    redis.kill();
    http.close();
  });
  checks();
  it('says so when it’s turned away', async () => {
    vi.stubEnv('KV_REST_API_TOKEN', 'wrong');
    await expect(read('x')).rejects.toThrow('store: 401');
    vi.stubEnv('KV_REST_API_TOKEN', 't');
  });
});
