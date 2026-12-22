import { useEffect, useMemo, useState } from "react";
import { API_BASE, GROUP_METRICS, formatPlaytime, labels, makeMetrics, type Group, type Lang, type Player, type Scope, type StatsResponse } from "./PlayerLeaderboard";
import { auth } from "../lib/auth";

async function headers(): Promise<Record<string, string>> {
  try {
    const user = auth?.currentUser;
    return user ? { Authorization: "Bearer " + await user.getIdToken() } : {};
  } catch { return {}; }
}

async function load(scope: Scope): Promise<Player[]> {
  const r = await fetch(API_BASE + "/public/player-stats?scope=" + scope + "&sort=kills&limit=500", { headers: await headers(), cache: "no-store" });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const d = await r.json() as StatsResponse;
  return Array.isArray(d.players) ? d.players : [];
}

export default function PlayerPage({ playerKey, lang }: { playerKey: string; lang: Lang }) {
  const t = labels[lang];
  const prefix = lang === "en" ? "/en" : "";
  const locale = lang === "ru" ? "ru-RU" : "en-GB";
  const metrics = useMemo(() => makeMetrics(lang), [lang]);
  const [scope, setScope] = useState<Scope>("current");
  const [data, setData] = useState<{ current: Player[]; alltime: Player[] } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([load("current"), load("alltime")])
      .then(([current, alltime]) => { if (active) setData({ current, alltime }); })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : "error"); });
    return () => { active = false; };
  }, [playerKey]);

  const list = data ? data[scope] : [];
  const player = list.find((p) => p.key === playerKey);
  const anyPlayer = data ? (data.current.find((p) => p.key === playerKey) || data.alltime.find((p) => p.key === playerKey)) : undefined;
  const shown = player || anyPlayer;
  const nameOf = (p: Player) => p.displayName === "__anonymous__" ? t.anonymous : p.displayName;
  const fmt = (n: number | null | undefined) => n == null ? "—" : n.toLocaleString(locale);
  const online = (sc: Scope) => { const p = data?.[sc].find((x) => x.key === playerKey); return p?.playtimeSeconds != null ? formatPlaytime(p.playtimeSeconds, lang) : "—"; };
  const rankOf = (m: typeof metrics[string]) => {
    if (!player) return null;
    const mine = m.get(player);
    if (mine == null || mine <= 0) return null;
    const pool = list.filter((q) => !q.limited && (m.get(q) ?? 0) > 0 && (m.pool ? m.pool(q) : true));
    if (m.pool && !m.pool(player)) return null;
    return { rank: pool.filter((q) => (m.get(q) as number) > mine).length + 1, of: pool.length };
  };

  return <section className="content-section page-section player-stats lb pl-page" aria-label={t.pageOf}>
    <a className="pl-back" href={prefix + "/leaderboards"}>{t.back}</a>
    {error ? <div className="ui-empty" role="alert"><strong>{t.error}</strong><small>{error}</small></div>
      : !data ? <div role="status" aria-live="polite" aria-busy="true"><span className="sr-only">{t.loading}</span><div className="sk-grid"><i className="sk sk-card" /><i className="sk sk-card" /><i className="sk sk-card" /></div><i className="sk sk-row" /><i className="sk sk-row" /><i className="sk sk-row" /><i className="sk sk-row" /></div>
      : !shown ? <div className="ui-empty"><strong>{t.notFound}</strong><a className="btn" href={prefix + "/leaderboards"}>{t.back}</a></div>
      : <>
        <header className="pl-head">
          <span className="pl-eyebrow">{t.pageOf}</span>
          <h1>{nameOf(shown)}</h1>
          {shown.limited && <p className="pl-limited">{t.limitedPage}</p>}
          <div className="stats-scope" role="group">
            <button type="button" className={scope === "current" ? "is-active" : ""} onClick={() => setScope("current")}>{t.scopeCurrent}</button>
            <button type="button" className={scope === "alltime" ? "is-active" : ""} onClick={() => setScope("alltime")}>{t.scopeAll}</button>
          </div>
        </header>
        <div className="pl-kpis">
          {!shown.limited && <><div><b>{fmt(player?.kills)}</b><span>{t.kills}</span></div>
          <div><b>{fmt(player?.deaths)}</b><span>{t.deaths}</span></div></>}
          <div><b>{player?.kd == null ? "—" : player.kd.toFixed(2)}</b><span>{t.kd}</span></div>
          <div><b>{online("current")}</b><span>{t.onlineWipe}</span></div>
          <div><b>{online("alltime")}</b><span>{t.onlineTotal}</span></div>
          <div><b>{metrics.explosives.show(player || shown)}</b><span>{t.explosives}</span></div>
        </div>
        {!player && !shown.limited && <p className="stats-message">{t.noData}</p>}
        {player && !player.limited && <div className="pl-groups">{(Object.keys(GROUP_METRICS) as Group[]).map((g) => <section key={g} className="pl-group">
          <h2>{t.groups[g]}<small>{t.groupHints[g]}</small></h2>
          <div className="pl-metrics">{GROUP_METRICS[g].map((k) => metrics[k]).map((m) => { const r = rankOf(m); return <div key={m.key} className="pl-metric">
            <span>{m.title}</span><b>{m.show(player)}</b>{r && <em>#{r.rank} <small>{t.of} {r.of}</small></em>}
          </div>; })}</div>
        </section>)}</div>}
        <p className="stats-footnote">{t.deathsNote}</p>
      </>}
  </section>;
}
