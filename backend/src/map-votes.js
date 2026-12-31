import { clientIp, createRateLimiter } from "./admin-tools.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const httpsUrl = (value) => {
  const text = String(value || "").trim();
  if (!text) return "";
  try { const url = new URL(text); return url.protocol === "https:" && !url.username && text.length <= 500 ? url.href : null; }
  catch { return null; }
};

// The global character filter skips these two fields, so markup and control characters are removed here.
const plain = (value, max) => String(value || "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, max);

export function cleanMapVote(body, now = Date.now()) {
  const title = plain(body?.title, 80);
  const endsAt = Date.parse(body?.endsAt || "");
  const maps = Array.isArray(body?.maps) ? body.maps : [];
  if (!title || !(endsAt > now) || endsAt > now + 60 * 86_400_000 || maps.length < 2 || maps.length > 6) return null;
  const options = maps.map((map, index) => ({
    n: index + 1,
    name: plain(map?.name, 40) || "Карта " + (index + 1),
    image: httpsUrl(map?.image),
    url: httpsUrl(map?.url),
  }));
  if (options.some((option) => !option.image || option.url === null)) return null;
  return { title, ends_at: new Date(endsAt).toISOString(), options };
}

export function createSupabaseMapVotesAdapter({ projectUrl, secretKey, fetchImpl = fetch }) {
  const baseUrl = String(projectUrl || "").replace(/\/$/, "");
  if (!/^https:\/\//.test(baseUrl) || !secretKey) throw new Error("Supabase map votes adapter is not configured");
  async function request(path, options = {}) {
    const response = await fetchImpl(baseUrl + "/rest/v1/" + path, {
      ...options,
      headers: { apikey: secretKey, Authorization: "Bearer " + secretKey, Accept: "application/json", "Content-Type": "application/json", ...options.headers },
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) throw new Error("map_vote_database_failed");
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }
  const rpc = (name, payload) => request("rpc/" + name, { method: "POST", body: JSON.stringify(payload) });
  return {
    async current() {
      const [vote] = await request("map_votes?select=id,title,options,ends_at,deleted_at&order=created_at.desc&limit=1");
      // A deleted newest vote must not bring the previous one back.
      if (!vote || vote.deleted_at) return null;
      const tally = new Map((await rpc("map_vote_tally", { p_vote_id: vote.id })).map((row) => [row.option_no, Number(row.votes)]));
      const options = vote.options.map((option) => ({ ...option, votes: tally.get(option.n) || 0 }));
      return { id: vote.id, title: vote.title, endsAt: vote.ends_at, options, total: options.reduce((sum, option) => sum + option.votes, 0) };
    },
    async choice(voteId, steamId) {
      const [row] = await request("map_vote_ballots?select=option_no&vote_id=eq." + voteId + "&steam_id64=eq." + steamId);
      return row?.option_no ?? null;
    },
    async history() {
      const rows = await request("map_votes?select=id,title,options,ends_at,deleted_at&order=created_at.desc&limit=20");
      const votes = await Promise.all(rows.filter((vote) => !vote.deleted_at).slice(0, 10).map(async (vote) => {
        const tally = new Map((await rpc("map_vote_tally", { p_vote_id: vote.id })).map((row) => [row.option_no, Number(row.votes)]));
        const options = vote.options.map((option) => ({ ...option, votes: tally.get(option.n) || 0 }));
        return { id: vote.id, title: vote.title, endsAt: vote.ends_at, options, total: options.reduce((sum, option) => sum + option.votes, 0) };
      }));
      return { votes, currentId: rows[0] && !rows[0].deleted_at ? rows[0].id : null };
    },
    extend: (voteId, endsAt) => request("map_votes?id=eq." + voteId, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ends_at: endsAt }) }),
    remove: (voteId, now) => request("map_votes?id=eq." + voteId, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ deleted_at: now }) }),
    cast: (voteId, steamId, option) => rpc("cast_map_vote", { p_vote_id: voteId, p_steam_id64: steamId, p_option: option }),
    create: async (vote, createdBy) => {
      const now = new Date().toISOString();
      await request("map_votes?ends_at=gt." + now, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ends_at: now }) });
      await request("map_votes", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ...vote, created_by: createdBy }) });
    },
    close: (voteId, now) => request("map_votes?id=eq." + voteId + "&ends_at=gt." + now, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ends_at: now }) }),
    ballots: (voteId) => request("map_vote_ballots?select=steam_id64,option_no,created_at&order=created_at.desc&limit=1000&vote_id=eq." + voteId),
  };
}

