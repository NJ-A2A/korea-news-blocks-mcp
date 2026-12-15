'use strict';

const sectors = ['insurance', 'finance', 'tech', 'health', 'property', 'mobility', 'energy',
  'retail', 'industry', 'culture', 'world', 'policy', 'society', 'general'];
const kinds = ['fact', 'num', 'say', 'rule', 'back', 'next'];
const labels = {
  ko: {
    heading: '한국 뉴스 핵심 문장 검색', search: '검색', placeholder: '주제어, 한국어 키워드 또는 숫자',
    intro: '기사의 요점을 한 문장씩 읽고 매체와 발행일, 문단 번호로 출처를 확인하세요. 주제어는 한국어·중국어·영어로 검색할 수 있습니다.',
    noLine: '아직 공개할 수 있는 요약문이 없습니다.',
    examples: ['보험', '반도체', '금리', '삼성전자', '전기차'],
    sector: '전체 분야', kind: '전체 유형',
    sectors: ['보험', '금융', '기술', '건강', '부동산', '교통', '에너지', '유통', '산업', '문화', '국제', '정책', '사회', '일반'],
    kinds: ['사실', '수치', '발언', '규정', '배경', '전망'],
    connect: 'AI 에이전트 연결', how: 'MCP 클라이언트에 아래 주소를 추가하세요.',
    copy: '복사', copied: '복사 완료', manual: '직접 복사',
    start: 'list_topics로 주제어를 찾고 search_korea_news_blocks로 검색하세요.',
    snapshot: '자료 기준', grouping: '같은 사건으로 자동 분류한 보도는 서로 다른 사건일 수 있습니다.',
    loading: '검색 중…', count: n => '보도 ' + n + '건', article: '기사별 블록', event: '관련 보도',
    publishers: n => '매체 ' + n + '곳', paragraph: n => n + '문단', more: n => '블록 ' + n + '개 더 보기',
    empty: '검색어가 모두 한 블록에 있어야 합니다. 주제어를 줄이거나 필터를 해제해 보세요.',
    reset: '전체 보기', error: '지금은 검색 결과를 가져올 수 없습니다.', retry: '다시 시도', prev: '이전', next: '다음',
  },
  zh: {
    heading: '韩国新闻要点检索', search: '搜索', placeholder: '主题词、韩语关键词或数字',
    intro: '每条要点用一句韩语概括，附媒体、发布日期和段号。可用中文、韩语或英语搜索主题。',
    noLine: '暂无可公开短句。',
    examples: ['保险', '半导体', '利率', '三星电子', '电动汽车'],
    sector: '全部行业', kind: '全部类型',
    sectors: ['保险', '金融', '科技', '健康', '房地产', '交通', '能源', '零售', '工业', '文化', '国际', '政策', '社会', '综合'],
    kinds: ['事实', '数值', '发言', '规定', '背景', '展望'],
    connect: '连接 AI 助手', how: '在 MCP 客户端中添加以下地址。',
    copy: '复制', copied: '已复制', manual: '手动复制',
    start: '用 list_topics 找到主题词，再用 search_korea_news_blocks 检索。',
    snapshot: '数据截至', grouping: '系统自动归并同一事件的报道，分组可能有误。',
    loading: '搜索中…', count: n => n + ' 篇报道', article: '查看板块', event: '相关报道',
    publishers: n => n + ' 家媒体', paragraph: n => '第 ' + n + ' 段', more: n => '另有 ' + n + ' 个板块',
    empty: '多个关键词需同时出现在同一板块。请减少关键词或清除筛选条件。',
    reset: '查看全部', error: '暂时无法获取搜索结果。', retry: '重试', prev: '上一页', next: '下一页',
  },
  en: {
    heading: 'Search Korean news briefs', search: 'Search', placeholder: 'Topic, Korean keyword or number',
    intro: 'Read each point in Korean with its publisher, date and paragraph number. Search topics in Korean, Chinese or English.',
    noLine: 'No public summary is available yet.',
    examples: ['Insurance', 'Semiconductors', 'Interest rates', 'Samsung', 'Electric vehicles'],
    sector: 'All sectors', kind: 'All types',
    sectors: ['Insurance', 'Finance', 'Tech', 'Health', 'Property', 'Mobility', 'Energy', 'Retail', 'Industry', 'Culture', 'World', 'Policy', 'Society', 'General'],
    kinds: ['Fact', 'Figure', 'Statement', 'Rule', 'Context', 'Outlook'],
    connect: 'Connect an AI agent', how: 'Add this endpoint to your MCP client.',
    copy: 'Copy', copied: 'Copied', manual: 'Select URL',
    start: 'Find labels with list_topics, then run search_korea_news_blocks.',
    snapshot: 'Snapshot', grouping: 'Reports are grouped by event automatically. Some matches may be incorrect.',
    loading: 'Searching…', count: n => n + (n === '1' ? ' report' : ' reports'), article: 'Article blocks', event: 'Related reports',
    publishers: n => n + (n === 1 ? ' publisher' : ' publishers'), paragraph: n => '¶ ' + n, more: n => 'Show ' + n + ' more',
    empty: 'All terms must match the same block. Try fewer terms or clear the filters.',
    reset: 'Show all', error: 'Could not load results.', retry: 'Retry', prev: 'Previous', next: 'Next',
  },
};

