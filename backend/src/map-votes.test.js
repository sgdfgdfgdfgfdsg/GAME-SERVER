import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { cleanMapVote, registerMapVoteRoutes } from "./map-votes.js";

const map = { name: "A", image: "https://example.com/a.png" };
const later = new Date(Date.now() + 3600_000).toISOString();

test("cleanMapVote accepts a valid vote and rejects unsafe input", () => {
  assert.equal(cleanMapVote({ title: "t", endsAt: later, maps: [map, map] }).options.length, 2);
  assert.equal(cleanMapVote({ title: "t", endsAt: later, maps: [map] }), null);
  assert.equal(cleanMapVote({ title: "t", endsAt: "2000-01-01T00:00:00Z", maps: [map, map] }), null);
  assert.equal(cleanMapVote({ title: "t", endsAt: later, maps: [map, { image: "javascript:alert(1)" }] }), null);
});

test("routes require sign-in, keep admin actions for admins and report repeat votes", async (t) => {
  const app = express();
  app.use(express.json());
  const cast = [];
  registerMapVoteRoutes({
    app,
    ownerIds: new Set(["76561190000000001"]),
    requestFrontendOrigin: () => "https://rusty-lub.online",
    authenticatedSteamUid: async (req) => { if (!req.headers.authorization) throw new Error("unauthorized"); return "steam_" + req.headers.authorization; },
    adapter: {
      current: async () => null, create: async () => {},
      cast: async (...args) => (cast.push(args), cast.length === 1 ? "ok" : "already_voted"),
    },
  });
  const server = app.listen(0);
  t.after(() => server.close());
  const post = (path, body, user) => fetch("http://127.0.0.1:" + server.address().port + path, { method: "POST", headers: { "Content-Type": "application/json", ...(user ? { Authorization: user } : {}) }, body: JSON.stringify(body) }).then((r) => r.status);
  const vote = { voteId: "11111111-1111-1111-1111-111111111111", option: 2 };
  const fresh = { title: "t", endsAt: later, maps: [map, map] };
  assert.equal(await post("/me/map-vote", vote), 401);
  assert.equal(await post("/me/map-vote", vote, "76561190000000002"), 200);
  assert.equal(await post("/me/map-vote", vote, "76561190000000002"), 409);
  assert.equal(await post("/me/map-vote", { ...vote, option: 9 }, "76561190000000002"), 400);
  assert.equal(await post("/me/map-vote/admin", fresh, "76561190000000002"), 403);
  assert.equal(await post("/me/map-vote/admin", fresh, "76561190000000001"), 201);
});
