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
  assert.ok(requestUrl.endsWith("/rpc/activate_creator_code"));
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

test("admin activation history uses immutable author and code snapshots", async () => {
  const adapter = makeAdapter(async (url) => {
    const target = String(url);
    if (target.includes("rust_stats_lifetime")) {
      return json([{ steam_id64: STEAM_ID, stats: { playtimeSeconds: 18000, afkSeconds: 7200, activePlaytimeSeconds: 10800 } }]);
    }
    if (target.includes("creator_code_activations%28count%29")) {
      return json([{
        id: "11111111-1111-4111-8111-111111111111",
        code: "RUSTY",
        author_name: "Current Author",
        author_type: "admin",
        is_active: true,
        creator_code_activations: [{ count: 2 }],
      }]);
    }
    return json([{
      id: 1,
      creator_code_id: "11111111-1111-4111-8111-111111111111",
      code_snapshot: "RUSTY",
      author_name_snapshot: "Original Author",
      author_type_snapshot: "creator",
      steam_id64: STEAM_ID,
      player_name: "Player",
      activated_at: "2026-12-24T10:00:00.000Z",
      telegram_status: "sent",
      telegram_attempts: 1,
      creator_codes: null,
    }]);
  });
  const result = await adapter.listAdminData();
  assert.equal(result.codes[0].usedCount, 2);
  assert.equal(result.activations[0].code, "RUSTY");
  assert.equal(result.activations[0].authorName, "Original Author");
  assert.equal(result.activations[0].authorType, "creator");
  assert.equal(result.activations[0].activePlaytimeSeconds, 10800);
  assert.equal(result.activations[0].playtimeSeconds, undefined);
});
