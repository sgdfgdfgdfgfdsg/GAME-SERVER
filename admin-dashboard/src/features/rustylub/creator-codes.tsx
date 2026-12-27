import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { IconRefresh, IconPlus, IconPencil, IconPower, IconTrash } from '@tabler/icons-react'
import { apiFetch, ApiError } from '@/lib/api'
import { useAdminAutoRefresh } from '@/hooks/use-admin-auto-refresh'

type AuthorType = 'admin' | 'creator'
type CreatorCode = {
  id: string
  code: string
  authorName: string
  authorType: AuthorType
  active: boolean
  createdAt: string | null
  updatedAt: string | null
  usedCount: number
}
type Activation = {
  id: string
  creatorCodeId: string
  code: string
  authorName: string
  authorType: AuthorType
  steamId64: string
  playerName: string
  activatedAt: string
  telegramStatus: 'pending' | 'sending' | 'sent'
  telegramAttempts: number
  telegramLastError: string | null
  telegramSentAt: string | null
  firstSeenAt: string | null
  lastSeenAt: string | null
  activePlaytimeSeconds: number
}

const date = (value: string | null) => value ? new Date(value).toLocaleString('ru-RU') : '—'
const playtime = (seconds: number) => {
  const totalMinutes = Math.floor(Math.max(0, Number(seconds) || 0) / 60)
  const months = Math.floor(totalMinutes / 43_200)
  const days = Math.floor((totalMinutes % 43_200) / 1_440)
  const hours = Math.floor((totalMinutes % 1_440) / 60)
  const minutes = totalMinutes % 60
  const parts = [
    months ? months + ' мес.' : '',
    days ? days + ' д.' : '',
    hours ? hours + ' ч.' : '',
    minutes ? minutes + ' мин.' : '',
  ].filter(Boolean)
  return parts.join(' ') || '0 мин.'
}
const authorTypeLabel = (value: AuthorType) => value === 'admin' ? 'Администратор' : 'Контент-креатор'
const telegramStatusLabel = (value: Activation['telegramStatus']) =>
  value === 'sent' ? 'Отправлено' : value === 'sending' ? 'Отправляется' : 'Ожидает отправки'
const errorLabel = (error: unknown) => {
  const message = error instanceof ApiError ? error.message : error instanceof Error ? error.message : ''
  const labels: Record<string, string> = {
    creator_code_exists: 'Такой код уже существует.',
    creator_code_input_invalid: 'Проверьте код, имя автора и тип автора.',
    creator_code_not_found: 'Код автора не найден.',
    creator_code_id_invalid: 'Некорректный идентификатор кода.',
    creator_codes_unavailable: 'Сервис кодов авторов временно недоступен.',
    unauthorized: 'Необходимо войти в панель.',
    forbidden: 'Недостаточно прав для управления кодами авторов.',
  }
  return labels[message] || 'Не удалось выполнить операцию. Попробуйте ещё раз.'
}

