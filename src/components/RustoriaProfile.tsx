import { useState, type ReactNode } from "react";
import type { User } from "../lib/auth";
import MyStats from "./MyStats";


type Profile = {
  displayName?: string;
  steamId?: string;
  publicId?: string;
  cmsAccess?: boolean;
  avatarUrl?: string;
  discordUsername?: string;
};
type ClanProfileMember = {
  userId: string;
  role: string;
  displayName: string;
  avatarUrl?: string | null;
  steamId64?: string | null;
  publicId?: string | null;
};
type Props = {
  user?: User;
  viewerUser?: User;
  publicMode?: boolean;
  profileVisibility?: "public" | "private";
  apiBase: string;
  profile: Profile;
  language: "ru" | "en";
  onLogout?: () => void;
  onLinkDiscord?: () => void;
  onUnlinkDiscord?: () => void;
  discordLinked: boolean;
  clan?: { name: string; tag: string; role: string; logoUrl?: string | null; members?: ClanProfileMember[] } | null;
  vipActive?: boolean;
  vipPermanent?: boolean;
  vipExpiresAt?: string | null;
  ordersPanel?: ReactNode;
  settingsPanel?: ReactNode;
  activityLogPanel?: ReactNode;
  profileViewsPanel?: ReactNode;
  supportPanel?: ReactNode;
};
type Tab = "stats" | "wipes" | "clan" | "orders" | "support" | "logs" | "views" | "settings";

