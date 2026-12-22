import test from "node:test";
import assert from "node:assert/strict";
import { endpointFromBaseUrl, extractText, resolveCustomModelId } from "./custom-openai.utils.js";

test("normalizes OpenAI-compatible base URLs", () => {
  assert.equal(endpointFromBaseUrl("https://models.example.com/v1/"), "https://models.example.com/v1/chat/completions");
  assert.equal(endpointFromBaseUrl("https://models.example.com/v1/chat/completions"), "https://models.example.com/v1/chat/completions");
});

test("extracts string and multipart text responses", () => {
  assert.equal(extractText("  hello  "), "hello");
  assert.equal(extractText([{ type: "text", text: "hello" }, { type: "text", text: "world" }]), "hello\nworld");
  assert.equal(extractText([{ type: "image_url", image_url: { url: "data:image/png;base64,AA==" } }]), "");
});

test("uses the server-configured model when the desktop sends its placeholder", () => {
  assert.equal(resolveCustomModelId(undefined, "Qwen3-235B"), "Qwen3-235B");
  assert.equal(resolveCustomModelId("local-model", "Qwen3-235B"), "Qwen3-235B");
  assert.equal(resolveCustomModelId("custom-deployment", "Qwen3-235B"), "custom-deployment");
});
