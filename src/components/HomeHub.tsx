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

  const title = (en ? edited?.titleEn : edited?.titleRu) || (en ? "Rusty.Lub" : "Rusty.Lub");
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

  const featured = en
    ? { tag: "Gameplay update", date: "21 Dec 2026", title: "Barge spawns added to our server", text: "Barge spawning is now live on Rusty.Lub EU Medium. Open the news page for all the details." }
    : { tag: "Изменения игры", date: "21 декабря 2026", title: "Спавн барж добавлен на наш сервер", text: "На Rusty.Lub EU Medium добавлен спавн барж. Подробности — на странице новостей." };
  const extraNews = [...(useSiteContent()?.news || [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);

  return <div className="gh">
    <section className="gh-hero">
      <div className="gh-hero-bg" aria-hidden="true">
        <video autoPlay muted loop playsInline preload="auto" poster="/brand/hero-bg-poster.jpg">
          <source src="/brand/hero-bg.webm" type="video/webm" />
          <source src="/brand/hero-bg.mp4" type="video/mp4" />
        </video>
      </div>
      <div className="gh-hero-inner">
        <p className="gh-kicker">{en ? "Official Rust community" : "Официальное Rust-сообщество"}</p>
        <h1>{title.includes(".") ? <>{title.slice(0, title.indexOf("."))}<span className="gh-accent">{title.slice(title.indexOf("."))}</span></> : title}</h1>
        <p className="gh-lead gh-lead-desktop">{tagline}</p>
        <details className="gh-mobile-description">
          <summary>{en ? "About the server" : "О сервере"}</summary>
          <p>{tagline}</p>
        </details>
        <div className="gh-cta">
          <a className="gh-btn gh-btn-primary" href={"steam://connect/" + server.address}>{en ? "Play now" : "Играть"}</a>
          <a className="gh-btn gh-btn-ghost" href={discord} target="_blank" rel="noreferrer">Discord</a>
        </div>
        <div className="gh-hero-extras">
        <ul className="gh-live" aria-label={en ? "Live server data" : "Данные сервера"}>
          <li><span className={"gh-live-dot" + (live?.online ? " is-online" : "")} aria-hidden="true" />{live === null ? loadingMark : <b>{live.online ? live.players + " / " + live.maxPlayers : (en ? "Offline" : "Не в сети")}</b>}<em>{en ? "online" : "онлайн"}</em></li>
          <li>{wipes[0] ? <b suppressHydrationWarning>{dateFormat.format(wipes[0].date)}</b> : loadingMark}<em>{en ? "next wipe" : "следующий вайп"}</em></li>
          <li>{rated === null ? loadingMark : <b>{rated.toLocaleString(en ? "en-GB" : "ru-RU")}</b>}<em>{en ? "players rated" : "игроков в рейтинге"}</em></li>
        </ul>
        <a className="gh-news-hero gh-news-mini" href={prefix + "/news/barge-spawn"}>
          <span className="gh-news-badge">{en ? "New" : "Новое"}</span>
          <div className="gh-news-body">
            <p className="gh-news-meta">{featured.tag} · <time>{featured.date}</time></p>
            <h3>{featured.title}</h3>
            <p>{featured.text}</p>
            <span className="gh-news-more">{en ? "Read more →" : "Подробнее →"}</span>
          </div>
        </a>
        </div>
      </div>
    </section>
    <div className="gh-hero-after">
        <ul className="gh-live" aria-label={en ? "Live server data" : "Данные сервера"}>
          <li><span className={"gh-live-dot" + (live?.online ? " is-online" : "")} aria-hidden="true" />{live === null ? loadingMark : <b>{live.online ? live.players + " / " + live.maxPlayers : (en ? "Offline" : "Не в сети")}</b>}<em>{en ? "online" : "онлайн"}</em></li>
          <li>{wipes[0] ? <b suppressHydrationWarning>{dateFormat.format(wipes[0].date)}</b> : loadingMark}<em>{en ? "next wipe" : "следующий вайп"}</em></li>
          <li>{rated === null ? loadingMark : <b>{rated.toLocaleString(en ? "en-GB" : "ru-RU")}</b>}<em>{en ? "players rated" : "игроков в рейтинге"}</em></li>
        </ul>
        <a className="gh-news-hero gh-news-mini" href={prefix + "/news/barge-spawn"}>
          <span className="gh-news-badge">{en ? "New" : "Новое"}</span>
          <div className="gh-news-body">
            <p className="gh-news-meta">{featured.tag} · <time>{featured.date}</time></p>
            <h3>{featured.title}</h3>
            <p>{featured.text}</p>
            <span className="gh-news-more">{en ? "Read more →" : "Подробнее →"}</span>
          </div>
        </a>
    </div>

    {extraNews.length > 0 && <section className="gh-section gh-news" aria-labelledby="gh-news-title">
      <div className="gh-head"><h2 id="gh-news-title">{en ? "More news" : "Ещё новости"}</h2><a href={prefix + "/news"}>{en ? "All news →" : "Все новости →"}</a></div>
      <div className="gh-news-list">
        {extraNews.map((item) => <a key={item.id} href={prefix + "/news"}>
          <time dateTime={item.date}>{new Date(item.date + "T12:00:00Z").toLocaleDateString(en ? "en-GB" : "ru-RU", { day: "numeric", month: "long" })}</time>
          <h3>{en ? item.titleEn || item.titleRu : item.titleRu || item.titleEn}</h3>
          <p>{en ? item.bodyEn || item.bodyRu : item.bodyRu || item.bodyEn}</p>
        </a>)}
      </div>
    </section>}

    <section className="gh-section gh-wipes" aria-labelledby="gh-wipes-title">
      <div className="gh-head"><h2 id="gh-wipes-title">{en ? "Next wipes" : "Ближайшие вайпы"}</h2><a href={prefix + "/wipes"}>{en ? "Full schedule →" : "Всё расписание →"}</a></div>
      <ul className="gh-wipe-list">
        {(wipes.length ? wipes : [null, null, null]).map((item, index) => <li key={item ? item.date.toISOString() : index} className={index === 0 ? "is-next" : undefined}>
          <span>{item ? dateFormat.format(item.date) : "—"}</span>
          <strong>{item ? wipeLabel(item.kind) : "—"}</strong>
          {item && <em>{String(item.hour).padStart(2, "0")}:00 {en ? "MSK" : "МСК"}</em>}
        </li>)}
      </ul>
    </section>

    <section className="gh-section gh-facts" aria-label={en ? "Server in numbers" : "Сервер в цифрах"}>
      <ul className="gh-bento">
        <li className="is-wide"><b>x1</b><h3>{en ? "Pure vanilla" : "Чистая ваниль"}</h3><p>{en ? "Classic Rust rates with no gameplay plugins." : "Классические рейты Rust без игровых плагинов."}</p></li>
        <li><b>12</b><h3>{en ? "Team limit" : "Лимит команды"}</h3><p>{en ? "Up to twelve players per team." : "До двенадцати игроков в команде."}</p></li>
        <li><b>22:00</b><h3>{en ? "Wipe time, MSK" : "Время вайпа, МСК"}</h3><p>{en ? "Fixed schedule, announced in advance." : "Чёткое расписание, заранее на сайте."}</p></li>
        <li className="is-wide"><b>0</b><div><h3>{en ? "Pay-to-win" : "Доната за преимущество"}</h3><p>{en ? "The store supports the project and never sells power." : "Магазин поддерживает проект и не продаёт силу."}</p></div></li>
      </ul>
    </section>

    <section className="gh-section" id="servers">
      <div className="gh-head"><h2>{en ? "Servers" : "Серверы"}</h2><a href={prefix + "/servers"}>{en ? "All details →" : "Подробнее →"}</a></div>
      <ServerCard server={server} lang={lang} />
    </section>

    <section className="gh-section">
      <div className="gh-head"><h2>{en ? "New here?" : "Впервые у нас?"}</h2></div>
      <ol className="gh-steps">{steps.map(([head, text], index) => <li key={head}><span>{index + 1}</span><h3>{head}</h3><p>{text}</p></li>)}</ol>
    </section>

    <section className="gh-section gh-faq">
      <div className="gh-head"><h2>FAQ</h2><a href={prefix + "/rules"}>{en ? "Server rules →" : "Правила сервера →"}</a></div>
      {faq.map(([question, answer], index) => <details key={question} open={index === 0}><summary>{question}</summary><p>{answer}</p></details>)}
    </section>

    <section className="gh-section gh-final">
      <div className="gh-final-card">
        <p className="gh-kicker">{en ? "Ready?" : "Готов?"}</p>
        <h2>{en ? "Your next wipe starts here" : "Следующий вайп начинается здесь"}</h2>
        <div className="gh-cta">
          <a className="gh-btn gh-btn-primary" href={"steam://connect/" + server.address}>{en ? "Play now" : "Играть"}</a>
          <a className="gh-btn gh-btn-ghost" href={discord} target="_blank" rel="noreferrer">Discord</a>
        </div>
      </div>
    </section>
  </div>;
}
