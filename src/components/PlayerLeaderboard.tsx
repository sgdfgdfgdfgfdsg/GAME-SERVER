import { SITE_CONFIG } from "../config/site";
import { useEffect, useMemo, useState } from "react";
import { auth } from "../lib/auth";

export type Scope = "current" | "alltime";
export type Num = number | null | undefined;
export type Player = {
  key?: string; steamId64?: string; displayName: string;
  kills: Num; deaths: Num; kd: Num; playtimeSeconds: Num; afkSeconds?: Num; resourcesGathered: Num; pvpKills: Num;
  headshots?: Num; headshotRate?: Num; accuracy?: Num; longestKill?: Num; bulletsFired?: Num; suicides?: Num;
  npcKills?: Num; animalKills?: Num; heliKills?: Num; bradleyKills?: Num;
  rocketsLaunched?: Num; hvRocketsLaunched?: Num; c4Thrown?: Num; satchelsThrown?: Num; raidBlocksDestroyed?: Num; raidDoorsDestroyed?: Num;
  blocksPlaced?: Num; upgrades?: Num; wood?: Num; stones?: Num; metalOre?: Num; sulfurOre?: Num; hqmOre?: Num; plantsHarvested?: Num; fishCaught?: Num; explosives?: Num; limited?: boolean;
};
export type Wipe = { wipeId: string; kind: string; label: string; startedAt: string | null };
export type StatsResponse = { scope: Scope; wipeId: string | null; total?: number; players: Player[] };
export type Lang = "ru" | "en";
type Props = { lang: Lang };
export type Group = "combat" | "raid" | "pve" | "farm";
export type Metric = { key: string; title: string; get: (p: Player) => Num; show: (p: Player) => string; pool?: (p: Player) => boolean };

