import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiFetch } from '@/lib/api'

type Option = { n: number; name: string; votes: number };
type Vote = { id: string; title: string; endsAt: string; options: Option[]; total: number };
type Ballot = { steam_id64: string; option_no: number; created_at: string };
const blankMap = () => ({ name: "", image: "", url: "" });
const when = (value: string) => new Date(value).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
const percent = (vote: Vote, o: Option) => (vote.total ? Math.round((o.votes / vote.total) * 100) : 0);

export function MapVotePage() {
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [votes, setVotes] = useState<Vote[] | null>(null);
  const [ballots, setBallots] = useState<Ballot[]>([]);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: "Карта следующего вайпа", endsAt: "", maps: [blankMap(), blankMap(), blankMap()] });

  const load = useCallback(async () => {
    try {
      const [history, current] = await Promise.all([
        apiFetch<{ votes: Vote[]; currentId: string | null }>("/me/map-vote/admin/history"),
        apiFetch<{ ballots: Ballot[] }>("/me/map-vote/admin/ballots"),
      ]);
      setVotes(history.votes); setCurrentId(history.currentId); setBallots(current.ballots);
    } catch (cause) { setError("Не удалось загрузить голосование (" + (cause instanceof Error ? cause.message : "error") + "). Обновите страницу через минуту."); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function act(path: string, body: unknown, done: string) {
    setBusy(true); setError(""); setOk("");
    try { await apiFetch(path, { method: "POST", body }); setOk(done); await load(); }
    catch (cause) { setError("Не получилось (" + (cause instanceof Error ? cause.message : "error") + "). Проверьте названия и ссылки: только https."); }
    setBusy(false);
  }

  const header = (
    <div className="page-header mb-3">
      <div className="page-pretitle">Игровой сервер</div>
      <h2 className="page-title">Голосование за карту</h2>
    </div>
  )
  if (!votes) return <div className="rl-operations-module">{header}<div className={error ? 'alert alert-danger' : 'text-secondary'}>{error || 'Загружаем…'}</div></div>
  const current = votes.find((vote) => vote.id === currentId)
  const past = votes.filter((vote) => vote !== current)
  const open = Boolean(current && Date.parse(current.endsAt) > Date.now())

  function create(event: FormEvent) {
    event.preventDefault()
    if (open && !window.confirm('Текущее голосование ещё идёт. Заменить его новым?')) return
    void act('/me/map-vote/admin', { title: form.title, endsAt: new Date(form.endsAt).toISOString(), maps: form.maps.filter((m) => m.image) }, 'Голосование запущено.')
  }
  const setMap = (index: number, key: string, value: string) => setForm({ ...form, maps: form.maps.map((m, j) => (j === index ? { ...m, [key]: value } : m)) })

  return (
    <div className="rl-operations-module">
      {header}
      {error && <div role="alert" className="alert alert-danger">{error}</div>}
      {ok && <div role="status" className="alert alert-success">{ok}</div>}

      {current ? <div className="card mb-3">
        <div className="card-header">
          <div>
            <h3 className="card-title">{current.title}</h3>
            <div className="text-secondary small">{open ? 'Идёт до ' : 'Закрыто '}{when(current.endsAt)} · проголосовали: <b>{current.total}</b> · <a href="/maps" target="_blank" rel="noreferrer">страница голосования</a></div>
          </div>
        </div>
        <div className="table-responsive">
          <table className="table table-vcenter card-table">
            <thead><tr><th>Карта</th><th>Голосов</th><th className="w-50">Доля</th></tr></thead>
            <tbody>{[...current.options].sort((a, b) => b.votes - a.votes).map((o) => <tr key={o.n}>
              <td>{o.name}</td><td>{o.votes}</td>
              <td><div className="d-flex align-items-center gap-2"><div className="progress flex-fill"><div className="progress-bar" style={{ width: percent(current, o) + '%' }} /></div><span>{percent(current, o)}%</span></div></td>
            </tr>)}</tbody>
          </table>
        </div>
        <div className="card-footer d-flex flex-wrap gap-2">
          {open && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => window.confirm('Закрыть голосование сейчас?') && void act('/me/map-vote/admin/close', { voteId: current.id }, 'Голосование закрыто.')}>Закрыть</button>}
          <button type="button" className="btn btn-outline-secondary" disabled={busy} onClick={() => void act('/me/map-vote/admin/extend', { voteId: current.id }, 'Добавлено 24 часа.')}>{open ? 'Продлить на 24 часа' : 'Открыть снова на 24 часа'}</button>
          <button type="button" className="btn btn-outline-danger" disabled={busy} onClick={() => window.confirm('Удалить голосование? Оно пропадёт с сайта и из админки.') && void act('/me/map-vote/admin/delete', { voteId: current.id }, 'Голосование удалено.')}>Удалить</button>
        </div>
      </div> : <div className="alert alert-info">Голосований ещё не было.</div>}

      <div className="card mb-3">
        <div className="card-header"><h3 className="card-title">Новое голосование</h3></div>
        <form className="card-body row g-3" onSubmit={create}>
          <div className="col-12 col-md-8"><label className="form-label">Название<input className="form-control" required maxLength={80} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label></div>
          <div className="col-12 col-md-4"><label className="form-label">Закончится<input className="form-control" required type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} /></label></div>
          {form.maps.map((map, i) => <div className="col-12" key={i}>
            <div className="fw-bold mb-1">Карта {i + 1}</div>
            <div className="row g-2">
              <div className="col-12 col-md-2"><input className="form-control" aria-label={'Название карты ' + (i + 1)} placeholder="Название" maxLength={40} value={map.name} onChange={(e) => setMap(i, 'name', e.target.value)} /></div>
              <div className="col-12 col-md-5"><input className="form-control" type="url" aria-label={'Картинка карты ' + (i + 1)} placeholder="Ссылка на картинку карты (https)" required={i < 2} value={map.image} onChange={(e) => setMap(i, 'image', e.target.value)} /></div>
              <div className="col-12 col-md-5"><input className="form-control" type="url" aria-label={'RustMaps для карты ' + (i + 1)} placeholder="Ссылка RustMaps" value={map.url} onChange={(e) => setMap(i, 'url', e.target.value)} /></div>
            </div>
          </div>)}
          <div className="col-12 d-flex flex-wrap gap-2">
            {form.maps.length < 6 && <button type="button" className="btn btn-outline-secondary" onClick={() => setForm({ ...form, maps: [...form.maps, blankMap()] })}>+ Ещё карта</button>}
            <button type="submit" className="btn btn-primary" disabled={busy}>Запустить голосование</button>
          </div>
        </form>
      </div>

      {current && <div className="card mb-3">
        <div className="card-header"><h3 className="card-title">Кто голосовал</h3></div>
        <div className="table-responsive">
          <table className="table table-vcenter card-table">
            <thead><tr><th>SteamID64</th><th>Карта</th><th>Когда</th></tr></thead>
            <tbody>
              {ballots.map((b) => <tr key={b.steam_id64}><td><a href={'https://steamcommunity.com/profiles/' + b.steam_id64} target="_blank" rel="noreferrer">{b.steam_id64}</a></td><td>{current.options[b.option_no - 1]?.name}</td><td>{when(b.created_at)}</td></tr>)}
              {!ballots.length && <tr><td colSpan={3} className="text-center text-secondary py-4">Голосов пока нет.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>}

      {past.length > 0 && <div className="card">
        <div className="card-header"><h3 className="card-title">Прошлые голосования</h3></div>
        <div className="table-responsive">
          <table className="table table-vcenter card-table">
            <thead><tr><th>Название</th><th>Закончилось</th><th>Голосов</th><th>Победитель</th></tr></thead>
            <tbody>{past.map((vote) => {
              const top = [...vote.options].sort((a, b) => b.votes - a.votes)
              return <tr key={vote.id}><td>{vote.title}</td><td>{when(vote.endsAt)}</td><td>{vote.total}</td><td>{!vote.total ? '—' : top[0].votes > top[1].votes ? top[0].name : 'ничья'}</td></tr>
            })}</tbody>
          </table>
        </div>
      </div>}
    </div>
  )
}
