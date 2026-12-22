import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { requireAuth } from "../middlewares/auth.js";
import { aiChatLimiter } from "../middlewares/rateLimit.js";
import { AppError } from "../utils/errors.js";

export const uiTarsRouter = Router();

const requestSchema = z.object({
  image: z.string().min(1).max(7_000_000),
  prompt: z.string().trim().min(1).max(4000),
  detail: z.enum(["low", "high", "auto"]).default("high"),
});

function normalizeImage(value: string): { url: string; mimeType: string } {
  if (value.startsWith("data:image/")) {
    const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    if (!match) throw new AppError(400, "INVALID_IMAGE", "تصویر باید PNG، JPEG یا WebP و به‌صورت base64 باشد.");
    return { url: value, mimeType: match[1] };
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    throw new AppError(400, "INVALID_IMAGE", "مقدار image باید base64 یا data URL تصویر باشد.");
  }
  return { url: "data:image/png;base64," + value, mimeType: "image/png" };
}

function extractAction(text: string): string | null {
  const match = /(?:^|\n)\s*Action\s*:\s*([\s\S]*)/i.exec(text);
  return match?.[1]?.trim() || null;
}

async function infer(req: import("express").Request, res: import("express").Response): Promise<void> {
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, "INVALID_UI_TARS_REQUEST", parsed.error.issues[0]?.message ?? "درخواست نامعتبر است.");
  }
  if (!env.UI_TARS_BASE_URL) {
    throw new AppError(503, "UI_TARS_NOT_CONFIGURED", "نشانی سرویس UI-TARS روی Railway تنظیم نشده است.");
  }

  const image = normalizeImage(parsed.data.image);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.UI_TARS_TIMEOUT_MS);
  try {
    const response = await fetch(new URL("/v1/chat/completions", env.UI_TARS_BASE_URL), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(env.UI_TARS_API_KEY ? { Authorization: "Bearer " + env.UI_TARS_API_KEY } : {}),
      },
      body: JSON.stringify({
        model: env.UI_TARS_MODEL,
        temperature: 0,
        max_tokens: 1200,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: parsed.data.prompt },
              { type: "image_url", image_url: { url: image.url, detail: parsed.data.detail } },
            ],
          },
        ],
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 400);
      console.error("[UI_TARS] upstream error", response.status, detail);
      throw new AppError(502, "UI_TARS_UPSTREAM_ERROR", "سرویس مدل UI-TARS پاسخ موفقی نداد.");
    }
    const data = await response.json() as {
      model?: string;
      choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    const output = typeof content === "string"
      ? content
      : Array.isArray(content) ? content.map((part) => part.text ?? "").join("\n") : "";
    if (!output.trim()) throw new AppError(502, "UI_TARS_EMPTY_RESPONSE", "مدل UI-TARS پاسخ متنی برنگرداند.");
    res.json({
      ok: true,
      model: data.model ?? env.UI_TARS_MODEL,
      output,
      action: extractAction(output),
      executed: false,
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (controller.signal.aborted) throw new AppError(504, "UI_TARS_TIMEOUT", "پاسخ مدل UI-TARS بیش از زمان مجاز طول کشید.");
    throw new AppError(502, "UI_TARS_CONNECTION_FAILED", "ارتباط با سرویس مدل UI-TARS برقرار نشد.");
  } finally {
    clearTimeout(timeout);
  }
}

uiTarsRouter.get("/health", requireAuth, async (_req, res) => {
  if (!env.UI_TARS_BASE_URL) {
    res.status(503).json({ ok: false, configured: false, model: env.UI_TARS_MODEL });
    return;
  }
  res.json({ ok: true, configured: true, model: env.UI_TARS_MODEL });
});

uiTarsRouter.post("/ground", requireAuth, aiChatLimiter, infer);
uiTarsRouter.post("/act", requireAuth, aiChatLimiter, infer);
