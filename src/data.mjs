import { parseSnapshot } from './catalog.mjs';

const dataRoot = 'https://raw.githubusercontent.com/NJ-A2A/korea-news-blocks-mcp/blocks/';
const cache = new Map();
const pending = new Map();

async function fetchIndex(day) {
  const path = day ? 'days/' + day + '.json' : 'recent.json';
  const response = await fetch(dataRoot + path + '?view=claims-v2', {
    signal: AbortSignal.timeout(10000), redirect: 'error',
  });
  if (day && response.status === 404) return null;
  if (!response.ok) throw new Error('Block index unavailable');
  return parseSnapshot(await response.json());
}

// Share cold fetches and retain only one archive day alongside the search index.
export async function load(day = '') {
  if (day && !/^\d{8}$/.test(day)) throw new Error('Invalid day');
  const active = cache.get(day);
  if (active && active.until > Date.now()) return active.index;
  if (pending.has(day)) return pending.get(day);
  const task = fetchIndex(day).then(index => {
    if (day) {
      for (const key of cache.keys()) if (key && key !== day) cache.delete(key);
    }
    cache.set(day, { index, until: Date.now() + 600000 });
    return index;
  }).catch(error => {
    if (!active?.index) throw error;
    active.until = Date.now() + 60000;
    return active.index;
  }).finally(() => pending.delete(day));
  pending.set(day, task);
  return task;
}
