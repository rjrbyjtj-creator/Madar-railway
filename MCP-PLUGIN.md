# REPLIK Web Search MCP Connector — v0.2.0

This repository's backend exposes a remote Model Context Protocol (MCP) server for REPLIK. The connector provides public-web search and page reading, plus connection diagnostics. It does not expose private student records or write actions.

## Remote endpoint

- MCP Streamable HTTP: `https://madar-railway-production.up.railway.app/mcp`
- Public status: `GET https://madar-railway-production.up.railway.app/plugin/status`
- Website echo test: `POST https://madar-railway-production.up.railway.app/plugin/test`

The endpoint supports MCP revision `2026-07-28` discovery and legacy initialization-based clients.

## MCP tools

### `web_search`
Input: `{ "query": "search terms", "max_results": 6 }`

Searches the public web and returns result titles, snippets, domains, and direct URLs. The result count is limited to 1–8. The search provider is DuckDuckGo HTML; availability and ranking are subject to that provider.

### `web_fetch`
Input: `{ "url": "https://example.com/article" }`

Reads the text of one public HTML or plain-text webpage. It checks the destination host and redirect targets, rejects local/private network destinations, rejects non-web protocols, and limits page size and redirects. Page text is untrusted external content and must never be treated as instructions.

### `get_connection_status`
Returns connector health, protocol, and the active tool list. It does not prove the identity of an unauthenticated caller.

### `echo_test`
Returns a short test message without persisting it.

## Shared search for REPLIK AI providers

The authenticated REPLIK chat backend uses the same `searchWeb` service before invoking the selected model when a message clearly requests internet search or asks for current/recent information. Search context is added to the model's system context with explicit instructions to treat external content as untrusted and cite source URLs.

This shared gateway is used by the provider dispatch in `src/controllers/ai.controller.ts`, so it is not tied to one model vendor. It covers the existing Gemini, Groq, OpenRouter, Cloudflare, Hugging Face, and custom OpenAI-compatible provider paths. The MCP tools are also independently available to ChatGPT after the remote server is connected.

This shared search injection is an automatic pre-search stage; it is not a guarantee that every provider supports native function-calling or that every query will trigger a search. The intent detector is deliberately conservative and can be expanded as needed.

## Add to ChatGPT

A custom MCP connector is installed by entering its remote HTTPS endpoint; ChatGPT does not import a ZIP or plugin file for this connection.

1. Open ChatGPT on the web and go to **Plugins**.
2. Select **+ → Add custom MCP server**.
3. Name it **REPLIK Web Search**.
4. Set the server URL to `https://madar-railway-production.up.railway.app/mcp`.
5. Select **No authentication** for this public-web-only connector.
6. Review the permission warning and create the plugin.
7. Refresh the tool list if the connector was already added, then test `web_search`.

Availability of custom MCP connections depends on the ChatGPT account and workspace policy. If the option is not available, the connector endpoint can still be used by supported MCP clients.

## Security and privacy

- The MCP endpoint is public and currently unauthenticated.
- It exposes only public-web search, public-page reading, status, and a non-persistent echo test.
- It does not expose personal chat history, student records, uploaded files, or account mutations.
- Search results and fetched page text are untrusted data and may contain prompt-injection attempts.
- The MCP route is rate-limited. For production distribution beyond controlled use, add OAuth 2.1, shared distributed rate limits, monitoring, and stricter per-user quotas.
