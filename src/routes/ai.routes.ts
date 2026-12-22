import express, { Router } from "express";
import {
  chatWithAI,
  uploadChatDocument,
  deleteConversation,
  getConversation,
  listConversations,
  renameConversation,
  toggleConversationPin,
} from "../controllers/ai.controller.js";
import { getSharedConversation, createConversationShare } from "../controllers/share.controller.js";
import { synthesizeSpeech, transcribeSpeech } from "../controllers/speech.controller.js";
import { testCustomModelConnection } from "../controllers/custom-model.controller.js";
import { createLiveToken, saveVoiceTurn, heartbeatLiveSession, closeLiveSession } from "../controllers/live.controller.js";
import { requireAuth } from "../middlewares/auth.js";
import { uiTarsRouter } from "./ui-tars.routes.js";
import { aiChatLimiter, aiSpeechLimiter, aiLiveTokenLimiter, aiVoiceTurnLimiter, aiLiveSessionLimiter } from "../middlewares/rateLimit.js";

export const aiRouter = Router();

aiRouter.use("/ui-tars", uiTarsRouter);

aiRouter.get("/conversations/shared/:token", getSharedConversation);
aiRouter.get("/conversations", requireAuth, listConversations);
aiRouter.get("/conversations/:id", requireAuth, getConversation);
aiRouter.delete("/conversations/:id", requireAuth, deleteConversation);
aiRouter.post("/conversations/:id/title", requireAuth, renameConversation);
aiRouter.post("/conversations/:id/pin", requireAuth, toggleConversationPin);
aiRouter.post("/conversations/:id/share", requireAuth, createConversationShare);
aiRouter.post("/documents", requireAuth, aiChatLimiter, express.raw({ type: "application/pdf", limit: "15mb" }), uploadChatDocument);
aiRouter.post("/chat", requireAuth, aiChatLimiter, chatWithAI);
aiRouter.post("/custom-model/test", requireAuth, aiChatLimiter, testCustomModelConnection);
aiRouter.post("/speech", requireAuth, aiSpeechLimiter, synthesizeSpeech);
aiRouter.post("/transcribe", requireAuth, aiSpeechLimiter, express.raw({ type: ["audio/webm", "audio/wav", "audio/ogg", "audio/mp4", "audio/mpeg"], limit: "8mb" }), transcribeSpeech);
aiRouter.post("/voice/token", requireAuth, aiLiveTokenLimiter, createLiveToken);
aiRouter.post("/voice/session/heartbeat", requireAuth, aiLiveSessionLimiter, heartbeatLiveSession);
aiRouter.post("/voice/session/close", requireAuth, aiLiveSessionLimiter, closeLiveSession);
aiRouter.post("/voice/turn", requireAuth, aiVoiceTurnLimiter, saveVoiceTurn);
