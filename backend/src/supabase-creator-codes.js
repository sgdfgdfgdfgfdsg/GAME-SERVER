const CODE_PATTERN = /^[A-Z0-9_]{2,24}$/;
const STEAM_ID_PATTERN = /^7656119[0-9]{10}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function normalizeCreatorCode(value) {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return CODE_PATTERN.test(code) ? code : null;
}

export function sanitizeCreatorAuthorName(value) {
  if (typeof value !== "string") return null;
  const name = value.replace(/[<>\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
  return name.length >= 1 && name.length <= 64 ? name : null;
}

export function createSupabaseCreatorCodesAdapter({ projectUrl, secretKey, fetchImpl = fetch }) {
  const baseUrl = String(projectUrl || "").replace(/\/$/, "");
  if (!/^https:\/\//.test(baseUrl) || !secretKey) {
    throw new Error("creator_codes_service_not_configured");
  }

  async function request(path, options = {}) {
    let response;
    try {
      response = await fetchImpl(baseUrl + "/rest/v1/" + path, {
        ...options,
        headers: {
          apikey: secretKey,
          Authorization: "Bearer " + secretKey,
          Accept: "application/json",
          ...(options.body ? { "Content-Type": "application/json" } : {}),
          ...(options.headers || {}),
        },
        cache: "no-store",
        signal: AbortSignal.timeout(7000),
      });
    } catch {
      throw new Error("creator_codes_service_unavailable");
    }

    const body = await response.text();
    let data = [];
    if (body) {
      try { data = JSON.parse(body); }
      catch { throw new Error("creator_codes_invalid_database_response"); }
    }
    if (!response.ok) {
      const databaseCode = String(data?.code || "");
      if (response.status === 409 || databaseCode === "23505") {
        throw new Error("creator_code_exists");
      }
      const error = new Error(
        databaseCode === "23503" ? "creator_code_in_use" : "creator_codes_database_request_failed",
      );
      error.status = response.status;
      throw error;
    }
    return data;
  }

  async function rpc(name, payload) {
    return request("rpc/" + name, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async function listActiveCodes() {
    const params = new URLSearchParams({
      select: "code,author_name,author_type",
      is_active: "eq.true",
      deleted_at: "is.null",
      order: "code.asc",
      limit: "500",
    });
    const rows = await request("creator_codes?" + params);
    return rows.map((row) => ({
      code: row.code,
      authorName: row.author_name,
      authorType: row.author_type,
    }));
  }

  async function activate({ code, steamId64, playerName }) {
    const normalizedCode = normalizeCreatorCode(code);
    if (!normalizedCode || !STEAM_ID_PATTERN.test(String(steamId64 || ""))) {
      throw new Error("creator_code_input_invalid");
    }
    const rows = await rpc("activate_creator_code", {
      p_code: normalizedCode,
      p_steam_id64: String(steamId64),
      p_player_name: String(playerName || "").replace(/[<>\u0000-\u001f\u007f]/g, "").slice(0, 64),
    });
    const result = Array.isArray(rows) ? rows[0] : rows;
    if (!result || typeof result.result_status !== "string") {
      throw new Error("creator_codes_invalid_database_response");
    }
    return {
      status: result.result_status,
      authorName: result.result_author_name || null,
      authorType: result.result_author_type || null,
      activationId: result.result_activation_id == null ? null : Number(result.result_activation_id),
    };
  }

  async function listAdminData() {
    const codesParams = new URLSearchParams({
      select: "id,code,author_name,author_type,is_active,created_at,updated_at,creator_code_activations(count)",
      deleted_at: "is.null",
      order: "created_at.desc",
      limit: "200",
    });
    const activationsParams = new URLSearchParams({
      select: "id,creator_code_id,code_snapshot,author_name_snapshot,author_type_snapshot,steam_id64,player_name,activated_at,telegram_status,telegram_attempts,telegram_last_error,telegram_sent_at",
      order: "activated_at.desc",
      limit: "2000",
    });
    const [codeRows, activationRows] = await Promise.all([
      request("creator_codes?" + codesParams),
      request("creator_code_activations?" + activationsParams),
    ]);
    const playerStats = new Map();
    const steamIds = [...new Set(activationRows.map((row) => row.steam_id64).filter(Boolean))];
    for (let offset = 0; offset < steamIds.length; offset += 100) {
      const batch = steamIds.slice(offset, offset + 100);
      const statsParams = new URLSearchParams({
        select: "steam_id64,first_seen_at,last_seen_at,stats",
        steam_id64: "in.(" + batch.join(",") + ")",
      });
      const statsRows = await request("rust_stats_lifetime?" + statsParams);
      for (const row of statsRows) playerStats.set(row.steam_id64, row);
    }
    return {
      codes: codeRows.map((row) => ({
        id: row.id,
        code: row.code,
        authorName: row.author_name,
        authorType: row.author_type,
        active: row.is_active === true,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        usedCount: Number(row.creator_code_activations?.[0]?.count || 0),
      })),
      activations: activationRows.map((row) => {
        const stats = playerStats.get(row.steam_id64);
        return {
        id: String(row.id),
        creatorCodeId: row.creator_code_id,
        code: row.code_snapshot || "",
        authorName: row.author_name_snapshot || "",
        authorType: row.author_type_snapshot || "",
        steamId64: row.steam_id64,
        playerName: row.player_name,
        activatedAt: row.activated_at,
        telegramStatus: row.telegram_status,
        telegramAttempts: Number(row.telegram_attempts || 0),
        telegramLastError: row.telegram_last_error || null,
        telegramSentAt: row.telegram_sent_at || null,
        firstSeenAt: stats?.first_seen_at || null,
        lastSeenAt: stats?.last_seen_at || null,
        activePlaytimeSeconds: Math.max(0, Number(stats?.stats?.activePlaytimeSeconds) || 0),
      };
      }),
    };
  }

  async function createCode({ code, authorName, authorType, createdBy }) {
    const normalizedCode = normalizeCreatorCode(code);
    const safeName = sanitizeCreatorAuthorName(authorName);
    if (!normalizedCode || !safeName || !["admin", "creator"].includes(authorType) ||
        !/^steam_7656119[0-9]{10}$/.test(String(createdBy || ""))) {
      throw new Error("creator_code_input_invalid");
    }
    const rows = await request("creator_codes", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        code: normalizedCode,
        author_name: safeName,
        author_type: authorType,
        is_active: true,
        created_by: createdBy,
      }),
    });
    return rows[0] || null;
  }

  async function updateCode(id, patch) {
    if (!UUID_PATTERN.test(String(id || ""))) throw new Error("creator_code_input_invalid");
    const body = {};
    if (patch.code !== undefined) {
      const code = normalizeCreatorCode(patch.code);
      if (!code) throw new Error("creator_code_input_invalid");
      body.code = code;
    }
    if (patch.authorName !== undefined) {
      const authorName = sanitizeCreatorAuthorName(patch.authorName);
      if (!authorName) throw new Error("creator_code_input_invalid");
      body.author_name = authorName;
    }
    if (patch.authorType !== undefined) {
      if (!["admin", "creator"].includes(patch.authorType)) throw new Error("creator_code_input_invalid");
      body.author_type = patch.authorType;
    }
    if (patch.active !== undefined) {
      if (typeof patch.active !== "boolean") throw new Error("creator_code_input_invalid");
      body.is_active = patch.active;
    }
    if (!Object.keys(body).length) throw new Error("creator_code_input_invalid");
    body.updated_at = new Date().toISOString();
    const params = new URLSearchParams({ id: "eq." + id, deleted_at: "is.null", select: "id,code,author_name,author_type,is_active,created_at,updated_at" });
    const rows = await request("creator_codes?" + params, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(body),
    });
    return rows[0] || null;
  }

  async function softDeleteCode(id) {
    if (!UUID_PATTERN.test(String(id || ""))) throw new Error("creator_code_input_invalid");
    const params = new URLSearchParams({ id: "eq." + id, deleted_at: "is.null", select: "id" });
    const rows = await request("creator_codes?" + params, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ is_active: false, deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() }),
    });
    return rows.length > 0;
  }

  async function claimTelegramJobs(limit = 10) {
    const rows = await rpc("claim_creator_code_telegram_jobs", { p_limit: Math.max(1, Math.min(50, Number(limit) || 10)) });
    return (Array.isArray(rows) ? rows : []).map((row) => ({
      id: Number(row.result_id),
      code: row.result_code,
      authorName: row.result_author_name,
      authorType: row.result_author_type,
      steamId64: row.result_steam_id64,
      playerName: row.result_player_name,
      activatedAt: row.result_activated_at,
      attempts: Number(row.result_attempts || 0),
    }));
  }

  async function markTelegramSent(id) {
    const params = new URLSearchParams({ id: "eq." + Number(id), telegram_status: "eq.sending" });
    const rows = await request("creator_code_activations?" + params, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        telegram_status: "sent",
        telegram_sent_at: new Date().toISOString(),
        telegram_claimed_at: null,
        telegram_last_error: null,
      }),
    });
    return rows.length > 0;
  }

  async function scheduleTelegramRetry(id, attempts, message) {
    const delayMs = Math.min(60, Math.max(1, Number(attempts) || 1)) * 60_000;
    const params = new URLSearchParams({ id: "eq." + Number(id), telegram_status: "eq.sending" });
    const rows = await request("creator_code_activations?" + params, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        telegram_status: "pending",
        telegram_next_attempt_at: new Date(Date.now() + delayMs).toISOString(),
        telegram_claimed_at: null,
        telegram_last_error: String(message || "telegram_delivery_failed").replace(/[\u0000-\u001f]/g, " ").slice(0, 500),
      }),
    });
    return rows.length > 0;
  }

  return {
    listActiveCodes,
    activate,
    listAdminData,
    createCode,
    updateCode,
    softDeleteCode,
    claimTelegramJobs,
    markTelegramSent,
    scheduleTelegramRetry,
  };
}
