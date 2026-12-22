import { z } from "zod";
import type { Request, Response } from "express";
import { AppError } from "../utils/errors.js";
import { generateGeminiSpeech, generateGeminiTranscription } from "../services/gemini.service.js";

const speechSchema = z.object({
  text: z.string().trim().min(1).max(3000),
});

export async function synthesizeSpeech(req: Request, res: Response): Promise<void> {
  const parsed = speechSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, "INVALID_SPEECH_REQUEST", "متن برای تبدیل به صدا معتبر نیست.");
  }

  const audio = await generateGeminiSpeech(parsed.data.text);
  res.setHeader("Content-Type", "audio/wav");
  res.setHeader("Content-Length", String(audio.length));
  res.setHeader("Cache-Control", "no-store");
  res.send(audio);
}

const AUDIO_MIME_TYPES = new Set(["audio/webm", "audio/wav", "audio/ogg", "audio/mp4", "audio/mpeg"]);

export async function transcribeSpeech(req: Request, res: Response): Promise<void> {
  const mimeType = String(req.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!AUDIO_MIME_TYPES.has(mimeType)) {
    throw new AppError(415, "UNSUPPORTED_AUDIO_TYPE", "قالب صدای ارسالی پشتیبانی نمی‌شود.");
  }
  if (!Buffer.isBuffer(req.body) || req.body.length < 1024 || req.body.length > 8 * 1024 * 1024) {
    throw new AppError(400, "INVALID_AUDIO", "فایل صوتی خالی یا بیش از حد بزرگ است.");
  }
  const text = await generateGeminiTranscription(req.body, mimeType);
  res.setHeader("Cache-Control", "no-store");
  res.json({ ok: true, text });
}
