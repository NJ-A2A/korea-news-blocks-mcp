import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

const readOnly = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const sectors = [
  'insurance', 'finance', 'tech', 'health', 'property', 'mobility', 'energy',
  'retail', 'industry', 'culture', 'world', 'policy', 'society', 'general',
];
const query = z.string().trim().min(1).max(80).optional()
  .describe('One or more Korean, Chinese or English topic labels, for example 보험, 保险 or insurance.');
const limit = z.number().int().min(1).max(20).optional();
const filters = z.strictObject({
  q: query,
  sector: z.enum(sectors).optional(),
  kind: z.enum(['fact', 'num', 'say', 'rule', 'back', 'next']).optional(),
  from: z.iso.date().optional().describe('First publication date inclusive, YYYY-MM-DD in Korea (KST).'),
  to: z.iso.date().optional().describe('Last publication date inclusive, YYYY-MM-DD in Korea (KST).'),
  limit,
  offset: z.number().int().min(0).max(50000).optional(),
});
const citation = 'Blocks contain typed tags and values only, with no original prose. Cite article_url, publisher, published_at and paragraph. Do not infer facts or quotations from tags.';

function toolError(text) {
  return { isError: true, content: [{ type: 'text', text }] };
}

function register(server, name, description, inputSchema, lookup) {
  server.registerTool(name, { description, inputSchema, annotations: readOnly }, async (args) => {
    try {
      const result = await lookup(args);
      if (result === null) return toolError('No matching record. Use an ID from search_korea_news_blocks.');
      return {
        structuredContent: result,
        content: [{ type: 'text', text: JSON.stringify(result) }],
      };
    } catch {
      return toolError('Could not query the Korean news block index. Try again later.');
    }
  });
}

export function createServer(service) {
  const server = new McpServer({ name: 'korea-news-blocks-mcp', version: '1.0.0' }, {
    capabilities: { tools: {} },
    instructions: 'Use list_topics for available labels and search_korea_news_blocks for South Korean news evidence. ' + citation,
  });

  register(server, 'search_korea_news_blocks',
    'Search South Korean news blocks using one or more Korean, Chinese or English topic labels. Filter by sector, block type and KST dates. ' + citation,
    filters.refine(({ from, to }) => !from || !to || from <= to, {
      message: 'from must be on or before to.',
    }),
    (args) => service.search(args));

  register(server, 'get_article_blocks',
    'Look up a single article by its article ID from search results. ' + citation,
    z.strictObject({ id: z.string().regex(/^[0-9]{8}-[a-f0-9]{16}$/) }),
    ({ id }) => service.article(id));

  register(server, 'get_news_event',
    'Find related reports grouped under an event ID from search results. Cite each report separately. ' + citation,
    z.strictObject({ id: z.string().regex(/^e[a-f0-9]{10}$/) }),
    ({ id }) => service.event(id));

  register(server, 'list_topics',
    'Find available topic labels for Korean news. Optionally filter by one or more Korean, Chinese or English topic labels.',
    z.strictObject({ q: query, limit }),
    (args) => service.topics(args));

  return server;
}

export function createHandler(service) {
  return createMcpHandler(() => createServer(service), {
    legacy: 'stateless',
    maxRequestBodySize: 32 * 1024,
    maxSubscriptions: 64,
  }).fetch;
}