const byId = id => document.getElementById(id);
const query = byId('q');
const sector = byId('sector');
const kind = byId('kind');
const pageSize = 10;
let lang;
let t;
let offset;
let activeRequest;
let copyTimer;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(label, action) {
  const node = element('button', label);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function topicButton(topic) {
  return button(topic, () => {
    query.value = topic;
    navigate();
  });
}

function detail(label, href) {
  const url = new URL(href, location.origin);
  if (url.origin !== location.origin && url.origin !== 'https://korea-news-blocks-mcp.vercel.app') {
    return element('span', label);
  }
  const link = element('a', label);
  link.href = url.pathname + url.search + url.hash;
  return link;
}

function blockRow(block) {
  const row = element('div', undefined, 'block');
  const line = element('p', block.line, 'block-line');
  line.lang = 'ko';
  const meta = element('div', undefined, 'block-meta');
  meta.append(element('span', t.kinds[kinds.indexOf(block.kind)], 'kind'),
    element('span', t.paragraph(block.paragraph), 'paragraph'));
  if (block.value) meta.append(element('span', block.value, 'block-value'));
  for (const topic of block.topics.slice(0, 2)) meta.append(topicButton(topic));
  row.append(line, meta);
  return row;
}

function renderArticle(item) {
  const article = element('article');
  const source = element('header');
  source.append(element('h3', item.publisher), element('span', t.sectors[sectors.indexOf(item.sector)]),
    element('time', formatTime(item.published_at)));
  article.append(source);
  const blocks = item.blocks.filter(block => block.line?.trim());
  if (!blocks.length) article.append(element('p', t.noLine));
  for (const block of blocks.slice(0, 3)) article.append(blockRow(block));
  if (blocks.length > 3) {
    const more = element('details');
    more.append(element('summary', t.more(blocks.length - 3)));
    for (const block of blocks.slice(3)) more.append(blockRow(block));
    article.append(more);
  }
  const links = element('footer');
  links.append(detail(t.article, item.article_url));
  if (item.event_url && item.event_publishers > 1) {
    const count = item.event_publishers;
    const suffix = Number.isInteger(count) && count > 0 ? ' · ' + t.publishers(count) : '';
    links.append(detail(t.event + suffix, item.event_url));
  }
  article.append(links);
  return article;
}

function formatTime(stamp) {
  if (!stamp) return '';
  if (!/(Z|[+-]\d\d:?\d\d)$/.test(stamp) || !Number.isFinite(Date.parse(stamp))) return stamp;
  return new Intl.DateTimeFormat(lang, {
    timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23',
  }).format(new Date(stamp)) + ' KST';
}

function updateSelect(control, options, names, value) {
  const title = t[control.id];
  control.setAttribute('aria-label', title);
  control.replaceChildren(new Option(title, ''), ...options.map((option, i) => new Option(names[i], option)));
  control.value = options.includes(value) ? value : '';
}

function syncPage() {
  const params = new URLSearchParams(location.search);
  const preferred = params.get('lang') || navigator.language.slice(0, 2);
  lang = Object.hasOwn(labels, preferred) ? preferred : 'en';
  t = labels[lang];
  document.documentElement.lang = lang;
  document.title = t.heading + ' · NestLinker';
  document.querySelectorAll('[data-label]').forEach(node => { node.textContent = t[node.dataset.label]; });
  document.querySelectorAll('.languages a').forEach(link => {
    const url = new URL(location.href);
    url.searchParams.set('lang', link.lang);
    link.href = url;
    if (link.lang === lang) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  query.value = (params.get('q') || '').slice(0, 80);
  query.placeholder = t.placeholder;
  query.setAttribute('aria-label', t.placeholder);
  updateSelect(sector, sectors, t.sectors, params.get('sector'));
  updateSelect(kind, kinds, t.kinds, params.get('kind'));
  byId('examples').replaceChildren(...t.examples.map(topicButton));
  const start = Number(params.get('offset'));
  offset = Number.isInteger(start) && start > 0 && start <= 50000 ? start : 0;
}

function searchParams(start) {
  const params = new URLSearchParams();
  const q = query.value.trim();
  if (q) params.set('q', q);
  if (sector.value) params.set('sector', sector.value);
  if (kind.value) params.set('kind', kind.value);
  if (start) params.set('offset', start);
  return params;
}

function navigate(start = 0, paging = false) {
  const params = searchParams(start);
  params.set('lang', lang);
  history.pushState(null, '', '?' + params);
  load();
  if (paging) {
    byId('count').focus({ preventScroll: true });
    byId('results').scrollIntoView({ block: 'start' });
  }
}

function reset() {
  query.value = sector.value = kind.value = '';
  navigate();
}

async function load() {
  activeRequest?.abort();
  activeRequest = new AbortController();
  const { signal } = activeRequest;
  syncPage();
  const params = searchParams(offset);
  params.set('limit', pageSize);
  const items = byId('items');
  items.replaceChildren();
  byId('snapshot').textContent = '';
  byId('pages').hidden = true;
  try {
    const response = await fetch('/api/search?' + params, { signal });
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (signal.aborted) return;
    byId('count').textContent = t.count(data.total.toLocaleString(lang));
    if (data.as_of) byId('snapshot').textContent = t.snapshot + ' · ' + formatTime(data.as_of);
    if (!data.items.length) {
      items.append(element('p', t.empty), button(t.reset, reset));
      return;
    }
    items.replaceChildren(...data.items.map(renderArticle));
    byId('pages').hidden = !(offset || data.total > pageSize);
    byId('prev').disabled = offset === 0;
    byId('next').disabled = offset + pageSize >= data.total || offset + pageSize > 50000;
    byId('position').textContent = (offset + 1) + '–' + (offset + data.items.length);
  } catch {
    if (signal.aborted) return;
    byId('count').textContent = t.error;
    items.replaceChildren(button(t.retry, load));
  }
}

byId('search').addEventListener('submit', event => {
  event.preventDefault();
  navigate();
});
sector.addEventListener('change', () => navigate());
kind.addEventListener('change', () => navigate());
byId('prev').addEventListener('click', () => navigate(Math.max(0, offset - pageSize), true));
byId('next').addEventListener('click', () => navigate(offset + pageSize, true));
byId('copy').addEventListener('click', async () => {
  const endpoint = byId('endpoint');
  const copy = byId('copy');
  clearTimeout(copyTimer);
  try {
    await navigator.clipboard.writeText(endpoint.textContent);
    copy.textContent = t.copied;
  } catch {
    const range = document.createRange();
    range.selectNodeContents(endpoint);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    copy.textContent = t.manual;
  }
  copyTimer = setTimeout(() => { copy.textContent = t.copy; }, 2000);
});
window.addEventListener('popstate', load);
load();
