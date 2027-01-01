# NewsLinker Blocks · Korean news MCP with paragraph citations

[**Compare two reports in your browser →**](https://blocks.newslinker.co.kr/events/ec343bac6da?utm_source=github_blocks&utm_medium=readme&utm_campaign=chip_output) · [Connect on NewsLinker](https://newslinker.co.kr/connect?lang=en&utm_source=github_blocks&utm_medium=readme&utm_campaign=connect#blocks) · [한국어로 검색](https://blocks.newslinker.co.kr/?lang=ko&utm_source=github_blocks&utm_medium=readme&utm_campaign=search) · [中文检索](https://blocks.newslinker.co.kr/?lang=zh&utm_source=github_blocks&utm_medium=readme&utm_campaign=search)

**Did Korean chip production fall or rise?** Two reports on December 30, 2026 used different comparison periods. Open either card to check the source, publication time and paragraph.

| Source | What the report says | Comparison |
| --- | --- | --- |
| [충남일보 · ¶19](https://blocks.newslinker.co.kr/blocks/ec343bac6da-f9acc7d7?utm_source=github_blocks&utm_medium=readme&utm_campaign=chip_output) | Production fell 1.9%. | Previous month |
| [SBS 뉴스 · ¶11](https://blocks.newslinker.co.kr/blocks/ec343bac6da-2078d377?utm_source=github_blocks&utm_medium=readme&utm_campaign=chip_output) | A ministry official estimated growth of 20–30%. | Same month a year earlier |

**반도체 생산이 줄었을까, 늘었을까?** 두 보도의 비교 기준과 발언 주체를 원문 문단에서 확인해 보세요.

**韩国半导体产量到底涨了还是跌了？** 点开两张卡，核对比较月份和发言人。第二个数字是官员的估计。

**Try it in an MCP client** · Streamable HTTP · Read-only · [Setup guide](https://newslinker.co.kr/connect?lang=en&utm_source=github_blocks&utm_medium=readme&utm_campaign=connect#blocks)

```text
https://blocks.newslinker.co.kr/mcp
```

> Use `get_news_block` on `ec343bac6da-f9acc7d7` and `ec343bac6da-2078d377`. Explain which comparison each report made, who gave the estimate, and link to each source paragraph. Flag any evidence you cannot retrieve.

[Search Korean news](https://blocks.newslinker.co.kr/?lang=en&utm_source=github_blocks&utm_medium=readme&utm_campaign=search) · [Agent guide](https://blocks.newslinker.co.kr/llms.txt) · [OpenAPI](https://blocks.newslinker.co.kr/openapi.json) · [RSS](https://blocks.newslinker.co.kr/rss.xml)

보험·금융·반도체·의료 등 14개 분야의 한국 뉴스를 검색할 수 있습니다. 기사별 주요 내용을 뽑아 각각 독립된 한국어 문장으로 정리합니다. 주제 목록에 없는 기관명이나 법령명, 숫자도 검색할 수 있습니다. 기사별 링크와 매체명, 발행일, 문단 번호를 인용하고 같은 사건을 다룬 다른 매체의 보도와 비교해 보세요.

每篇报道的要点以可独立阅读的韩语短句呈现。可用中韩英主题词、韩语关键词或数字检索，即使新出现的机构名、法规名还没有对应标签，也能搜到提炼句里的提及。引用时请附媒体、日期、段号和该篇报道的板块链接。公开接口提供改述和出处，部分报道附媒体原文链接。

**Optional personal access** · [Connect with your NewsLinker account](https://newslinker.co.kr/connect?lang=ko&utm_source=github_blocks&utm_medium=readme&utm_campaign=connect#blocks) · [中文接入](https://newslinker.co.kr/connect?lang=zh&utm_source=github_blocks&utm_medium=readme&utm_campaign=connect#blocks)

You can still connect anonymously. For account-level usage records, select **Blocks** and your client when creating a key. Use the client's secure header settings to send `Authorization: Bearer <personal-key>` to the Blocks endpoint. Never paste a key into a prompt, URL or repository. [How usage is recorded](https://newslinker.co.kr/privacy?lang=ko)

[**Download the dual MCP bundle for Perplexity →**](https://github.com/NJ-A2A/korea-news-blocks-mcp/releases/download/bundle-2027.01.01/newslinker-korea.zip) · [Release notes](https://github.com/NJ-A2A/korea-news-blocks-mcp/releases/tag/bundle-2027.01.01)

## Browse and cite

The [Korean news briefing](https://blocks.newslinker.co.kr/news) links directly to public reports and their cited paragraphs. Its HTML is readable without JavaScript. See the [sitemap](https://blocks.newslinker.co.kr/sitemap.xml) for recent article and event pages.

## Tools and permissions

한국 기사에 나온 수치와 발언을 검토한 근거 카드에서 찾아 원문과 해당 문단까지 확인하는 읽기 전용 MCP 서버입니다.

[한국어 연결 안내](https://newslinker.co.kr/connect?lang=ko&utm_source=github_blocks&utm_medium=readme&utm_campaign=connect#blocks) · [Install in your AI app](https://newslinker.co.kr/connect?lang=en&utm_source=github_blocks&utm_medium=readme&utm_campaign=connect#blocks) · [Tools and permissions](TOOLS.md)

The default remote connector offers six read-only tools over Streamable HTTP. For search across headlines, coverage analysis and interview preparation, use [NewsLinker Newsroom](https://github.com/NJ-A2A/newslinker-newsroom-mcp).

| Tool | Input | Result |
| --- | --- | --- |
| `search_fact_cards` | Try `{"q":"반도체","limit":3}`. Optional `from` and `to` select card editions in Seoul time. | Reviewed claims with source links. Follow `next` even across empty editions. |
| `get_news_block` | Pass a card or block `id` from a result. | The identified record and its source. Do not substitute another card if unavailable. |
| `get_article_blocks` | Pass a Blocks report `id`. | Evidence linked to that report. Legacy excerpts carry their original review status. |
| `get_news_event` | Pass a Blocks event `id`, optionally `day`. | Grouped sources, cards and completeness information. Newsroom may group stories differently. |
| `search_product_evidence` | Try `{"query":"두부"}`. | Source records for tofu, snacks or ice cream. Retain the measurement period and metric. |
| `get_primary_source` | Use an exact `source_id` from the product evidence. | Public source details and the available reviewed excerpt. |

### Install the remote connector

```sh
gemini extensions install https://github.com/NJ-A2A/korea-news-blocks-mcp
qwen extensions install https://github.com/NJ-A2A/korea-news-blocks-mcp
```

Use the command for your client. The remote connector uses the hosted service. A local stdio installation has a smaller tool set.

Try asking “반도체 관련 근거 카드 한 건을 골라 발언 주체, 출처, 보도 시각, 문단 번호와 원문 링크를 보여 주세요.”

[Publisher](https://newslinker.co.kr/about?lang=ko) · [Support](https://newslinker.co.kr/policies/contact?lang=ko) · [Privacy](https://newslinker.co.kr/privacy?lang=ko) · [Terms](https://newslinker.co.kr/policies/terms?lang=ko)

### Read and cite a block

In a [report comparing standalone public kindergartens and those attached to schools](https://blocks.newslinker.co.kr/articles/20261215-953b2659a13f80dd), the rule block points to paragraph 2. It explains that Article 9 of the Early Childhood Education Act allows elementary, middle and high schools to have attached kindergartens. To answer a question about what the rule permits, read `line` and retain the distinction between permission and obligation. Cite the publisher, date, paragraph and article URL.

| Block field | How to use it |
| --- | --- |
| `line` | Read this self-contained Korean paraphrase for the substance of the report. Paraphrase it in the reader’s language and preserve attribution. |
| `slot` | Identify its role in the report, such as a lead, figure, rule, attributed position, background or next step. |
| `kind` | Filter by the type of evidence. |
| `paragraph` | Cite the paragraph number in the indexed article. |
| `topics`, `value`, `cue` | Use tags for discovery, an optional marker for a figure, rule or time, and an optional shorter cue for scanning. A block can have an empty topic list. |

An older report with `blocks: []` retains only citation metadata. Skip it when summarizing claims. Never present a paraphrase as a direct quotation.

### Local MCP clients

Older clients that download the retired `blocks` branch need an update. On a clean checkout of `main`, run `git pull --ff-only` and restart your MCP client. You can also connect directly to `https://blocks.newslinker.co.kr/mcp`. The updated local client sends queries to the public API and never needs a GitHub token. Use public search terms only.

For stdio clients, clone this repository, run `npm ci`, then set the command to `node` and pass the absolute path to `src/stdio.mjs`. Node.js 22.13 or later is required. The local news directory and sitemap link to the hosted site. Run `npm start` for a local web server on `http://127.0.0.1:4390` or `npm test` for the test suite.

## REST and RSS

- [Insurance figures](https://blocks.newslinker.co.kr/api/search?q=insurance&kind=num&limit=3)
- [半导体 · Semiconductors](https://blocks.newslinker.co.kr/api/search?q=%E5%8D%8A%E5%AF%BC%E4%BD%93&limit=3)
- [금리 · Interest rates](https://blocks.newslinker.co.kr/api/search?q=%EA%B8%88%EB%A6%AC&limit=3)
- [Article citation](https://blocks.newslinker.co.kr/articles/20261215-953b2659a13f80dd) · [Article JSON](https://blocks.newslinker.co.kr/api/articles/20261215-953b2659a13f80dd)
- [Insurance RSS](https://blocks.newslinker.co.kr/rss.xml?q=insurance) · [All recent blocks](https://blocks.newslinker.co.kr/rss.xml)

```sh
curl -G https://blocks.newslinker.co.kr/api/search \
  --data-urlencode 'q=保险' --data 'limit=3'
```

Use `GET /api/topics?q=insurance` to find multilingual aliases in the [topic vocabulary](src/topics.json). You can also search the Korean paraphrases directly for a name, keyword or number. For the original local search behavior, use `match=block&view=matches`. The hosted site also supports `match=article` and `view=article` for context across a report. The `kind` filter selects an event (`fact`), figure (`num`), attributed statement (`say`), rule (`rule`), background (`back`) or outlook (`next`). Dates use Seoul time. For pagination, use `limit` (1–20) and `offset`. RSS accepts the same filters.

## Coverage and citation

The public index samples up to 12,000 reports from the 72 hours before its `as_of` timestamp, rotating across 14 sectors and time windows. The publisher checks for a new snapshot every 15 minutes while the collection host is online. Counts describe this selection. Event membership is automatic and can change as reporting develops.

Most blocks are produced automatically from the newsroom’s paragraph briefs. An editor can also supply a paraphrase tied to specific paragraph evidence, as in the kindergarten example. A brief that cannot be separated safely from the source wording is omitted from search.

Each block points to a paragraph in the indexed version of the article. Use `article_url` as the citation link. Daily snapshots preserve individual links after reports leave recent search. Event comparison uses the rolling window. When reporting a number, check its subject, unit, time period and direction in `line`. If the sentence lacks context, limit the claim to what it supports.

The hosted service reads private snapshots. Use the public API, MCP tools and individual citation links for current data.
