# Rusty.Lub VIP Queue Pass — Carbon plugin

`RustyLubVipQueue.cs` is the server-side Carbon plugin for paid VIP Queue Pass delivery on Rusty.Lub EU Medium.

## What it does

- Polls the authenticated backend every 15 seconds.
- Reads current paid entitlements from Firestore through the backend, keyed by verified SteamID64.
- Applies the native Rust queue-skip command for active entitlements.
- Processes grant and expiry/refund/dispute jobs and acknowledges each job.
- Stores plugin-managed SteamID64 records and expiry in Carbon's server data storage.
- Restores valid records after a Rust server restart and removes locally expired records even while the backend is temporarily unreachable.
- Does not use Oxide/uMod permission groups or oxide.* commands. It uses native Rust queue commands through Carbon's Rust plugin API.

## Install

1. Copy `RustyLubVipQueue.cs` to `carbon/plugins/` on the Rusty.Lub EU Medium Shockbyte server.
2. Add `CARBON_SYNC_SECRET` to the Render service `rustylub-auth`. Generate a random secret of at least 32 characters. Do not reuse the Platega secret or RCON password.
3. Load/reload the plugin once. Carbon creates `carbon/config/RustyLubVipQueue.json`.
4. Set `SharedSecret` in that file to exactly the same value as Render's `CARBON_SYNC_SECRET`. Keep `ApiBaseUrl` as `https://rustylub-auth.onrender.com`.
5. Reload the plugin and check the Carbon console for `VIP Queue Pass Carbon bridge started`.

The store only reports checkout as available after the plugin has authenticated and refreshed its heartbeat. If the plugin stops polling for more than 90 seconds, new paid orders are blocked until synchronization returns.

## Payment and expiry

- Customer checkout remains a real Platega payment for the configured `VIP_PRICE_RUB` (currently 180 RUB).
- Only a verified Platega `CONFIRMED` transaction creates or renews an entitlement.
- Every successful purchase adds 10 days to the later of the current expiry or payment confirmation time.
- The backend stores the entitlement and sends a grant/expiry job to Carbon. The plugin applies `global.skipqueueid` or `global.removeskipqueue`, then runs `server.writecfg`.
- The website and plugin share the same SteamID64 record. The plugin does not accept a SteamID from a customer checkout request; the backend derives it from verified Steam login.

## Private demo grant (optional)

There is no public demo or Beta button. For a one-off internal test, set `VIP_DEMO_SECRET` in Render to a separate random value of at least 32 characters. The private endpoint is disabled when the variable is absent.

Send a request directly to the backend (never from frontend code):

```http
POST /internal/vip/demo-grant
X-VIP-Demo-Secret: <VIP_DEMO_SECRET>
Content-Type: application/json

{"steamId64":"76561198000000000"}
```

This bypasses the website purchase button and creates an audited 10-day test entitlement without charging money. It is an administrative test route, not a customer payment method. Remove `VIP_DEMO_SECRET` from Render after the test if it is no longer needed.

Never put either secret in Git, a public config, screenshots or chat.

## Scheduled statistics wipe rotation

`RustyLubWipeScheduler.cs` is a small companion plugin for `RustyLubPlayerStats`. It checks the configured wipe calendar every 10 seconds (MSK, UTC+3) and calls the existing `rustylubstats.startwipe` command at the scheduled time. The existing statistics plugin flushes its counters and sends the `wipe_start` event; the scheduler does not write statistics or call the backend itself.

Install:

1. Copy `RustyLubWipeScheduler.cs` to `carbon/plugins/` alongside `RustyLubPlayerStats.cs`.
2. Ensure `RustyLubPlayerStats` is loaded and its ingestion secret is configured.
3. Load `RustyLubWipeScheduler` in Carbon. It stores processed wipe dates in its own Carbon data file to avoid repeating a scheduled trigger after reload.
4. Check the Carbon console for `RustyLubWipeScheduler started` and the scheduled trigger message.

The scheduler mirrors the calendar and hour rules in `RustyLubPlayerStats.GetWipeHour()`: first Thursday is global wipe, 14 days later is map wipe; the December 17, 2026 map wipe is explicitly scheduled for 19:00 MSK. Other months use the existing seasonal hours (21:00 MSK April–October, 22:00 MSK otherwise). If the server starts within six hours after a scheduled time, it catches up once. Keep the two `GetWipeHour()` implementations in sync when changing the wipe calendar.


## Player statistics (`RustyLubPlayerStats.cs`, v2.2.0)

Collects per-player counters and sends them to `/internal/rust-stats/event` every 60 seconds in small batches (12 players per request).

- Set `Ingestion secret` in `carbon/config/RustyLubPlayerStats.json` to the same value as `RUST_STATS_INGEST_SECRET` on the backend (32+ characters). Without it the plugin only warns and keeps counters in memory.
- Failed requests are retried with back-off. A request the backend permanently rejects (HTTP 400/413/422) is split in half, or dropped when it is a single player, so one bad batch can never block the queue.
- Kill credit: a downed player who bleeds out is credited to the last player who downed them (within 2 minutes).
- Accuracy = `bulletsHit / bulletsFired`; hits are counted on players and animals.
- Raiding: `raidBlocksDestroyed` / `raidDoorsDestroyed` count other players' building blocks and doors destroyed by a player, plus C4, satchel and rocket counters.
- After updating, reload with `c.reload RustyLubPlayerStats` and watch the console for `statistics event ... accepted by backend: HTTP 202`.

## Creator Codes (`RustyLubCreatorCodes.cs`)

Creator Codes let a player select one author by entering the author's command in the Rust chat, for example `/rusty`, `/exile` or `/cheater`.

- Install `RustyLubCreatorCodes.cs` in the Carbon plugins directory and load it with `c.load RustyLubCreatorCodes`.
- The plugin creates `carbon/config/RustyLubCreatorCodes.json`. Set `Shared secret` to the exact same 32+ character value as `CARBON_SYNC_SECRET` on the backend. Keep the API URL as `https://rustylub-auth.onrender.com`.
- The plugin refreshes active codes from the backend every 60 seconds. A code is checked against the database again when a player enters it, so a recently disabled code is rejected even if its command is still cached by the server.
- On the first successful activation, the player receives a private chat reply thanking them for supporting the author. A SteamID64 can be linked to only one author for all time.
- The backend stores activations in Supabase. Data is not stored in the plugin's local data files and is not reset by map or global wipes.
- Creator Codes do not grant discounts, items, VIP, permissions, points or any other gameplay advantage.

### Telegram notifications

The backend sends activation notices through the existing `qrls` Telegram bot service. It does not create a second bot and does not need the Telegram bot token.

Configure these backend-only environment variables on the Render `rustylub-auth` service:

- `CREATOR_CODES_WEBHOOK_URL=https://qrls-production.up.railway.app`
- `CREATOR_CODES_WEBHOOK_SECRET` — a random secret shared only with the `qrls` Railway service.

Set the same `CREATOR_CODES_WEBHOOK_SECRET` on the Railway `qrls` service. The bot sends notices to the existing `TELEGRAM_ADMIN_IDS` and `TELEGRAM_STAFF_IDS` recipients. Notifications are queued in Supabase and retried after temporary delivery failures. If the webhook is not configured, player activation still works and notices remain pending.
