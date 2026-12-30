import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Call = { path: string; method: string; headers: Record<string, string> };

/** Answers by "METHOD /path", each list used up in order. */
function fake(replies: Record<string, [number, unknown, Record<string, string>?][]>) {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
    const path = url.replace('/api/v1', '');
    calls.push({ path, method: init.method!, headers: init.headers as Record<string, string> });
    const list = replies[`${init.method} ${path}`]!;
    const [status, body, headers] = list.length > 1 ? list.shift()! : list[0]!;
    return Promise.resolve(
      new Response(status === 204 ? null : JSON.stringify(body), { status, headers })
    );
  });
  return calls;
}

let client: typeof import('./api');

beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal('navigator', {});
  client = await import('./api');
});
afterEach(() => vi.unstubAllGlobals());

describe('the API client', () => {
  it('sends the CSRF token on changes only', async () => {
    const calls = fake({ 'GET /users': [[200, {}]], 'DELETE /users/1': [[204, null]] });
    client.setCsrf('token');
    await client.api('/users');
    await client.api('/users/1', { method: 'DELETE' });
    expect(calls[0]!.headers['X-CSRF-Token']).toBeUndefined();
    expect(calls[1]!.headers['X-CSRF-Token']).toBe('token');
  });

  it('refreshes once for requests that expire together, then repeats them', async () => {
    const calls = fake({
      'GET /a': [[401, {}], [200, { ok: 1 }]],
      'GET /b': [[401, {}], [200, { ok: 2 }]],
      'GET /auth/me': [[401, {}]],
      'POST /auth/refresh': [[200, { csrf_token: 'new' }]]
    });
    const results = await Promise.all([client.api('/a'), client.api('/b')]);
    expect(results).toEqual([{ ok: 1 }, { ok: 2 }]);
    expect(calls.filter((c) => c.path === '/auth/refresh')).toHaveLength(1);
  });

  it('says so when the session cannot be renewed', async () => {
    fake({
      'GET /a': [[401, { code: 'unauthenticated' }]],
      'GET /auth/me': [[401, {}]],
      'POST /auth/refresh': [[401, {}]]
    });
    const gone = vi.fn();
    client.whenSignedOut(gone);
    await expect(client.api('/a')).rejects.toMatchObject({ code: 'unauthenticated' });
    expect(gone).toHaveBeenCalledOnce();
  });

  it('keeps the code and the waiting time of a refusal', async () => {
    fake({ 'POST /auth/login': [[429, { code: 'rate_limited' }, { 'Retry-After': '30' }]] });
    await expect(client.api('/auth/login', { method: 'POST' })).rejects.toMatchObject({
      status: 429,
      code: 'rate_limited',
      retryAfter: 30
    });
  });

  it('reports a server that cannot be reached', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('failed')));
    await expect(client.api('/a')).rejects.toMatchObject({ code: 'offline' });
  });
});
