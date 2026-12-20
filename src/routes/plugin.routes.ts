import { Router, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";

type JsonRpcId = string | number | null;
type JsonRecord = Record<string, unknown>;

const ALLOWED_BROWSER_ORIGINS = new Set([
  "https://rjrbyjtj-creator.github.io",
]);

function rejectUntrustedOrigin(req: Request, res: Response): boolean {
  const origin = req.get("Origin");
  // ChatGPT's server-to-server MCP calls normally have no browser Origin.
  if (!origin || ALLOWED_BROWSER_ORIGINS.has(origin)) return false;

  res
    .setHeader("Cache-Control", "no-store")
    .status(403)
    .json({
      error: "ORIGIN_NOT_ALLOWED",
      message: "This origin is not allowed to access the REPLIK connector.",
    });
  return true;
}

const SERVER_INFO = {
  name: "REPLIK Madar Connector",
  version: "0.1.0",
  description: "Read-only connection and test tools for the REPLIK learning platform.",
  websiteUrl: "https://rjrbyjtj-creator.github.io/Madar-F/",
};

const SERVER_INSTRUCTIONS = [
  "You are connected to the REPLIK/Madar site connector.",
  "The first version intentionally exposes only connection diagnostics and a non-persistent echo test.",
  "Do not claim that a user account, personal study data, or private records are connected; those tools are not enabled.",
  "Use get_connection_status when the user asks whether the REPLIK connector is online.",
  "Use echo_test only to verify the connector or echo a short test message.",
].join(" ");

const SUPPORTED_LEGACY_VERSIONS = [
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
] as const;
const MODERN_VERSION = "2026-07-28";

let lastChatGPTCallAt: string | null = null;
let lastChatGPTTool: string | null = null;
let lastWebsiteTestAt: string | null = null;

const TOOL_DEFINITIONS = [
  {
    name: "get_connection_status",
    title: "REPLIK connection status",
    description:
      "Use this when the user asks whether the REPLIK/Madar connector is connected. Returns the connector's live status and the safe capabilities enabled in this prototype. It does not expose account or student data.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: false,
    },
  },
  {
    name: "echo_test",
    title: "REPLIK echo test",
    description:
      "Use this for a short connection test. Sends the supplied text through the REPLIK connector and returns it with a server-generated timestamp. The text is not stored. This tool does not call a language model or access user records.",
    inputSchema: {
      type: "object",
      properties: {
        message: {
          type: "string",
          minLength: 1,
          maxLength: 600,
          description: "Short text to send through the connector test.",
        },
      },
      required: ["message"],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: false,
    },
  },
] as const;

const mcpRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req: Request, res: Response) => {
    res.status(429).json({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32029, message: "Too many MCP requests. Try again later." },
    });
  },
});

const pluginTestRateLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 24,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req: Request, res: Response) => {
    res.status(429).json({
      ok: false,
      code: "RATE_LIMITED",
      message: "درخواست‌های آزمایشی زیادی ارسال شده؛ کمی بعد دوباره امتحان کن.",
    });
  },
});

export const mcpRouter = Router();
export const pluginRouter = Router();

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRpcId(value: unknown): value is JsonRpcId {
  return value === null || typeof value === "string" || typeof value === "number";
}

function getRequestMeta(params: unknown): JsonRecord {
  if (!isRecord(params)) return {};
  return isRecord(params._meta) ? params._meta : {};
}

function isModernRequest(req: Request, method: string, params: unknown): boolean {
  if (method === "server/discover") return true;
  const headerVersion = req.get("MCP-Protocol-Version");
  const metaVersion = getRequestMeta(params)["io.modelcontextprotocol/protocolVersion"];
  return headerVersion === MODERN_VERSION || metaVersion === MODERN_VERSION;
}

function addServerMeta(result: JsonRecord): JsonRecord {
  return {
    ...result,
    _meta: {
      ...(isRecord(result._meta) ? result._meta : {}),
      "io.modelcontextprotocol/serverInfo": SERVER_INFO,
    },
  };
}

function sendResult(
  res: Response,
  id: JsonRpcId,
  result: JsonRecord,
  modern: boolean,
): void {
  res
    .status(200)
    .setHeader("Cache-Control", "no-store")
    .type("application/json")
    .json({
      jsonrpc: "2.0",
      id,
      result: modern ? addServerMeta(result) : result,
    });
}

function sendRpcError(
  res: Response,
  id: JsonRpcId,
  code: number,
  message: string,
  status = 200,
): void {
  res.status(status).setHeader("Cache-Control", "no-store").type("application/json").json({
    jsonrpc: "2.0",
    id,
    error: { code, message },
  });
}

function getPluginStatus() {
  return {
    ok: true,
    status: "ready",
    name: SERVER_INFO.name,
    version: SERVER_INFO.version,
    transport: "streamable-http",
    protocolVersions: [MODERN_VERSION, ...SUPPORTED_LEGACY_VERSIONS],
    endpoint: "/mcp",
    tools: TOOL_DEFINITIONS.map((tool) => ({
      name: tool.name,
      title: tool.title,
      readOnly: true,
    })),
    scope: "connection-diagnostics-only",
    personalDataAccess: false,
    writeActionsEnabled: false,
    lastChatGPTCallAt,
    lastChatGPTTool,
    lastWebsiteTestAt,
    serverTime: new Date().toISOString(),
  };
}

