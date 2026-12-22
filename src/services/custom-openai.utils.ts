export function endpointFromBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, "");
  return trimmed.endsWith("/chat/completions") ? trimmed : trimmed + "/chat/completions";
}

export function extractText(content: unknown): string {
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => part && typeof part === "object" && typeof (part as { text?: unknown }).text === "string"
      ? (part as { text: string }).text
      : "")
    .filter(Boolean)
    .join("\n")
    .trim();
}

export function resolveCustomModelId(requestedModel: string | undefined, configuredModel: string): string {
  const requested = requestedModel?.trim();
  return !requested || requested === "local-model" ? configuredModel : requested;
}
