import assert from "node:assert/strict";
import { after, test } from "node:test";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI ??= "mongodb://127.0.0.1:27017/madar-test";
process.env.JWT_SECRET ??= "test-only-secret-that-is-long-enough-for-validation";
process.env.CLIENT_URL ??= "http://localhost:3000";
process.env.TRUST_PROXY = "0";
process.env.LOAD_BALANCER_ENABLED = "false";

const { createApp } = await import("./app.js");
const server = createApp().listen(0);

const address = server.address();
if (!address || typeof address === "string") {
  throw new Error("Test server did not bind to a TCP port.");
}
const baseUrl = `http://127.0.0.1:${address.port}`;

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

test("health endpoint responds without connecting to external services", async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  const body = await response.json() as { status?: string };
  assert.equal(body.status, "ok");
});

test("MCP endpoint is mounted", async () => {
  const response = await fetch(`${baseUrl}/mcp`);
  assert.equal(response.status, 405);
});

test("plugin status endpoint is mounted and read-only", async () => {
  const response = await fetch(`${baseUrl}/plugin/status`);
  assert.equal(response.status, 200);
  const body = await response.json() as { ok?: boolean; personalDataAccess?: boolean; writeActionsEnabled?: boolean };
  assert.equal(body.ok, true);
  assert.equal(body.personalDataAccess, false);
  assert.equal(body.writeActionsEnabled, false);
});
