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
    const paragraphs = isEvent ? '' : '<span> · ' + sources.map(s => escape(s.paragraph) + '문단').join(', ') + '</span>';
    const refs = isEvent ? '<ul aria-label="보도 출처">' + sources.map(s => source(s.article, s.paragraph)).join('') + '</ul>' : '';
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
    :root { --ink: #112542; --blue: #2954db; --muted: #566b86; --rule: #e1e7f1; }
    * { box-sizing: border-box; }
    body { margin: 0; background: #f6f8fc; color: var(--ink);
      font: 1rem/1.6 system-ui, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif;
      font-variant-numeric: tabular-nums; word-break: keep-all; overflow-wrap: anywhere; }
    a { color: var(--blue); text-decoration: none; text-underline-offset: .22em; }
    a:hover { text-decoration: underline; }
    :focus-visible { outline: 3px solid var(--blue); outline-offset: 3px; }
    nav { background: white; border-bottom: 1px solid var(--rule); }
    nav div, .brand, header { display: flex; align-items: center; flex-wrap: wrap; }
    nav div { min-height: 72px; max-width: 1160px; margin: auto; width: 92%; gap: 6px 22px;
      padding: 10px 0; font-size: .94rem; font-weight: 650; }
    .brand { margin-right: auto; color: var(--ink); font-size: 1.26rem; font-weight: 780;
      gap: 8px; letter-spacing: -.045em; }
    .brand:hover { text-decoration: none; }
    .brand::before { content: ""; width: 34px; height: 34px; border-radius: 10px;
      background: linear-gradient(var(--blue), var(--blue)) 9px 10px / 16px 2px no-repeat,
        linear-gradient(var(--blue), var(--blue)) 9px 16px / 16px 2px no-repeat,
        linear-gradient(var(--blue), var(--blue)) 9px 22px / 10px 2px no-repeat #edf3ff; }
    .brand span { color: var(--muted); font-size: .95rem; font-weight: 550; letter-spacing: -.02em; }
    .json { color: var(--muted); border: 1px solid var(--rule); border-radius: 9px;
      padding: 6px 12px; font-size: .87rem; }
    main { width: min(92%, 820px); margin: clamp(24px, 5vw, 58px) auto 64px;
      background: white; border: 1px solid var(--rule); border-radius: 20px;
      padding: 0 clamp(20px, 5vw, 44px); box-shadow: 0 8px 32px #11254206; }
    header { justify-content: space-between; gap: 4px 16px; padding: 22px 0;
      font-weight: 700; letter-spacing: -.02em; }
    time, li, strong, footer { font-size: .91rem; }
    time, li, strong span { color: var(--muted); font-weight: 450; letter-spacing: 0; }
    section, footer { border-top: 1px solid var(--rule); padding: clamp(21px, 3vw, 30px) 0; }
    strong { color: var(--blue); }
    h1, p { margin: 8px 0 0; text-wrap: pretty; }
    h1 { font-size: clamp(1.42rem, 3.3vw, 1.92rem); line-height: 1.48; letter-spacing: -.038em; }
    p { font-size: clamp(1.06rem, 2vw, 1.2rem); line-height: 1.72; letter-spacing: -.022em; }
    ul { margin: 18px 0 0; padding: 10px 16px; list-style: none;
      background: #f6f8fc; border-radius: 12px; }
    li { display: grid; grid-template-columns: 1fr auto auto; gap: 0 16px; align-items: baseline;
      padding: 7px 0; }
    li + li { border-top: 1px solid var(--rule); }
    li a, footer a { font-weight: 650; }
    li span { min-width: 4em; text-align: right; }
    footer a { display: inline-block; padding: 10px 16px; border-radius: 10px; background: #edf3ff; }
    footer a:hover, .json:hover { background: #e4ecff; text-decoration: none; color: var(--blue); }
    @media (max-width: 540px) {
      nav div { min-height: 64px; gap: 6px 12px; }
      .brand span { display: none; }
      .json { padding: 5px 9px; }
      header { padding: 18px 0; }
      li { grid-template-columns: 1fr auto; }
      li time { grid-area: 2 / 1 / 3 / -1; }
    }
  </style></head><body>
  <nav aria-label="뉴스 블록"><div>
    <a class="brand" href="/">NestLinker <span>News Blocks</span></a>
    <a href="/#search">뉴스 검색</a>
    <a class="json" href="/api${path}" type="application/json">JSON</a>
  </div></nav>
  <main>
    <header>${context}${date}</header>
    ${rows}
    ${missing.length ? '<section>' + (facts.length ? '<p>' + unavailable + '</p>' : '<h1>' + unavailable + '</h1>') + older + '</section>' : ''}
    ${related}
  </main>
</body></html>`;
}
