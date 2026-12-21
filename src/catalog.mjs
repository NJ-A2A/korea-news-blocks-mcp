import vocabulary from './topics.json' with { type: 'json' };
import { z } from 'zod';

export const origin = 'https://blocks.newslinker.co.kr';
export const kinds = ['fact', 'num', 'rule', 'say', 'back', 'next'];
export const sectors = [
  'insurance', 'finance', 'tech', 'health', 'property', 'mobility', 'energy',
  'retail', 'industry', 'culture', 'world', 'policy', 'society', 'general',
];
export const articleId = /^\d{8}-[a-f0-9]{16}$/;
export const blockId = /^\d{8}-[a-f0-9]{16}-[a-f0-9]{8}$/;
export const eventId = /^e[a-f0-9]{10}$/;

const numeric = /^(?:\d[\d,.]*\s?[~∼～]\s?)?\d[\d,.]*(?:\s?(?:조|억|만|천)\s?\d[\d,.]*)*\s?(?:조|억|만|천)?\s?(?:%p|%|％|퍼센트|포인트|원|명|건|배|달러|곳|개사|톤|가구|억|조|만)$/;
const provision = /^(?:제?\s?\d+조(?:의\s?\d+)?(?:\s?제?\s?\d+항)?(?:\s?제?\s?\d+호)?|시행령|시행규칙|개정안|법안|입법예고|의무화|과징금|과태료|제재|행정처분|영업정지|가이드라인|조례|금지|징계|시정명령)$/;
const period = /^(?:이달 ?(?:말|중)|(?:(?:내년|올해|내달|다음 ?달|이달|지난달|오는|지난|작년|내후년|지난해|[12]\d{3}년)\s?)?(?:\d{1,2}월(?:\s?\d{1,2}일)?|\d{1,2}일|[1-4]분기|상반기|하반기|연말|연초|연내|향후 ?\d+\s?(?:년|개월)|\d+\s?(?:년|개월) ?(?:뒤|후|내|안에|이내))?)$/;
const values = { num: numeric, rule: provision, next: period, back: period };

const slotKind = { lead: 'fact', num: 'num', rule: 'rule', party: 'say', other: 'say', back: 'back', next: 'next' };
const unsafe = /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}<>@＠＜＞"'“”‘’«»「」『』\x60…\[\]【】=|]|\*\*|&(?:#\w+|\w+);|\/\/|(?:https?|ftp|mailto|javascript|data|file):|www\.|[a-z0-9-]\.[a-z]{2,}|(?:\d{1,3}\.){3}\d{1,3}|PRIVATE|(?:\d[- ]?){9,}|[!?。！？]|\.\s+\S|\.{3}/iu;
const phrase = z.string().refine(s => s.trim() === s && !unsafe.test(s) && /[가-힣]{2}/u.test(s));
const block = z.strictObject({
  slot: z.enum(Object.keys(slotKind)),
  line: phrase.min(12).max(160).refine(s => s.endsWith('다.') && s.split(/\s+/).length >= 3),
  cue: phrase.min(1).max(100).optional(),
  kind: z.enum(kinds),
  paragraph: z.int().min(1).max(10000),
  topics: z.array(z.string().refine(term => Object.hasOwn(vocabulary, term))).max(8),
  value: z.string().trim().min(1).max(32).optional(),
}).refine(b => slotKind[b.slot] === b.kind && (b.value === undefined || values[b.kind]?.test(b.value)));

export const record = z.strictObject({
  id: z.string().regex(articleId),
  event: z.string().regex(eventId),
  publisher: z.string().min(1).max(40).regex(/^[A-Za-z0-9가-힣一-龥 .·-]+$/u),
  published_at: z.string().regex(/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}\+09:00)?$/),
  sector: z.enum(sectors),
  blocks: z.array(block).max(4),
}).refine(a => a.id.slice(0, 8) === a.published_at.slice(0, 10).replaceAll('-', ''));

export function parseSnapshot(data) {
  const { as_of, articles } = z.strictObject({
    as_of: z.iso.datetime({ offset: true }),
    articles: z.array(record).min(1).max(100000),
  }).parse(data);
  const byId = new Map();
  const events = new Map();
  const counts = new Map();
  let totalBlocks = 0;
  for (const article of articles) {
    if (byId.has(article.id)) throw new Error('Duplicate article');
    byId.set(article.id, article);
    if (!events.has(article.event)) events.set(article.event, { items: [], publishers: new Set() });
    const group = events.get(article.event);
    group.items.push(article);
    group.publishers.add(article.publisher);
    for (const b of article.blocks) {
      totalBlocks++;
      for (const term of b.topics) counts.set(term, (counts.get(term) || 0) + 1);
    }
  }
  return { as_of, articles, byId, events, counts, totalBlocks };
}

