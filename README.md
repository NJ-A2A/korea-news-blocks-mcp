# Korea News Blocks MCP · Nestlinker

Search South Korean news evidence in **Korean, Chinese or English**. Find the publisher, publication date and paragraph behind a topic or number, then compare coverage across outlets.

[Search Korean news](https://korea-news-blocks-mcp.vercel.app/?lang=en) · [한국 뉴스 검색](https://korea-news-blocks-mcp.vercel.app/?lang=ko) · [韩国新闻检索](https://korea-news-blocks-mcp.vercel.app/?lang=zh) · [Agent guide](https://korea-news-blocks-mcp.vercel.app/llms.txt) · [OpenAPI](https://korea-news-blocks-mcp.vercel.app/openapi.json) · [RSS](https://korea-news-blocks-mcp.vercel.app/rss.xml)

한국의 보험·금융·반도체·의료 등 14개 분야를 검색할 수 있습니다. 검색 결과는 주제, 수치, 매체명, 발행일과 문단 번호를 담은 블록입니다. 기사별 주소로 인용하고 같은 사건으로 묶인 보도를 비교할 수 있습니다.

输入「保险」「半导体」「利率」等主题词，检索韩国媒体报道中的证据板块。每篇报道有独立引用页，可按事件查看多家媒体的相关报道。公开数据仅包含结构化板块及其出处，原文、原标题、引语和原文链接均留在私有系统。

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
| `search_korea_news_blocks` | `{"q":"保险","kind":"num","limit":5}` | Locate numeric references in reporting about insurance |
| `get_article_blocks` | `{"id":"20261215-0ec68e6abd6d52d9"}` | See the selected blocks from one report |
| `get_news_event` | `{"id":"<event from search>"}` | Compare recent coverage assigned to the same event |

Try asking an agent to find Korean semiconductor coverage, compare two publishers in one event, and cite each block by publisher, date, article URL and paragraph.

For stdio clients, clone this repository, run `npm ci`, then set the command to `node` and pass the absolute path to `src/stdio.mjs`. Node.js 22.13 or later is required. The server reads the public block index directly. Run `npm start` for a local web server on `http://127.0.0.1:4390` or `npm test` for the test suite.

## REST and RSS

- [Insurance figures](https://korea-news-blocks-mcp.vercel.app/api/search?q=insurance&kind=num&limit=3)
- [半导体 · Semiconductors](https://korea-news-blocks-mcp.vercel.app/api/search?q=%E5%8D%8A%E5%AF%BC%E4%BD%93&limit=3)
- [금리 · Interest rates](https://korea-news-blocks-mcp.vercel.app/api/search?q=%EA%B8%88%EB%A6%AC&limit=3)
- [Article citation](https://korea-news-blocks-mcp.vercel.app/articles/20261215-0ec68e6abd6d52d9) · [Article JSON](https://korea-news-blocks-mcp.vercel.app/api/articles/20261215-0ec68e6abd6d52d9)
- [Insurance RSS](https://korea-news-blocks-mcp.vercel.app/rss.xml?q=insurance) · [All recent blocks](https://korea-news-blocks-mcp.vercel.app/rss.xml)

```sh
curl -G https://korea-news-blocks-mcp.vercel.app/api/search \
  --data-urlencode 'q=保险' --data 'limit=3'
```

Use `GET /api/topics?q=insurance` for available labels. Search accepts exact terms and aliases from the [topic vocabulary](src/topics.json). Multiple terms must occur in the same block. The `kind` filter selects an event (`fact`), figure (`num`), attributed statement (`say`), rule (`rule`), background (`back`) or outlook (`next`). Dates use Seoul time. For pagination, use `limit` (1–20) and `offset`. RSS accepts the same filters.

## Coverage and citation

The public index samples up to 12,000 reports from the 72 hours before its `as_of` timestamp, rotating across 14 sectors and time windows. The publisher checks for a new snapshot hourly while the collection host is online. Each event includes up to four publishers, with up to four blocks per report. Counts describe this selection. Event membership is automatic and can change as reporting develops.

Each block points to a paragraph in the indexed version of the article. Use `article_url` as the citation link. Daily snapshots preserve individual links after reports leave recent search. Event comparison uses the rolling window. A number marks a mention in that paragraph. Confirm its subject, units, direction and context before presenting it as a fact.

The [data branch](https://github.com/NJ-A2A/korea-news-blocks-mcp/tree/blocks) contains only structured blocks and citation metadata. The public service checks every record against a closed schema. Search, RSS, MCP and the HTML citation pages use the same records.
