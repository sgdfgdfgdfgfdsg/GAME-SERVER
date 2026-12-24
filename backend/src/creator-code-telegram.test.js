import test from "node:test";
import assert from "node:assert/strict";
import { createCreatorCodeTelegramWebhookSender } from "./creator-code-telegram.js";

const SECRET = "b".repeat(64);
const job = {
  id: 12,
  code: "RUSTY",
  authorName: "Rusty",
  authorType: "creator",
  playerName: "Player",
  steamId64: "76561198000000000",
  activatedAt: "2026-12-24T19:00:00.000Z",
};

test("posts the committed activation to the existing Telegram bot webhook", async () => {
  let url = "";
  let options;
  const send = createCreatorCodeTelegramWebhookSender({
    webhookUrl: "https://qrls-production.up.railway.app/",
    secret: SECRET,
    fetchImpl: async (target, init) => {
      url = String(target);
      options = init;
      return new Response(JSON.stringify({ ok: true, delivered: 2, activationId: 12 }), { status: 200 });
    },
  });
  const result = await send(job);
  assert.equal(url, "https://qrls-production.up.railway.app/internal/creator-codes/activation");
  assert.equal(options.headers.Authorization, "Bearer " + SECRET);
  assert.deepEqual(JSON.parse(options.body), {
    activationId: 12,
    code: "RUSTY",
    authorName: "Rusty",
    authorType: "creator",
    playerName: "Player",
    steamId64: "76561198000000000",
    activatedAt: "2026-12-24T19:00:00.000Z",
  });
  assert.equal(result.delivered, 2);
});

test("does not mark a rejected Telegram webhook as delivered", async () => {
  const send = createCreatorCodeTelegramWebhookSender({
    webhookUrl: "https://qrls-production.up.railway.app",
    secret: SECRET,
    fetchImpl: async () => new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }),
  });
  await assert.rejects(send(job), /creator_code_telegram_delivery_failed/);
});

test("requires HTTPS and a strong shared webhook secret", async () => {
  const send = createCreatorCodeTelegramWebhookSender({
    webhookUrl: "http://qrls-production.up.railway.app",
    secret: "short",
    fetchImpl: async () => { throw new Error("must not be called"); },
  });
  await assert.rejects(send(job), /creator_code_telegram_webhook_not_configured/);
});