const normalize = value => value.normalize('NFKC').trim().toLowerCase().replace(/[\s-]+/g, ' ');
const aliases = new Map();
for (const [topic, names] of Object.entries(vocabulary)) {
  for (const name of [topic, ...names]) aliases.set(normalize(name), topic);
}
for (const topic of Object.keys(vocabulary)) aliases.set(normalize(topic), topic);

// Prefer a complete phrase such as "insurance premiums" over "insurance" + "premiums".
// A query with an unknown component must never turn into an unfiltered query.
function resolveTerms(text) {
  const words = normalize(text).split(' ');
  const terms = [];
  for (let i = 0; i < words.length;) {
    let end = Math.min(words.length, i + 8);
    while (end > i && !aliases.has(words.slice(i, end).join(' '))) end--;
    if (end === i) {
      // The controlled vocabulary is for cross-language aliases. Names,
      // provisions and figures need to work without a dictionary entry.
      if (!/[가-힣a-z0-9]/u.test(words[i])) return null;
      terms.push(words[i++]);
      continue;
    }
    terms.push(aliases.get(words.slice(i, end).join(' ')));
    i = end;
  }
  return [...new Set(terms)];
}

// Numeric boundaries prevent 제9조 from matching 제99조 or 9% from matching 19%.
function mentions(text, term) {
  let pos = text.indexOf(term);
  while (pos !== -1) {
    const left = text[pos - 1] || '';
    const right = text[pos + term.length] || '';
    if ((!/^\d/.test(term) || !/\d/.test(left)) && (!/\d$/.test(term) || !/\d/.test(right))) return true;
    pos = text.indexOf(term, pos + 1);
  }
  return false;
}

export function createService(load) {
  function citation(row, index) {
    return {
      ...row,
      article_url: origin + '/articles/' + row.id,
      event_url: origin + '/events/' + row.event,
      event_publishers: index.events.get(row.event).publishers.size,
    };
  }

  async function search({ q, kind, sector, from, to, limit = 10, offset = 0 } = {}) {
    const index = await load();
    const terms = q ? resolveTerms(q) : [];
    const needles = terms?.map(term => [term, normalize(term)]);
    const items = [];
    let total = 0;
    if (terms) {
      for (const row of index.articles) {
        if (sector && sector !== row.sector) continue;
        const day = row.published_at.slice(0, 10);
        if ((from && day < from) || (to && day > to)) continue;
        const blocks = row.blocks.filter(b => {
          if (kind && kind !== b.kind) return false;
          let line;
          return needles.every(([topic, term]) => b.topics.includes(topic) || mentions(line ??= normalize(b.line), term));
        });
        if (blocks.length === 0) continue;
        if (total >= offset && items.length < limit) items.push(citation({ ...row, blocks }, index));
        total++;
      }
    }
    return { as_of: index.as_of, terms: terms ?? [], total, limit, offset, items };
  }

  async function article(id) {
    if (!articleId.test(id)) return null;
    const recent = await load();
    let index = recent;
    if (!index.byId.has(id)) {
      const day = id.slice(0, 8);
      if (day > index.as_of.slice(0, 10).replaceAll('-', '') || day < '20261201') return null;
      index = await load(day);
    }
    const row = index?.byId.get(id);
    if (!row) return null;
    const result = citation(row, index);
    // An archived article can outlive the rolling event view.
    if (index !== recent) {
      result.event_url = null;
      result.event_publishers = null;
    }
    return result;
  }

  async function event(id) {
    if (!eventId.test(id)) return null;
    const index = await load();
    const group = index.events.get(id);
    if (!group) return null;
    // Show distinct publishers first, even when one agency issued several updates.
    const unique = new Map();
    const rest = [];
    for (const row of group.items) {
      if (unique.has(row.publisher)) rest.push(row);
      else unique.set(row.publisher, row);
    }
    return { as_of: index.as_of, event: id, publishers: unique.size, total: group.items.length,
      items: [...unique.values(), ...rest].slice(0, 20).map(row => citation(row, index)) };
  }

  async function topics({ q, limit = 20 } = {}) {
    const index = await load();
    const filter = normalize(q || '');
    const items = Object.entries(vocabulary)
      .filter(([label, names]) => [label, ...names].some(name => normalize(name).includes(filter)))
      .map(([label, names]) => ({ label, aliases: names, blocks: index.counts.get(label) || 0 }))
      .sort((a, b) => b.blocks - a.blocks);
    return { as_of: index.as_of, total: items.length, items: items.slice(0, limit) };
  }

  return { search, article, event, topics };
}
