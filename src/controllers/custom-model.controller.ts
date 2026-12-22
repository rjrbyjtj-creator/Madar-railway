import type { Request, Response } from "express";
import { env } from "../config/env.js";
import { generateCustomOpenAIReply } from "../services/custom-openai.service.js";

export async function testCustomModelConnection(_req: Request, res: Response): Promise<void> {
  const result = await generateCustomOpenAIReply(
    [{ role: "user", content: "Reply with exactly: REPLIK_CONNECTION_OK" }],
    {},
    env.CUSTOM_AI_MODEL,
  );
  res.json({
    ok: true,
    model: env.CUSTOM_AI_MODEL,
    reply: result.text.slice(0, 200),
  });
}
