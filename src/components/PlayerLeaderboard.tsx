import { useEffect, useMemo, useState } from "react";
import { auth } from "../lib/auth";

type Scope = "current" | "alltime";
type Num = number | null | undefined;
type Player = {
  key?: string; steamId64?: string; displayName: string;
  kills: Num; deaths: Num; kd: Num; playtimeSeconds: Num; resourcesGathered: Num; pvpKills: Num;
  headshots?: Num; headshotRate?: Num; accuracy?: Num; longestKill?: Num; bulletsFired?: Num; suicides?: Num;
  npcKills?: Num; animalKills?: Num; heliKills?: Num; bradleyKills?: Num;
  rocketsLaunched?: Num; hvRocketsLaunched?: Num; c4Thrown?: Num; satchelsThrown?: Num; raidBlocksDestroyed?: Num; raidDoorsDestroyed?: Num;
  blocksPlaced?: Num; upgrades?: Num; wood?: Num; stones?: Num; metalOre?: Num; sulfurOre?: Num; hqmOre?: Num; plantsHarvested?: Num; fishCaught?: Num;
};
type Wipe = { wipeId: string; kind: string; label: string; startedAt: string | null };
type StatsResponse = { scope: Scope; wipeId: string | null; total?: number; players: Player[] };
type Lang = "ru" | "en";
type Props = { lang: Lang };
type Group = "combat" | "raid" | "pve" | "farm" | "build" | "general";
type Metric = { key: string; title: string; get: (p: Player) => Num; show: (p: Player) => string; pool?: (p: Player) => boolean };

const API_BASE = (import.meta.env.VITE_API_BASE_URL?.trim() || "https://rustylub-auth.onrender.com").replace(/\/$/, "");
const labels = {
  ru: {
    title: "Игровая статистика", current: "Текущий вайп", alltime: "За всё время", kills: "Убийства", deaths: "Смерти", kd: "K/D",
    playtime: "Онлайн", resources: "Ресурсы", pvp: "PvP убийства", player: "Игрок", anonymous: "Игрок без имени",
    loading: "Загружаем статистику…", empty: "Пока нет данных. Игроки появятся здесь, как только сыграют на сервере.",
    error: "Статистика пока недоступна. Загляни позже.", wipeHistory: "Архив вайпов", currentPeriod: "Текущий период", rank: "Место",
    hours: "ч", days: "д", updated: "Обновляется раз в минуту. Скрыть себя из рейтинга можно в личном кабинете.",
    groups: { combat: "PvP", raid: "Рейды", pve: "Охота", farm: "Фарм и ферма", build: "Строительство", general: "Общее" },
    plants: "Собрано урожая", onlineWipe: "Онлайн за вайп", onlineTotal: "Онлайн на проекте", fish: "Поймано рыбы", hall: "Лидеры вайпов", hallSub: "Тройка лучших по убийствам за каждый вайп", deathsNote: "Смерти считаются без самоубийств.", allStats: "Вся статистика", pvpKills: "PvP убийства",
    headshots: "Хедшоты", headshotRate: "% хедшотов", accuracy: "Точность", longestKill: "Дальний выстрел", raidBlocks: "Разрушено стен", raidDoors: "Разрушено дверей",
    explosives: "Взрывчатка", npc: "Убийства NPC", animals: "Охота на животных", bradley: "Bradley APC", heli: "Вертолёт", blocks: "Построено блоков", upgrades: "Улучшения",
    wood: "Дерево", stones: "Камень", ores: "Руда", m: "м", players: "Все игроки", search: "Поиск по нику", card: "Карточка игрока", close: "Закрыть", of: "из",
    places: "Места в рейтингах", steam: "Профиль Steam", noData: "Нет данных"
  },
  en: {
    title: "Player statistics", current: "Current wipe", alltime: "All time", kills: "Kills", deaths: "Deaths", kd: "K/D",
    playtime: "Online time", resources: "Resources", pvp: "PvP kills", player: "Player", anonymous: "Anonymous player",
    loading: "Loading statistics…", empty: "No data yet. Players appear here as soon as they play on the server.",
    error: "Statistics are not available yet. Check back later.", wipeHistory: "Wipe archive", currentPeriod: "Current period", rank: "Rank",
    hours: "h", days: "d", updated: "Refreshed every minute. You can hide yourself from the leaderboard in your account.",
    groups: { combat: "PvP", raid: "Raiding", pve: "Hunting", farm: "Farming", build: "Building", general: "Overall" },
    plants: "Crops harvested", onlineWipe: "Online this wipe", onlineTotal: "Online on the project", fish: "Fish caught", hall: "Wipe leaders", hallSub: "Top three by kills for every wipe", deathsNote: "Deaths do not include suicides.", allStats: "All stats", pvpKills: "PvP kills",
    headshots: "Headshots", headshotRate: "Headshot %", accuracy: "Accuracy", longestKill: "Longest shot", raidBlocks: "Walls destroyed", raidDoors: "Doors destroyed",
    explosives: "Explosives", npc: "NPC kills", animals: "Animals hunted", bradley: "Bradley APC", heli: "Helicopter", blocks: "Blocks built", upgrades: "Upgrades",
    wood: "Wood", stones: "Stone", ores: "Ore", m: "m", players: "All players", search: "Search by name", card: "Player card", close: "Close", of: "of",
    places: "Leaderboard places", steam: "Steam profile", noData: "No data"
  }
} as const;

