const connectCommand = "client.connect 202.36.95.233:26536";
const telegramPost = "https://t.me/rustylub/58";

function copyCommand(message: string) {
  void navigator.clipboard.writeText(connectCommand)
    .then(() => window.dispatchEvent(new CustomEvent("rustylub:toast", { detail: { type: "success", message } })))
    .catch(() => window.dispatchEvent(new CustomEvent("rustylub:toast", { detail: { type: "error", message } })));
}

export default function GiveawaysPage({ language = "ru" }: { language?: "ru" | "en" }) {
  const en = language === "en";
  const prizes = en ? [
    "Crystal Assault Rifle Diamond (DLC)",
    "No Mercy SAP",
    "No Mercy Sheet Metal Double Door",
    "No Mercy HMLMG",
    "No Mercy HMLMG",
    "VIP pass for 14 days",
    "VIP pass for 14 days",
    "VIP pass for 14 days",
  ] : [
    "Crystal Assault Rifle Diamond (DLC)",
    "No Mercy SAP",
    "No Mercy Sheet Metal Double Door",
    "No Mercy HMLMG",
    "No Mercy HMLMG",
    "VIP-пропуск на 14 дней",
    "VIP-пропуск на 14 дней",
    "VIP-пропуск на 14 дней",
  ];

  return <section className="giveaways-landing" aria-labelledby="giveaways-title">
    <video className="giveaways-background" autoPlay muted loop playsInline preload="auto" aria-hidden="true" poster="/brand/hero.jpg">
      <source src="/brand/giveaways-background.mp4" type="video/mp4" />
    </video>
    <div className="giveaways-video-shade" aria-hidden="true" />
    <div className="giveaways-landing-inner">
      <header className="giveaways-subsite-header">
        <a href="/" aria-label="Rusty.Lub — главная"><img src="/brand/rustylub-logo.jpeg" alt="Rusty.Lub" /></a>
        <nav aria-label={en ? "Site navigation" : "Навигация"}>
          <a href={en ? "/en" : "/"}>{en ? "HOME" : "ГЛАВНАЯ"}</a>
          <a href={en ? "/en/servers" : "/servers"}>{en ? "SERVERS" : "СЕРВЕРЫ"}</a>
          <a href={en ? "/en/news" : "/news"}>{en ? "NEWS" : "НОВОСТИ"}</a>
        </nav>
        <a className="giveaways-header-telegram" href="https://t.me/rustylub" target="_blank" rel="noreferrer">TELEGRAM ↗</a>
      </header>
      <div className="giveaways-intro">
        <span className="giveaways-eyebrow">RUSTY.LUB <i /> {en ? "COMMUNITY EVENT" : "РОЗЫГРЫШ СООБЩЕСТВА"}</span>
        <h1 id="giveaways-title">{en ? "GIVEAWAY" : "РОЗЫГРЫШ"}</h1>
        <p>{en ? "Eight prize places for Rusty.Lub players." : "Восемь призовых мест для игроков Rusty.Lub."}</p>
      </div>

      <div className="giveaways-main-grid">
        <section className="giveaways-prize-panel" aria-label={en ? "Prizes" : "Призы"}>
          <div className="giveaways-panel-heading"><span>01</span><h2>{en ? "PRIZE POOL" : "ПРИЗОВОЙ ФОНД"}</h2><small>{en ? "8 PLACES" : "8 МЕСТ"}</small></div>
          <ol className="giveaways-prize-list">
            {prizes.map((prize, index) => <li key={index}>
              <span className="giveaways-place">{String(index + 1).padStart(2, "0")}</span>
              <strong>{prize}</strong>
            </li>)}
          </ol>
        </section>

        <aside className="giveaways-details">
          <div className="giveaways-date">
            <span>{en ? "RESULTS" : "ПОДВЕДЕНИЕ ИТОГОВ"}</span>
            <strong>{en ? "JANUARY 10" : "10 ЯНВАРЯ"}</strong>
            <b>22:00 МСК</b>
          </div>
          <div className="giveaways-condition">
            <span>02 / {en ? "REQUIREMENTS" : "УСЛОВИЯ"}</span>
            <p>{en ? "At least 25 hours of actual playtime on the server. AFK time is not counted." : "Не менее 25 часов реальной игры на сервере. AFK-время не учитывается."}</p>
          </div>
          <a className="giveaways-telegram-link" href={telegramPost} target="_blank" rel="noreferrer">{en ? "Giveaway post on Telegram" : "Пост розыгрыша в Telegram"} <span>↗</span></a>
        </aside>
      </div>

      <div className="giveaways-bottom-line">
        <div><span>{en ? "SERVER" : "СЕРВЕР"}</span><strong>Rusty.Lub EU Medium</strong><small>Vanilla x1 · {en ? "Teams up to 12" : "Команды до 12"} · {en ? "Alliances allowed" : "Союзы разрешены"}</small></div>
        <div className="giveaways-connect-line"><code>{connectCommand}</code><button type="button" onClick={() => copyCommand(en ? "Connection command copied" : "Команда подключения скопирована")}>{en ? "COPY" : "КОПИРОВАТЬ"}</button></div>
        <a className="giveaways-telegram-handle" href="https://t.me/rustylub" target="_blank" rel="noreferrer">@rustylub</a>
      </div>
    </div>
  </section>;
}