export const API_BASE = (import.meta.env.VITE_API_BASE_URL?.trim() || "https://rustylub-auth.onrender.com").replace(/\/$/, "");
export const labels = {
  ru: {
    title: "Игровая статистика", current: "Текущий вайп", alltime: "За всё время", kills: "Убийства", deaths: "Смерти", kd: "K/D",
    playtime: "Общее время", afk: "AFK", resources: "Ресурсы", pvp: "PvP убийства", player: "Игрок", anonymous: "Игрок без имени",
    loading: "Загружаем статистику…", empty: "Пока нет данных. Игроки появятся здесь, как только сыграют на сервере.",
    error: "Статистика пока недоступна. Загляни позже.", wipeHistory: "Архив вайпов", currentPeriod: "Текущий период", rank: "Место",
    hours: "ч", days: "д", updated: "Обновляется раз в минуту. Скрыть себя из рейтинга можно в личном кабинете.",
    groups: { combat: "PvP", raid: "Рейды", pve: "Охота", farm: "Фарм и ферма" },
    groupHints: { combat: "Убийства, K/D, хедшоты", raid: "Взрывчатка, стены, двери", pve: "Животные, NPC, боссы", farm: "Ресурсы, урожай, стройка" },
    totalPlayers: "Игроков", totalKills: "Убийств", totalHours: "Часов онлайн", top: "Топ", limitedTag: "Ограничен", limitedHint: "Игрок скрыл подробную статистику", back: "← К рейтингу", pageOf: "Статистика игрока", scopeCurrent: "Этот вайп", scopeAll: "За всё время", notFound: "Игрок не найден или скрыл статистику.", limitedPage: "Этот игрок ограничил публичную статистику. Доступны только K/D, онлайн и рейды.", killsCol: "Убийства",
    plants: "Собрано урожая", onlineWipe: "Онлайн за вайп", onlineTotal: "Онлайн на проекте", fish: "Поймано рыбы", hall: "Лидеры вайпов", hallSub: "Тройка лучших по убийствам за каждый вайп", deathsNote: "Смерти считаются без самоубийств.", allStats: "Вся статистика", pvpKills: "PvP убийства",
    headshots: "Хедшоты", headshotRate: "% хедшотов", accuracy: "Точность", longestKill: "Дальний выстрел", raidBlocks: "Разрушено стен", raidDoors: "Разрушено дверей",
    explosives: "Взрывчатка", npc: "Убийства NPC", animals: "Охота на животных", bradley: "Bradley APC", heli: "Вертолёт", blocks: "Построено блоков", upgrades: "Улучшения",
    wood: "Дерево", stones: "Камень", ores: "Руда", m: "м", players: "Все игроки", search: "Поиск по нику", card: "Карточка игрока", close: "Закрыть", of: "из",
    places: "Места в рейтингах", steam: "Профиль Steam", noData: "Нет данных"
  },
  en: {
    title: "Player statistics", current: "Current wipe", alltime: "All time", kills: "Kills", deaths: "Deaths", kd: "K/D",
    playtime: "Total time", afk: "AFK time", resources: "Resources", pvp: "PvP kills", player: "Player", anonymous: "Anonymous player",
    loading: "Loading statistics…", empty: "No data yet. Players appear here as soon as they play on the server.",
    error: "Statistics are not available yet. Check back later.", wipeHistory: "Wipe archive", currentPeriod: "Current period", rank: "Rank",
    hours: "h", days: "d", updated: "Refreshed every minute. You can hide yourself from the leaderboard in your account.",
    groups: { combat: "PvP", raid: "Raiding", pve: "Hunting", farm: "Farming" },
    groupHints: { combat: "Kills, K/D, headshots", raid: "Explosives, walls, doors", pve: "Animals, NPCs, bosses", farm: "Resources, crops, building" },
    totalPlayers: "Players", totalKills: "Kills", totalHours: "Hours online", top: "Top", limitedTag: "Limited", limitedHint: "This player hid detailed stats", back: "← Back to leaderboard", pageOf: "Player statistics", scopeCurrent: "This wipe", scopeAll: "All time", notFound: "Player not found or has hidden their statistics.", limitedPage: "This player limited their public statistics. Only K/D, online time and raiding are shown.", killsCol: "Kills",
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

export function formatPlaytime(seconds: number, lang: Lang) {
  const t = labels[lang];
  const total = Math.max(0, seconds);
  if (total < 3600) return Math.floor(total / 60) + (lang === "ru" ? " мин" : " min");
  const hours = total / 3600;
  return (hours < 10 ? hours.toFixed(1) : Math.floor(hours).toLocaleString(lang === "ru" ? "ru-RU" : "en-GB")) + " " + t.hours;
}

export const sum = (...values: Num[]) => values.some((v) => v != null) ? values.reduce<number>((a, v) => a + (v ?? 0), 0) : null;

export function makeMetrics(lang: Lang): Record<string, Metric> {
  const t = labels[lang];
  const locale = lang === "ru" ? "ru-RU" : "en-GB";
  const fmt = (n: Num) => n == null ? "—" : n.toLocaleString(locale);
  const pct = (n: Num) => n == null ? "—" : n.toFixed(1) + "%";
  return {
    kills: { key: "kills", title: t.kills, get: (p) => p.kills, show: (p) => fmt(p.kills) },
    kd: { key: "kd", title: t.kd, get: (p) => p.kd, show: (p) => p.kd == null ? "—" : p.kd.toFixed(2), pool: (p) => (p.kills ?? 0) >= 10 },
    deaths: { key: "deaths", title: t.deaths, get: (p) => p.deaths, show: (p) => fmt(p.deaths) },
    headshots: { key: "headshots", title: t.headshots, get: (p) => p.headshots, show: (p) => fmt(p.headshots) },
    headshotRate: { key: "headshotRate", title: t.headshotRate, get: (p) => p.headshotRate, show: (p) => pct(p.headshotRate) },
    accuracy: { key: "accuracy", title: t.accuracy, get: (p) => p.accuracy, show: (p) => pct(p.accuracy) },
    longestKill: { key: "longestKill", title: t.longestKill, get: (p) => p.longestKill, show: (p) => fmt(p.longestKill) + " " + t.m },
    raidBlocks: { key: "raidBlocks", title: t.raidBlocks, get: (p) => p.raidBlocksDestroyed, show: (p) => fmt(p.raidBlocksDestroyed) },
    raidDoors: { key: "raidDoors", title: t.raidDoors, get: (p) => p.raidDoorsDestroyed, show: (p) => fmt(p.raidDoorsDestroyed) },
    explosives: { key: "explosives", title: t.explosives, get: (p) => p.explosives ?? sum(p.c4Thrown, p.satchelsThrown, p.rocketsLaunched, p.hvRocketsLaunched), show: (p) => fmt(p.explosives ?? sum(p.c4Thrown, p.satchelsThrown, p.rocketsLaunched, p.hvRocketsLaunched)) },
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
    afk: { key: "afk", title: t.afk, get: (p) => p.afkSeconds, show: (p) => p.afkSeconds == null ? "—" : formatPlaytime(p.afkSeconds, lang) },
    plants: { key: "plants", title: t.plants, get: (p) => p.plantsHarvested, show: (p) => fmt(p.plantsHarvested) },
    fish: { key: "fish", title: t.fish, get: (p) => p.fishCaught, show: (p) => fmt(p.fishCaught) },
    pvp: { key: "pvp", title: t.pvp, get: (p) => p.pvpKills, show: (p) => fmt(p.pvpKills) }
  };
}

export const GROUP_METRICS: Record<Group, string[]> = {
  combat: ["kills", "pvp", "kd", "headshots", "headshotRate", "longestKill", "deaths"],
  raid: ["explosives", "raidBlocks", "raidDoors"],
  pve: ["animals", "npc", "bradley", "heli"],
  farm: ["resources", "wood", "stones", "ores", "plants", "fish", "blocks", "upgrades"]
};

export default function PlayerLeaderboard({ lang }: Props) {
  const t = labels[lang];
  const locale = lang === "ru" ? "ru-RU" : "en-GB";
  const [period, setPeriod] = useState("current");
  const scope: Scope = period === "alltime" ? "alltime" : "current";
  const wipeId = period !== "current" && period !== "alltime" ? period : "";
  const [query, setQuery] = useState("");
  const [tableSort, setTableSort] = useState<string>("kills");
  const [players, setPlayers] = useState<Player[]>([]);
  const [wipes, setWipes] = useState<Wipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [failInfo, setFailInfo] = useState("");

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

  const selectedWipe = useMemo(() => wipes.find((wipe) => wipe.wipeId === wipeId), [wipes, wipeId]);
  const periodLabel = (wipe: Wipe) => [wipe.kind === "global" ? (lang === "ru" ? "Глобальный вайп" : "Global wipe") : wipe.kind === "map" ? (lang === "ru" ? "Карта" : "Map") : wipe.label, wipe.startedAt ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(wipe.startedAt)) : ""].filter(Boolean).join(" · ");
  const nameOf = (p: Player) => p.displayName === "__anonymous__" ? t.anonymous : p.displayName;
  const fmt = (n: Num) => n == null ? "—" : n.toLocaleString(locale);

  const metrics = useMemo(() => makeMetrics(lang), [lang]);



  const prefix = lang === "en" ? "/en" : "";
  const pageHref = (p: Player) => p.key && !p.limited ? prefix + "/leaderboards/player/" + p.key : undefined;
  const go = (p: Player) => { const href = pageHref(p); if (href) window.location.assign(href); };
  const podium = useMemo(() => [...players].filter((p) => p.kills != null).sort((a, b) => (b.kills ?? -1) - (a.kills ?? -1)).slice(0, 3), [players]);
  const sortMetric = metrics[tableSort] || metrics.kills;
  const sorted = useMemo(() => [...players].sort((a, b) => (sortMetric.get(b) ?? -1) - (sortMetric.get(a) ?? -1)), [players, sortMetric]);
  const filtered = useMemo(() => { const q = query.trim().toLowerCase(); return q ? sorted.filter((p) => nameOf(p).toLowerCase().includes(q)) : sorted; }, [sorted, query]);
  const totals = useMemo(() => ({
    players: players.length,
    kills: players.reduce((a, p) => a + (p.kills ?? 0), 0),
    hours: Math.round(players.reduce((a, p) => a + (p.playtimeSeconds ?? 0), 0) / 3600),
  }), [players]);

  const Name = ({ p }: { p: Player }) => p.limited
    ? <span className="lb-name-btn is-locked" title={t.limitedHint}>{nameOf(p)}<em className="lb-lock">{t.limitedTag}</em></span>
    : <a className="lb-name-btn" href={pageHref(p)}>{nameOf(p)}</a>;
  const sortTh = (key: string, label: string) => <th><button type="button" className={"lb-th" + (tableSort === key ? " is-active" : "")} onClick={() => setTableSort(key)}>{label}{tableSort === key ? " ↓" : ""}</button></th>;

  return <section className="player-stats lb lb-redesign" aria-label={t.title}>
    <header className="lb-hero"><div className="lb-hero-copy"><span className="lb-kicker">{lang === "ru" ? "RUSTY.LUB · EU MEDIUM" : "RUSTY.LUB · EU MEDIUM"}</span><h1>{t.title}</h1><p>{lang === "ru" ? "Результаты игроков, достижения и история каждого вайпа в одном месте." : "Player results, achievements and every wipe in one place."}</p></div><div className="lb-hero-side"><span className="lb-live"><i />{lang === "ru" ? "Обновление каждую минуту" : "Updates every minute"}</span><div className="stats-archive">
        <label htmlFor="stats-wipe">{lang === "ru" ? "Выбрать вайп" : "Select wipe"}</label>
        <select id="stats-wipe" value={period} onChange={(event) => setPeriod(event.target.value)}>
          <option value="current">{t.current}</option>
          {wipes.map((wipe) => <option key={wipe.wipeId} value={wipe.wipeId}>{periodLabel(wipe)}</option>)}
          <option value="alltime">{t.alltime}</option>
        </select>
        {selectedWipe?.startedAt && <span>{new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(selectedWipe.startedAt))}</span>}
      </div></div></header>
    {loading && players.length === 0 ? <div role="status" aria-live="polite" aria-busy="true"><span className="sr-only">{t.loading}</span><div className="sk-grid"><i className="sk sk-card" /><i className="sk sk-card" /><i className="sk sk-card" /></div><i className="sk sk-row" /><i className="sk sk-row" /><i className="sk sk-row" /><i className="sk sk-row" /></div>
      : failed ? <div className="ui-empty" role="alert"><strong>{t.error}</strong>{failInfo && <small>{failInfo}</small>}</div>
      : players.length === 0 ? <div className="ui-empty"><strong>{t.empty}</strong><a className="btn" href={"steam://connect/" + SITE_CONFIG.server.address}>{lang === "ru" ? "Играть на сервере" : "Play on the server"}</a></div>
      : <>
        <div className="lb-summary lb-summary-redesign">
          <div><b>{totals.players.toLocaleString(locale)}</b><span>{t.totalPlayers}</span></div>
          <div><b>{totals.kills.toLocaleString(locale)}</b><span>{t.kills}</span></div>
          <div><b>{totals.hours.toLocaleString(locale)}</b><span>{t.totalHours}</span></div>
        </div>
        {podium.length > 0 && <div className="lb-podium">{podium.map((p) => { const place = podium.indexOf(p) + 1; return <div key={p.key + "p"} className={"lb-pod lb-pod-" + place} onClick={() => go(p)} role={pageHref(p) ? "link" : undefined}>
          <span className="lb-top">{t.top} {place}</span>
          <strong className="lb-pod-name"><Name p={p} /></strong>
          <dl className="lb-pod-stats">
            <div><dt>{t.deaths}</dt><dd>{fmt(p.deaths)}</dd></div>
            <div><dt>{t.kills}</dt><dd>{fmt(p.kills)}</dd></div>
            <div><dt>{t.kd}</dt><dd>{p.kd == null ? "—" : p.kd.toFixed(2)}</dd></div>
          </dl>
        </div>; })}</div>}
        <div className="lb-all-head lb-directory-head"><div><strong>{lang === "ru" ? "Рейтинг игроков" : "Player rankings"}</strong><span>{filtered.length.toLocaleString(locale)} {lang === "ru" ? "игроков" : "players"}</span></div><label className="lb-search-wrap"><span aria-hidden="true">⌕</span><input type="search" className="lb-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.search} aria-label={t.search} /></label></div>
        <div className="stats-table-wrap lb-table-wrap"><table className="stats-table lb-table">
          <thead><tr><th>{t.rank}</th><th>{t.player}</th>{sortTh("kills", t.kills)}{sortTh("deaths", t.deaths)}{sortTh("kd", t.kd)}{sortTh("playtime", t.playtime)}{sortTh("afk", t.afk)}{sortTh("explosives", t.explosives)}</tr></thead>
          <tbody>{filtered.map((p) => <tr key={p.key} className={"lb-row" + (p.limited ? " is-limited" : "")} onClick={() => go(p)}>
            <td className="stats-rank">{sorted.indexOf(p) + 1}</td>
            <td><Name p={p} /></td>
            <td>{fmt(p.kills)}</td><td>{fmt(p.deaths)}</td><td>{p.kd == null ? "—" : p.kd.toFixed(2)}</td>
            <td>{metrics.playtime.show(p)}</td><td>{metrics.afk.show(p)}</td><td>{metrics.explosives.show(p)}</td>
          </tr>)}</tbody>
        </table></div></>}
    <p className="stats-footnote lb-footnote">{t.updated} {t.deathsNote}</p>
  </section>;
}
