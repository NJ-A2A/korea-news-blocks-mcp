import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSnapshot, createService } from '../src/catalog.mjs';
import { createRouter } from '../src/http.mjs';

const one = {
  id: '20261215-0000000000000001', publisher: '테스트', event: 'e1111111111',
  sector: 'insurance', published_at: '2026-12-15T10:25+09:00',
  blocks: [
    { kind: 'num', slot: 'num', line: '보험료는 지난해보다 2% 늘었습니다.', paragraph: 1, topics: ['보험료', '보험'], value: '2%' },
    { kind: 'fact', slot: 'lead', line: '부산시는 반도체 연구소를 새로 엽니다.', paragraph: 2, topics: ['반도체'] },
    { kind: 'next', slot: 'next', line: '보험 가입 신청은 이달 말까지 받습니다.', paragraph: 3, topics: ['보험'], value: '이달 말' },
  ],
};
const two = { ...one, publisher: 'Sample', id: '20261215-0000000000000002' };
const sample = { as_of: '2026-12-15T11:00:00+09:00', articles: [one, two] };
const index = parseSnapshot(sample);
const service = createService(async () => index);
const route = createRouter(async () => index);
const read = path => route(new Request('https://example.com' + path));

test('aliases and keywords must match one block', async () => {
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

test('read the reported point even when no topic is tagged', async () => {
  const line = '유아교육법 제9조는 학교에 유치원을 병설할 수 있도록 합니다.';
  const rule = { kind: 'rule', slot: 'rule', paragraph: 2, line, topics: [], value: '제9조' };
  const data = parseSnapshot({ ...sample, articles: [{ ...one, blocks: [rule] }, { ...two, blocks: [] }] });
  const desk = createService(async () => data);
  for (const q of ['제9조', '9', '병설', '幼儿园', 'kindergarten', '幼儿教育法 병설']) {
    const result = await desk.search({ q });
    assert.equal(result.total, 1);
    assert.deepEqual(result.items[0].blocks, [rule]);
  }
  assert.equal((await desk.search({ q: '99' })).total, 0);
  assert.equal((await desk.search()).total, 1);
  assert.deepEqual((await desk.article(two.id)).blocks, []);
  const legacy = { kind: 'rule', paragraph: 2, topics: ['중학교'], value: '제9조' };
  assert.throws(() => parseSnapshot({ ...sample, articles: [{ ...one, blocks: [legacy] }] }));
});

test('discard the entire input if any raw or unrecognized field is present', () => {
  for (const extra of [{ text: 'private' }, { quote: 'private' }, { topics: ['private'] }, { value: 'private' },
    { line: '제9조' }, { line: '원문은 https://private.test 에 있습니다.' }, { slot: 'rule' }]) {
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

test('homepage pulse ranks distinct recent reports and links topic co-occurrences with public evidence', async () => {
  function report(number, published_at, topic, publisher = one.publisher) {
    return {
      ...one,
      id: published_at.slice(0, 10).replaceAll('-', '') + '-' + String(number).padStart(16, '0'),
      published_at,
      publisher,
      blocks: [{ kind: 'fact', slot: 'lead', line: '소비자 조사는 이달 말까지 진행합니다.', paragraph: 1, topics: [topic] }],
    };
  }
  const newerFromSamePublisher = report(7, '2026-12-15T10:45+09:00', '보험');
  newerFromSamePublisher.blocks = Array.from({ length: 4 }, (_, i) => ({
    ...newerFromSamePublisher.blocks[0], paragraph: i + 1, cue: '보험 가입',
  }));
  const newest = report(8, '2026-12-15T10:50+09:00', '보험', 'Third Outlet');
  const third = report(9, '2026-12-15T10:30+09:00', '보험', 'Fourth Outlet');
  const pulseIndex = parseSnapshot({
    as_of: sample.as_of,
    articles: [
      one,
      report(2, '2026-12-14T11:01+09:00', '보험', 'Second Outlet'),
      report(3, '2026-12-15T11:00+09:00', '증시'),
      report(4, '2026-12-14T11:00+09:00', '의료'),
      report(5, '2026-12-15T11:01+09:00', '부동산'),
      report(6, '2026-12-15', '금리'),
      newerFromSamePublisher,
      newest,
      third,
    ],
  });
  const pulseRoute = createRouter(async () => pulseIndex);
  const url = 'https://example.com/api/pulse';
  const response = await pulseRoute(new Request(url));
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.as_of, sample.as_of);
  assert.equal(result.window_hours, 24);
  assert.equal(result.method, 'article-cooccurrence');
  assert.equal(result.topics[0].label, '보험');
  assert.ok(result.topics[0].aliases.includes('insurance'));
  assert.deepEqual(Object.fromEntries(result.topics.map(({ label, reports }) => [label, reports])), {
    '보험': 5, '보험료': 1, '반도체': 1, '증시': 1,
  });
  assert.equal(result.relations.length, 3);
  assert.equal(result.relations[0].similarity, 1);
  assert.deepEqual(result.relations.find(edge => edge.source === '보험' && edge.target === '반도체'), {
    source: '보험', target: '반도체', similarity: 1 / Math.sqrt(5), shared_reports: 1,
  });
  assert.deepEqual(Object.keys(result.evidence), result.topics.map(({ label }) => label));
  assert.deepEqual(result.evidence['보험'].map(({ id }) => id), [
    newest.id, newerFromSamePublisher.id, third.id,
  ]);
  assert.deepEqual(result.evidence['보험'][1].blocks, newerFromSamePublisher.blocks.slice(0, 3));
  assert.deepEqual(result.evidence['보험료'], [{
    id: one.id, publisher: one.publisher, published_at: one.published_at, blocks: [one.blocks[0]],
  }]);
  assert.equal((await pulseRoute(new Request(url + '?window=12'))).status, 400);
  assert.equal(await (await pulseRoute(new Request(url, { method: 'HEAD' }))).text(), '');
});

test('RSS and citation pages link to structured records', async () => {
  const xml = await (await read('/rss.xml?q=insurance&kind=num')).text();
  assert.match(xml, /<rss version="2.0"/);
  assert.ok(xml.includes('q=insurance&amp;kind=num'));
  assert.ok(xml.includes('/articles/' + one.id));
  assert.ok(!xml.includes('반도체'));
  assert.ok(xml.includes(one.blocks[0].line));
  const page = await (await read('/articles/' + one.id)).text();
  assert.ok(one.blocks.every(b => page.includes(b.line) && page.includes(b.paragraph + '문단')));
  const html = await (await read('/events/' + one.event)).text();
  assert.equal(html.split(one.blocks[0].line + '</h1>').length, 2);
  assert.ok(html.includes('/articles/' + one.id) && html.includes('/articles/' + two.id));
  const index = await (await read('/sitemap.xml')).text();
  assert.match(index, /<loc>https:\/\/[^<]+\/news<\/loc>/);
  assert.ok(index.includes('/articles/' + one.id));
  const browse = await read('/news');
  assert.equal(browse.status, 200);
  assert.match(browse.headers.get('content-type'), /^text\/html/);
  assert.ok((await browse.text()).includes('/articles/' + one.id));
  assert.match(page, /<meta name="description" content=/);
});
