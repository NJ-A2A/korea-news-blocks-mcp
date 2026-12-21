import { z } from 'zod';
import { createService, articleId, blockId, eventId, kinds, sectors, origin } from './catalog.mjs';
import { createHandler } from './mcp.mjs';
import { browse, detail, feed, sitemap } from './pages.mjs';
import { pulse } from './pulse.mjs';

const query = z.string().trim().min(1).max(80).optional();
const limit = z.string().regex(/^(?:[1-9]|1\d|20)$/).transform(Number).optional();
const topicQuery = z.strictObject({ q: query, limit });
const searchQuery = z.strictObject({
  q: query, limit,
  match: z.enum(['block', 'article']).optional(),
  view: z.enum(['matches', 'article']).optional(),
  offset: z.string().regex(/^(?:0|[1-9]\d{0,4})$/).transform(Number).pipe(z.number().max(50000)).optional(),
  sector: z.enum(sectors).optional(),
  kind: z.enum(kinds).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
}).refine(({from, to}) => !from || !to || from <= to);

const responseHeaders = {
  'Access-Control-Allow-Origin': '*',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

function error(status, message) {
  return Response.json({ error: message }, {
    status, headers: { ...responseHeaders, 'Cache-Control': 'no-store' },
  });
}

export function createRouter(load, service = createService(load)) {
  const mcp = createHandler(service);
  return async function route(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    try {
      // The public client must never relay a request back to itself.
      if (!load && url.origin === origin) return error(503, 'Client deployment only.');
      if (path === '/mcp') {
        const source = request.headers.get('origin');
        if (source && source !== origin && source !== 'http://127.0.0.1:4390') {
          return error(403, 'Unsupported origin.');
        }
        return await mcp(request);
      }
      if (!['GET', 'HEAD'].includes(request.method)) return error(405, 'Use GET.');
      const headers = { ...responseHeaders, 'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600' };
      const reply = (body, type = 'application/json') => new Response(
        request.method === 'HEAD' ? null : type === 'application/json' ? JSON.stringify(body) : body,
        { headers: { ...headers, 'Content-Type': type + '; charset=utf-8' } });
      const params = Object.fromEntries(url.searchParams);
      if (url.searchParams.size !== Object.keys(params).length) return error(400, 'Duplicate parameter.');
      if (['/api/search', '/rss.xml', '/api/topics'].includes(path)) {
        const schema = path === '/api/topics' ? topicQuery : searchQuery;
        const parsed = schema.safeParse(params);
        if (!parsed.success) return error(400, 'Invalid filter. See /openapi.json.');
        if (path === '/api/topics') return reply(await service.topics(parsed.data));
        const rss = path === '/rss.xml';
        const result = await service.search({ limit: rss ? 20 : 10, ...parsed.data });
        return rss ? reply(feed(result.items, result.as_of, url), 'application/rss+xml') : reply(result);
      }
      if (path === '/api/pulse') {
        if (url.search) return error(400, 'This route has no filters.');
        return reply(load ? pulse(await load()) : await service.pulse());
      }
      if (!load && !url.search && (path === '/news' || path === '/sitemap.xml')) {
        return Response.redirect(origin + path, 302);
      }
      if (path === '/sitemap.xml' && !url.search) return reply(sitemap(await load()), 'application/xml');
      if (path === '/news' && !url.search) {
        headers['Content-Security-Policy'] = "default-src 'none'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'";
        return reply(browse(await load()), 'text/html');
      }
      if (!load && !url.search) {
        const block = path.match(/^\/(api\/)?blocks\/([^/]+)$/);
        if (block) {
          if (!blockId.test(block[2])) return error(400, 'Invalid ID.');
          if (!block[1]) return Response.redirect(origin + path, 302);
          const result = await service.block(block[2]);
          return result ? reply(result) : error(404, 'No block found.');
        }
      }
      const match = path.match(/^\/(api\/)?(articles|events)\/([^/]+)$/);
      if (!match) return error(404, 'Path not found.');
      const [, api, group, id] = match;
      // Vercel may append the captured path ID to the rewritten request.
      if (url.search && !(url.searchParams.size === 1 && params.id === id)) {
        return error(400, 'This route has no filters.');
      }
      const isEvent = group === 'events';
      if (!(isEvent ? eventId : articleId).test(id)) return error(400, 'Invalid ID.');
      const result = isEvent ? await service.event(id) : await service.article(id);
      if (!result) return error(404, 'No blocks found for this ID.');
      if (api) return reply(result);
      headers['Content-Security-Policy'] = "default-src 'none'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'";
      return reply(detail(result, isEvent), 'text/html');
    } catch {
      return error(503, 'Block index temporarily unavailable.');
    }
  };
}
