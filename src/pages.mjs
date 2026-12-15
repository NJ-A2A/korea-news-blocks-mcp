import { origin } from './catalog.mjs';

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const slots = {
  lead: '핵심 사실', num: '수치', party: '발언', other: '다른 시각',
  rule: '규정', back: '배경', next: '후속',
};
const unavailable = '공개할 수 있는 내용 블록이 없습니다.';

function collect(articles) {
  const facts = new Map();
  const missing = [];
  for (const article of articles) {
    let hasContent = false;
    for (const block of article.blocks) {
      if (!Object.hasOwn(slots, block.slot) || !block.line?.trim()) continue;
      hasContent = true;
      // Merge only identical statements. A shared topic or figure is not enough.
      const line = block.line.trim();
      if (!facts.has(line)) {
        facts.set(line, { line, cue: block.cue?.trim(), slot: block.slot, sources: [] });
      }
      const fact = facts.get(line);
      const paragraph = block.paragraph;
      if (!fact.sources.some(s => s.article.id === article.id && s.paragraph === paragraph)) {
        fact.sources.push({ article, paragraph });
      }
    }
    if (!hasContent) missing.push(article);
  }
  return { facts: [...facts.values()], missing };
}

function stamp(value) {
  return value.includes('T') ? value.slice(0, 16).replace('T', ' ') + ' KST' : value;
}

export function feed(items, asOf, url) {
  const entries = items.map(article => {
    const { facts } = collect([article]);
    const first = facts[0];
    const heading = first?.cue || first?.line || '기사 출처';
    const lines = facts.map(fact => {
      const refs = fact.sources.map(s => s.paragraph + '문단').join(', ');
      const label = slots[fact.slot] + ' · ' + refs;
      return heading === fact.line ? label : label + ' — ' + fact.line;
    });
    const description = [stamp(article.published_at), ...(lines.length ? lines : [unavailable])];
    const link = escape(article.article_url);
    return `<item>
      <title>${escape(article.publisher + ' — ' + heading)}</title>
      <link>${link}</link><guid isPermaLink="true">${link}</guid>
      ${article.published_at.includes('T') ? '<pubDate>' + new Date(article.published_at).toUTCString() + '</pubDate>' : ''}
      <category>${escape(article.sector)}</category>
      <description>${escape(description.join(' | '))}</description>
    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>NestLinker · 한국 뉴스 블록</title><link>${origin}/</link>
<atom:link href="${escape(origin + url.pathname + url.search)}" rel="self" type="application/rss+xml"/>
<description>한국 보도의 주요 내용을 매체, 발행일, 문단 번호와 함께 제공합니다.</description>
<language>ko</language>
<lastBuildDate>${new Date(asOf).toUTCString()}</lastBuildDate>
${entries.join('\n')}
</channel></rss>`;
}

export function sitemap(index) {
  const urls = ['/', '/llms.txt', '/openapi.json', '/rss.xml'];
  // A bounded crawl window keeps the XML small and gives indexers recent citations.
  for (const a of index.articles.slice(0, 1000)) urls.push('/articles/' + a.id);
  for (const [id, group] of index.events) {
    if (group.publishers.size > 1) urls.push('/events/' + id);
    if (urls.length >= 1204) break;
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    urls.map(path => '<url><loc>' + escape(origin + path) + '</loc></url>').join('\n') + '</urlset>';
}

function source(article, paragraph) {
  const link = '/articles/' + encodeURIComponent(article.id);
  return `<li><a href="${link}">${escape(article.publisher)}</a>
    <time datetime="${escape(article.published_at)}">${escape(stamp(article.published_at))}</time>
    ${paragraph ? '<span>' + escape(paragraph) + '문단</span>' : ''}</li>`;
}

export function detail(result, isEvent) {
  const { facts, missing } = collect(isEvent ? result.items : [result]);
  const context = isEvent ? escape(result.publishers) + '개 매체 · 자동으로 묶은 보도' : escape(result.publisher);
  const heading = facts[0]?.cue || facts[0]?.line || '기사 출처';
  const path = isEvent ? '/events/' + encodeURIComponent(result.event) : '/articles/' + encodeURIComponent(result.id);
  const date = isEvent ? '' : `<time datetime="${escape(result.published_at)}">${escape(stamp(result.published_at))}</time>`;
  const rows = facts.map(({ slot, line, sources }, i) => {
    const paragraphs = isEvent ? '' : ' · ' + sources.map(s => escape(s.paragraph) + '문단').join(', ');
    const refs = isEvent ? '<ul>' + sources.map(s => source(s.article, s.paragraph)).join('') + '</ul>' : '';
    const content = i === 0 ? `<h1>${escape(line)}</h1>` : `<p>${escape(line)}</p>`;
    return `<section><strong>${slots[slot]}${paragraphs}</strong>${content}${refs}</section>`;
  }).join('');
  const related = !isEvent && result.event_url && result.event_publishers > 1
    ? `<footer><a href="/events/${encodeURIComponent(result.event)}">관련 보도 · ${escape(result.event_publishers)}개 매체</a></footer>`
    : '';
  const older = missing.length && isEvent ? '<ul>' + missing.map(item => source(item)).join('') + '</ul>' : '';

  return `<!doctype html>
<html lang="ko"><head><meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escape(heading)} · ${context} | NestLinker</title>
  <link rel="canonical" href="${origin + path}">
  <link rel="alternate" type="application/json" href="${origin}/api${path}">
  <link rel="alternate" type="application/rss+xml" href="${origin}/rss.xml">
  <style>
    body { margin: auto; max-width: 760px; padding: 0 clamp(20px, 5vw, 48px) 64px;
      background: #faf9f4; color: #12253e; font: 17px/1.65 system-ui, sans-serif;
      word-break: keep-all; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
    a { color: #164fdb; text-decoration: none; }
    a:hover { text-decoration: underline; text-underline-offset: 4px; }
    nav, header, li { display: flex; gap: 4px 16px; align-items: baseline; flex-wrap: wrap; }
    nav, header { justify-content: space-between; }
    nav { padding: 22px 0; border-bottom: 3px double; font-weight: 600; }
    nav b { font: bold 1.5rem Georgia, serif; color: #12253e; letter-spacing: -.04em; }
    header { margin: 38px 0 8px; font-weight: 650; }
    time, li, strong { font-size: .94rem; }
    time, li { color: #536274; font-weight: 400; }
    section, footer { border-top: 1px solid #ccd1d2; padding: 22px 0; }
    strong { color: #164fdb; }
    h1, p { margin: 6px 0 0; letter-spacing: -.025em; text-wrap: pretty; }
    h1 { font-size: clamp(1.4rem, 3.5vw, 1.95rem); line-height: 1.45; }
    p { font-size: 1.15rem; }
    ul { margin: 14px 0 0; padding: 0; list-style: none; }
    li { padding: 4px 0; }
    li a { font-weight: 600; }
    footer { font-weight: 600; }
  </style></head><body>
  <nav><a href="/"><b>NestLinker</b> 뉴스 검색</a><a href="/api${path}">JSON</a></nav>
  <main>
    <header>${context}${date}</header>
    ${rows}
    ${missing.length ? '<section>' + (facts.length ? '<p>' + unavailable + '</p>' : '<h1>' + unavailable + '</h1>') + older + '</section>' : ''}
    ${related}
  </main>
</body></html>`;
}
