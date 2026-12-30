# NewsLinker Blocks · AI 앱에 연결하기

한국 기사에 나온 수치와 발언을 검토한 근거 카드에서 찾아 원문과 해당 문단까지 확인하는 읽기 전용 MCP 서버입니다.

공개 검색어만 입력하세요. 개인 정보나 미공개 자료를 보내지 마세요. 각 AI 앱의 요금제와 사용 권한에 따라 추가 메뉴가 달라질 수 있습니다.

> 반도체 보도에서 수치나 발언 한 건을 골라 출처 문단과 원문 링크를 보여 줘. 확인할 수 없는 부분은 따로 표시해 줘.

## Remote MCP

Add **newslinker-blocks** as a remote server. Choose **Streamable HTTP** and **no authentication**. If this URL is already present, reuse the connection. Review permissions in your app before enabling tools.

```text
https://blocks.newslinker.co.kr/mcp
```

- [Claude](https://claude.ai/customize/connectors) · Add a custom connector.
- [Perplexity](https://www.perplexity.ai/help-center/en/articles/13915507-adding-custom-remote-connectors) · Plugins → Add custom → Add MCP connector.
- [Genspark](https://www.genspark.ai/helpcenter/connectors-and-integrations) and [Manus](https://help.manus.im/en/articles/12231777-how-can-i-use-manus-connectors) · Use a custom MCP connector if your workspace allows it.
- [웍스AI](https://docs.wrks.ai/admin-help/integrations/internal-systems)와 [QueryPie AIP](https://aip-docs.app.querypie.com/ko/user-guide/special-features/custom-mcp)에서는 관리자가 허용한 범위에서 위 주소로 연결하세요.

## Command line

Choose the line for your client. Use the project directory where you want to work. Codex stores its server in user settings.

```sh
codex mcp add newslinker-blocks --url https://blocks.newslinker.co.kr/mcp
claude mcp add --transport http newslinker-blocks https://blocks.newslinker.co.kr/mcp
gemini mcp add --transport http newslinker-blocks https://blocks.newslinker.co.kr/mcp
qwen mcp add --transport http newslinker-blocks https://blocks.newslinker.co.kr/mcp
```

## Settings snippets

Merge the selected entry into your existing settings. Keep unrelated servers and any review prompts in place.

### VS Code · .vscode/mcp.json

```json
{
  "servers": {
    "newslinker-blocks": {
      "type": "http",
      "url": "https://blocks.newslinker.co.kr/mcp"
    }
  }
}
```

### Cursor / Kiro · mcp.json

```json
{
  "mcpServers": {
    "newslinker-blocks": {
      "url": "https://blocks.newslinker.co.kr/mcp"
    }
  }
}
```

### Zed · settings.json

```json
{
  "context_servers": {
    "newslinker-blocks": {
      "url": "https://blocks.newslinker.co.kr/mcp"
    }
  }
}
```

### OpenCode · opencode.json

```json
{
  "mcp": {
    "newslinker-blocks": {
      "type": "remote",
      "url": "https://blocks.newslinker.co.kr/mcp",
      "enabled": true,
      "oauth": false
    }
  }
}
```

## Check the connection

Use `search_fact_cards({"q":"반도체","limit":1})`. Verify the publisher, time and original link in the tool result. A pasted URL alone does not confirm a working connection. See [tool details](TOOLS.md) for how to handle incomplete results.
