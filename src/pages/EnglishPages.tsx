import { lazy, Suspense, type ReactNode } from "react";
import { Cookies, Privacy, Terms } from "../components/Legal";
import { SITE_CONFIG, VIP_PRICE_RUB, VIP_SALE_PRICE_RUB, VIP_SALE_END_AT } from "../config/site";
import { usePublicSiteConfig } from "../lib/publicSiteConfig";
import HomeHub, { ServerCard } from "../components/HomeHub";
import { NextWipe, configuredServer, ServerShowcase, ServerOverview, WipeCountdown, UpcomingWipes, WipeDays } from "../components/Server";

import PlayerLeaderboard from "../components/PlayerLeaderboard";
import DiscordBoostCheckout from "../components/DiscordBoostCheckout";
const AccountPanel = lazy(() => import("../AccountPanel"));
const CommunityAccounts = lazy(() => import("../components/CommunityAccounts"));

const title = (heading: ReactNode, subtitle?: string) => (
  <div className="section-heading page-heading"><div><h1>{heading}</h1>{subtitle && <p className="page-lead">{subtitle}</p>}</div></div>
);
const discord = <a className="text-link" href="https://discord.gg/rustylub" target="_blank" rel="noreferrer">Open Discord</a>;
export function NewsPageEn() {
 return <section className="content-section page-section page-news">
  {title("News & announcements","Important updates, server changes and Rusty.Lub community events.")}
  <details className="server-card" style={{ marginTop: 24, padding: 0, overflow: "hidden" }}>
   <summary style={{ display: "block", cursor: "pointer", listStyle: "none" }}>
    <div aria-label="Rust tugboat in a harbor" style={{
     minHeight: 290, display: "flex", alignItems: "flex-end", padding: "clamp(24px, 5vw, 48px)",
     backgroundImage: "linear-gradient(90deg, rgba(8, 12, 16, .92) 0%, rgba(8, 12, 16, .68) 58%, rgba(8, 12, 16, .18) 100%), url(https://files.facepunch.com/s/9009734f8f73.jpg)",
     backgroundSize: "cover", backgroundPosition: "center 48%",
    }}>
     <div style={{ maxWidth: 760, color: "#fff" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 20 }}>
       <img src="/brand/rustylub-logo.jpeg" alt="Rusty.Lub" width="72" height="54" style={{ width: 72, height: 54, objectFit: "contain", borderRadius: 8 }} />
       <p className="eyebrow" style={{ margin: 0, color: "#ff5b5b" }}>RUSTY.LUB · GAMEPLAY UPDATE</p>
      </div>
      <h2 style={{ fontSize: "clamp(30px, 5vw, 52px)", lineHeight: 1.02, margin: "0 0 14px", textTransform: "uppercase" }}>BARGE SPAWNS ADDED TO OUR SERVER</h2>
      <p style={{ fontSize: "clamp(16px, 2vw, 20px)", lineHeight: 1.5, margin: 0, color: "rgba(255,255,255,.9)" }}>Barge spawning has been added to Rusty.Lub EU Medium. Open for details.</p>
     </div>
    </div>
   </summary>
   <div style={{ padding: "24px clamp(20px, 4vw, 36px)" }}>
    <p>Barges spawn at Small Harbor and Large Harbor. No more than 6 barges can be active across the entire map at the same time.</p>
    <p>New barges spawn at intervals of 1.5 to 2 hours. If a barge is destroyed, the system starts a cooldown before another one can appear, provided the map-wide limit has not been reached.</p>
    <p style={{ marginBottom: 14 }}>The limit applies to the whole map, not separately to each harbor.</p>
    <a className="text-link" href="/en/news/giveaways" style={{ fontSize: 13 }}>Go to the giveaway</a>
   </div>
  </details>
  <article className="server-card" style={{ marginTop: 18 }}>
   <p className="eyebrow">RUSTY.LUB · COMMUNITY</p>
   <h2>Giveaways</h2>
   <p>Entry requirements, prizes and giveaway results are collected in a dedicated section.</p>
   <a className="text-link" href="/en/news/giveaways">View giveaways</a>
  </article>
 </section>;
}
export function HomePageEn() {
 return <HomeHub lang="en" />;
}
export function ServersPageEn() {
 const config = usePublicSiteConfig();
 return <section className="content-section page-section page-servers">
  {title("Servers","One European server. Press Play to connect through Steam.")}
  <div className="gh gh-page">{SITE_CONFIG.servers.map((server) => <ServerCard key={server.id} server={configuredServer(server, config)} lang="en" />)}</div>
  <ServerOverview server={SITE_CONFIG.server} lang="en" />

 </section>;
}
export function CommunityPageEn() {
 return <section className="content-section page-section page-community">
  {title("Official platforms","Official Rusty.Lub channels, contacts and tools in one place.")}
  <div className="page-columns">
   <article className="server-card"><h2>Communities</h2>
    <p>Telegram — news, announcements and important updates.</p><a className="text-link" href="https://t.me/rustylub" target="_blank" rel="noreferrer">Open Telegram</a>
    <p>Discord — player community, news and support.</p><a className="text-link" href="https://discord.gg/rustylub" target="_blank" rel="noreferrer">Open Discord</a>
   </article>
   <article className="server-card"><h2>Website and tools</h2>
    <p>Rusty.Lub information website.</p><a className="text-link" href="https://rusty-lub.online" target="_blank" rel="noreferrer">rusty-lub.online</a>
    <p>Raid calculator and game tools.</p><a className="text-link" href="https://rusty-lub.online/#raid">Raid calculator</a>
   </article>
   <article className="server-card"><h2>Contacts</h2>
    <p>Direct Discord contact: <strong>@s1mreyip</strong></p>
    <p>Official Discord bot: <strong>Rusty.Lub#7033</strong></p>
    <p>Email: <a className="text-link" href="mailto:contact.rustylub@gmail.com">contact.rustylub@gmail.com</a></p>
   </article>
    <article className="server-card">
     <p className="eyebrow">ADDITIONAL PLATFORM</p>
     <h2>Steam top-up</h2>
     <p>Top up your Steam wallet through this Telegram shop. The bot also offers Telegram Stars, Premium and other digital goods and services.</p>
     <a className="text-link" href="https://t.me/NoxoneShopbot" target="_blank" rel="noreferrer">Open Telegram shop</a>
    </article>
  </div>
 </section>;
}
export function ServerDetailsPageEn({ slug = SITE_CONFIG.server.slug }: { slug?: string }) {
 const server = SITE_CONFIG.servers.find((item) => item.slug === slug) ?? SITE_CONFIG.server;
 return <ServerShowcase server={server} lang="en" />;
}
export function WipesPageEn() {
 return <section className="content-section page-section page-wipes">
  {title("Wipe schedule","Two wipes a month on Rusty.Lub EU Medium.")}
  <div className="page-columns">
   <div className="server-card">
    <h2>Until the next wipe</h2>
    <NextWipe lang="en" />
    <WipeCountdown lang="en" />
   </div>
   <div><WipeDays lang="en" /><a className="text-link" href="https://discord.gg/rustylub" target="_blank" rel="noreferrer">Open Discord</a></div>
  </div>
   <UpcomingWipes lang="en" />
 </section>;
}
export function RulesPageEn() {
 return <section className="content-section page-section page-rules">
  {title("Server rules","Rules for Rusty.Lub EU Medium. By playing on the server, you agree to follow these requirements.")}
  <div className="faq-section">
   <details open><summary>1. No intentional bug abuse</summary>
    <p>Intentionally exploiting bugs in the game, server or its systems to gain an advantage, bypass restrictions or harm other players is prohibited.</p>
    <ul><li>Do not duplicate items, resources or entities through bugs.</li><li>Do not exploit building, hiding, movement, interaction or combat bugs for an unfair advantage.</li><li>Do not conceal a discovered vulnerability and continue exploiting it. Report serious issues to the administration.</li></ul>
   </details>
   <details><summary>2. No excessive griefing</summary>
    <p>PvP, raiding, destroying structures as part of normal gameplay, territorial conflict and competition are allowed. Actions whose sole or obvious purpose is to prevent others from playing normally, without a reasonable gameplay purpose, are prohibited.</p>
    <ul><li>Do not intentionally block access to public facilities or important areas.</li><li>Do not systematically destroy or obstruct another player's objects without a gameplay reason, solely to harass them.</li><li>Do not use game mechanics to continually disrupt a specific player's experience outside normal PvP and raiding.</li></ul>
   </details>
   <details><summary>3. No discrimination, spam or real-money trading</summary>
    <ul><li>Racism, hate speech, homophobic remarks and discrimination based on personal characteristics are prohibited.</li><li>Spam, flooding, repetitive messages, excessive caps and disruption of in-game chat are prohibited.</li><li>Threats of real-world violence, sharing another person's private information and targeted harassment are prohibited.</li><li>Trading in-game items, resources, accounts or services for real money, or advertising such trades, is prohibited.</li><li>Scamming or attempting to obtain another player's items or resources through deception is prohibited.</li></ul>
   </details>
   <details><summary>4. Do not block off Outpost or public areas</summary>
    <p>Do not fully or partially block access to Outpost, its entrances, exits, paths or vehicle access, or interfere with NPCs and normal monument use.</p>
    <p>Do not place buildings, traps, barricades or other objects that prevent players from freely using public infrastructure. The administration may remove such objects.</p>
   </details>
   <details><summary>5. No alternate accounts with EAC/Game Bans</summary>
    <p>Do not join using an alternate account if your main or linked account has an EAC or game ban, or use an alternate account to evade restrictions.</p>
    <p>Evading a Rusty.Lub ban through other accounts is prohibited. The administration may restrict linked accounts where there are sufficient grounds to believe they are being used to evade a punishment.</p>
   </details>
   <details><summary>6. No streamsniping</summary>
    <p>Do not use live streams, recordings, viewer information or third-party messages to locate a player's current position and then pursue, attack or interfere with them in-game.</p>
    <p>A public stream does not make streamsniping acceptable. An ordinary encounter with a player in the game world is not a violation.</p>
   </details>
   <details><summary>7. Electricity and server load</summary>
    <p>There are no separate limits on electrical circuits. It is prohibited to intentionally create structures or circuits that cause excessive load, major freezes or interfere with server operation.</p>
    <p>If additional technical limits become necessary to keep the server stable, the administration will announce them in the official Discord in advance.</p>
   </details>
   <details><summary>8. No excessive toxicity</summary>
    <p>Competitive communication and in-game banter are acceptable as long as they do not turn into persistent harassment.</p>
    <ul><li>Repeated personal abuse, stalking and targeted provocation of the same player are prohibited.</li><li>Threats, humiliation and deliberately creating a hostile atmosphere in chat or Discord are prohibited.</li><li>Do not continue unwanted contact after being asked to stop.</li></ul>
   </details>
   <details><summary>9. No cheating, scripting or unfair software</summary>
    <p>Using, keeping for use or distributing cheats and third-party tools that provide an unfair advantage is prohibited.</p>
    <ul><li>Aimbots, wallhacks/ESP, recoil scripts, automated shooting and other tools that alter or automate gameplay are prohibited.</li><li>Macros and scripts that automate actions or compensate for recoil in a way that provides an advantage are prohibited.</li><li>Using exploits, modified clients or third-party programs to bypass game restrictions or anti-cheat is prohibited.</li></ul>
   </details>
   <details><summary>10. Administrative intervention for performance issues</summary>
    <p>The administration may intervene if buildings, objects, traps, electrical circuits or other actions create excessive load, cause serious performance drops or threaten server stability.</p>
    <ul><li>The owner may be asked to modify or reduce a structure.</li><li>Problematic objects may be disabled or removed when necessary to restore stability.</li><li>In an emergency, the administration may act without prior notice and explain the reason afterwards.</li></ul>
   </details>
   <details><summary>11. Teams, alliances and player limit</summary>
    <ul><li>A single team is limited to 12 players.</li><li>Alliances between different teams are allowed.</li><li>Do not conceal a team's actual size or bypass the team limit through alternate accounts or agreements when players are effectively operating as one team beyond the limit.</li><li>Allowed alliances do not permit players to bypass any other server rule.</li></ul>
   </details>
   <details><summary>12. Punishments and contacting the administration</summary>
    <p>Violations may result in a warning, temporary ban, permanent ban, removal of structures or items, or other measures needed to protect the server and its players.</p>
    <p>The response depends on the severity of the violation, evidence, impact and whether it is repeated. Each case is reviewed individually. Attempting to evade a punishment may result in an additional ban.</p>
    <p>If you believe a decision is incorrect, submit an appeal through the official Discord. Do not publish private information or attempt to resolve disputes through harassment or threats.</p>
   </details>
  </div>
  <p className="page-lead">The administration may clarify these rules and publish additional announcements in the official Discord. Players are responsible for keeping up with the current version.</p>
  {discord}
 </section>;
}
export function SupportPageEn() {
 const vipSaleActive = Date.now() < Date.parse(VIP_SALE_END_AT);
 return <section className="content-section page-section page-support">{title("Support","Answers to common questions and ways to contact the community.")}<div className="faq-section"><details open><summary>How do I connect to the server?</summary><p>Open the Rust console with F1 and enter <code>{"client.connect " + SITE_CONFIG.server.address}</code>. You can also connect through Steam.</p></details><details><summary>What are the rates and team size?</summary><p>Classic {SITE_CONFIG.server.rates} rates, no gameplay plugins. A single team is limited to {SITE_CONFIG.server.teamLimit} players. Clans and alliances are allowed. The server has {SITE_CONFIG.server.maxPlayers} slots.</p></details><details><summary>When does the wipe happen?</summary><p>Wipes take place twice a month: Global wipe on the first Thursday with the game update and a blueprint reset, and map wipe on the third Thursday with blueprints retained. Planned time: 22:00 Moscow time. Changes are announced on Discord.</p></details><details><summary>How can I contact the admins?</summary><p>Message us on the official Discord or email contact.rustylub@gmail.com.</p></details><details><summary>Where can I see the map?</summary><p>On the server page or the home page, with a link to the full RustMaps map.</p></details><details><summary>How do I appeal a punishment?</summary><p>Message us on Discord or by email with your SteamID64 and the approximate time.</p></details><details><summary>Can I pay for advantages?</summary><p>No items or resources are sold. The store offers a {vipSaleActive ? 14 : 10}-day VIP Queue Pass for {vipSaleActive ? 150 : 180} ₽.</p></details></div><div className="contact-details"><a href="https://discord.gg/rustylub" target="_blank" rel="noreferrer">Discord</a><a href="mailto:contact.rustylub@gmail.com">contact.rustylub@gmail.com</a></div></section>;
}
export function PrivacyPageEn() {
 return <section className="content-section page-section">
  {title("Privacy policy","What data we process and what happens to it.")}
  <Privacy lang="en" />
 </section>;
}
export function CookiesPageEn() {
 return <section className="content-section page-section">
  {title("Cookie policy","What the site stores in your browser.")}
  <Cookies lang="en" />
 </section>;
}
export function TermsPageEn() {
 return <section className="content-section page-section">
  {title("User Agreement","The site, your account, purchases and refunds.")}
  <Terms lang="en" />
 </section>;
}
export function AccountPageEn() {
 return <section className="content-section page-section">
  {title("Player profile","Your profile, statistics and game history.")}
  <div className="page-account">
   <Suspense fallback={<div className="page-panel" role="status">Loading…</div>}><AccountPanel language="en" stats /></Suspense>
   <dl className="account-features">
    <div><dt>Your Steam profile</dt><dd>Nickname, avatar, SteamID and your own display name.</dd></div>
    <div><dt>Statistics by wipe</dt><dd>Kills, deaths, playtime and resources for every wipe.</dd></div>
    <div><dt>Discord</dt><dd>Link it to your profile and unlink at any time.</dd></div>
    <div><dt>VIP pass</dt><dd>Your pass expiry date and order history.</dd></div>
   </dl>
  </div>
 </section>;
}
export function LinkPageEn() {
 return <section className="content-section page-section">
  {title("Link your accounts","Manage your Steam, Discord and Twitch connections.")}
  <Suspense fallback={<div className="page-panel" role="status">Loading…</div>}><CommunityAccounts language="en" /></Suspense>
 </section>;
}
export function LeaderboardsPageEn() {
 return <section className="content-section page-section">{title("Player leaderboard","Live game-server statistics: current wipe, previous wipe archive and all-time player records.")}<PlayerLeaderboard lang="en" /></section>;
}
export function StorePageEn() {
 const vipSaleActive = Date.now() < Date.parse(VIP_SALE_END_AT);
 const vipDurationDays = vipSaleActive ? 14 : 10;
 return <section className="content-section page-section page-store">
  {title("Store","Services for Rusty.Lub and its community.")}
  <div className="shop-grid">
   <a className="shop-card shop-vip" href="/en/store/vip">
    <div className="shop-card-top"><span className="shop-eyebrow">VIP · SERVER ACCESS</span><span className="shop-period">{vipDurationDays} days</span></div>
    <h2>VIP Queue Pass</h2>
    <p className="shop-desc">Priority in the Rusty.Lub queue when the server is full.</p>
    <ul className="shop-perks"><li>Skip the queue at peak hours</li><li>No auto-renewal, no subscription</li><li>No in-game advantages</li></ul>
    <div className="shop-buy"><div className="shop-price">{vipSaleActive && <s className="shop-price-old">{VIP_PRICE_RUB} ₽</s>}<b>{vipSaleActive ? VIP_SALE_PRICE_RUB : VIP_PRICE_RUB}<small> ₽</small></b></div><span className="btn btn-red">Buy</span></div>
   </a>
   <a className="shop-card shop-discord" href="/en/store/discord-boosts">
    <div className="shop-card-top"><span className="shop-eyebrow">DISCORD · COMMUNITY</span><span className="shop-period">1 month</span></div>
    <h2>Discord Boosts</h2>
    <p className="shop-desc">Support the Discord community with boosts and help unlock new server levels.</p>
    <ul className="shop-perks"><li>Choose from 2 boosts</li><li>Confirm the server before payment</li><li>One-step checkout</li><li>Supports the Rusty.Lub community</li></ul>
    <div className="shop-buy"><div className="shop-price"><span className="shop-from">from</span><b>2<small> boosts</small></b></div><span className="btn btn-red">Choose</span></div>
   </a>
  </div>
  <div className="shop-info"><h3>How it works</h3><div className="shop-steps"><div className="shop-step"><span>1</span><div><strong>Pick a product</strong><p>Open the card and review the terms.</p></div></div><div className="shop-step"><span>2</span><div><strong>Sign in with Steam</strong><p>Your purchase is linked to your account.</p></div></div><div className="shop-step"><span>3</span><div><strong>Pay and play</strong><p>The service activates automatically.</p></div></div></div><a className="text-link" href="/en/terms">Purchase and refund terms</a></div>
 </section>;
}
export function StoreVipPageEn() {
 const vipSaleActive = Date.now() < Date.parse(VIP_SALE_END_AT);
 const vipDurationDays = vipSaleActive ? 14 : 10;
 return <section className="content-section page-section page-store-detail">
  {title("VIP Queue Pass checkout","Priority access to the Rusty.Lub server queue.")}
  <div className="store-detail-layout">
   <a className="text-link store-back-link" href="/en/store">← Back to store</a>
   <div className="server-card store-product-card store-detail-card store-vip-product">
    <div className="store-product-heading"><div><span className="store-product-eyebrow">RUSTY.LUB · SERVER ACCESS</span><h2>VIP Queue Pass</h2></div><span className="store-product-period">{vipDurationDays} days</span></div>
    <div className="store-price-row"><span className="store-price-current">{vipSaleActive ? VIP_SALE_PRICE_RUB : VIP_PRICE_RUB}<small>₽</small></span>{vipSaleActive && <span className="store-price-old"><s>{VIP_PRICE_RUB}<small>₽</small></s><em>OFFER ENDS 31 JANUARY</em></span>}</div>
    <p className="store-product-description">Priority in the Rusty.Lub queue when the server is full. The pass is valid for {vipDurationDays} days and helps you join faster during busy hours.</p>
    <ul>
     <li>{vipDurationDays} days of access, with no auto-renewal.</li>
     <li>No in-game advantages.</li>
     <li>A free server slot is not guaranteed.</li>
    </ul>
    <p><a className="text-link" href="/en/terms">Purchase and refund terms</a></p>
    <Suspense fallback={<div className="page-panel" role="status">Loading…</div>}><AccountPanel language="en" storeMode /></Suspense>
   </div>
  </div>
 </section>;
}
export function StoreDiscordBoostsPageEn() {
 return <section className="content-section page-section">
  {title("Discord Boosts checkout","Support the Rusty.Lub Discord community.")}
  <div className="store-detail-layout">
   <a className="text-link store-back-link" href="/en/store">← Back to store</a>
   <DiscordBoostCheckout language="en" />
  </div>
 </section>;
}

export function NotFoundPageEn() {
 return <section className="content-section page-section">{title("Page not found","This address does not exist on the Rusty.Lub website.")}<a className="btn btn-red" href="/en">Back to home</a></section>;
}
