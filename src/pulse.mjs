import vocabulary from './topics.json' with { type: 'json' };

const windowHours = 24;
const windowMs = windowHours * 60 * 60 * 1000;
const topicLimit = 14;
const reportLimit = 3;
const blockLimit = 3;
const cache = new WeakMap();

function newestFirst(a, b) {
  return b.published_at.localeCompare(a.published_at) || a.id.localeCompare(b.id);
}

function topicEvidence(label, ids, articlesById) {
  const byPublisher = new Map();
  for (const id of ids) {
    const article = articlesById.get(id);
    const current = byPublisher.get(article.publisher);
    if (!current || newestFirst(article, current) < 0) byPublisher.set(article.publisher, article);
  }
  return [...byPublisher.values()].sort(newestFirst).slice(0, reportLimit)
    .map(({ id, publisher, published_at, blocks }) => ({
      id,
      publisher,
      published_at,
      blocks: blocks.filter(block => block.topics.includes(label)).slice(0, blockLimit)
        .map(({ kind, paragraph, topics, slot, line, cue, value }) => ({
          kind, paragraph, topics, slot, line, cue, value,
        })),
    }));
}

export function pulse(index) {
  const cached = cache.get(index);
  if (cached) return cached;

  const end = Date.parse(index.as_of);
  const start = end - windowMs;
  const reportsByTopic = new Map();
  for (const article of index.articles) {
    if (!article.published_at.includes('T')) continue;
    const published = Date.parse(article.published_at);
    if (!(published > start && published <= end)) continue;
    for (const block of article.blocks) {
      for (const label of block.topics) {
        if (!reportsByTopic.has(label)) reportsByTopic.set(label, new Set());
        reportsByTopic.get(label).add(article.id);
      }
    }
  }

  const topics = [...reportsByTopic]
    .map(([label, reports]) => ({ label, aliases: vocabulary[label], reports: reports.size }))
    .sort((a, b) => b.reports - a.reports || a.label.localeCompare(b.label, 'ko'))
    .slice(0, topicLimit);

  const relations = [];
  for (const [position, source] of topics.entries()) {
    const sourceReports = reportsByTopic.get(source.label);
    for (const target of topics.slice(position + 1)) {
      let shared = 0;
      for (const id of reportsByTopic.get(target.label)) {
        if (sourceReports.has(id)) shared++;
      }
      if (!shared) continue;
      relations.push({
        source: source.label,
        target: target.label,
        similarity: shared / Math.sqrt(source.reports * target.reports),
        shared_reports: shared,
      });
    }
  }
  relations.sort((a, b) => b.similarity - a.similarity || b.shared_reports - a.shared_reports);

  const evidence = Object.fromEntries(topics.map(({ label }) => [
    label, topicEvidence(label, reportsByTopic.get(label), index.byId),
  ]));
  const result = {
    as_of: index.as_of,
    window_hours: windowHours,
    method: 'article-cooccurrence',
    topics,
    relations,
    evidence,
  };
  cache.set(index, result);
  return result;
}