export function registerMapVoteRoutes({ app, adapter, authenticatedSteamUid, requestFrontendOrigin, ownerIds, audit = async () => {}, limits = {} }) {
  const perIp = createRateLimiter({ windowMs: 60_000, max: limits.ip ?? 90 });
  const perUser = createRateLimiter({ windowMs: 60_000, max: limits.user ?? 60 });
  const ballotsPerUser = createRateLimiter({ windowMs: 60_000, max: limits.ballots ?? 10 });
  const tooMany = (res) => res.status(429).json({ error: "rate_limited" });
  // Short cache so that page polling does not reach the database on every request.
  let cached = null;
  const publicVote = () => {
    if (!cached || Date.now() - cached.at > 5000) {
      const entry = { at: Date.now(), vote: adapter.current() };
      entry.vote.catch(() => { if (cached === entry) cached = null; });
      cached = entry;
    }
    return cached.vote;
  };
  // A failed journal write must not undo an action that already happened.
  const record = async (req, user, action, target, details) => {
    cached = null;
    try { await audit({ actorUid: user.uid, role: ownerIds.has(user.steamId) ? "owner" : "admin", action, target, details }); }
    catch (error) { console.error("Map vote audit failed:", error?.message || "unknown error"); }
  };
  const fail = (res) => res.status(503).json({ error: "map_vote_unavailable" });
  const signedIn = (handler, { adminOnly = false } = {}) => async (req, res) => {
    if (!requestFrontendOrigin(req)) return res.sendStatus(403);
    if (!perIp("me:" + clientIp(req))) return tooMany(res);
    let uid;
    try { uid = await authenticatedSteamUid(req); } catch { return res.status(401).json({ error: "unauthorized" }); }
    const steamId = /^steam_(\d{17})$/.exec(uid)?.[1];
    if (!steamId) return res.status(401).json({ error: "unauthorized" });
    if (!perUser(steamId)) return tooMany(res);
    const admin = ownerIds.has(steamId) || req.supabaseAppUser?.role === "admin";
    if (adminOnly && !admin) return res.status(403).json({ error: "forbidden" });
    try { return await handler(req, res, { steamId, uid, admin }); } catch { return fail(res); }
  };

  app.get("/public/map-vote", async (req, res) => {
    if (!perIp("public:" + clientIp(req))) return tooMany(res);
    try { return res.json({ vote: await publicVote() }); } catch { return fail(res); }
  });
  app.get("/me/map-vote", signedIn(async (_req, res, user) => {
    const vote = await adapter.current();
    return res.json({ admin: user.admin, choice: vote ? await adapter.choice(vote.id, user.steamId) : null });
  }));
  app.post("/me/map-vote", signedIn(async (req, res, user) => {
    const { voteId, option } = req.body || {};
    if (!UUID.test(voteId || "") || !Number.isInteger(option) || option < 1 || option > 6) return res.status(400).json({ error: "invalid_vote" });
    if (!ballotsPerUser(user.steamId)) return tooMany(res);
    const result = await adapter.cast(voteId, user.steamId, option);
    if (result === "ok") cached = null;
    return result === "ok" ? res.json({ ok: true }) : res.status(409).json({ error: result });
  }));
  app.post("/me/map-vote/admin", signedIn(async (req, res, user) => {
    const vote = cleanMapVote(req.body);
    if (!vote) return res.status(400).json({ error: "invalid_vote" });
    await adapter.create(vote, user.uid);
    await record(req, user, "map_vote_create", vote.title, { endsAt: vote.ends_at, maps: vote.options.map((option) => option.name) });
    return res.status(201).json({ ok: true });
  }, { adminOnly: true }));
  app.post("/me/map-vote/admin/close", signedIn(async (req, res, user) => {
    if (!UUID.test(req.body?.voteId || "")) return res.status(400).json({ error: "invalid_vote" });
    await adapter.close(req.body.voteId, new Date().toISOString());
    await record(req, user, "map_vote_close", req.body.voteId);
    return res.json({ ok: true });
  }, { adminOnly: true }));
  app.get("/me/map-vote/admin/ballots", signedIn(async (_req, res) => {
    const vote = await adapter.current();
    return res.json({ ballots: vote ? await adapter.ballots(vote.id) : [] });
  }, { adminOnly: true }));
  app.get("/me/map-vote/admin/history", signedIn(async (_req, res) => res.json(await adapter.history()), { adminOnly: true }));
  // Adds 24 hours to the current vote; a closed vote reopens for 24 hours from now.
  app.post("/me/map-vote/admin/extend", signedIn(async (req, res, user) => {
    const vote = await adapter.current();
    if (!vote || vote.id !== req.body?.voteId) return res.status(404).json({ error: "not_found" });
    const endsAt = new Date(Math.max(Date.parse(vote.endsAt), Date.now()) + 86_400_000).toISOString();
    await adapter.extend(vote.id, endsAt);
    await record(req, user, "map_vote_extend", vote.id, { endsAt });
    return res.json({ ok: true });
  }, { adminOnly: true }));
  app.post("/me/map-vote/admin/delete", signedIn(async (req, res, user) => {
    if (!UUID.test(req.body?.voteId || "")) return res.status(400).json({ error: "invalid_vote" });
    await adapter.remove(req.body.voteId, new Date().toISOString());
    await record(req, user, "map_vote_delete", req.body.voteId);
    return res.json({ ok: true });
  }, { adminOnly: true }));
}
