import { useEffect, useMemo, useState } from "react";
import { auth } from "../lib/auth";

type Scope = "current" | "alltime";
type Sort = "kills" | "deaths" | "playtimeSeconds" | "resourcesGathered" | "pvpKills";
type Player = { steamId64?: string; displayName: string; kills: number | null; deaths: number | null; kd: number | null; playtimeSeconds: number | null; resourcesGathered: number | null; pvpKills: number | null };
type Wipe = { wipeId: string; kind: string; label: string; startedAt: string | null };
type StatsResponse = { scope: Scope; wipeId: string | null; consentRequired: boolean; consentVersion: string; players: Player[] };
type Props = { lang: "ru" | "en" };

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const labels = {
  ru: { title: "Игровая статистика", subtitle: "Рейтинг игроков Rusty.Lub EU Medium. Публикуются только игроки, отдельно разрешившие показ статистики в личном кабинете.", current: "Текущий вайп", alltime: "За всё время", kills: "Убийства", deaths: "Смерти", kd: "K/D", playtime: "Время в игре", resources: "Ресурсы", pvp: "PvP убийства", player: "Игрок", anonymous: "Игрок без имени", loading: "Загружаем статистику…", empty: "Публичных данных пока нет. Игроки появятся здесь после отдельного разрешения на публикацию в личном кабинете.", error: "Статистика пока недоступна. Загляни позже.", wipeHistory: "Архив вайпов", currentPeriod: "Текущий период", rank: "Место", hours: "ч", days: "д", updated: "Обновление автоматически раз в минуту." },
  en: { title: "Player statistics", subtitle: "Rusty.Lub EU Medium leaderboard. Only players who separately enable publication in their account are shown.", current: "Current wipe", alltime: "All time", kills: "Kills", deaths: "Deaths", kd: "K/D", playtime: "Playtime", resources: "Resources", pvp: "PvP kills", player: "Player", anonymous: "Anonymous player", loading: "Loading statistics…", empty: "No public data yet. Players appear here only after they separately enable publication in their account.", error: "Statistics are not available yet. Check back later.", wipeHistory: "Wipe archive", currentPeriod: "Current period", rank: "Rank", hours: "h", days: "d", updated: "Automatically refreshed every minute." }
} as const;

function formatPlaytime(seconds: number, lang: "ru" | "en") {
  const hours = Math.floor(Math.max(0, seconds) / 3600);
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  const t = labels[lang];
  return days > 0 ? days + t.days + " " + rest + t.hours : hours + t.hours;
}

