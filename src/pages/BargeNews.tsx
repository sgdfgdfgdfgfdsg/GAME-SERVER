import { SITE_CONFIG } from "../config/site";

const IMG = "/images/news/barge-spawn.webp";
const T = {
  ru: {
    path: "/news/barge-spawn", back: "← Все новости", tag: "RUSTY.LUB · ИЗМЕНЕНИЯ ИГРОВОГО ПРОЦЕССА", date: "21 декабря 2026",
    title: "СПАВН БАРЖ ДОБАВЛЕН НА НАШ СЕРВЕР", lead: "На Rusty.Lub EU Medium добавлен спавн барж.", more: "Читать подробнее →", alt: "Буксир Rust в порту",
    h: ["Где появляются", "Лимит и интервал", "Как это работает"],
    p: [
      "Баржи появляются в портах Small Harbor и Large Harbor.",
      "На всей карте одновременно может находиться не более 6 барж. Новые баржи появляются с интервалом от 1,5 до 2 часов.",
      "Если баржа уничтожена, система запускает ожидание, после которого может появиться новая, если общий лимит не достигнут. Лимит учитывается для всей карты, а не отдельно для каждого порта.",
    ],
    cta: "Играть на сервере", giveaways: "Перейти к розыгрышам", prefix: "",
  },
  en: {
    path: "/en/news/barge-spawn", back: "← All news", tag: "RUSTY.LUB · GAMEPLAY UPDATE", date: "21 December 2026",
    title: "BARGE SPAWNS ADDED TO OUR SERVER", lead: "Barge spawning has been added to Rusty.Lub EU Medium.", more: "Read more →", alt: "Rust tugboat in a harbor",
    h: ["Where they spawn", "Limit and interval", "How it works"],
    p: [
      "Barges spawn at Small Harbor and Large Harbor.",
      "No more than 6 barges can be active across the entire map at the same time. New barges spawn at intervals of 1.5 to 2 hours.",
      "If a barge is destroyed, the system starts a cooldown before another one can appear, provided the map-wide limit has not been reached. The limit applies to the whole map, not separately to each harbor.",
    ],
    cta: "Play on the server", giveaways: "Go to giveaways", prefix: "/en",
  },
} as const;
const bg = (a: number) => ({
  backgroundImage: `linear-gradient(90deg, rgba(8, 12, 16, .92) 0%, rgba(8, 12, 16, .68) 58%, rgba(8, 12, 16, ${a}) 100%), url(${IMG})`,
  backgroundSize: "cover", backgroundPosition: "center 48%",
});

export function BargeNewsCard({ lang }: { lang: "ru" | "en" }) {
  const t = T[lang];
  return <a className="server-card news-card" href={t.path} style={{ display: "block", marginTop: 24, padding: 0, overflow: "hidden", textDecoration: "none" }}>
    <div role="img" aria-label={t.alt} style={{ minHeight: 290, display: "flex", alignItems: "flex-end", padding: "clamp(24px, 5vw, 48px)", ...bg(0.18) }}>
      <div style={{ maxWidth: 760, color: "#fff" }}>
        <p className="eyebrow" style={{ margin: "0 0 16px", color: "#ff5b5b" }}>{t.tag} · {t.date}</p>
        <h2 style={{ fontSize: "clamp(30px, 5vw, 52px)", lineHeight: 1.02, margin: "0 0 14px", textTransform: "uppercase" }}>{t.title}</h2>
        <p style={{ fontSize: "clamp(16px, 2vw, 20px)", lineHeight: 1.5, margin: "0 0 14px", color: "rgba(255,255,255,.9)" }}>{t.lead}</p>
        <span style={{ color: "#f05a3e", fontWeight: 700 }}>{t.more}</span>
      </div>
    </div>
  </a>;
}

export function BargeNewsArticle({ lang }: { lang: "ru" | "en" }) {
  const t = T[lang];
  return <section className="content-section page-section page-news news-article">
    <p style={{ margin: "0 0 18px" }}><a className="text-link" href={t.prefix + "/news"}>{t.back}</a></p>
    <div role="img" aria-label={t.alt} style={{ minHeight: "clamp(240px, 34vw, 380px)", display: "flex", alignItems: "flex-end", padding: "clamp(24px, 5vw, 48px)", borderRadius: 18, border: "1px solid var(--gh-line, #2b2622)", ...bg(0.3) }}>
      <div style={{ maxWidth: 820, color: "#fff" }}>
        <p className="eyebrow" style={{ margin: "0 0 14px", color: "#ff5b5b" }}>{t.tag} · {t.date}</p>
        <h1 style={{ fontSize: "clamp(32px, 5.5vw, 60px)", lineHeight: 1, margin: 0, textTransform: "uppercase" }}>{t.title}</h1>
      </div>
    </div>
    <article style={{ maxWidth: 820, margin: "28px auto 0" }}>
      <p style={{ fontSize: "clamp(18px, 2vw, 22px)", lineHeight: 1.5 }}>{t.lead}</p>
      {t.h.map((h, i) => <div key={h} style={{ marginTop: 26 }}><h2 style={{ fontSize: "clamp(22px, 3vw, 30px)", margin: "0 0 10px" }}>{h}</h2><p style={{ lineHeight: 1.65, margin: 0 }}>{t.p[i]}</p></div>)}
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 34 }}>
        <a className="btn" href={"steam://connect/" + SITE_CONFIG.server.address}>{t.cta}</a>
        <a className="text-link" href={t.prefix + "/news/giveaways"} style={{ alignSelf: "center" }}>{t.giveaways}</a>
      </div>
    </article>
  </section>;
}
