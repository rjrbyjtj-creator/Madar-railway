# Self-hosted model server

REPLIK can route chat requests to an OpenAI-compatible model server. This keeps the model host independent from the desktop app and keeps the provider credential on the backend.

## Supported API shape

The endpoint must accept `POST /v1/chat/completions` (or the equivalent path under the configured base URL) with the standard OpenAI chat-completions JSON shape and return `choices[0].message.content`.

This adapter is suitable for servers exposing that API, such as vLLM, SGLang, LocalAI, and llama.cpp server. Model-specific features vary; the initial adapter uses plain chat completions and does not yet expose server-specific tool calling or structured reasoning controls.

## Backend environment

Set these variables on the backend service, not in the desktop app:

- `CUSTOM_AI_BASE_URL`: HTTPS base URL, usually ending in `/v1`, e.g. `https://models.example.net/v1`.
- `CUSTOM_AI_API_KEY`: optional bearer token expected by the model server. Keep it in the backend secret manager.
- `CUSTOM_AI_MODEL`: exact model identifier advertised by the server. This is used when the desktop keeps its default `local-model` placeholder.
- `CUSTOM_AI_MAX_TOKENS`: maximum generated output tokens (default `8192`, configurable from `1` to `65536`). Set this within the model server’s supported output/context limits; no API can make a model literally unlimited.
- `CUSTOM_AI_SUPPORTS_VISION`: set to `true` only if the selected model and server accept OpenAI `image_url` content with base64 data URLs.

For local development, an HTTP endpoint such as `http://127.0.0.1:8000/v1` is allowed. Production requires HTTPS.

After configuring the environment variables, redeploy the backend.

## Desktop selection

In REPLIK Settings → Models & Reasoning, choose **Custom / Self-hosted API** and enter the exact model ID. The ID is sent with the authenticated chat request; the base URL and bearer token are never sent to or stored by the desktop client.

## ORBIT notes

- App and browser proposals can use the custom text model.
- Relative pointer proposals require `CUSTOM_AI_SUPPORTS_VISION=true` and a vision-capable model.
- The backend returns proposals only. Desktop permissions and per-action user confirmation remain required.
- The current adapter does not support PDF attachments, provider-specific tool calls, streaming responses, or automatic model discovery. Use Gemini for PDF workflows until those capabilities are added.

## Connection check

In REPLIK Desktop, open Settings → Models and use **Test connection**. This calls the authenticated, rate-limited `POST /ai/custom-model/test` endpoint with the selected model ID. The backend sends a short test prompt to the configured server and returns a small status response; the endpoint never accepts a client-supplied base URL or API key.
