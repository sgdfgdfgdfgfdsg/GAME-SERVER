import { useEffect, useState } from "react";
import { SITE_CONFIG, getUpcomingWipes } from "../config/site";
import { usePublicSiteConfig } from "../lib/publicSiteConfig";
import { useSiteContent } from "../lib/siteContent";
import { API_BASE } from "./PlayerLeaderboard";
import { WipeCountdown, configuredServer, configuredWipe, type Lang } from "./Server";

type Live = { players: number; maxPlayers: number; online: boolean } | null;

// Player count from BattleMetrics' public API; stays null (and the UI shows a dash) if it can't be reached.
function useLive(id: string): Live {
  const [data, setData] = useState<Live>(null);
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch("https://api.battlemetrics.com/servers/" + id);
        if (!response.ok) throw new Error("unavailable");
        const info = (await response.json())?.data?.attributes;
        if (typeof info?.players !== "number" || typeof info.maxPlayers !== "number") throw new Error("unexpected data");
        if (active) setData({ players: info.players, maxPlayers: info.maxPlayers, online: info.status === "online" });
      } catch { if (active) setData(null); }
    };
    void load();
    const timer = window.setInterval(() => void load(), 120_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [id]);
  return data;
}

// Number of players in the public leaderboard (null while loading or if the API is unreachable).
function useRatedPlayers(): number | null {
  const [total, setTotal] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    fetch(API_BASE + "/public/player-stats?scope=alltime&limit=1")
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (active && typeof d?.total === "number") setTotal(d.total); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);
  return total;
}

function useCopy(text: string) {
  const [state, setState] = useState<"" | "ok" | "fail">("");
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setState("ok"); } catch { setState("fail"); }
    window.setTimeout(() => setState(""), 2500);
  };
  return [state, copy] as const;
}


export function ServerCard({ server, lang }: { server: ReturnType<typeof configuredServer>; lang: Lang }) {
  const en = lang === "en";
  const prefix = en ? "/en" : "";
  const config = usePublicSiteConfig();
  const live = useLive(server.battlemetricsId);
  const wipe = configuredWipe(config, lang);
  const command = "client.connect " + server.address;
  const [copied, copy] = useCopy(command);
  const free = live?.online ? Math.max(0, live.maxPlayers - live.players) : null;
  const pct = live?.online && live.maxPlayers ? Math.min(100, Math.round(live.players / live.maxPlayers * 100)) : 0;
  return (
  <article className="gh-server">
      <div className="gh-server-art" aria-hidden="true" />
      <div className="gh-server-body">
        <div className="gh-server-top">
          <span className="gh-tag">{server.rates}</span>
          <span className={"gh-pop" + (live?.online ? " is-online" : "")}><i aria-hidden="true" />{live?.online ? live.players + "/" + live.maxPlayers : (en ? "Checking…" : "Проверяем…")}</span>
        </div>
        <h3><a href={prefix + "/servers/" + server.slug}>{server.name}</a></h3>
        <p>{en ? `${server.region}, ${server.map} map, teams up to ${server.teamLimit}. Standard rates, no gameplay plugins.` : `${server.region === "Europe" ? "Европа" : server.region}, карта ${server.map === "Procedural" ? "Procedural" : server.map}, команды до ${server.teamLimit}. Стандартные рейты, без игровых плагинов.`}</p>
        <div className="gh-bar" role="img" aria-label={en ? "Server population" : "Заполненность сервера"}><span style={{ width: pct + "%" }} /></div>
        <dl className="gh-server-facts">
          <div><dt>{en ? "Open slots" : "Свободно слотов"}</dt><dd>{free ?? "—"}</dd></div>
          <div><dt>{en ? "Next wipe" : "Следующий вайп"}</dt><dd suppressHydrationWarning>{wipe.date.replace(/\s?г\.$/, "")}</dd></div>
          <div><dt>{en ? "Countdown" : "Осталось"}</dt><dd><WipeCountdown lang={lang} /></dd></div>
        </dl>
        <div className="gh-server-actions">
          <a className="gh-btn gh-btn-primary" href={"steam://connect/" + server.address}>{en ? "Connect" : "Играть"}</a>
          <button type="button" className="gh-btn gh-btn-outline" onClick={() => void copy()}>{copied === "ok" ? (en ? "Copied" : "Скопировано") : copied === "fail" ? (en ? "Copy manually" : "Скопируйте вручную") : command}</button>
        </div>
      </div>
    </article>);
}