function getToolResult(name: string, args: unknown): { content: { type: "text"; text: string }[]; isError?: boolean } {
  const input = isRecord(args) ? args : {};

  if (name === "get_connection_status") {
    lastChatGPTCallAt = new Date().toISOString();
    lastChatGPTTool = name;
    const status = getPluginStatus();
    return {
      content: [{
        type: "text",
        text: [
          "REPLIK connector is online.",
          "MCP transport: Streamable HTTP.",
          "Enabled tools: get_connection_status, echo_test.",
          "Personal account or student data access: disabled.",
          "Write actions: disabled.",
          "Server time: " + status.serverTime,
        ].join("\n"),
      }],
    };
  }

  if (name === "echo_test") {
    const message = typeof input.message === "string" ? input.message.trim() : "";
    if (!message || message.length > 600) {
      return {
        isError: true,
        content: [{ type: "text", text: "message must contain 1 to 600 characters." }],
      };
    }

    lastChatGPTCallAt = new Date().toISOString();
    lastChatGPTTool = name;
    return {
      content: [{
        type: "text",
        text: [
          "REPLIK echo test succeeded.",
          "The message reached the MCP server and was returned successfully.",
          "Received text: " + message,
          "Server time: " + new Date().toISOString(),
          "Note: the message was not stored.",
        ].join("\n"),
      }],
    };
  }

  return {
    isError: true,
    content: [{ type: "text", text: "Unknown tool: " + name }],
  };
}

mcpRouter.post("/", mcpRateLimit, (req: Request, res: Response) => {
  if (rejectUntrustedOrigin(req, res)) return;
  res.setHeader("Cache-Control", "no-store");

  const body: unknown = req.body;
  if (!isRecord(body) || body.jsonrpc !== "2.0" || typeof body.method !== "string") {
    sendRpcError(res, null, -32600, "Invalid JSON-RPC request.", 400);
    return;
  }

  const method = body.method;
  const id: JsonRpcId = isRpcId(body.id) ? body.id : null;
  const hasId = Object.prototype.hasOwnProperty.call(body, "id");
  const params = isRecord(body.params) ? body.params : {};
  const modern = isModernRequest(req, method, params);
  const headerVersion = req.get("MCP-Protocol-Version");
  const metaVersion = getRequestMeta(params)["io.modelcontextprotocol/protocolVersion"];

  if (
    modern &&
    ((headerVersion && headerVersion !== MODERN_VERSION) ||
      (metaVersion && metaVersion !== MODERN_VERSION))
  ) {
    sendRpcError(res, id, -32600, "MCP protocol version header and request metadata do not match.", 400);
    return;
  }

  // JSON-RPC notifications do not receive a response body.
  if (!hasId && method.startsWith("notifications/")) {
    res.status(202).end();
    return;
  }

  if (method === "server/discover") {
    sendResult(res, id, {
      resultType: "complete",
      supportedVersions: [MODERN_VERSION],
      capabilities: { tools: {} },
      instructions: SERVER_INSTRUCTIONS,
      ttlMs: 30_000,
      cacheScope: "public",
    }, true);
    return;
  }

  if (method === "initialize") {
    const requested = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
    const protocolVersion = (SUPPORTED_LEGACY_VERSIONS as readonly string[]).includes(requested)
      ? requested
      : SUPPORTED_LEGACY_VERSIONS[0];

    sendResult(res, id, {
      protocolVersion,
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER_INFO,
      instructions: SERVER_INSTRUCTIONS,
    }, false);
    return;
  }

  if (method === "ping") {
    sendResult(res, id, {}, modern);
    return;
  }

  if (method === "tools/list") {
    sendResult(res, id, modern
      ? {
          resultType: "complete",
          tools: TOOL_DEFINITIONS,
          ttlMs: 30_000,
          cacheScope: "public",
        }
      : { tools: TOOL_DEFINITIONS }, modern);
    return;
  }

  if (method === "tools/call") {
    const toolName = typeof params.name === "string" ? params.name : "";
    const toolResult = getToolResult(toolName, params.arguments);
    sendResult(res, id, modern
      ? { resultType: "complete", ...toolResult }
      : toolResult, modern);
    return;
  }

  sendRpcError(res, id, -32601, "Method not found: " + method);
});

mcpRouter.get("/", (req: Request, res: Response) => {
  if (rejectUntrustedOrigin(req, res)) return;
  res
    .setHeader("Allow", "POST")
    .setHeader("Cache-Control", "no-store")
    .status(405)
    .json({ error: "MCP Streamable HTTP accepts POST requests at this endpoint." });
});

pluginRouter.get("/status", (_req: Request, res: Response) => {
  res.setHeader("Cache-Control", "no-store");
  res.json(getPluginStatus());
});

pluginRouter.post("/test", pluginTestRateLimit, (req: Request, res: Response) => {
  const body: unknown = req.body;
  const message = isRecord(body) && typeof body.message === "string" ? body.message.trim() : "";

  if (!message || message.length > 600) {
    res.status(400).json({
      ok: false,
      code: "INVALID_TEST_MESSAGE",
      message: "پیام آزمایشی باید بین ۱ تا ۶۰۰ نویسه باشد.",
    });
    return;
  }

  lastWebsiteTestAt = new Date().toISOString();
  res.setHeader("Cache-Control", "no-store");
  res.json({
    ok: true,
    service: SERVER_INFO.name,
    reply: "پیام آزمایشی با موفقیت به سرویس افزونه رسید و پاسخ برگشت.\n\nمتن دریافت‌شده: " + message,
    timestamp: lastWebsiteTestAt,
    persisted: false,
  });
});
