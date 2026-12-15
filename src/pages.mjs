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
  // The snapshot timestamp is not a per-page modification date.
  const urls = new Set(['/', '/news', '/rss.xml']);
  for (const article of index.articles) {
    if (urls.size >= 50_000) break;
    if (article.blocks.length) urls.add('/articles/' + article.id);
  }
  for (const [id, group] of index.events) {
    if (urls.size >= 50_000) break;
    if (group.publishers.size < 2) continue;
    const publishers = new Set(group.items.filter(a => a.blocks.length).map(a => a.publisher));
    if (publishers.size > 1) urls.add('/events/' + id);
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    [...urls].map(path => '<url><loc>' + escape(origin + path) + '</loc></url>').join('\n') + '</urlset>';
}

function searchMetadata(first, result, isEvent) {
  if (!first) return '<meta name="robots" content="noindex">';
  const { article, paragraph } = first.sources[0];
  const citation = [article.publisher, stamp(article.published_at), paragraph + '문단'];
  if (isEvent) citation.unshift(result.publishers + '개 매체의 관련 보도');
  return `<meta name="description" content="${escape(citation.join(' · ') + ' — ' + first.line)}">`;
}

function source(article, paragraph) {
  const link = '/articles/' + encodeURIComponent(article.id);
  return `<li><a href="${link}">${escape(article.publisher)}</a>
    <time datetime="${escape(article.published_at)}">${escape(stamp(article.published_at))}</time>
    ${paragraph ? '<span>' + escape(paragraph) + '문단</span>' : ''}</li>`;
}


function navigation(links) {
  return `<header class="masthead"><div class="topbar">
    <a href="/" class="brand"><span class="brand-mark" aria-hidden="true"></span><b>NestLinker</b><span class="brand-product">News Blocks</span></a>
    <nav class="utility-links" aria-label="뉴스 블록">${links}</nav>
  </div></header>`;
}

export function browse(index) {
  const recent = index.articles.filter(article => article.blocks.length).slice(0, 24);
  const cards = recent.map(article => `<article>
    <h3><a href="/articles/${encodeURIComponent(article.id)}">${escape(article.blocks[0].line)}</a></h3>
    <p>${escape(article.publisher)} · <time datetime="${escape(article.published_at)}">${escape(stamp(article.published_at))}</time> · ${article.blocks[0].paragraph}문단</p>
  </article>`).join('');
  return `<!doctype html>
<html lang="ko"><head><meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="theme-color" content="#080c18">
  <title>한국 뉴스 브리핑과 문단별 출처 | NestLinker</title>
  <meta name="description" content="한국 뉴스를 매체, 날짜, 문단 번호와 함께 읽고 인용하세요. Browse Korean news reports with paragraph citations. 韩国新闻简报及段落出处。">
  <link rel="canonical" href="${origin}/news">
  <link rel="alternate" type="application/rss+xml" href="${origin}/rss.xml">
  <link rel="stylesheet" href="/style.css">
</head><body class="reference-page">
  ${navigation('<a href="/#search">뉴스 검색</a><a href="/rss.xml">RSS</a>')}
  <main class="browse">
    <div class="browse-intro">
      <p class="edition">NESTLINKER <span></span> KOREA NEWS</p>
      <h1>한국 뉴스 브리핑</h1>
      <p>한국 보도의 핵심 문장과 출처를 매체, 발행일, 문단으로 확인하세요.</p>
    </div>
    <section class="browse-section" aria-label="보도 사례">
      <article class="browse-case">
        <h3>2026년 12월 15일 연구안보 포럼은 어디에서 열렸나요?</h3>
        <p>과학기술정보통신부가 개최한 연구안보 포럼은 서울 코리아나호텔에서 열렸습니다.</p>
        <ul>
          <li><a href="/articles/20261215-54135a6f4670f15b">전자신문 · 2026-12-15 · 1문단</a></li>
          <li><a href="/articles/20261215-189eb9ea11ff3d63">디지털투데이 · 2026-12-15 · 2문단</a></li>
        </ul>
      </article>
    </section>
    <section class="browse-section" aria-labelledby="recent">
      <h2 id="recent">최근 보도</h2>
      <div class="browse-grid">${cards}</div>
    </section>
    <footer class="reference-footer"><a href="/llms.txt">AI 에이전트 안내</a> · <a href="/sitemap.xml">사이트맵</a></footer>
  </main>
</body></html>`;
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
  ${searchMetadata(facts[0], result, isEvent)}
  <link rel="canonical" href="${origin + path}">
  <link rel="alternate" type="application/json" href="${origin}/api${path}">
  <link rel="alternate" type="application/rss+xml" href="${origin}/rss.xml">
  <meta name="theme-color" content="#080c18">
  <link rel="stylesheet" href="/style.css">
</head><body class="reference-page">
  ${navigation('<a href="/news">뉴스 브리핑</a><a href="/api' + path + '" type="application/json">JSON</a>')}
  <main class="reference-panel">
    <header>${context}${date}</header>
    ${rows}
    ${missing.length ? '<section>' + (facts.length ? '<p>' + unavailable + '</p>' : '<h1>' + unavailable + '</h1>') + older + '</section>' : ''}
    ${related}
  </main>
</body></html>`;
}