export default function HomeHub({ lang }: { lang: Lang }) {
  const en = lang === "en";
  const prefix = en ? "/en" : "";
  const config = usePublicSiteConfig();
  const edited = useSiteContent()?.home;
  const server = configuredServer(SITE_CONFIG.server, config);
  const live = useLive(server.battlemetricsId);
  const discord = config?.contacts?.discord || "https://discord.gg/rustylub";
  const rated = useRatedPlayers();
  const [waited, setWaited] = useState(false);
  useEffect(() => { const timer = window.setTimeout(() => setWaited(true), 5000); return () => window.clearTimeout(timer); }, []);
  const loadingMark = waited ? <b>—</b> : <i className="sk sk-text" aria-label={en ? "Loading" : "Загрузка"} />;
  const [wipes, setWipes] = useState<ReturnType<typeof getUpcomingWipes>>([]);
  useEffect(() => setWipes(getUpcomingWipes(3)), []);

  const title = (en ? edited?.titleEn : edited?.titleRu) || "Rusty.Lub";
  const tagline = (en ? edited?.taglineEn : edited?.taglineRu)
    || (en ? "Classic vanilla Rust x1. No gameplay plugins, no pay-to-win, teams of up to 12." : "Классический Rust Vanilla x1. Без игровых плагинов и доната за преимущество, команды до 12 игроков.");
  const dateFormat = new Intl.DateTimeFormat(en ? "en-GB" : "ru-RU", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" });
  const wipeLabel = (kind: string) => kind === "global" ? "Global wipe" : (en ? "Map wipe" : "Вайп карты");

  const steps = en
    ? [["Pick the server", "Open the server list and choose Rusty.Lub EU Medium."], ["Press Connect", "Steam launches Rust and joins the server for you."], ["Link your accounts", "Sign in with Steam and link Discord to get rewards and stats."]]
    : [["Выбери сервер", "Открой список серверов и выбери Rusty.Lub EU Medium."], ["Нажми «Играть»", "Steam запустит Rust и сам подключит тебя к серверу."], ["Привяжи аккаунты", "Войди через Steam и привяжи Discord, чтобы видеть статистику и награды."]];
  const faq = en
    ? [["How do I join?", "Press Play on the server card or paste the connect command into the F1 console in Rust."], ["When are the wipes?", "Global wipe on the first Thursday of the month, map wipe two weeks later. 22:00 Moscow time in winter, 21:00 in summer."], ["Are clans allowed?", "Yes. Alliances are allowed and one team holds up to 12 players."]]
    : [["Как подключиться?", "Нажми «Играть» на карточке сервера или вставь команду подключения в консоль F1 в Rust."], ["Когда вайпы?", "Global wipe — в первый четверг месяца, вайп карты — через две недели. Зимой в 22:00 МСК, летом в 21:00."], ["Можно играть кланом?", "Да. Альянсы разрешены, в одной команде — до 12 игроков."]];

  const extraNews = [...(useSiteContent()?.news || [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const stats = [
    { value: live === null ? loadingMark : <b>{live.online ? live.players + " / " + live.maxPlayers : (en ? "Offline" : "Не в сети")}</b>, label: en ? "online" : "онлайн", dot: !!live?.online },
    { value: wipes[0] ? <b suppressHydrationWarning>{dateFormat.format(wipes[0].date)}</b> : loadingMark, label: en ? "next wipe" : "следующий вайп" },
    { value: rated === null ? loadingMark : <b>{rated.toLocaleString(en ? "en-GB" : "ru-RU")}</b>, label: en ? "players rated" : "игроков в рейтинге" },
  ];

  return <div className="v2">
    <section className="v2-hero">
      <div className="v2-video" aria-hidden="true">
        <video autoPlay muted loop playsInline preload="auto" poster="/brand/hero-bg-poster.jpg">
          <source src="/brand/hero-bg.webm" type="video/webm" />
          <source src="/brand/hero-bg.mp4" type="video/mp4" />
        </video>
      </div>
      <div className="v2-hero-inner">
        <h1>{title}</h1>
        <p className="v2-tagline">{tagline}</p>
        <div className="v2-cta">
          <a className="v2-btn v2-btn-solid" href={"steam://connect/" + server.address}>{en ? "Play" : "Играть"}</a>
          <a className="v2-btn v2-btn-line" href={discord} target="_blank" rel="noreferrer">Discord</a>
        </div>
      </div>
      <ul className="v2-stats" aria-label={en ? "Live server data" : "Данные сервера"}>
        {stats.map((stat, index) => <li key={index}>
          <span className={"v2-stat-value" + (stat.dot ? " is-online" : "")}>{stat.value}</span>
          <em>{stat.label}</em>
        </li>)}
      </ul>
    </section>

    <section className="v2-section" id="servers">
      <header className="v2-head"><h2>{en ? "Server" : "Сервер"}</h2><a href={prefix + "/servers"}>{en ? "Details" : "Подробнее"}</a></header>
      <ServerCard server={server} lang={lang} />
    </section>

    <section className="v2-section" aria-labelledby="v2-wipes">
      <header className="v2-head"><h2 id="v2-wipes">{en ? "Wipes" : "Вайпы"}</h2><a href={prefix + "/wipes"}>{en ? "Schedule" : "Расписание"}</a></header>
      <ul className="v2-list">
        {(wipes.length ? wipes : [null, null, null]).map((item, index) => <li key={item ? item.date.toISOString() : index} className={index === 0 ? "is-next" : undefined}>
          <span>{item ? dateFormat.format(item.date) : "—"}</span>
          <strong>{item ? wipeLabel(item.kind) : "—"}</strong>
          {item && <em>{String(item.hour).padStart(2, "0")}:00 {en ? "MSK" : "МСК"}</em>}
        </li>)}
      </ul>
    </section>

    <section className="v2-section">
      <header className="v2-head"><h2>{en ? "Start" : "Начало"}</h2></header>
      <ol className="v2-steps">{steps.map(([head, text], index) => <li key={head}><span>{String(index + 1).padStart(2, "0")}</span><h3>{head}</h3><p>{text}</p></li>)}</ol>
    </section>

    <section className="v2-section">
      <header className="v2-head"><h2>FAQ</h2><a href={prefix + "/rules"}>{en ? "Rules" : "Правила"}</a></header>
      {faq.map(([question, answer], index) => <details key={question} open={index === 0}><summary>{question}</summary><p>{answer}</p></details>)}
    </section>

    <section className="v2-section v2-why" aria-labelledby="v2-why-title">
      <header className="v2-head"><h2 id="v2-why-title">{en ? "Why Rusty.Lub" : "Почему Rusty.Lub"}</h2></header>
      <ul className="v2-why-grid">
        <li><span>01</span><h3>{en ? "Vanilla x1" : "Vanilla x1"}</h3><p>{en ? "Classic rates, no gameplay plugins, no pay-to-win items." : "Классические рейты, без игровых плагинов и без платных предметов."}</p></li>
        <li><span>02</span><h3>{en ? "Teams up to 12" : "Команды до 12"}</h3><p>{en ? "Build a clan, raid together, and keep your base across the wipe schedule." : "Собирай команду, рейдь вместе и следи за расписанием вайпов."}</p></li>
        <li><span>03</span><h3>{en ? "Two wipes a month" : "Два вайпа в месяц"}</h3><p>{en ? "Global wipe on the first Thursday, map wipe on the third. Times are published in advance." : "Global wipe в первый четверг, вайп карты в третий. Время публикуем заранее."}</p></li>
        <li><span>04</span><h3>{en ? "Fair queue" : "Честная очередь"}</h3><p>{en ? "A VIP queue pass gives priority entry when the server is full. It gives no gameplay advantage." : "VIP-пропуск даёт приоритет входа, когда сервер заполнен. Игровых преимуществ он не даёт."}</p></li>
      </ul>
    </section>

    <section className="v2-section v2-feature" aria-labelledby="v2-feature-title">
      <a className="v2-feature-card" href={prefix + "/news/barge-spawn"}>
        <img src="/images/news/barge-spawn.webp" alt={en ? "Rust tugboat in a harbor" : "Буксир Rust в порту"} loading="lazy" decoding="async" />
        <div className="v2-feature-body">
          <span className="v2-feature-tag">{en ? "Gameplay update · 21 Dec 2026" : "Обновление игры · 21 декабря 2026"}</span>
          <h2 id="v2-feature-title">{en ? "Barge spawns added to our server" : "Спавн барж добавлен на наш сервер"}</h2>
          <p>{en ? "Barges now spawn at Small Harbor and Large Harbor: up to 6 on the map, a new one every 1.5 to 2 hours." : "Баржи появляются в Small Harbor и Large Harbor: до 6 на карте, новая каждые 1,5–2 часа."}</p>
          <span className="v2-feature-more">{en ? "Read more →" : "Читать подробнее →"}</span>
        </div>
      </a>
    </section>

    {extraNews.length > 0 && <section className="v2-section" aria-labelledby="v2-news">
      <header className="v2-head"><h2 id="v2-news">{en ? "News" : "Новости"}</h2><a href={prefix + "/news"}>{en ? "All" : "Все"}</a></header>
      <div className="v2-news">
        {extraNews.map((item) => <a key={item.id} href={prefix + "/news"}>
          <time dateTime={item.date}>{new Date(item.date + "T12:00:00Z").toLocaleDateString(en ? "en-GB" : "ru-RU", { day: "numeric", month: "long" })}</time>
          <h3>{en ? item.titleEn || item.titleRu : item.titleRu || item.titleEn}</h3>
        </a>)}
      </div>
    </section>}
  </div>;
}