export default function PlayerLeaderboard({ lang }: Props) {
  const t = labels[lang];
  const [scope, setScope] = useState<Scope>("current");
  const [sort, setSort] = useState<Sort>("kills");
  const [wipeId, setWipeId] = useState("");
  const [query, setQuery] = useState("");
  const [players, setPlayers] = useState<Player[]>([]);
  const [wipes, setWipes] = useState<Wipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    const loadWipes = async () => {
      try {
        const user = auth?.currentUser;
        if (!user) throw new Error("owner_auth_required");
        const token = await user.getIdToken();
        const response = await fetch(API_BASE + "/public/player-stats/wipes", { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
        if (!response.ok) throw new Error("unavailable");
        const data = await response.json() as { wipes?: Wipe[] };
        if (active) setWipes(Array.isArray(data.wipes) ? data.wipes : []);
      } catch { if (active) setWipes([]); }
    };
    void loadWipes();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ scope, sort: "kills", limit: "100" });
        if (scope === "current" && wipeId) params.set("wipeId", wipeId);
        const user = auth?.currentUser;
        if (!user) throw new Error("owner_auth_required");
        const token = await user.getIdToken();
        const response = await fetch(API_BASE + "/public/player-stats?" + params.toString(), { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
        if (!response.ok) throw new Error("unavailable");
        const data = await response.json() as StatsResponse;
        if (data.consentRequired !== true || !Array.isArray(data.players)) throw new Error("consent_gate_not_active");
        if (active) { setPlayers(data.players); setFailed(false); }
      } catch {
        if (active) { setPlayers([]); setFailed(true); }
      } finally { if (active) setLoading(false); }
    };
    void load();
    const timer = window.setInterval(() => void load(), 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [scope, wipeId]);

  const selectedWipe = useMemo(() => wipes.find((wipe) => wipe.wipeId === wipeId), [wipes, wipeId]);
  const nameOf = (p: Player) => p.displayName === "__anonymous__" ? t.anonymous : p.displayName;
  const num = (v: number | null | undefined) => v ?? -1;
  const sorted = useMemo(() => [...players].sort((a, b) => num(b[sort]) - num(a[sort])), [players, sort]);
  const filtered = useMemo(() => { const q = query.trim().toLowerCase(); return q ? sorted.filter((p) => nameOf(p).toLowerCase().includes(q)) : sorted; }, [sorted, query]);
  const fmt = (n: number | null | undefined) => n == null ? "—" : n.toLocaleString(lang === "ru" ? "ru-RU" : "en-GB");
  const cats: { key: string; title: string; get: (p: Player) => number | null; show: (p: Player) => string; pool?: (p: Player) => boolean }[] = [
    { key: "kills", title: t.kills, get: (p) => p.kills, show: (p) => fmt(p.kills) },
    { key: "pvp", title: t.pvp, get: (p) => p.pvpKills, show: (p) => fmt(p.pvpKills) },
    { key: "kd", title: t.kd, get: (p) => p.kd, show: (p) => p.kd == null ? "—" : p.kd.toFixed(2), pool: (p) => (p.kills ?? 0) >= 10 },
    { key: "deaths", title: t.deaths, get: (p) => p.deaths, show: (p) => fmt(p.deaths) },
    { key: "play", title: t.playtime, get: (p) => p.playtimeSeconds, show: (p) => p.playtimeSeconds == null ? "—" : formatPlaytime(p.playtimeSeconds, lang) },
    { key: "res", title: t.resources, get: (p) => p.resourcesGathered, show: (p) => fmt(p.resourcesGathered) }
  ];
  const top = (c: (typeof cats)[number]) => players.filter((p) => c.get(p) != null && (c.pool ? c.pool(p) : true)).sort((a, b) => (c.get(b) as number) - (c.get(a) as number)).slice(0, 5);
  const podium = [...players].sort((a, b) => num(b.kills) - num(a.kills)).slice(0, 3);
  const podiumOrder = podium.length === 3 ? [podium[1], podium[0], podium[2]] : podium;
  const place = (p: Player) => podium.indexOf(p) + 1;
  const Name = ({ p }: { p: Player }) => p.steamId64 ? <a href={"https://steamcommunity.com/profiles/" + p.steamId64} target="_blank" rel="noreferrer">{nameOf(p)}</a> : <>{nameOf(p)}</>;
  const sortTh = (value: Sort, label: string) => <th><button type="button" className={"lb-th" + (sort === value ? " is-active" : "")} onClick={() => setSort(value)}>{label}{sort === value ? " ↓" : ""}</button></th>;

  return <section className="player-stats lb" aria-label={t.title}>
    <div className="lb-toolbar">
      <div className="stats-scope" role="group" aria-label={lang === "ru" ? "Период статистики" : "Statistics period"}>
        <button type="button" className={scope === "current" ? "is-active" : ""} onClick={() => { setScope("current"); setWipeId(""); }}>{t.current}</button>
        <button type="button" className={scope === "alltime" ? "is-active" : ""} onClick={() => { setScope("alltime"); setWipeId(""); }}>{t.alltime}</button>
      </div>
      {scope === "current" && wipes.length > 0 && <div className="stats-archive">
        <label htmlFor="stats-wipe">{t.wipeHistory}</label>
        <select id="stats-wipe" value={wipeId} onChange={(event) => setWipeId(event.target.value)}>
          <option value="">{t.currentPeriod}</option>
          {wipes.map((wipe) => <option key={wipe.wipeId} value={wipe.wipeId}>{wipe.label}{wipe.kind === "global" ? " · Global" : wipe.kind === "map" ? " · Map" : ""}</option>)}
        </select>
        {selectedWipe?.startedAt && <span>{new Intl.DateTimeFormat(lang === "ru" ? "ru-RU" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(selectedWipe.startedAt))}</span>}
      </div>}
    </div>
    {loading ? <div className="server-card stats-message" role="status">{t.loading}</div>
      : failed ? <div className="server-card stats-message" role="status">{t.error}</div>
      : players.length === 0 ? <div className="server-card stats-message">{t.empty}</div>
      : <>
        <div className="lb-podium">{podiumOrder.map((p) => <div key={(p.steamId64 || p.displayName) + "p"} className={"lb-pod lb-pod-" + place(p)}>
          <span className="lb-medal">{place(p)}</span>
          <strong className="lb-pod-name"><Name p={p} /></strong>
          <div className="lb-pod-kills"><b>{fmt(p.kills)}</b><span>{t.kills}</span></div>
          <div className="lb-pod-sub"><span>{t.deaths}: {fmt(p.deaths)}</span><span>{t.kd}: {p.kd == null ? "—" : p.kd.toFixed(2)}</span></div>
        </div>)}</div>
        <div className="lb-cats">{cats.map((c) => <div key={c.key} className="lb-cat">
          <h3>{c.title}</h3>
          <ol>{top(c).map((p, i) => <li key={(p.steamId64 || p.displayName) + c.key}><span className="lb-pos">{i + 1}</span><span className="lb-nm"><Name p={p} /></span><b>{c.show(p)}</b></li>)}</ol>
        </div>)}</div>
        <div className="lb-all-head"><h3>{lang === "ru" ? "Все игроки" : "All players"} <small>{filtered.length}</small></h3>
          <input type="search" className="lb-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={lang === "ru" ? "Поиск по нику" : "Search by name"} aria-label={lang === "ru" ? "Поиск по нику" : "Search by name"} /></div>
        <div className="stats-table-wrap"><table className="stats-table">
          <thead><tr><th>{t.rank}</th><th>{t.player}</th>{sortTh("kills", t.kills)}{sortTh("deaths", t.deaths)}<th>{t.kd}</th>{sortTh("playtimeSeconds", t.playtime)}{sortTh("resourcesGathered", t.resources)}{sortTh("pvpKills", t.pvp)}</tr></thead>
          <tbody>{filtered.map((player) => <tr key={player.steamId64 || player.displayName}>
            <td className="stats-rank">{sorted.indexOf(player) + 1}</td>
            <td><Name p={player} /></td>
            <td>{fmt(player.kills)}</td><td>{fmt(player.deaths)}</td><td>{player.kd == null ? "—" : player.kd.toFixed(2)}</td>
            <td>{player.playtimeSeconds == null ? "—" : formatPlaytime(player.playtimeSeconds, lang)}</td><td>{fmt(player.resourcesGathered)}</td><td>{fmt(player.pvpKills)}</td>
          </tr>)}</tbody>
        </table></div></>}
    <p className="stats-footnote">{t.updated}</p>
  </section>;
}
