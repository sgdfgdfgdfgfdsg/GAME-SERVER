import { useEffect, useMemo, useState } from "react";
import { API_BASE, GROUP_METRICS, formatPlaytime, labels, makeMetrics, type Group, type Lang, type Player, type Scope, type StatsResponse } from "./PlayerLeaderboard";
import { auth } from "../lib/auth";

async function headers(): Promise<Record<string, string>> {
  try {
    const user = auth?.currentUser;
    return user ? { Authorization: "Bearer " + await user.getIdToken() } : {};
  } catch { return {}; }
}

async function load(scope: Scope, wipeId?: string): Promise<Player[]> {
  const params = new URLSearchParams({ scope, sort: "kills", limit: "500" });
  if (scope === "current" && wipeId) params.set("wipeId", wipeId);
  const r = await fetch(API_BASE + "/public/player-stats?" + params.toString(), { headers: await headers(), cache: "no-store" });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const d = await r.json() as StatsResponse;
  return Array.isArray(d.players) ? d.players : [];
}

export default function PlayerPage({ playerKey, lang }: { playerKey: string; lang: Lang }) {
  const t = labels[lang];
  const prefix = lang === "en" ? "/en" : "";
  const locale = lang === "ru" ? "ru-RU" : "en-GB";
  const metrics = useMemo(() => makeMetrics(lang), [lang]);
  const [period, setPeriod] = useState("current");
  const scope: Scope = period === "alltime" ? "alltime" : "current";
  const wipeId = period !== "current" && period !== "alltime" ? period : undefined;
  const [wipes, setWipes] = useState<{wipeId:string;kind:string;label:string;startedAt:string|null}[]>([]);
  const [data, setData] = useState<{ current: Player[]; alltime: Player[] } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    load(scope, wipeId)
      .then((players) => { if (active) setData((old) => ({ current: scope === "current" ? players : old?.current || [], alltime: scope === "alltime" ? players : old?.alltime || [] })); })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : "error"); });
    return () => { active = false; };
  }, [playerKey, period]);

  useEffect(() => { let active = true; fetch(API_BASE + "/public/player-stats/wipes", {headers: {}, cache: "no-store"}).then(r => r.ok ? r.json() : null).then(d => { if(active && Array.isArray(d?.wipes)) setWipes(d.wipes); }).catch(() => {}); return () => { active = false; }; }, []);

  const list = data ? data[scope] : [];
  const player = list.find((p) => p.key === playerKey);
  const anyPlayer = data ? (data.current.find((p) => p.key === playerKey) || data.alltime.find((p) => p.key === playerKey)) : undefined;
  const shown = player || anyPlayer;
  const nameOf = (p: Player) => p.displayName === "__anonymous__" ? t.anonymous : p.displayName;
  const fmt = (n: number | null | undefined) => n == null ? "—" : n.toLocaleString(locale);
  const online = (sc: Scope) => { const p = data?.[sc].find((x) => x.key === playerKey); return p?.playtimeSeconds != null ? formatPlaytime(p.playtimeSeconds, lang) : "—"; };
  const selectedWipe = wipes.find(w => w.wipeId === wipeId);
  const wipeLabel = (w: typeof wipes[number]) => [w.kind === "global" ? (lang === "ru" ? "Глобальный вайп" : "Global wipe") : w.kind === "map" ? (lang === "ru" ? "Карта" : "Map") : w.label, w.startedAt ? new Intl.DateTimeFormat(locale,{day:"numeric",month:"short",year:"numeric"}).format(new Date(w.startedAt)) : ""].filter(Boolean).join(" · ");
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
          <div className="pl-period"><label htmlFor="player-period">{lang === "ru" ? "Период статистики" : "Statistics period"}</label><select id="player-period" value={period} onChange={e => setPeriod(e.target.value)}><option value="current">{t.current}</option>{wipes.map(w=><option key={w.wipeId} value={w.wipeId}>{wipeLabel(w)}</option>)}<option value="alltime">{t.alltime}</option></select>{selectedWipe?.startedAt && <small>{new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeStyle:"short"}).format(new Date(selectedWipe.startedAt))}</small>}</div>
        </header>
        <div className="pl-kpis">
          {!shown.limited && <><div><b>{fmt(player?.kills)}</b><span>{t.kills}</span></div>
          <div><b>{fmt(player?.deaths)}</b><span>{t.deaths}</span></div></>}
          <div><b>{player?.kd == null ? "—" : player.kd.toFixed(2)}</b><span>{t.kd}</span></div>
          <div><b>{formatPlaytime(player?.playtimeSeconds ?? 0, lang)}</b><span>{scope === "alltime" ? t.onlineTotal : t.onlineWipe}</span></div>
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
