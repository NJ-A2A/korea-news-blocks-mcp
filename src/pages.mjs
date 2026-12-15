import { origin } from './catalog.mjs';

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const types = {
  fact: '사건 · Event', rule: '규정 · Rule', num: '수치 · Figure',
  back: '배경 · Background', say: '발언 · Statement', next: '계획 · Outlook',
};
const label = a => [...new Set(a.blocks.flatMap(b => b.topics))].slice(0, 6).join(' · ');

export function feed(items, asOf, url) {
  const entries = items.map(a => {
    const details = a.blocks.map(b =>
      '§' + b.paragraph + ' ' + types[b.kind] + ' · ' + b.topics.join(' · ') + (b.value ? ' · ' + b.value : ''));
    return `<item>
      <title>${escape(a.publisher + ' — ' + label(a))}</title>
      <link>${a.article_url}</link><guid isPermaLink="true">${a.article_url}</guid>
      ${a.published_at.includes('T') ? '<pubDate>' + new Date(a.published_at).toUTCString() + '</pubDate>' : ''}
      <category>${a.sector}</category>
      <description>${escape(a.published_at + ' | ' + details.join(' | '))}</description>
    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>Nestlinker · Korean news blocks</title><link>${origin}/</link>
<atom:link href="${escape(origin + url.pathname + url.search)}" rel="self" type="application/rss+xml"/>
<description>South Korean reporting indexed by topic, publisher and paragraph. Figures are extracted markers.</description>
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
    urls.map(path => '<url><loc>' + origin + path + '</loc></url>').join('\n') + '</urlset>';
}

export function detail(result, isEvent) {
  const items = isEvent ? result.items : [result];
  const title = isEvent ? result.publishers + '개 매체 · ' + label(items[0]) : result.publisher + ' · ' + label(result);
  const path = isEvent ? '/events/' + result.event : '/articles/' + result.id;
  const rows = items.map(a => `<article>
    <header><a href="${a.article_url}">${escape(a.publisher)}</a> <time>${a.published_at}</time></header>
    <ol>${a.blocks.map(b => `<li><small>§${b.paragraph} &nbsp; ${types[b.kind]}</small>
       <div>${b.topics.map(t => '<a href="/?q=' + encodeURIComponent(t) + '">' + escape(t) + '</a>').join(' · ')}
       ${b.value ? '<b>' + escape(b.value) + '</b>' : ''}</div></li>`).join('')}</ol>
    ${!isEvent && a.event_url ? '<a href="' + a.event_url + '">관련 보도 · Related coverage (' + a.event_publishers + ')</a>' : ''}
  </article>`).join('');
  return `<!doctype html><html lang="ko"><head><meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escape(title)} | Nestlinker News Blocks</title>
  <link rel="canonical" href="${origin + path}">
  <link rel="alternate" type="application/json" href="${origin}/api${path}">
  <link rel="alternate" type="application/rss+xml" href="${origin}/rss.xml">
  <style>
    body{font:17px/1.55 system-ui,sans-serif;background:#fbfaf6;color:#15253c;margin:4vh auto;padding:0 5%;max-width:760px}
    nav,header{display:flex;justify-content:space-between;flex-wrap:wrap;gap:.5em}
    nav{padding-bottom:1em;border-bottom:2px solid}h1{font-size:clamp(23px,4vw,36px);letter-spacing:-.03em;word-break:keep-all}
    a{color:#124cb8;text-underline-offset:4px}b{margin-left:.6em}ol{padding:0;list-style:none}
    article{margin:1.5em 0;border-top:1px solid #9eabb8;padding-top:1em}
    li{border-bottom:1px solid #dde1e5;padding:10px 0}small,time,p{color:#506079}p,time{font-size:15px}header{font-weight:600}
  </style></head><body><nav><a href="/">Nestlinker / 한국 뉴스 블록</a><a href="/api${path}">JSON</a></nav>
  <main><h1>${escape(title)}</h1>
  <p>§는 기사 문단 번호입니다. 주제와 수치는 해당 문단에서 추출한 단서이며 관련 보도는 자동으로 묶었습니다.</p>
  <p lang="en">Cite the publisher, date, article link and paragraph (§). Topic tags and figures are search clues. Event groups are automatic.</p>
  ${rows}</main></body></html>`;
}
