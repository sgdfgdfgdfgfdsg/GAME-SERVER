import { useCallback, useEffect, useState, type FormEvent } from "react";
import { auth, onAuthStateChanged, startSteamSignIn } from "../lib/auth";
import { apiBase, authedFetch } from "../lib/api";
import "../mapvote.css";

type Option = { n: number; name: string; image: string; url: string; votes: number };
type Vote = { id: string; title: string; endsAt: string; options: Option[]; total: number };
type Ballot = { steam_id64: string; option_no: number; created_at: string };
const COLORS = ["#e34125", "#ffb23e", "#4aa3df", "#72c472", "#a77bd6", "#3fc7b4"];
const blankMap = () => ({ name: "", image: "", url: "" });

export function MapVotePage({ lang }: { lang: "ru" | "en" }) {
  const t = (ru: string, en: string) => (lang === "en" ? en : ru);
  const [vote, setVote] = useState<Vote | null>();
  const [me, setMe] = useState<{ choice: number | null; admin: boolean } | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ballots, setBallots] = useState<Ballot[] | null>(null);
  const [form, setForm] = useState({ title: "Карта следующего вайпа", endsAt: "", maps: [blankMap(), blankMap(), blankMap()] });

  const load = useCallback(async () => {
    try {
      const response = await fetch(apiBase + "/public/map-vote", { cache: "no-store" });
      if (!response.ok) throw new Error();
      setVote((await response.json()).vote);
    } catch { setError(t("Голосование временно недоступно.", "Voting is temporarily unavailable.")); }
    if (auth?.currentUser) authedFetch<{ choice: number | null; admin: boolean }>("/me/map-vote").then(setMe).catch(() => setMe(null));
    else setMe(null);
  }, [lang]);

  useEffect(() => {
    void load();
    const timer = setInterval(load, 30_000);
    const stop = auth ? onAuthStateChanged(auth, (user) => { setSignedIn(Boolean(user)); void load(); }) : undefined;
    return () => { clearInterval(timer); stop?.(); };
  }, [load]);

  const act = async (action: () => Promise<unknown>) => {
    setBusy(true); setError("");
    try { await action(); await load(); }
    catch (e) { setError(t("Не получилось: ", "Failed: ") + (e instanceof Error ? e.message : "error")); }
    finally { setBusy(false); }
  };

  const open = Boolean(vote && Date.parse(vote.endsAt) > Date.now());
  const ranked = vote ? [...vote.options].sort((a, b) => b.votes - a.votes) : [];
  const leader = vote?.total && ranked[0].votes > ranked[1].votes ? ranked[0] : null;
  const percent = (o: Option) => (vote?.total ? Math.round((o.votes / vote.total) * 100) : 0);
  let from = 0;
  const donut = vote?.total
    ? "conic-gradient(" + vote.options.map((o) => { const to = from + (o.votes / vote.total) * 100; const part = `${COLORS[o.n - 1]} ${from}% ${to}%`; from = to; return part; }).join(",") + ")"
    : "conic-gradient(var(--mv-line) 0 100%)";
  const timeLeft = () => {
    const minutes = Math.ceil((Date.parse(vote!.endsAt) - Date.now()) / 60_000);
    const d = Math.floor(minutes / 1440), h = Math.floor((minutes % 1440) / 60);
    return d ? t(`${d} д ${h} ч`, `${d}d ${h}h`) : h ? t(`${h} ч ${minutes % 60} мин`, `${h}h ${minutes % 60}m`) : t(`${minutes} мин`, `${minutes}m`);
  };

  const create = (event: FormEvent) => {
    event.preventDefault();
    void act(() => authedFetch("/me/map-vote/admin", { method: "POST", body: { title: form.title, endsAt: new Date(form.endsAt).toISOString(), maps: form.maps.filter((m) => m.image) } }));
  };

  return (
    <section className="content-section page-section mv">
      <h1>{t("Голосование за карту", "Map vote")}</h1>
      {error && <p className="mv-note mv-error" role="alert">{error}</p>}
      {vote === undefined && !error && <p className="mv-note">{t("Загружаем…", "Loading…")}</p>}
      {vote === null && <p className="mv-note">{t("Голосование ещё не открыто.", "No vote yet.")}</p>}
      {vote && <>
        <div className="mv-head">
          <h2>{vote.title}</h2>
          <span className={open ? "mv-badge open" : "mv-badge"}>{open ? t("До конца: ", "Ends in ") + timeLeft() : t("Голосование закрыто", "Vote closed")}</span>
        </div>
        {open && !signedIn && <div className="mv-note">{t("Чтобы проголосовать, войдите через Steam.", "Sign in with Steam to vote.")} <button type="button" onClick={() => void startSteamSignIn()}>{t("Войти", "Sign in")}</button></div>}
        <div className="mv-stats">
          <div className="mv-leader">
            <small>{open ? t("Лидирует · не финал", "Leading · not final") : t("Победитель", "Winner")}</small>
            {leader ? <><img src={leader.image} alt={leader.name} referrerPolicy="no-referrer" /><strong>{leader.name}</strong></> : <p>{vote.total ? t("Ничья", "Tie") : t("Голосов пока нет", "No votes yet")}</p>}
          </div>
          <div className="mv-donut" style={{ background: donut }} role="img" aria-label={t("Распределение голосов", "Vote share")}><div><b>{vote.total}</b><span>{t("проголосовали", "voters")}</span></div></div>
          <ul className="mv-legend">{ranked.map((o) => <li key={o.n}><i style={{ background: COLORS[o.n - 1] }} />{o.name}<b>{o.votes} · {percent(o)}%</b></li>)}</ul>
        </div>
        <div className="mv-grid">{vote.options.map((o) => <article key={o.n} className={me?.choice === o.n ? "mv-card mine" : "mv-card"}>
          <header><i style={{ background: COLORS[o.n - 1] }} /><strong>{o.name}</strong><span>{o.votes} · {percent(o)}%</span></header>
          <img src={o.image} alt={o.name} loading="lazy" referrerPolicy="no-referrer" />
          <div className="mv-bar"><div style={{ width: percent(o) + "%", background: COLORS[o.n - 1] }} /></div>
          <footer>
            {o.url && <a href={o.url} target="_blank" rel="noreferrer">RustMaps ↗</a>}
            {me?.choice === o.n ? <b>{t("Ваш голос ✓", "Your vote ✓")}</b> : open && <button type="button" disabled={busy || !me || me.choice !== null} onClick={() => void act(() => authedFetch("/me/map-vote", { method: "POST", body: { voteId: vote.id, option: o.n } }))}>{!signedIn ? t("Нужен вход", "Sign in first") : t("Голосовать", "Vote")}</button>}
          </footer>
        </article>)}</div>
      </>}
      {me?.admin && <div className="mv-admin">
        <h2>Управление (видно только админу)</h2>
        {vote && <div className="mv-actions">
          {open && <button type="button" disabled={busy} onClick={() => window.confirm("Закрыть голосование сейчас?") && void act(() => authedFetch("/me/map-vote/admin/close", { method: "POST", body: { voteId: vote.id } }))}>Закрыть голосование</button>}
          <button type="button" onClick={() => void act(async () => setBallots((await authedFetch<{ ballots: Ballot[] }>("/me/map-vote/admin/ballots")).ballots))}>Кто голосовал</button>
        </div>}
        {ballots && <div className="mv-table"><table><thead><tr><th>SteamID</th><th>Карта</th><th>Когда</th></tr></thead><tbody>{ballots.map((b) => <tr key={b.steam_id64}><td><a href={"https://steamcommunity.com/profiles/" + b.steam_id64} target="_blank" rel="noreferrer">{b.steam_id64}</a></td><td>{vote?.options[b.option_no - 1]?.name}</td><td>{new Date(b.created_at).toLocaleString("ru-RU")}</td></tr>)}</tbody></table></div>}
        <form onSubmit={create}>
          <h3>Новое голосование</h3>
          <input required maxLength={80} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} aria-label="Название" />
          <label>Закончится<input required type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} /></label>
          {form.maps.map((map, i) => <fieldset key={i}><legend>Карта {i + 1}</legend>{([["name", "Название (необязательно)"], ["image", "Ссылка на картинку карты (https)"], ["url", "Ссылка RustMaps (необязательно)"]] as const).map(([key, label]) => <input key={key} type={key === "name" ? "text" : "url"} required={key === "image" && i < 2} placeholder={label} aria-label={label} value={map[key]} onChange={(e) => setForm({ ...form, maps: form.maps.map((m, j) => j === i ? { ...m, [key]: e.target.value } : m) })} />)}</fieldset>)}
          <div className="mv-actions">
            {form.maps.length < 6 && <button type="button" onClick={() => setForm({ ...form, maps: [...form.maps, blankMap()] })}>+ Ещё карта</button>}
            <button type="submit" disabled={busy}>Запустить голосование</button>
          </div>
        </form>
      </div>}
    </section>
  );
}
