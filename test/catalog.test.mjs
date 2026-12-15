import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSnapshot, createService } from '../src/catalog.mjs';
import { createRouter } from '../src/http.mjs';

const one = {
  id: '20261215-0000000000000001', publisher: '테스트', event: 'e1111111111',
  sector: 'insurance', published_at: '2026-12-15T10:25+09:00',
  blocks: [
    { kind: 'num', paragraph: 1, topics: ['보험료', '보험'], value: '2%' },
    { kind: 'fact', paragraph: 2, topics: ['반도체'] },
    { kind: 'next', paragraph: 3, topics: ['보험'], value: '이달 말' },
  ],
};
const two = { ...one, publisher: 'Sample', id: '20261215-0000000000000002' };
const sample = { as_of: '2026-12-15T11:00:00+09:00', articles: [one, two] };
const index = parseSnapshot(sample);
const service = createService(async () => index);
const route = createRouter(async () => index);
const read = path => route(new Request('https://example.com' + path));

test('only a complete vocabulary match in one block qualifies', async () => {
  for (const q of ['보험료', '保费', 'Insurance premiums']) {
    const result = await service.search({ q });
    assert.equal(result.total, 2);
    assert.deepEqual(result.items[0].blocks, [one.blocks[0]]);
  }
  for (const q of ['insurance semiconductors', 'insurance unknown', 'unlisted']) {
    assert.equal((await service.search({ q })).total, 0);
  }
  assert.equal((await service.event(one.event)).publishers, 2);
  const archived = createService(async day => day ? index : parseSnapshot({ ...sample, articles: [two] }));
  assert.equal((await archived.article(one.id)).event_url, null);
});

test('discard the entire input if any raw or unrecognized field is present', () => {
  for (const extra of [{ text: 'private' }, { quote: 'private' }, { topics: ['private'] }, { value: 'private' }]) {
    const article = { ...one, blocks: [{ ...one.blocks[0], ...extra }] };
    assert.throws(() => parseSnapshot({ ...sample, articles: [article] }));
  }
  for (const field of ['title', 'body', 'url', 'brief', 'summary', 'full']) {
    assert.throws(() => parseSnapshot({ ...sample, articles: [{ ...one, [field]: 'private' }] }));
  }
});

test('REST supports pagination, typed results and strict filters', async () => {
  const response = await read('/api/search?q=保险&kind=num&offset=1&limit=1');
  const result = await response.json();
  assert.equal(result.items[0].id, two.id);
  assert.equal(result.items[0].blocks.length, 1);
  assert.equal(result.total, 2);
  for (const query of ['q=a&q=b', 'raw=true', 'limit=21', 'from=2026-02-31', 'from=2026-12-12&to=2025-01-01']) {
    assert.equal((await read('/api/search?' + query)).status, 400);
  }
  assert.equal((await read('/api/articles/' + one.id)).status, 200);
  assert.equal((await read('/api/events/' + one.event)).status, 200);
  assert.equal((await read('/articles/' + one.id + '?id=' + one.id)).status, 200);
  assert.equal((await read('/events/' + one.event + '?id=' + one.event)).status, 200);
  assert.equal((await read('/articles/' + one.id + '?id=' + two.id)).status, 400);
  assert.equal((await read('/api/articles/' + one.id + '?raw=true')).status, 400);
  assert.equal((await read('/api/unknown')).status, 404);
  const unavailable = createRouter(async () => { throw new Error('private'); });
  const failure = await unavailable(new Request('https://example.com/api/search'));
  assert.equal(failure.status, 503);
  assert.doesNotMatch(await failure.text(), /private/);
});

test('RSS and citation pages link to structured records', async () => {
  const xml = await (await read('/rss.xml?q=insurance&kind=num')).text();
  assert.match(xml, /<rss version="2.0"/);
  assert.ok(xml.includes('q=insurance&amp;kind=num'));
  assert.ok(xml.includes('/articles/' + one.id));
  assert.ok(!xml.includes('반도체'));
  const html = await (await read('/events/' + one.event)).text();
  assert.ok(html.includes('/articles/' + one.id) && html.includes('/articles/' + two.id));
  assert.match(await (await read('/sitemap.xml')).text(), /<loc>https:/);
});