export default function RustoriaProfile({
  user, viewerUser, apiBase, profile, language, onLogout, onLinkDiscord, onUnlinkDiscord, discordLinked, clan, vipActive = false, vipPermanent = false, vipExpiresAt, ordersPanel, settingsPanel, activityLogPanel, profileViewsPanel, supportPanel, publicMode = false, profileVisibility = "public",
}: Props) {
  const en = language === "en";
  const t = (ru: string, english: string) => en ? english : ru;
  const [tab, setTab] = useState<Tab>("stats");
  const [copied, setCopied] = useState(false);
    const publicId = profile.publicId || "";
  const displayName = profile.displayName || user?.displayName || t("Игрок Rusty.Lub", "Rusty.Lub player");
  const avatarUrl = profile.avatarUrl || user?.photoURL || "";
  const clanMembers = clan?.members || [];

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(publicId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return <div className="rustoria-page rl-profile-page">
    <div className="rl-profile-layout">
      <header className="rl-profile-hero">
        <div className="rl-profile-hero-label"><span>{t("ЛИЧНЫЙ КАБИНЕТ","PLAYER ACCOUNT")}</span><span className="rl-profile-secure"><i />{t("АККАУНТ STEAM ПОДКЛЮЧЁН","STEAM ACCOUNT CONNECTED")}</span></div>
        <div className="rl-profile-identity">
          {avatarUrl ? <img className="rustoria-avatar" src={avatarUrl} alt="" referrerPolicy="no-referrer" /> : <div className="rustoria-avatar rustoria-avatar-fallback">{displayName.slice(0,1).toUpperCase()}</div>}
          <div className="rustoria-profile-title">
            <h1 className="rustoria-full-player-name" title={displayName}>{displayName}</h1>
            <p className="rl-profile-description">{t("Управляй игровым аккаунтом, настройками и активностью в Rusty.Lub.","Manage your game account, settings and Rusty.Lub activity.")}</p>
            <div className="rl-profile-identifiers">
              <span className="rustoria-user-id">ID Rusty.Lub: {publicId || t("выдаётся…","being issued…")}</span>
              <button type="button" onClick={copyId} disabled={!publicId} aria-label={t("Скопировать ID игрока","Copy player ID")}>▣</button>
              {copied && <span className="rustoria-copied">{t("Скопировано","Copied")}</span>}
              {profile.discordUsername && <span className="rustoria-user-id">Discord: {profile.discordUsername}</span>}
            </div>
          </div>
        </div>
        <div className="rl-profile-hero-actions">
          <span className="rustoria-private-pill"><i />{publicMode && profileVisibility === "private" ? t("ЗАКРЫТЫЙ ПРОФИЛЬ","PRIVATE PROFILE") : t("ПРОФИЛЬ АКТИВЕН","PROFILE ACTIVE")}</span>
          {!publicMode && <div className="rl-profile-account-actions">
            <button type="button" className="rustoria-discord-button" onClick={onLinkDiscord}>{discordLinked ? t("Перепривязать Discord","Reconnect Discord") : t("Привязать Discord","Link Discord")}</button>
            {discordLinked && <button type="button" onClick={onUnlinkDiscord}>{t("Отвязать","Unlink")}</button>}
            <button type="button" onClick={onLogout}>{t("Выйти","Sign out")}</button>
          </div>}
          {(!publicMode || profileVisibility === "public") && <a className="rustoria-join-discord" href="https://discord.gg/rustylub" target="_blank" rel="noopener noreferrer">{t("Сообщество Discord","Discord community")} ↗</a>}
        </div>
      </header>

      <aside className="rl-profile-rail">
        {(!publicMode || profileVisibility === "public") && <section className="rl-profile-status" aria-label={t("Статус аккаунта","Account status")}>
          <div><small>VIP QUEUE PASS</small><strong className={vipActive ? "is-active" : ""}>{vipPermanent ? t("Навсегда","Permanent") : vipActive ? t("Активен","Active") : t("Не активен","Inactive")}</strong>{vipActive && !vipPermanent && vipExpiresAt && <span>{t("До","Until")} {new Date(vipExpiresAt).toLocaleDateString(en ? "en-GB" : "ru-RU")}</span>}</div>
          <div><small>{t("КЛАН","CLAN")}</small><strong>{clan ? "[" + clan.tag + "] " + clan.name : t("Без клана","No clan")}</strong>{clan && <span>{clan.role === "owner" ? t("Владелец","Owner") : clan.role === "deputy" ? t("Заместитель","Deputy") : t("Участник","Member")}</span>}</div>
          {!publicMode && publicId && !/\/profile\/RL-\d{6,}$/.test(window.location.pathname) && <a className="rustoria-public-profile-link" href={"/profile/" + encodeURIComponent(publicId)}>{t("Публичная страница","Public profile")} ↗</a>}
        </section>}
        {(!publicMode || profileVisibility === "public") && <nav className="rustoria-tabs rl-profile-nav" aria-label={t("Разделы профиля","Profile sections")}>
          <div className="rl-nav-caption"><span>{t("РАЗДЕЛЫ КАБИНЕТА","ACCOUNT SECTIONS")}</span><small>{t("Выбери нужный раздел","Choose a section")}</small></div>
          {(publicMode ? (["stats","wipes"] as Tab[]) : (["stats","wipes","clan","orders","support","logs","views","settings"] as Tab[])).map((key) =>
            <button type="button" key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>
              <span className="rl-nav-symbol" aria-hidden="true">{key === "stats" ? "▥" : key === "wipes" ? "◷" : key === "clan" ? "♧" : key === "orders" ? "▤" : key === "support" ? "✉" : key === "logs" ? "⌁" : key === "views" ? "◉" : "⚙"}</span>
              {key === "stats" ? t("Статистика","Statistics") : key === "wipes" ? t("История вайпов","Wipe history") : key === "clan" ? t("Команда и клан","Team & clan") : key === "orders" ? t("История покупок","Purchase history") : key === "support" ? t("Центр поддержки","Support center") : key === "logs" ? t("Журнал действий","Activity log") : key === "views" ? t("Кто смотрел профиль","Profile views") : t("Настройки аккаунта","Account settings")}
              {tab === key && <i aria-hidden="true" />}
            </button>
          )}
        </nav>}
      </aside>

      <main className="rl-profile-main">
        {tab === "stats" && <section className="rustoria-content" id="profile-stats"><MyStats user={user || viewerUser} publicId={publicMode ? publicId : undefined} apiBase={apiBase} language={language} view="overview" /></section>}
        {tab === "wipes" && <section className="rustoria-content" id="profile-wipes"><MyStats user={user || viewerUser} publicId={publicMode ? publicId : undefined} apiBase={apiBase} language={language} view="wipes" /></section>}
        {tab === "clan" && <section className="rustoria-content" id="clan">
          <div className="rustoria-section-head"><div><small>{t("СОСТАВ КОМАНДЫ","TEAM ROSTER")}</small><h2>{t("Мой клан","My clan")}</h2></div></div>
          {clan ? <div className="clan-panel"><div className="clan-hero"><div className="clan-logo-wrap">{clan.logoUrl ? <img className="clan-logo" src={clan.logoUrl} alt={clan.name} /> : <div className="clan-logo clan-logo-empty">{clan.tag}</div>}</div><div className="clan-identity"><span className="clan-tag">[{clan.tag}]</span><h2>{clan.name}</h2><p>{clan.role === "owner" ? t("Владелец клана","Clan owner") : clan.role === "deputy" ? t("Заместитель","Deputy") : t("Участник","Member")}</p><small>{t("Участников","Members")}: {clanMembers.length}</small></div></div><div className="clan-section-title"><h2>{t("Состав клана","Clan members")}</h2><span>{clanMembers.length}</span></div><div className="clan-members">{clanMembers.map((member) => <article className="clan-member" key={member.userId}>{member.avatarUrl ? <img src={member.avatarUrl} alt="" referrerPolicy="no-referrer" /> : <div className="clan-member-avatar">{member.displayName.slice(0,1).toUpperCase()}</div>}<div className="clan-member-info"><strong>{member.displayName}</strong><small>{member.role === "owner" ? t("Владелец","Owner") : member.role === "deputy" ? t("Заместитель","Deputy") : t("Участник","Member")}{member.steamId64 ? " · " + member.steamId64 : ""}</small></div>{member.role === "owner" && <span className="clan-role-pill">{t("Владелец","Owner")}</span>}</article>)}</div></div> : <div className="rustoria-hidden"><div className="rustoria-lock">♧</div><h3>{t("Ты пока не состоишь в клане","You are not in a clan yet")}</h3><p>{t("Состав команды появится здесь после вступления в клан.","Your team roster will appear here after you join a clan.")}</p><a className="btn btn-primary" href={en ? "/en/clans" : "/clans"}>{t("Найти клан","Find a clan")}</a></div>}
        </section>}
        {tab === "orders" && <section className="rustoria-content">{ordersPanel}</section>}
        {tab === "support" && <section className="rustoria-content">{supportPanel}</section>}
        {tab === "logs" && <section className="rustoria-content">{activityLogPanel}</section>}
        {tab === "views" && <section className="rustoria-content">{profileViewsPanel}</section>}
        {tab === "settings" && <section className="rustoria-content">{settingsPanel}</section>}
      </main>
    </div>
  </div>;;
}
