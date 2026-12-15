# Korea News Blocks MCP · Nestlinker

Search South Korean reporting by **Korean keyword, number, or topic in Korean, Chinese or English**. Read a short Korean paraphrase of each point, cite its publisher and paragraph, and compare coverage across outlets.

[Search Korean news](https://korea-news-blocks-mcp.vercel.app/?lang=en) · [한국 뉴스 검색](https://korea-news-blocks-mcp.vercel.app/?lang=ko) · [韩国新闻检索](https://korea-news-blocks-mcp.vercel.app/?lang=zh) · [Agent guide](https://korea-news-blocks-mcp.vercel.app/llms.txt) · [OpenAPI](https://korea-news-blocks-mcp.vercel.app/openapi.json) · [RSS](https://korea-news-blocks-mcp.vercel.app/rss.xml)

보험·금융·반도체·의료 등 14개 분야의 한국 뉴스를 검색할 수 있습니다. 기사 한 편에서 최대 네 가지 요점을 뽑아 각각 독립된 한국어 문장으로 정리합니다. 주제 목록에 없는 기관명이나 법령명, 숫자도 검색할 수 있습니다. 기사별 링크와 매체명, 발행일, 문단 번호를 인용하고 같은 사건을 다룬 다른 매체의 보도와 비교해 보세요.

每篇报道最多提炼四条可独立阅读的韩语短句。可用中韩英主题词、韩语关键词或数字检索，即使新出现的机构名、法规名还没有对应标签，也能搜到提炼句里的提及。引用时请附媒体、日期、段号和该篇报道的板块链接。公开接口提供改述和出处，原文、原标题、直接引语及原文链接保留在私有系统。

## Browse and cite

The [Korean news briefing](https://korea-news-blocks-mcp.vercel.app/news) links directly to public reports and their cited paragraphs. Its HTML is readable without JavaScript. See the [sitemap](https://korea-news-blocks-mcp.vercel.app/sitemap.xml) for recent article and event pages.

## Connect an AI agent

Use this public Streamable HTTP MCP endpoint without a key.

```text
https://korea-news-blocks-mcp.vercel.app/mcp
```

```sh
codex mcp add korea-news-blocks --url https://korea-news-blocks-mcp.vercel.app/mcp
```

| Tool | Example input | Use |
| --- | --- | --- |
| `list_topics` | `{"q":"premium"}` | Find Korean labels and multilingual aliases |
| `search_korea_news_blocks` | `{"q":"保险","kind":"num","limit":5}` | Read statements about insurance figures |
| `search_korea_news_blocks` | `{"q":"유아교육법","kind":"rule"}` | Search by a Korean law name in the paraphrase |
| `get_article_blocks` | `{"id":"20261215-953b2659a13f80dd"}` | Read up to four points from the same report |
| `get_news_event` | `{"id":"<event from search>"}` | Compare recent coverage assigned to the same event |

### Read and cite a block

In a [report comparing standalone public kindergartens and those attached to schools](https://korea-news-blocks-mcp.vercel.app/articles/20261215-953b2659a13f80dd), the rule block points to paragraph 2. It explains that Article 9 of the Early Childhood Education Act allows elementary, middle and high schools to have attached kindergartens. To answer a question about what the rule permits, read `line` and retain the distinction between permission and obligation. Cite the publisher, date, paragraph and article URL.

| Block field | How to use it |
| --- | --- |
| `line` | Read this self-contained Korean paraphrase for the substance of the report. Paraphrase it in the reader’s language and preserve attribution. |
| `slot` | Identify its role in the report, such as a lead, figure, rule, attributed position, background or next step. |
| `kind` | Filter by the type of evidence. |
| `paragraph` | Cite the paragraph number in the indexed article. |
| `topics`, `value`, `cue` | Use tags for discovery, an optional marker for a figure, rule or time, and an optional shorter cue for scanning. A block can have an empty topic list. |

An older report with `blocks: []` retains only citation metadata. Skip it when summarizing claims. Never present a paraphrase as a direct quotation.

For stdio clients, clone this repository, run `npm ci`, then set the command to `node` and pass the absolute path to `src/stdio.mjs`. Node.js 22.13 or later is required. The server reads the public block index directly. Run `npm start` for a local web server on `http://127.0.0.1:4390` or `npm test` for the test suite.

## REST and RSS

- [Insurance figures](https://korea-news-blocks-mcp.vercel.app/api/search?q=insurance&kind=num&limit=3)
- [半导体 · Semiconductors](https://korea-news-blocks-mcp.vercel.app/api/search?q=%E5%8D%8A%E5%AF%BC%E4%BD%93&limit=3)
- [금리 · Interest rates](https://korea-news-blocks-mcp.vercel.app/api/search?q=%EA%B8%88%EB%A6%AC&limit=3)
- [Article citation](https://korea-news-blocks-mcp.vercel.app/articles/20261215-953b2659a13f80dd) · [Article JSON](https://korea-news-blocks-mcp.vercel.app/api/articles/20261215-953b2659a13f80dd)
- [Insurance RSS](https://korea-news-blocks-mcp.vercel.app/rss.xml?q=insurance) · [All recent blocks](https://korea-news-blocks-mcp.vercel.app/rss.xml)

```sh
curl -G https://korea-news-blocks-mcp.vercel.app/api/search \
  --data-urlencode 'q=保险' --data 'limit=3'
```

Use `GET /api/topics?q=insurance` to find multilingual aliases in the [topic vocabulary](src/topics.json). You can also search the Korean paraphrases directly for a name, keyword or number. Multiple terms must match within one block. The `kind` filter selects an event (`fact`), figure (`num`), attributed statement (`say`), rule (`rule`), background (`back`) or outlook (`next`). Dates use Seoul time. For pagination, use `limit` (1–20) and `offset`. RSS accepts the same filters.

## Coverage and citation

The public index samples up to 12,000 reports from the 72 hours before its `as_of` timestamp, rotating across 14 sectors and time windows. The publisher checks for a new snapshot hourly while the collection host is online. Each event includes up to four publishers, with up to four blocks per report. Counts describe this selection. Event membership is automatic and can change as reporting develops.

Most blocks are produced automatically from the newsroom’s paragraph briefs. An editor can also supply a paraphrase tied to specific paragraph evidence, as in the kindergarten example. A brief that cannot be separated safely from the source wording is omitted from search.

Each block points to a paragraph in the indexed version of the article. Use `article_url` as the citation link. Daily snapshots preserve individual links after reports leave recent search. Event comparison uses the rolling window. When reporting a number, check its subject, unit, time period and direction in `line`. If the sentence lacks context, limit the claim to what it supports.

The [data branch](https://github.com/NJ-A2A/korea-news-blocks-mcp/tree/blocks) contains only structured blocks and citation metadata. The public service checks every record against a closed schema. Search, RSS, MCP and the HTML citation pages use the same records.
