import { origin, articleId, blockId, eventId } from './catalog.mjs';

// The public client sends only a validated lookup to the official site.
export function publicClient(read = fetch) {
  async function get(path, query = {}) {
    const target = new URL(path, origin);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) target.searchParams.set(key, value);
    }
    const response = await read(target, {
      redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { Accept: 'application/json', 'User-Agent': 'Newslinker-MCP/1.0' },
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('Public lookup unavailable.');
    return response.json();
  }
  return {
    // Preserve same-block matching and filtering for existing clients.
    search: args => get('/api/search', { ...args, match: args?.match ?? 'block', view: args?.view ?? 'matches' }),
    topics: args => get('/api/topics', args),
    article: id => articleId.test(id) ? get('/api/articles/' + id) : null,
    block: id => blockId.test(id) ? get('/api/blocks/' + id) : null,
    pulse: () => get('/api/pulse'),
    event: id => eventId.test(id) ? get('/api/events/' + id) : null,
  };
}