export function CreatorCodesPage() {
  const [codes, setCodes] = useState<CreatorCode[]>([])
  const [activations, setActivations] = useState<Activation[]>([])
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<'' | AuthorType>('')
  const [codeFilter, setCodeFilter] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ code: '', authorName: '', authorType: 'creator' as AuthorType, active: true })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      const params = new URLSearchParams()
      if (search.trim()) params.set('search', search.trim())
      if (typeFilter) params.set('type', typeFilter)
      if (codeFilter) params.set('codeId', codeFilter)
      const query = params.toString()
      const result = await apiFetch<{ codes: CreatorCode[]; activations: Activation[] }>(
        '/cms/creator-codes' + (query ? '?' + query : ''),
      )
      setCodes(result.codes || [])
      setActivations(result.activations || [])
    } catch (reason) {
      setError(errorLabel(reason))
    }
  }, [search, typeFilter, codeFilter])

  useEffect(() => { void load() }, [load])
  useAdminAutoRefresh(load, true, 600_000)

  function resetForm() {
    setEditingId(null)
    setForm({ code: '', authorName: '', authorType: 'creator', active: true })
  }

  function edit(row: CreatorCode) {
    setEditingId(row.id)
    setForm({ code: row.code, authorName: row.authorName, authorType: row.authorType, active: row.active })
    setError('')
    setSuccess('')
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      if (editingId) {
        await apiFetch('/cms/creator-codes/' + encodeURIComponent(editingId), {
          method: 'PATCH',
          body: { code: form.code, authorName: form.authorName, authorType: form.authorType, active: form.active },
        })
        setSuccess('Изменения сохранены.')
      } else {
        await apiFetch('/cms/creator-codes', {
          method: 'POST',
          body: { code: form.code, authorName: form.authorName, authorType: form.authorType },
        })
        setSuccess('Код автора создан.')
      }
      resetForm()
      await load()
    } catch (reason) {
      setError(errorLabel(reason))
    } finally {
      setBusy(false)
    }
  }

  async function toggle(row: CreatorCode) {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await apiFetch('/cms/creator-codes/' + encodeURIComponent(row.id), {
        method: 'PATCH',
        body: { active: !row.active },
      })
      setSuccess(row.active ? 'Код отключён. Новые активации запрещены.' : 'Код снова активен.')
      await load()
    } catch (reason) {
      setError(errorLabel(reason))
    } finally {
      setBusy(false)
    }
  }

  async function remove(row: CreatorCode) {
    const message = row.usedCount > 0
      ? 'Удалить код ' + row.code + '? История активаций сохранится.'
      : 'Удалить код ' + row.code + '?'
    if (!window.confirm(message)) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await apiFetch('/cms/creator-codes/' + encodeURIComponent(row.id), { method: 'DELETE' })
      if (editingId === row.id) resetForm()
      if (codeFilter === row.id) setCodeFilter('')
      setSuccess('Код удалён. История активаций сохранена.')
      await load()
    } catch (reason) {
      setError(errorLabel(reason))
    } finally {
      setBusy(false)
    }
  }

  const totalUses = codes.reduce((sum, row) => sum + row.usedCount, 0)
  const activeCount = codes.filter((row) => row.active).length

  return (
    <div className="rl-operations-module">
      <div className="page-header mb-3">
        <div className="row align-items-center">
          <div className="col">
            <div className="page-pretitle">Игровой сервер</div>
            <h2 className="page-title">Коды авторов</h2>
            <div className="text-secondary">Учёт поддержки администраторов и контент-креаторов игроками Rusty.Lub.</div>
          </div>
          <div className="col-auto">
            <button type="button" className="btn btn-outline-secondary" onClick={() => void load()} disabled={busy}>
              <IconRefresh size={16} /> Обновить
            </button>
          </div>
        </div>
      </div>

      {error && <div role="alert" className="alert alert-danger">{error}</div>}
      {success && <div role="status" className="alert alert-success">{success}</div>}

      <div className="row g-3">
        <div className="col-12 col-sm-4">
          <div className="card"><div className="card-body">
            <div className="subheader">Всего кодов</div>
            <div className="h1 mb-0">{codes.length}</div>
          </div></div>
        </div>
        <div className="col-12 col-sm-4">
          <div className="card"><div className="card-body">
            <div className="subheader">Активные коды</div>
            <div className="h1 mb-0">{activeCount}</div>
          </div></div>
        </div>
        <div className="col-12 col-sm-4">
          <div className="card"><div className="card-body">
            <div className="subheader">Поддержавшие игроки</div>
            <div className="h1 mb-0">{totalUses}</div>
          </div></div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">{editingId ? 'Редактирование кода' : 'Новый код автора'}</h3>
            <div className="text-secondary small">Код вводится игроком в игровом чате как команда, например /rusty. Никаких скидок или игровых преимуществ.</div>
          </div>
        </div>
        <div className="card-body">
          <form onSubmit={(event) => void save(event)} className="row g-3 align-items-end">
            <div className="col-12 col-md-3">
              <label className="form-label" htmlFor="creator-code">Код автора</label>
              <input id="creator-code" className="form-control text-uppercase" value={form.code} onChange={(event) => setForm((old) => ({ ...old, code: event.target.value.toUpperCase() }))} placeholder="RUSTY" minLength={2} maxLength={24} pattern="[A-Z0-9_]{2,24}" required />
            </div>
            <div className="col-12 col-md-4">
              <label className="form-label" htmlFor="creator-author-name">Имя автора</label>
              <input id="creator-author-name" className="form-control" value={form.authorName} onChange={(event) => setForm((old) => ({ ...old, authorName: event.target.value }))} maxLength={64} required />
            </div>
            <div className="col-12 col-md-3">
              <label className="form-label" htmlFor="creator-author-type">Тип автора</label>
              <select id="creator-author-type" className="form-select" value={form.authorType} onChange={(event) => setForm((old) => ({ ...old, authorType: event.target.value as AuthorType }))}>
                <option value="creator">Контент-креатор</option>
                <option value="admin">Администратор</option>
              </select>
            </div>
            {editingId && <div className="col-12 col-md-2">
              <label className="form-check">
                <input className="form-check-input" type="checkbox" checked={form.active} onChange={(event) => setForm((old) => ({ ...old, active: event.target.checked }))} />
                <span className="form-check-label">Активен</span>
              </label>
            </div>}
            <div className="col-12 d-flex flex-wrap gap-2">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {editingId ? <IconPencil size={16} /> : <IconPlus size={16} />}
                {busy ? 'Сохранение…' : editingId ? 'Сохранить' : 'Создать код'}
              </button>
              {editingId && <button type="button" className="btn btn-outline-secondary" disabled={busy} onClick={resetForm}>Отмена</button>}
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><h3 className="card-title">Авторы и их коды</h3></div>
        <div className="card-body border-bottom">
          <div className="row g-2">
            <div className="col-12 col-md-6">
              <input className="form-control" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Поиск по коду, автору, игроку или Steam ID" aria-label="Поиск кодов авторов" />
            </div>
            <div className="col-12 col-md-3">
              <select className="form-select" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as '' | AuthorType)} aria-label="Фильтр по типу автора">
                <option value="">Все типы авторов</option>
                <option value="admin">Администраторы</option>
                <option value="creator">Контент-креаторы</option>
              </select>
            </div>
            <div className="col-12 col-md-3">
              <select className="form-select" value={codeFilter} onChange={(event) => setCodeFilter(event.target.value)} aria-label="Фильтр по коду">
                <option value="">Все коды</option>
                {codes.map((row) => <option key={row.id} value={row.id}>/{row.code} · {row.authorName}</option>)}
              </select>
            </div>
          </div>
        </div>
        <div className="table-responsive">
          <table className="table table-vcenter card-table">
            <thead><tr><th>Код</th><th>Автор</th><th>Тип</th><th>Игроков</th><th>Статус</th><th className="text-end">Действия</th></tr></thead>
            <tbody>
              {codes.map((row) => <tr key={row.id}>
                <td className="font-monospace fw-bold">/{row.code}</td>
                <td>{row.authorName}</td>
                <td>{authorTypeLabel(row.authorType)}</td>
                <td><span className="fw-semibold">{row.usedCount}</span></td>
                <td><span className={'badge ' + (row.active ? 'bg-success-lt' : 'bg-secondary-lt')}>{row.active ? 'Активен' : 'Отключён'}</span></td>
                <td><div className="d-flex justify-content-end gap-1">
                  <button type="button" className="btn btn-sm btn-outline-secondary" title="Изменить" aria-label={'Изменить ' + row.code} disabled={busy} onClick={() => edit(row)}><IconPencil size={16} /></button>
                  <button type="button" className="btn btn-sm btn-outline-secondary" title={row.active ? 'Отключить' : 'Включить'} aria-label={row.active ? 'Отключить ' + row.code : 'Включить ' + row.code} disabled={busy} onClick={() => void toggle(row)}><IconPower size={16} /></button>
                  <button type="button" className="btn btn-sm btn-outline-danger" title="Удалить" aria-label={'Удалить ' + row.code} disabled={busy} onClick={() => void remove(row)}><IconTrash size={16} /></button>
                </div></td>
              </tr>)}
              {!codes.length && <tr><td colSpan={6} className="text-center text-secondary py-4">Коды авторов пока не созданы.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">История активаций</h3>
            <div className="text-secondary small">Один Steam ID может закрепить только одного автора. Записи не удаляются при отключении кода.</div>
          </div>
        </div>
        <div className="table-responsive">
          <table className="table table-vcenter card-table">
            <thead><tr><th>Активация</th><th>Игрок</th><th>Первый вход</th><th>Активное время</th><th>Последний вход</th><th>Steam ID</th><th>Код</th><th>Автор</th><th>Telegram</th></tr></thead>
            <tbody>
              {activations.map((row) => <tr key={row.id}>
                <td className="text-nowrap">{date(row.activatedAt)}</td>
                <td>{row.playerName}</td>
                <td className="text-nowrap">{date(row.firstSeenAt)}</td>
                <td className="text-nowrap fw-semibold">{playtime(row.activePlaytimeSeconds)}</td>
                <td className="text-nowrap">{date(row.lastSeenAt)}</td>
                <td className="font-monospace">{row.steamId64}</td>
                <td className="font-monospace">/{row.code}</td>
                <td><div>{row.authorName}</div><div className="text-secondary small">{authorTypeLabel(row.authorType)}</div></td>
                <td><span className={'badge ' + (row.telegramStatus === 'sent' ? 'bg-success-lt' : 'bg-secondary-lt')}>{telegramStatusLabel(row.telegramStatus)}</span></td>
              </tr>)}
              {!activations.length && <tr><td colSpan={9} className="text-center text-secondary py-4">Активаций пока нет.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
