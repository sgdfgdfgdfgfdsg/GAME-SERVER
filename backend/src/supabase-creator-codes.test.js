import test from "node:test";
import assert from "node:assert/strict";
import {
  createSupabaseCreatorCodesAdapter,
  normalizeCreatorCode,
  sanitizeCreatorAuthorName,
} from "./supabase-creator-codes.js";

const SECRET = "a".repeat(40);
const STEAM_ID = "76561198000000000";
const json = (value, status = 200) => new Response(JSON.stringify(value), { status });
const makeAdapter = (fetchImpl) => createSupabaseCreatorCodesAdapter({
  projectUrl: "https://project.supabase.co",
  secretKey: SECRET,
  fetchImpl,
});

test("normalizes creator codes and rejects unsafe command names", () => {
  assert.equal(normalizeCreatorCode("  rusty_01 "), "RUSTY_01");
  assert.equal(normalizeCreatorCode("x"), null);
  assert.equal(normalizeCreatorCode("bad/code"), null);
  assert.equal(normalizeCreatorCode("<script>"), null);
  assert.equal(sanitizeCreatorAuthorName("  Rusty <Admin>  "), "Rusty Admin");
  assert.equal(sanitizeCreatorAuthorName(" "), null);
});

test("active code lookup is private and returns only enabled, non-deleted commands", async () => {
  let requestUrl = "";
  let requestOptions;
  const adapter = makeAdapter(async (url, options) => {
    requestUrl = String(url);
    requestOptions = options;
    return json([{ code: "RUSTY", author_name: "Rusty", author_type: "creator" }]);
  });

  const rows = await adapter.listActiveCodes();
  assert.equal(rows[0].code, "RUSTY");
  assert.match(requestUrl, /is_active=eq.true/);
  assert.match(requestUrl, /deleted_at=is.null/);
  assert.equal(requestOptions.headers.Authorization, "Bearer " + SECRET);
});

test("activation calls the atomic database function with validated Steam identity", async () => {
  let requestUrl = "";
  let payload;
  const adapter = makeAdapter(async (url, options) => {
    requestUrl = String(url);
    payload = JSON.parse(options.body);
    return json([{ result_status: "activated", result_author_name: "Rusty", result_author_type: "creator", result_activation_id: 17 }]);
  });

  const result = await adapter.activate({ code: "rusty", steamId64: STEAM_ID, playerName: "Player" });
  assert.match(requestUrl, /rpc/activate_creator_code$/);
  assert.deepEqual(payload, { p_code: "RUSTY", p_steam_id64: STEAM_ID, p_player_name: "Player" });
  assert.equal(result.status, "activated");
  assert.equal(result.activationId, 17);
  await assert.rejects(adapter.activate({ code: "rusty", steamId64: "123", playerName: "Player" }), /creator_code_input_invalid/);
});

test("duplicate creator code is reported as a conflict", async () => {
  const adapter = makeAdapter(async () => json({ code: "23505", message: "duplicate key" }, 409));
  await assert.rejects(
    adapter.createCode({ code: "RUSTY", authorName: "Rusty", authorType: "creator", createdBy: "steam_" + STEAM_ID }),
    /creator_code_exists/,
  );
});

test("soft deletion disables a code without deleting its activation history", async () => {
  let payload;
  const adapter = makeAdapter(async (_url, options) => {
    payload = JSON.parse(options.body);
    return json([{ id: "11111111-1111-4111-8111-111111111111" }]);
  });
  const deleted = await adapter.softDeleteCode("11111111-1111-4111-8111-111111111111");
  assert.equal(deleted, true);
  assert.equal(payload.is_active, false);
  assert.ok(payload.deleted_at);
});

test("Telegram retry is delayed and keeps the activation pending", async () => {
  let payload;
  const adapter = makeAdapter(async (_url, options) => {
    payload = JSON.parse(options.body);
    return json([{ id: 1 }]);
  });
  await adapter.scheduleTelegramRetry(1, 2, "temporary failure");
  assert.equal(payload.telegram_status, "pending");
  assert.equal(payload.telegram_attempts, undefined);
  assert.equal(payload.telegram_last_error, "temporary failure");
  assert.ok(Date.parse(payload.telegram_next_attempt_at) > Date.now());
});
