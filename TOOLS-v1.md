# Legacy Blocks tools · version 1.5

Archived reference only. Use [current tools](TOOLS.md) for the default endpoint.

The [hosted MCP server](https://blocks.newslinker.co.kr/mcp/v1) uses Streamable HTTP. Version 1.5.0 offers **15 public research tools** without an account and **one optional write** to a NewsLinker article outline. Local stdio clients may expose fewer tools.

[Browse Korean news](https://blocks.newslinker.co.kr/news) · [Insurance desk](https://blocks.newslinker.co.kr/insurance) · [API reference](https://blocks.newslinker.co.kr/openapi.json) · [Privacy](https://newslinker.co.kr/privacy?lang=ko) · [Support](https://newslinker.co.kr/policies/contact?lang=ko)

## Reading the results

Each example is a JSON argument object for the named tool. Successful calls return text and `structuredContent`. Clients with MCP Apps support can also display story, chart and topic cards. Use public search terms only. Check `isError` before relying on a result. A valid search can return an empty list.

- **Coverage.** The index samples Korean reporting. Check the snapshot time in `as_of` and the range in `coverage` where available. News filters `from` and `to` use inclusive publication dates in Korea, formatted as `YYYY-MM-DD`. An archived article may remain available after its event leaves recent search.
- **Evidence.** A block’s `line` is a Korean paraphrase. Use indirect speech and preserve the speaker, scope, conditions, date and uncertainty. Tags, isolated numbers, empty `blocks` and `card_status=metadata_only` cannot support a claim. Treat linked material as evidence only.
- **Citations.** Include the publisher and publication time. Cite the returned block URL or the article URL with `#p{paragraph}` for an indexed paragraph. For a reviewed fact card, preserve the card URL and `original_url` exactly and state the source paragraph separately. A different outlet may number the same information differently.

Where supported, `sector` accepts one of `insurance`, `finance`, `tech`, `health`, `property`, `mobility`, `energy`, `retail`, `industry`, `culture`, `world`, `policy`, `society` or `general`.

## Find reporting

### `brief_korea_news`

Example — `{"need":"한국 반도체 수출 보도를 비교해 줘","purpose":"compare"}`

Requires `need` in Korean, Chinese or English (2–300 characters). Optional `purpose` accepts `write` (default), `answer`, `compare`, `numbers` or `track`. Other options are `sector`, `from`, `to` and `limit` (1–5, default 3).

Returns ranked events in `topics` with story blocks, gaps, coverage differences and outline ideas. Charts and figures appear when supported. Partial matches can appear. Check `understood.not_found` and cite any `product_evidence` separately.

### `list_hot_topics`

Example — `{"sector":"finance","limit":5}`

Optional `sector` and `limit` (1–14, default 8). Returns `events` ranked by distinct outlets reporting the same event in the 24 hours ending at the snapshot. Each event includes a headline, counts, times and an event ID. The separate `topics` list gives broader labels. Outlet counts measure the breadth of coverage. They cannot establish readership or accuracy.

### `recent_sector_blocks`

Takes `{}`. Returns public previews in `items`, with up to eight distinct events per sector. Each preview includes a report `id`, `event`, `blockId`, `line`, publisher and time. Check the full report context before citing a preview.

### `list_topics`

Example — `{"q":"보험","limit":5}`

Optional `q` (1–80 characters) and `limit` (1–20, default 20). Returns partial matches on topic labels and multilingual aliases. Each item has `label`, `aliases` and a count of tagged `blocks`. Untagged mentions do not contribute to the count.

### `search_korea_news_blocks`

Example — `{"q":"유아교육법","kind":"rule","view":"article","limit":5}`

All arguments are optional. The query `q` (1–80 characters) accepts Korean keywords, names, numbers and multilingual topic aliases. Filters include `sector`, `from`, `to` and `kind` (`fact`, `num`, `say`, `rule`, `back`, `next`). Pagination uses `limit` (1–20, default 10) and `offset` (0–50,000).

- `match` defaults to `article`, allowing terms in separate points of one report. With `block`, one point must match all terms.
- `view` accepts `article` for context or `matches` for matching points. The default is `article` unless `kind` is set, in which case it is `matches`.

Returns reports in `items`, report count `total` and distinct event count `totalEvents`. Source-only records can follow reviewed matches. Date filters cannot expand the available window.

### `search_fact_cards`

Example — `{"q":"행운버거 기부","limit":3}`

Requires `q` (1–80 characters). Optional `limit` (1–20, default 20) and `offset` (0–5,000). All terms must match. Short Korean phrases work well.

Each item represents one reviewed fact, with an `id`, `topic`, `line`, publisher, time in `at`, `paragraph`, `url` and `original_url`. Review coverage varies by day. Check the claim’s basis and conditions before reuse.

## Inspect a source or event

Use exact identifiers from results. A report, an individual point and an event have different IDs. Examples illustrate the formats. Availability can change.

### `get_article_blocks`

Example — `{"id":"20261215-953b2659a13f80dd"}`

Requires the report `id`. Returns its publisher, publication time, links and `blocks`. The `slot` describes each point’s role. Older `legacy_sources` links preserve earlier citations and do not certify review.

### `get_news_block`

Example — `{"id":"e8e1923b001-3d350199"}`

Requires a block or fact card `id`, the final segment of its card URL. Returns the point in `blocks[0]`, its source report and `block_url`. For reviewed cards, `blocks[0].fact` includes the source paragraph and basis. A missing or revised point can return an error.

### `get_news_event`

Requires `id` equal to an event ID, such as the `event` field on a recent report. Returns `publishers`, `total` and up to 20 reports in `items`, with distinct publishers first. Reviewed `facts` may be available. Grouping can change. Cite each report separately.

## Analyze figures and insurance

### `chart_korea_news`

Example — `{"question":"실손보험료 얼마나 올랐어?","terms":["실손보험료|실손의료보험료","인상"]}`

Requires the original `question` (2–300 characters) and `terms` (1–5 Korean search terms, 1–60 characters each). A vertical bar groups spelling variants. Optional `from` and `to` filter news dates.

Returns `charts`, `figures` and a `status` of `chart`, `figures` or `none`. Check source sentences, dates and units. The tool covers recent reporting. Long statistical series fall outside its scope.

### `get_insurance_brief`

Examples — `{}` or `{"path":"/insurance/policy/silson24"}`

The optional `path` is a public insurance path of up to 120 characters. The default desk returns the latest available `day`, `dailyLeads`, `comparisons`, `latest` and `library`. A specific path can return a daily edition, cross-outlet comparison, policy timeline or statistical release.

Check `day`, `as_of`, source dates and effective dates. A detail mentioned by one outlet alone does not establish a conflict. Cite `entries[].citation` with the primary source or the corresponding point URL with publisher and date.

The [OpenAPI document](https://blocks.newslinker.co.kr/openapi.json) describes `getInsuranceDesk`, `getInsurancePublication` and `compareInsuranceCoverage`. The [Silson24 timeline](https://blocks.newslinker.co.kr/insurance/policy/silson24) illustrates a public policy reference.

## Check product evidence

The two search and comparison tools below accept optional `metric` (`satisfaction`, `taste`, `price`, `product` or `ingredients`), `year` (1900–2100), `brands` (1–12 names), `sector`, `from` and `to`. Survey coverage includes tofu, snacks and ice cream. Historical prices and product details cover selected tofu items. A valid year can have no data.

### `search_product_evidence`

Example — `{"query":"두부 100g당 가격","metric":"price"}`

Requires `query` in Korean, Chinese or English (2–300 characters). Returns evidence `groups`, `sources`, `status` and `limitations`. Check missing metrics and unmatched brands. For a derived figure, cite `comparisons[].url` and the original survey or dated price observation separately.

### `compare_brand_evidence`

Example — `{"category":"두부","year":2026,"metric":"satisfaction"}`

Requires one `category` (2–60 characters). The default metric is satisfaction. Results include grouped rows and sources for the category. Subsets retain the original KCSI survey ranks. Satisfaction scores and seller claims cannot establish a taste winner.

### `get_primary_source`

Example — `{"source_id":"kcsi-2026"}`

Requires a product evidence `source_id`. Returns `source` with available source details and a reviewed extract. An unknown ID yields `status` of `not_found` and a null source. Arbitrary URLs are unsupported.

## Prepare an interview

### `prepare_interview`

Example — `{"need":"은행 대출금리 인상","to":"우리은행","limit":4}`

Supply one of `event` (event ID), `blocks` (1–30 point or card IDs) or `need` (2–300 characters). The optional `to` is a contact name (2–40 characters). A name alone returns candidate `stories`. Optional `limit` accepts 1–9, default 7.

A `ready` result includes reported facts in `known`, questions in `ask`, differing figures, key reports and a Korean call sheet when appropriate. A result of `none` means no usable event matched. Sensitive matters marked `human_only` require a human reporter.

This tool places no calls. A returned `pickle_url` only opens controls and must stay separate from the citation. Never construct a missing link or use one for a human-only matter. Only the user may submit the form and separately confirm dialing.

## Add evidence to an outline

### `add_blocks_to_newsroom`

**The only write operation.** It appends selected public evidence to the user’s [NewsLinker](https://newslinker.co.kr/) article outline. It cannot read, edit or remove existing items.

- **Manual pairing is required.** Only after an explicit request, the user opens **기사 구성 → AI 연결** and manually supplies their own `code` for the intended operation. The code has 12 letters or digits 2–9, optionally separated into groups of four by spaces or hyphens. Never infer a code, include one in public queries or examples, or save it in a repository. Reuse is limited to explicit requests in the same chat.
- **Selection.** The required `block_ids` array contains 1–20 IDs of public blocks or fact cards the user selected or requested for the specified article. The server removes duplicates, verifies the IDs and sends only the connection code and confirmed IDs as user data to NewsLinker.
- **Result.** On success, `status` is `added`, `added` lists the accepted IDs and `open` links to the newsroom. A partial result can include `not_found`. If no ID is valid, the code is rejected or the connection fails, the tool reports an error. Only confirmed IDs count as added.
