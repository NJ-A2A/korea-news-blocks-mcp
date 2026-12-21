import assert from 'node:assert/strict';
import test from 'node:test';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createHandler } from '../src/mcp.mjs';

const articleId = '20261215-0123456789abcdef';
const eventId = 'e0123456789';

async function connect(t, service, mode = 'legacy') {
  const handle = createHandler(service);
  const transport = new StreamableHTTPClientTransport(new URL('https://example.test/mcp'), {
    fetch: (input, init) => handle(new Request(input, init)),
  });
  const client = new Client({ name: 'mock-news-client', version: '1.0.0' }, {
    versionNegotiation: { mode },
  });
  t.after(() => client.close());
  await client.connect(transport);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name).sort(), [
    'get_article_blocks', ...(service.block ? ['get_news_block'] : []), 'get_news_event', 'list_topics', 'search_korea_news_blocks',
  ]);
  assert.ok(tools.every((tool) => tool.annotations.readOnlyHint === true));
  return (name, args) => client.callTool({ name, arguments: args });
}

for (const mode of ['legacy', { pin: '2026-07-28' }]) {
  test(`MCP handles all five read-only tools via ${mode.pin || mode} HTTP`, async (t) => {
    const call = await connect(t, {
      search: async (args) => ({ filters: args }),
      article: async (id) => ({ article_id: id }),
      block: async (id) => ({ id }),
      event: async (id) => ({ event_id: id }),
      topics: async (args) => ({ topics: [args.q] }),
    }, mode);
    const filters = {
      q: '보험', kind: 'num', sector: 'insurance', from: '2026-12-14', to: '2026-12-15',
      limit: 20, offset: 0,
    };
    for (const [name, args, expected] of [
      ['search_korea_news_blocks', filters, { filters }],
      ['get_news_block', { id: articleId + '-01234567' }, { id: articleId + '-01234567' }],
      ['get_article_blocks', { id: articleId }, { article_id: articleId }],
      ['get_news_event', { id: eventId }, { event_id: eventId }],
      ['list_topics', { q: '保险', limit: 1 }, { topics: ['保险'] }],
    ]) {
      const result = await call(name, args);
      assert.ok(!result.isError, JSON.stringify(result.content));
      assert.deepEqual(result.structuredContent, expected);
      assert.deepEqual(JSON.parse(result.content[0].text), expected);
    }
  });
}

test('MCP rejects unknown fields, malformed IDs and invalid filters before lookup', async (t) => {
  let calls = 0;
  const lookup = async () => ({ calls: ++calls });
  const call = await connect(t, { search: lookup, article: lookup, event: lookup, topics: lookup });
  for (const args of [
    { body: true }, { q: '  ' }, { q: 'a'.repeat(81) }, { sector: 'unknown' }, { kind: 'quote' },
    { from: '2026-02-29' }, { from: '2026-12-15', to: '2026-12-14' },
    { offset: 50001 }, { limit: 21 }, { limit: 0 }, { limit: '1' },
  ]) {
    assert.equal((await call('search_korea_news_blocks', args)).isError, true, JSON.stringify(args));
  }
  assert.equal((await call('get_article_blocks', { id: eventId })).isError, true);
  assert.equal((await call('get_news_event', { id: articleId })).isError, true);
  assert.equal((await call('list_topics', { q: 'insurance', debug: true })).isError, true);
  assert.equal(calls, 0);
});

test('MCP handles missing records and hides upstream error details', async (t) => {
  const call = await connect(t, {
    article: async () => null,
    event: async () => null,
    search: async () => { throw new Error('upstream-only-message'); },
  });
  assert.equal((await call('get_article_blocks', { id: articleId })).isError, true);
  assert.equal((await call('get_news_event', { id: eventId })).isError, true);
  const error = await call('search_korea_news_blocks', {});
  assert.equal(error.isError, true);
  assert.doesNotMatch(JSON.stringify(error), /upstream-only-message/);
});