async function authHeaders(): Promise<Record<string, string>> {
  try {
    const user = auth?.currentUser;
    return user ? { Authorization: "Bearer " + await user.getIdToken() } : {};
  } catch { return {}; }
}

function formatPlaytime(seconds: number, lang: Lang) {
  const t = labels[lang];
  const total = Math.max(0, seconds);
  if (total < 3600) return Math.floor(total / 60) + (lang === "ru" ? " мин" : " min");
  const hours = total / 3600;
  return (hours < 10 ? hours.toFixed(1) : Math.floor(hours).toLocaleString(lang === "ru" ? "ru-RU" : "en-GB")) + " " + t.hours;
}

const sum = (...values: Num[]) => values.some((v) => v != null) ? values.reduce<number>((a, v) => a + (v ?? 0), 0) : null;

export default function PlayerLeaderboard({ lang }: Props) {
  const t = labels[lang];
  const locale = lang === "ru" ? "ru-RU" : "en-GB";
  const [scope, setScope] = useState<Scope>("current");
  const [group, setGroup] = useState<Group>("combat");
  const [wipeId, setWipeId] = useState("");
  const [query, setQuery] = useState("");
  const [tableSort, setTableSort] = useState<string>("kills");
  const [players, setPlayers] = useState<Player[]>([]);
  const [wipes, setWipes] = useState<Wipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [failInfo, setFailInfo] = useState("");
  const [playByScope, setPlayByScope] = useState<{ current: Record<string, number>; alltime: Record<string, number> }>({ current: {}, alltime: {} });
  const [hall, setHall] = useState<{ wipe: Wipe; top: Player[] }[]>([]);
  const [openKey, setOpenKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch(API_BASE + "/public/player-stats/wipes", { headers: await authHeaders(), cache: "no-store" });
        if (!response.ok) throw new Error("unavailable");
        const data = await response.json() as { wipes?: Wipe[] };
        if (active) setWipes(Array.isArray(data.wipes) ? data.wipes : []);
      } catch { if (active) setWipes([]); }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ scope, sort: "kills", limit: "500" });
        if (scope === "current" && wipeId) params.set("wipeId", wipeId);
        const response = await fetch(API_BASE + "/public/player-stats?" + params.toString(), { headers: await authHeaders(), cache: "no-store" });
        if (!response.ok) throw new Error("HTTP " + response.status);
        const data = await response.json() as StatsResponse;
        if (!Array.isArray(data.players)) throw new Error("bad_response");
        if (active) { setPlayers(data.players.map((p, i) => ({ ...p, key: p.key || p.steamId64 || p.displayName + i }))); setFailed(false); setFailInfo(""); }
      } catch (error) {
        if (active) { setPlayers([]); setFailed(true); setFailInfo(error instanceof Error ? error.message : "error"); }
      } finally { if (active) setLoading(false); }
    };
    void load();
    const timer = window.setInterval(() => void load(), 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [scope, wipeId]);

  useEffect(() => {
    let active = true;
    const loadPlay = async () => {
      try {
        const headers = await authHeaders();
        const get = async (sc: Scope) => {
          const r = await fetch(API_BASE + "/public/player-stats?scope=" + sc + "&sort=playtimeSeconds&limit=500", { headers, cache: "no-store" });
          if (!r.ok) return {};
          const d = await r.json() as StatsResponse;
          const map: Record<string, number> = {};
          for (const p of d.players || []) if (p.key && p.playtimeSeconds != null) map[p.key] = p.playtimeSeconds;
          return map;
        };
        const [current, alltime] = await Promise.all([get("current"), get("alltime")]);
        if (active) setPlayByScope({ current, alltime });
      } catch { /* optional */ }
    };
    void loadPlay();
    const timer = window.setInterval(() => void loadPlay(), 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (wipes.length === 0) { setHall([]); return undefined; }
    let active = true;
    (async () => {
      const headers = await authHeaders();
      const rows = await Promise.all(wipes.slice(0, 6).map(async (wipe) => {
        try {
          const r = await fetch(API_BASE + "/public/player-stats?scope=current&sort=kills&limit=3&wipeId=" + encodeURIComponent(wipe.wipeId), { headers, cache: "no-store" });
          if (!r.ok) return null;
          const d = await r.json() as StatsResponse;
          const topThree = (d.players || []).filter((p) => (p.kills ?? 0) > 0).slice(0, 3);
          return topThree.length ? { wipe, top: topThree } : null;
        } catch { return null; }
      }));
      if (active) setHall(rows.filter((x): x is { wipe: Wipe; top: Player[] } => x !== null));
    })();
    return () => { active = false; };
  }, [wipes]);

  useEffect(() => {
    if (!openKey) return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpenKey(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openKey]);

  const selectedWipe = useMemo(() => wipes.find((wipe) => wipe.wipeId === wipeId), [wipes, wipeId]);
  const nameOf = (p: Player) => p.displayName === "__anonymous__" ? t.anonymous : p.displayName;
  const fmt = (n: Num) => n == null ? "—" : n.toLocaleString(locale);
  const pct = (n: Num) => n == null ? "—" : n.toFixed(1) + "%";

  const metrics: Record<string, Metric> = useMemo(() => ({
    kills: { key: "kills", title: t.kills, get: (p) => p.kills, show: (p) => fmt(p.kills) },
    kd: { key: "kd", title: t.kd, get: (p) => p.kd, show: (p) => p.kd == null ? "—" : p.kd.toFixed(2), pool: (p) => (p.kills ?? 0) >= 10 },
    deaths: { key: "deaths", title: t.deaths, get: (p) => p.deaths, show: (p) => fmt(p.deaths) },
    headshots: { key: "headshots", title: t.headshots, get: (p) => p.headshots, show: (p) => fmt(p.headshots) },
    headshotRate: { key: "headshotRate", title: t.headshotRate, get: (p) => p.headshotRate, show: (p) => pct(p.headshotRate) },
    accuracy: { key: "accuracy", title: t.accuracy, get: (p) => p.accuracy, show: (p) => pct(p.accuracy) },
    longestKill: { key: "longestKill", title: t.longestKill, get: (p) => p.longestKill, show: (p) => fmt(p.longestKill) + " " + t.m },
    raidBlocks: { key: "raidBlocks", title: t.raidBlocks, get: (p) => p.raidBlocksDestroyed, show: (p) => fmt(p.raidBlocksDestroyed) },
    raidDoors: { key: "raidDoors", title: t.raidDoors, get: (p) => p.raidDoorsDestroyed, show: (p) => fmt(p.raidDoorsDestroyed) },
    explosives: { key: "explosives", title: t.explosives, get: (p) => sum(p.c4Thrown, p.satchelsThrown, p.rocketsLaunched, p.hvRocketsLaunched), show: (p) => fmt(sum(p.c4Thrown, p.satchelsThrown, p.rocketsLaunched, p.hvRocketsLaunched)) },
    npc: { key: "npc", title: t.npc, get: (p) => p.npcKills, show: (p) => fmt(p.npcKills) },
    animals: { key: "animals", title: t.animals, get: (p) => p.animalKills, show: (p) => fmt(p.animalKills) },
    bradley: { key: "bradley", title: t.bradley, get: (p) => p.bradleyKills, show: (p) => fmt(p.bradleyKills) },
    heli: { key: "heli", title: t.heli, get: (p) => p.heliKills, show: (p) => fmt(p.heliKills) },
    blocks: { key: "blocks", title: t.blocks, get: (p) => p.blocksPlaced, show: (p) => fmt(p.blocksPlaced) },
    upgrades: { key: "upgrades", title: t.upgrades, get: (p) => p.upgrades, show: (p) => fmt(p.upgrades) },
    wood: { key: "wood", title: t.wood, get: (p) => p.wood, show: (p) => fmt(p.wood) },
    stones: { key: "stones", title: t.stones, get: (p) => p.stones, show: (p) => fmt(p.stones) },
    ores: { key: "ores", title: t.ores, get: (p) => sum(p.metalOre, p.sulfurOre, p.hqmOre), show: (p) => fmt(sum(p.metalOre, p.sulfurOre, p.hqmOre)) },
    resources: { key: "resources", title: t.resources, get: (p) => p.resourcesGathered, show: (p) => fmt(p.resourcesGathered) },
    playtime: { key: "playtime", title: t.playtime, get: (p) => p.playtimeSeconds, show: (p) => p.playtimeSeconds == null ? "—" : formatPlaytime(p.playtimeSeconds, lang) },
    plants: { key: "plants", title: t.plants, get: (p) => p.plantsHarvested, show: (p) => fmt(p.plantsHarvested) },
    fish: { key: "fish", title: t.fish, get: (p) => p.fishCaught, show: (p) => fmt(p.fishCaught) },
    pvp: { key: "pvp", title: t.pvp, get: (p) => p.pvpKills, show: (p) => fmt(p.pvpKills) }
  }), [t, lang, locale]);

  const groupMetrics: Record<Group, string[]> = {
    combat: ["kills", "pvp", "kd", "headshots", "headshotRate", "longestKill", "deaths"],
    raid: ["explosives", "raidBlocks", "raidDoors"],
    pve: ["animals", "npc", "bradley", "heli"],
    farm: ["resources", "wood", "stones", "ores", "plants", "fish"],
    build: ["blocks", "upgrades"],
    general: ["playtime", "resources", "kills", "deaths", "explosives", "animals"]
  };

  const top = (m: Metric) => players
    .filter((p) => (m.get(p) ?? 0) > 0 && (m.pool ? m.pool(p) : true))
    .sort((a, b) => (m.get(b) as number) - (m.get(a) as number)).slice(0, 5);
  const rankOf = (p: Player, m: Metric) => {
    const mine = m.get(p);
    if (mine == null || mine <= 0 || (m.pool && !m.pool(p))) return null;
    const pool = players.filter((q) => (m.get(q) ?? 0) > 0 && (m.pool ? m.pool(q) : true));
    return { rank: pool.filter((q) => (m.get(q) as number) > mine).length + 1, of: pool.length };
  };

  const podium = useMemo(() => [...players].sort((a, b) => (b.kills ?? -1) - (a.kills ?? -1)).slice(0, 3), [players]);
  const podiumOrder = podium.length === 3 ? [podium[1], podium[0], podium[2]] : podium;
  const sortMetric = metrics[tableSort] || metrics.kills;
  const sorted = useMemo(() => [...players].sort((a, b) => (sortMetric.get(b) ?? -1) - (sortMetric.get(a) ?? -1)), [players, sortMetric]);
  const filtered = useMemo(() => { const q = query.trim().toLowerCase(); return q ? sorted.filter((p) => nameOf(p).toLowerCase().includes(q)) : sorted; }, [sorted, query]);
  const opened = openKey ? players.find((p) => p.key === openKey) : undefined;

  const Name = ({ p }: { p: Player }) => <button type="button" className="lb-name-btn" onClick={() => setOpenKey(p.key || null)}>{nameOf(p)}</button>;
  const sortTh = (key: string, label: string) => <th><button type="button" className={"lb-th" + (tableSort === key ? " is-active" : "")} onClick={() => setTableSort(key)}>{label}{tableSort === key ? " ↓" : ""}</button></th>;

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
        {selectedWipe?.startedAt && <span>{new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(selectedWipe.startedAt))}</span>}
      </div>}
    </div>
    {loading && players.length === 0 ? <div className="server-card stats-message" role="status">{t.loading}</div>
      : failed ? <div className="server-card stats-message" role="status">{t.error}{failInfo && <small style={{ display: "block", marginTop: 8, opacity: .6 }}>{failInfo}</small>}</div>
      : players.length === 0 ? <div className="server-card stats-message">{t.empty}</div>
      : <>
        <div className="lb-podium">{podiumOrder.map((p) => <div key={p.key + "p"} className={"lb-pod lb-pod-" + (podium.indexOf(p) + 1)}>
          <span className="lb-medal">{podium.indexOf(p) + 1}</span>
          <strong className="lb-pod-name"><Name p={p} /></strong>
          <div className="lb-pod-kills"><b>{fmt(p.kills)}</b><span>{t.kills}</span></div>
          <div className="lb-pod-sub"><span>{t.deaths}: {fmt(p.deaths)}</span><span>{t.kd}: {p.kd == null ? "—" : p.kd.toFixed(2)}</span></div>
        </div>)}</div>
        <div className="lb-groups" role="tablist">{(Object.keys(groupMetrics) as Group[]).map((g) =>
          <button key={g} type="button" role="tab" aria-selected={group === g} className={group === g ? "is-active" : ""} onClick={() => setGroup(g)}>{t.groups[g]}</button>)}</div>
        <div className="lb-cats" key={group}>{groupMetrics[group].map((k) => metrics[k]).map((m) => <div key={m.key} className="lb-cat">
          <h3>{m.title}</h3>
          <ol>{top(m).map((p, i) => <li key={p.key + m.key}><span className="lb-pos">{i + 1}</span><span className="lb-nm"><Name p={p} /></span><b>{m.show(p)}</b></li>)}
            {top(m).length === 0 && <li className="lb-none">{t.noData}</li>}</ol>
        </div>)}</div>
        {hall.length > 0 && <div className="lb-hall"><h3>{t.hall} <small>{t.hallSub}</small></h3>
          <div className="lb-hall-grid">{hall.map(({ wipe, top: tp }) => <div key={wipe.wipeId} className="lb-hall-card">
            <h4>{wipe.label}{wipe.kind === "global" ? " · Global" : wipe.kind === "map" ? " · Map" : ""}</h4>
            <ol>{tp.map((p, i) => <li key={p.key || p.displayName + i}><span className={"lb-pos lb-pos-" + (i + 1)}>{i + 1}</span><span className="lb-nm">{nameOf(p)}</span><b>{fmt(p.kills)}</b></li>)}</ol>
          </div>)}</div></div>}
        <div className="lb-all-head"><h3>{t.players} <small>{filtered.length}</small></h3>
          <input type="search" className="lb-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.search} aria-label={t.search} /></div>
        <div className="stats-table-wrap"><table className="stats-table">
          <thead><tr><th>{t.rank}</th><th>{t.player}</th>{sortTh("kills", t.kills)}{sortTh("deaths", t.deaths)}{sortTh("kd", t.kd)}{sortTh("playtime", t.playtime)}{sortTh("resources", t.resources)}{sortTh("headshots", t.headshots)}{sortTh("explosives", t.explosives)}</tr></thead>
          <tbody>{filtered.map((p) => <tr key={p.key}>
            <td className="stats-rank">{sorted.indexOf(p) + 1}</td>
            <td><Name p={p} /></td>
            <td>{fmt(p.kills)}</td><td>{fmt(p.deaths)}</td><td>{p.kd == null ? "—" : p.kd.toFixed(2)}</td>
            <td>{metrics.playtime.show(p)}</td><td>{fmt(p.resourcesGathered)}</td><td>{fmt(p.headshots)}</td><td>{metrics.explosives.show(p)}</td>
          </tr>)}</tbody>
        </table></div></>}
    <p className="stats-footnote">{t.updated} {t.deathsNote}</p>
    {opened && <div className="lb-modal" role="dialog" aria-modal="true" aria-label={t.card} onClick={() => setOpenKey(null)}>
      <div className="lb-modal-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="lb-modal-close" onClick={() => setOpenKey(null)} aria-label={t.close}>×</button>
        <span className="lb-modal-eyebrow">{t.card}</span>
        <h2>{nameOf(opened)}</h2>
        <div className="lb-modal-kpis">
          <div><b>{fmt(opened.kills)}</b><span>{t.kills}</span></div>
          <div><b>{fmt(opened.deaths)}</b><span>{t.deaths}</span></div>
          <div><b>{opened.kd == null ? "—" : opened.kd.toFixed(2)}</b><span>{t.kd}</span></div>
          <div><b>{opened.key && playByScope.current[opened.key] != null ? formatPlaytime(playByScope.current[opened.key], lang) : "—"}</b><span>{t.onlineWipe}</span></div>
          <div><b>{opened.key && playByScope.alltime[opened.key] != null ? formatPlaytime(playByScope.alltime[opened.key], lang) : "—"}</b><span>{t.onlineTotal}</span></div>
        </div>
        <h3>{t.allStats}</h3>
        <div className="lb-modal-all">{(Object.keys(groupMetrics) as Group[]).filter((g) => g !== "general").map((g) => <div key={g}><h4>{t.groups[g]}</h4>
          <dl>{groupMetrics[g].map((k) => metrics[k]).map((m) => <div key={m.key}><dt>{m.title}</dt><dd>{m.show(opened)}</dd></div>)}</dl></div>)}</div>
        <h3>{t.places}</h3>
        <ul className="lb-modal-ranks">{Object.values(metrics).map((m) => ({ m, r: rankOf(opened, m) })).filter((x) => x.r).map(({ m, r }) =>
          <li key={m.key}><span>{m.title}</span><b>{m.show(opened)}</b><em>#{r!.rank} <small>{t.of} {r!.of}</small></em></li>)}</ul>
        {opened.steamId64 && <a className="text-link" href={"https://steamcommunity.com/profiles/" + opened.steamId64} target="_blank" rel="noreferrer">{t.steam}</a>}
      </div>
    </div>}
  </section>;
}
