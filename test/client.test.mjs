import test from 'node:test';
import assert from 'node:assert/strict';
import { publicClient } from '../src/data.mjs';
import { createRouter } from '../src/http.mjs';

test('local client uses only the public site and preserves same-block matching', async () => {
  const calls = [];
  const service = publicClient(async (url, options) => {
    assert.equal(url.origin, 'https://blocks.newslinker.co.kr');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, undefined);
    calls.push(url.pathname + url.search);
    return Response.json({ items: [] });
  });
  const route = createRouter(null, service);
  const query = path => route(new Request('http://127.0.0.1:4390' + path));
  assert.equal((await query('/api/search?q=test')).status, 200);
  assert.equal((await query('/api/pulse')).status, 200);
  assert.equal((await query('/news')).headers.get('location'), 'https://blocks.newslinker.co.kr/news');
  assert.equal(await service.article('../recent.json'), null);
  assert.deepEqual(calls, ['/api/search?limit=10&q=test&match=block&view=matches', '/api/pulse']);
});

test('single block lookup, optional article context and failed reads stay on the public API', async () => {
  const calls = [];
  const service = publicClient(async (url, options) => {
    assert.equal(url.origin, 'https://blocks.newslinker.co.kr');
    assert.equal(options.redirect, 'error');
    calls.push(url.pathname + url.search);
    return Response.json({ items: [] });
  });
  const route = createRouter(null, service);
  const query = path => route(new Request('http://127.0.0.1:4390' + path));
  const id = '20261221-1234567890abcdef-0123abcd';
  assert.equal((await query('/api/blocks/' + id)).status, 200);
  assert.equal((await query('/blocks/' + id)).headers.get('location'), 'https://blocks.newslinker.co.kr/blocks/' + id);
  assert.equal((await query('/api/blocks/bad-id')).status, 400);
  assert.equal((await query('/api/search?match=article&view=article')).status, 200);
  assert.equal((await query('/api/search?view=raw')).status, 400);
  assert.equal((await route(new Request('https://blocks.newslinker.co.kr/api/search'))).status, 503);
  assert.deepEqual(calls, ['/api/blocks/' + id, '/api/search?limit=10&match=article&view=article']);
  const missing = publicClient(async () => new Response(null, { status: 404 }));
  assert.equal(await missing.block(id), null);
  const offline = publicClient(async () => new Response(null, { status: 503 }));
  await assert.rejects(offline.search({}), /Public lookup unavailable/);
});
