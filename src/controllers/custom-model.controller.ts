import { z } from "zod";
import type { Request, Response } from "express";
import { env } from "../config/env.js";
import { generateCustomOpenAIReply } from "../services/custom-openai.service.js";
import { resolveCustomModelId } from "../services/custom-openai.utils.js";

const testSchema = z.object({
  modelId: z.string().trim().min(1).max(160).optional(),
});

export async function testCustomModelConnection(req: Request, res: Response): Promise<void> {
  const parsed = testSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ ok: false, message: "شناسه مدل معتبر نیست." });
    return;
  }
  const model = resolveCustomModelId(parsed.data.modelId, env.CUSTOM_AI_MODEL);
  const result = await generateCustomOpenAIReply(
    [{ role: "user", content: "Reply with exactly: REPLIK_CONNECTION_OK" }],
    {},
    model,
  );
  res.json({
    ok: true,
    model,
    reply: result.text.slice(0, 200),
  });
}
