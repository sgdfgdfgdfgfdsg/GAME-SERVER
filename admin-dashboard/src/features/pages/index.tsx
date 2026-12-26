import { useCallback, useEffect, useState, useRef, type FormEvent } from 'react'
import { VisualPageBuilder, type BuilderSection } from './visual-builder'
import './visual-builder.css'
import { IconDeviceFloppy, IconHistory, IconPlus, IconRefresh, IconTrash } from '@tabler/icons-react'
import { apiFetch, apiUpload } from '@/lib/api'
import { sanitizeInputValue } from '@/lib/input-validation'
import { useSite } from '@/context/site-provider'
import { useAdminAutoRefresh } from '@/hooks/use-admin-auto-refresh'

type SectionType = 'hero' | 'text' | 'cards' | 'table' | 'gallery' | 'faq' | 'callout' | 'divider' | 'html'
type SectionItem = { title?: string; text?: string; image?: string; value?: string }
type Section = {
  id: string
  type: SectionType
  title: string
  visible: boolean
  order: number
  design?: { background?: string; color?: string; borderRadius?: number; paddingTop?: number; paddingBottom?: number; maxWidth?: number; textAlign?: 'left' | 'center' | 'right' }
  content: { text?: string; eyebrow?: string; buttonText?: string; buttonUrl?: string; image?: string; html?: string; items?: SectionItem[] }
}
type Page = { id: string; slug: string; title: string; titleEn?: string; category?: string; language?: 'ru' | 'en'; status: 'draft' | 'published'; seo: { title: string; description: string; image: string; ogTitle?: string; ogDescription?: string; ogImage?: string; canonical?: string; robots?: string }; sections: Section[]; order: number; createdAt: string | null; updatedAt: string | null }
type Version = { id: string; label: string; createdAt: string | null; createdBy: string | null }
const date = (value: string | null) => value ? new Date(value).toLocaleString('ru-RU') : '—'
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Не удалось выполнить запрос'

type SeoAuditIssue = { level: 'error' | 'warning' | 'success'; message: string }
function auditPageSeo(page: Page, allPages: Page[]): SeoAuditIssue[] {
  const issues: SeoAuditIssue[] = []
  const title = (page.seo?.title || '').trim()
  if (!(page.title || '').trim()) issues.push({ level: 'error', message: 'Не заполнено название страницы.' })
  const description = (page.seo?.description || '').trim()
  const image = (page.seo?.ogImage || page.seo?.image || '').trim()
  const canonical = (page.seo?.canonical || '').trim()
  const visibleSections = (page.sections || []).filter(section => section.visible)
  if (!title) issues.push({ level: 'warning', message: 'SEO Title не задан. В публичной странице будет использован заголовок страницы.' })
  else if (title.length > 60) issues.push({ level: 'warning', message: 'SEO Title длиннее 60 символов.' })
  if (!description) issues.push({ level: 'error', message: 'Не заполнено SEO Description.' })
  else if (description.length > 160) issues.push({ level: 'warning', message: 'SEO Description длиннее 160 символов.' })
  else if (description.length < 50) issues.push({ level: 'warning', message: 'SEO Description короче 50 символов.' })
  if (!image) issues.push({ level: 'warning', message: 'Не задано изображение Open Graph для предпросмотра ссылки.' })
  else {
    try {
      const parsed = new URL(image, 'https://rusty-lub.online')
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('invalid protocol')
    } catch {
      issues.push({ level: 'error', message: 'URL изображения Open Graph некорректен.' })
    }
  }
  if (canonical) {
    try {
      const parsed = new URL(canonical, 'https://rusty-lub.online')
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('invalid protocol')
    } catch {
      issues.push({ level: 'error', message: 'Canonical URL некорректен.' })
    }
  } else {
    issues.push({ level: 'warning', message: 'Canonical URL не задан. На сайте будет использован текущий адрес страницы.' })
  }
  const normalizedSlug = page.slug === '/' ? '/' : (page.slug || '').trim().toLowerCase().replace(/[^a-z0-9а-яё-]+/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
  if (!normalizedSlug) issues.push({ level: 'error', message: 'Укажите корректный адрес страницы (slug).' })
  else if (allPages.some(item => item.id !== page.id && (item.slug === '/' ? '/' : (item.slug || '').trim().toLowerCase().replace(/[^a-z0-9а-яё-]+/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')) === normalizedSlug)) {
    issues.push({ level: 'error', message: 'Такой slug уже используется другой страницей.' })
  }
  if ((page.sections || []).length > 50) issues.push({ level: 'error', message: 'На странице больше 50 секций. Удалите лишние блоки перед сохранением.' })
  if (page.status === 'published' && visibleSections.length === 0) {
    issues.push({ level: 'error', message: 'Опубликованная страница не содержит видимых секций.' })
  } else if (page.status === 'published' && !visibleSections.some(section => section.type === 'hero')) {
    issues.push({ level: 'warning', message: 'На странице нет Hero-секции с основным заголовком H1.' })
  }
  for (const section of visibleSections) {
    if (section.type === 'text' && !(section.content?.text || '').trim()) {
      issues.push({ level: 'warning', message: 'Пустая текстовая секция: ' + (section.title || section.id) + '.' })
    }
    if (['cards', 'gallery', 'table'].includes(section.type) && !(section.content?.items || []).length) {
      issues.push({ level: 'warning', message: 'Нет элементов в секции: ' + (section.title || section.id) + '.' })
    }
  }
  if ((page.seo?.robots || 'index,follow').startsWith('noindex')) {
    issues.push({ level: 'warning', message: 'Для страницы отключена индексация поисковиками.' })
  }
  if (!issues.length) issues.push({ level: 'success', message: 'Критичных SEO-проблем не найдено.' })
  return issues
}

function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return <div className="modal modal-blur fade show d-block" role="dialog" aria-modal="true" aria-label={title} onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className={`modal-dialog modal-dialog-centered ${wide ? 'modal-xl' : ''}`} role="document">
      <div className="modal-content">
        <div className="modal-header"><h5 className="modal-title">{title}</h5><button type="button" className="btn-close" aria-label="Закрыть" onClick={onClose} /></div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  </div>
}

const mediaErrorMessage = (error: unknown) => {
  const message = errorMessage(error)
  const messages: Record<string, string> = {
    unauthorized: 'Необходимо войти в CMS.',
    owner_only: 'Медиатека доступна только владельцу сайта.',
    media_storage_unavailable: 'Хранилище изображений сейчас недоступно.',
    media_storage_request_failed: 'Supabase не выполнил операцию с файлом. Попробуйте ещё раз.',
    invalid_media_file: 'Файл не прошёл проверку формата. Выберите корректное изображение.',
    media_file_too_large: 'Файл превышает ограничение 10 МБ.',
    invalid_media_path: 'Некорректный путь к изображению.',
    request_failed: 'Не удалось выполнить запрос. Проверьте соединение и попробуйте ещё раз.',
  }
  return messages[message] || message
}
type MediaItem = { path: string; name: string; url: string; contentType: string; size: number; createdAt: string | null }

function MediaLibraryModal({ onClose, onSelect }: { onClose: () => void; onSelect?: (url: string) => void }) {
  const [media, setMedia] = useState<MediaItem[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const loadMedia = useCallback(async () => {
    setLoading(true); setError('')
    try { setMedia((await apiFetch<{ media: MediaItem[] }>('/cms/media')).media || []) }
    catch (e) { setError(mediaErrorMessage(e)) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void loadMedia() }, [loadMedia])
  async function uploadFile(file?: File) {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) { setError('Поддерживаются только JPEG, PNG, WebP и GIF.'); if (fileRef.current) fileRef.current.value = ''; return }
    if (file.size < 1 || file.size > 10 * 1024 * 1024) { setError('Размер файла должен быть от 1 байта до 10 МБ.'); if (fileRef.current) fileRef.current.value = ''; return }
    setUploading(true); setError('')
    try { await apiUpload<{ media: MediaItem }>('/cms/media', file); await loadMedia() }
    catch (e) { setError(mediaErrorMessage(e)) }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = '' }
  }
  async function deleteFile(item: MediaItem) {
    if (!window.confirm('Удалить изображение ' + item.name + '? Если оно используется на странице, изображение перестанет отображаться.')) return
    setError('')
    try { await apiFetch('/cms/media', { method: 'DELETE', body: { path: item.path } }); setMedia(current => current.filter(file => file.path !== item.path)) }
    catch (e) { setError(mediaErrorMessage(e)) }
  }
  async function copyUrl(url: string) {
    try { await navigator.clipboard.writeText(url) }
    catch { setError('Не удалось скопировать ссылку. Скопируйте URL из поля изображения вручную.') }
  }
  return <Modal title={onSelect ? 'Выбрать изображение' : 'Медиатека сайта'} onClose={onClose} wide>
    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <div className="text-secondary small">JPEG, PNG, WebP или GIF. Максимальный размер: 10 МБ.</div>
      <div className="btn-list">
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="d-none" onChange={e => void uploadFile(e.target.files?.[0])} />
        <button type="button" className="btn btn-primary" disabled={uploading} onClick={() => fileRef.current?.click()}>{uploading ? 'Загрузка…' : 'Загрузить изображение'}</button>
        <button type="button" className="btn btn-outline-secondary" disabled={loading || uploading} onClick={() => void loadMedia()}>Обновить</button>
      </div>
    </div>
    {error && <div className="alert alert-danger" role="alert">{error}</div>}
    {loading ? <div className="py-4 text-center text-secondary">Загрузка медиатеки…</div> : media.length ? <div className="row g-3">
      {media.map(item => <div className="col-6 col-md-4 col-xl-3" key={item.path}>
        <div className="card h-100">
          <div className="ratio ratio-4x3 bg-secondary-lt"><img src={item.url} alt={item.name} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /></div>
          <div className="card-body p-2"><div className="small text-truncate" title={item.name}>{item.name}</div><div className="text-secondary small">{(item.size / 1024).toFixed(1)} КБ</div>
            <div className="btn-list mt-2">
              {onSelect && <button type="button" className="btn btn-sm btn-primary flex-fill" onClick={() => onSelect(item.url)}>Выбрать</button>}
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => void copyUrl(item.url)}>URL</button>
              <button type="button" className="btn btn-sm btn-outline-danger" aria-label={'Удалить ' + item.name} onClick={() => void deleteFile(item)}>Удалить</button>
            </div>
          </div>
        </div>
      </div>)}
    </div> : <div className="empty"><p className="empty-title">В медиатеке пока нет изображений</p><p className="empty-subtitle text-secondary">Загрузите первое изображение, чтобы использовать его в секциях сайта.</p></div>}
  </Modal>
}
export function PagesPage() {
  const { activeSiteId } = useSite()
  const [pages, setPages] = useState<Page[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [draft, setDraft] = useState<Page | null>(null)
  const [versions, setVersions] = useState<Version[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  const [pageModal, setPageModal] = useState(false)
  const [historyModal, setHistoryModal] = useState(false)
  const [pageForm, setPageForm] = useState({ title: '', slug: '', category: 'main', customCategory: '', language: 'ru' as 'ru' | 'en', status: 'draft' as 'draft' | 'published' })
  const [languageFilter, setLanguageFilter] = useState<'ru' | 'en'>('ru')
  const [mediaOpen, setMediaOpen] = useState(false)
  const [mediaTarget, setMediaTarget] = useState<{ sectionId: string; itemIndex?: number } | null>(null)

  const loadPages = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const result = await apiFetch<{ pages: Page[] }>('/cms/pages')
      const editablePages = result.pages.filter(page => page.slug !== '/')
      const localizedPages = editablePages.filter(page => (page.language || 'ru') === languageFilter)
      setPages(editablePages)
      setSelectedId(current => localizedPages.some(page => page.id === current) ? current : localizedPages[0]?.id || '')
    } catch (e) { setError(errorMessage(e)) }
    finally { setLoading(false) }
  }, [activeSiteId, languageFilter])

  const loadSelected = useCallback(async () => {
    if (!selectedId) { setDraft(null); return }
    try {
      const result = await apiFetch<{ page: Page }>('/cms/pages/' + encodeURIComponent(selectedId))
      setDraft(result.page)
      setDirty(false)
    } catch (e) { setError(errorMessage(e)) }
  }, [selectedId, activeSiteId])

  const loadVersions = useCallback(async () => {
    if (!selectedId) return
    try { setVersions((await apiFetch<{ versions: Version[] }>('/cms/pages/' + encodeURIComponent(selectedId) + '/versions')).versions) }
    catch (e) { setError(errorMessage(e)) }
  }, [selectedId, activeSiteId])

  useEffect(() => { setPages([]); setSelectedId(''); setDraft(null); void loadPages() }, [loadPages, activeSiteId])

  useAdminAutoRefresh(loadPages, true, 30_000, ['pages'])
  useAdminAutoRefresh(loadVersions,historyModal)
  useEffect(() => { void loadSelected(); void loadVersions() }, [loadSelected, loadVersions])
  useEffect(() => {
    const serverPage = pages.find(page => page.id === selectedId)
    if (!serverPage || !draft || dirty || serverPage.updatedAt === draft.updatedAt) return
    void loadSelected()
  }, [pages, selectedId, draft?.updatedAt, dirty, loadSelected])

  async function createPage(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      const result = await apiFetch<{ page: Page }>('/cms/pages', { method: 'POST', body: { ...pageForm, category: pageForm.category === 'custom' ? pageForm.customCategory : pageForm.category, seo: { title: pageForm.title, description: '', image: '' }, sections: [] } })
      setPages(current => [...current, result.page].sort((a, b) => a.order - b.order))
      setLanguageFilter(pageForm.language)
      setSelectedId(result.page.id); setDraft(result.page); setDirty(false); setPageModal(false); setPageForm({ title: '', slug: '', category: 'main', customCategory: '', language: 'ru', status: 'draft' })
    } catch (e) { setError(errorMessage(e)) }
    finally { setSaving(false) }
  }

  async function savePage() {
    if (!draft) return
    setSaving(true); setError('')
    try {
      const result = await apiFetch<{ page: Page }>('/cms/pages/' + encodeURIComponent(draft.id), { method: 'PATCH', body: { title: draft.title, slug: draft.slug, category: draft.category || 'main', language: draft.language || 'ru', status: draft.status, seo: draft.seo, sections: (draft.sections || []).map((section, order) => ({ ...section, order })) } })
      setDraft(result.page); setDirty(false); setPages(current => current.map(page => page.id === result.page.id ? result.page : page))
    } catch (e) { setError(errorMessage(e)) }
    finally { setSaving(false) }
  }

  async function publishPage() {
    if (!draft || draft.status === 'published') return
    const blockers = auditPageSeo({ ...draft, status: 'published' }, pages).filter(issue => issue.level === 'error')
    if (blockers.length) { setError('Публикация остановлена: ' + blockers.map(issue => issue.message).join(' ')); return }
    setSaving(true); setError('')
    try {
      const result = await apiFetch<{ page: Page }>('/cms/pages/' + encodeURIComponent(draft.id), {
        method: 'PATCH',
        body: { title: draft.title, slug: draft.slug, category: draft.category || 'main', language: draft.language || 'ru', status: 'published', seo: draft.seo, sections: (draft.sections || []).map((section, order) => ({ ...section, order })) },
      })
      setDraft(result.page)
      setDirty(false)
      setPages(current => current.map(page => page.id === result.page.id ? result.page : page))
    } catch (e) { setError(errorMessage(e)) }
    finally { setSaving(false) }
  }

  async function unpublishPage() {
    if (!draft || draft.status !== 'published' || !window.confirm('Снять страницу с публикации? Она останется в CMS как черновик.')) return
    setSaving(true); setError('')
    try {
      const result = await apiFetch<{ page: Page }>('/cms/pages/' + encodeURIComponent(draft.id), {
        method: 'PATCH',
        body: { status: 'draft' },
      })
      setDraft(result.page)
      setDirty(false)
      setPages(current => current.map(page => page.id === result.page.id ? result.page : page))
    } catch (e) { setError(errorMessage(e)) }
    finally { setSaving(false) }
  }

  async function deletePage() {
    if (!draft || !window.confirm('Удалить страницу «' + draft.title + '» и её историю версий?')) return
    setSaving(true); setError('')
    try { await apiFetch('/cms/pages/' + encodeURIComponent(draft.id), { method: 'DELETE' }); setDraft(null); setDirty(false); setSelectedId(''); await loadPages() }
    catch (e) { setError(errorMessage(e)) }
    finally { setSaving(false) }
  }

  function openMedia(sectionId?: string, itemIndex?: number) { setMediaTarget(sectionId ? { sectionId, itemIndex } : null); setMediaOpen(true) }
  function selectMedia(url: string) {
    if (mediaTarget) { setDirty(true); setDraft(current => current ? ({
      ...current,
      sections: current.sections.map(section => section.id !== mediaTarget.sectionId ? section : mediaTarget.itemIndex === undefined
        ? { ...section, content: { ...section.content, image: url } }
        : { ...section, content: { ...section.content, items: (section.content.items || []).map((item, index) => index === mediaTarget.itemIndex ? { ...item, image: url } : item) } }),
    }) : current) }
    setMediaOpen(false)
  }
  async function createVersion() {
    if (!draft) return
    setSaving(true); setError('')
    try {
      const saved = await apiFetch<{ page: Page }>('/cms/pages/' + encodeURIComponent(draft.id), {
        method: 'PATCH',
        body: { title: draft.title, slug: draft.slug, status: draft.status, seo: draft.seo, sections: (draft.sections || []).map((section, order) => ({ ...section, order })) },
      })
      setDraft(saved.page)
      setDirty(false)
      setPages(current => current.map(page => page.id === saved.page.id ? saved.page : page))
      await apiFetch('/cms/pages/' + encodeURIComponent(draft.id) + '/versions', { method: 'POST', body: { label: 'Снимок от ' + new Date().toLocaleString('ru-RU') } })
      await loadVersions(); setHistoryModal(true)
    } catch (e) { setError(errorMessage(e)) }
    finally { setSaving(false) }
  }
  async function rollback(versionId: string) {
    if (!draft || !window.confirm('Откатить страницу к выбранной версии? Текущая версия будет сохранена автоматически.')) return
    setSaving(true); setError('')
    try {
      const result = await apiFetch<{ page: Page }>('/cms/pages/' + encodeURIComponent(draft.id) + '/rollback/' + encodeURIComponent(versionId), { method: 'POST', body: {} })
      setDraft(result.page); setDirty(false); setPages(current => current.map(page => page.id === result.page.id ? result.page : page)); await loadVersions()
    } catch (e) { setError(errorMessage(e)) }
    finally { setSaving(false) }
  }

  const filteredPages = pages.filter(page => (page.language || 'ru') === languageFilter)
  const standardPageGroups = [
    { id: 'main', title: 'Основные' }, { id: 'game', title: 'Игровые' }, { id: 'store', title: 'Магазин' },
    { id: 'news', title: 'Новости' }, { id: 'tools', title: 'Инструменты' }, { id: 'account', title: 'Аккаунт' }, { id: 'legal', title: 'Юридические' },
  ]
  const customPageGroups = Array.from(new Set(filteredPages.map(page => page.category || '').filter(category => category && !standardPageGroups.some(group => group.id === category))))
    .map(id => ({ id, title: id.replace(/-/g, ' ').replace(/^./, value => value.toUpperCase()) }))
  const pageGroups = [...standardPageGroups, ...customPageGroups]
  const groupForPage = (page: Page) => {
    if (page.category) return page.category
    const slug = page.slug.replace(/^en\//, '')
    if (['servers','community','support','about','team','contacts'].includes(slug)) return 'main'
    if (['rules','wipes','leaderboards','clans','faq'].includes(slug) || slug.startsWith('wiki/')) return 'game'
    if (slug === 'store' || slug.startsWith('store/')) return 'store'
    if (slug === 'news' || slug.startsWith('news/')) return 'news'
    if (slug === 'tools' || slug.startsWith('tools/')) return 'tools'
    if (['account','link'].includes(slug)) return 'account'
    return 'legal'
  }
  const seoAudit = draft ? auditPageSeo(draft, pages) : []
  return <div className="rl-pages-module">
    <div className="page-header d-print-none mb-3"><div className="row align-items-center"><div className="col"><div className="page-pretitle">CMS / {activeSiteId}</div><h2 className="page-title">CMS / Контент сайта</h2><div className="text-secondary">Управление страницами, секциями, публикацией и поисковым представлением сайта. Сайт: {activeSiteId}.</div></div><div className="col-auto ms-auto d-print-none"><div className="btn-list"><button className="btn btn-outline-secondary" onClick={() => openMedia()}>▧ Медиатека</button><button className="btn btn-outline-secondary" onClick={() => void loadPages()} disabled={loading}><IconRefresh size={18} /> Обновить</button><button className="btn btn-primary" onClick={() => setPageModal(true)}><IconPlus size={18} /> Новая страница</button></div></div></div></div>
    {error && <div className="alert alert-danger" role="alert">{error}<button className="btn-close float-end" onClick={() => setError('')} aria-label="Закрыть" /></div>}
    <div className="row g-3 align-items-start">
      <div className="col-12 col-xl-3"><div className="card"><div className="card-header"><h3 className="card-title">Страницы сайта</h3><div className="card-actions d-flex align-items-center gap-2"><div className="btn-group btn-group-sm" role="group" aria-label="Язык страниц"><button type="button" className={`btn ${languageFilter === 'ru' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setLanguageFilter('ru')}>RU</button><button type="button" className={`btn ${languageFilter === 'en' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setLanguageFilter('en')}>EN</button></div><span className="badge bg-secondary-lt">{filteredPages.length}</span></div></div><div className="list-group list-group-flush">{pageGroups.map(group => { const groupPages = filteredPages.filter(page => groupForPage(page) === group.id); return groupPages.length ? <div key={group.id}><div className="list-group-item bg-light text-secondary fw-semibold small">{group.title}</div>{groupPages.map(page => <button key={page.id} type="button" onClick={() => { if (dirty && !window.confirm('Есть несохранённые изменения. Переключить страницу и потерять их?')) return; setDirty(false); setSelectedId(page.id) }} className={`list-group-item list-group-item-action ${selectedId === page.id ? 'active' : ''}`}><div className="d-flex justify-content-between align-items-center gap-2"><span className="fw-semibold text-truncate">{page.title}</span><span className={`badge ${page.status === 'published' ? 'bg-success-lt' : 'bg-secondary-lt'}`}>{page.status === 'published' ? 'Опубликована' : 'Черновик'}</span></div><small className="text-secondary">/{page.slug === '/' ? '' : page.slug}</small></button>)}</div> : null })}{!filteredPages.length && <div className="p-3 text-secondary">{loading ? 'Загрузка…' : 'Страниц для выбранного языка пока нет.'}</div>}</div></div></div>
      <div className="col-12 col-xl-9">{draft ? <div className="d-flex flex-column gap-3">
        <div className="card"><div className="card-header"><div><h3 className="card-title mb-1">{draft.title}</h3><div className="text-secondary small">/{draft.slug === '/' ? '' : draft.slug} · Обновлено: {date(draft.updatedAt)}</div></div><div className="card-actions"><span className={`badge ${draft.status === 'published' ? 'bg-success-lt' : 'bg-secondary-lt'}`}>{draft.status === 'published' ? 'Опубликовано' : 'Черновик'}</span></div></div><div className="card-body"><div className="row g-3"><div className="col-md-6"><label className="form-label">Название страницы</label><input className="form-control" value={draft.title} onChange={e => { setDirty(true); setDraft({ ...draft, title: sanitizeInputValue(e.target.value) }) }} /></div><div className="col-md-6"><label className="form-label">Slug</label><input className="form-control" value={draft.slug} onChange={e => { setDirty(true); setDraft({ ...draft, slug: e.target.value }) }} placeholder="например, guides/base-building" /></div><div className="col-md-6"><label className="form-label">Раздел / группа</label><input className="form-control" value={draft.category || "main"} onChange={e => { setDirty(true); setDraft({ ...draft, category: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") }) }} placeholder="например, game или promo" /></div><div className="col-md-6"><label className="form-label">Язык страницы</label><select className="form-select" value={draft.language || "ru"} onChange={e => { setDirty(true); setDraft({ ...draft, language: e.target.value as "ru" | "en" }) }}><option value="ru">Русский</option><option value="en">English</option></select></div><div className="col-md-6"><label className="form-label">SEO Title</label><input className="form-control" maxLength={160} value={draft.seo?.title || ''} onChange={e => { setDirty(true); setDraft({ ...draft, seo: { ...draft.seo, title: sanitizeInputValue(e.target.value) } }) }} /><div className="form-hint">{(draft.seo?.title || '').length}/160 символов</div></div><div className="col-md-6"><label className="form-label">SEO Description</label><textarea className="form-control" rows={2} maxLength={320} value={draft.seo?.description || ''} onChange={e => { setDirty(true); setDraft({ ...draft, seo: { ...draft.seo, description: sanitizeInputValue(e.target.value, 'multilineText') } }) }} /><div className="form-hint">{(draft.seo?.description || '').length}/320 символов</div></div><div className="col-md-6"><label className="form-label">Open Graph Title</label><input className="form-control" maxLength={160} value={draft.seo?.ogTitle || ''} onChange={e => { setDirty(true); setDraft({ ...draft, seo: { ...draft.seo, ogTitle: sanitizeInputValue(e.target.value) } }) }} /></div><div className="col-md-6"><label className="form-label">Open Graph Description</label><textarea className="form-control" rows={2} maxLength={320} value={draft.seo?.ogDescription || ''} onChange={e => { setDirty(true); setDraft({ ...draft, seo: { ...draft.seo, ogDescription: sanitizeInputValue(e.target.value, 'multilineText') } }) }} /></div><div className="col-md-6"><label className="form-label">Open Graph Image URL</label><input className="form-control" value={draft.seo?.ogImage || draft.seo?.image || ''} onChange={e => { setDirty(true); setDraft({ ...draft, seo: { ...draft.seo, ogImage: e.target.value } }) }} /></div><div className="col-md-6"><label className="form-label">Canonical URL</label><input className="form-control" placeholder="https://rusty-lub.online/..." value={draft.seo?.canonical || ''} onChange={e => { setDirty(true); setDraft({ ...draft, seo: { ...draft.seo, canonical: e.target.value } }) }} /></div><div className="col-md-6"><label className="form-label">Индексация поисковиками</label><select className="form-select" value={draft.seo?.robots || 'index,follow'} onChange={e => { setDirty(true); setDraft({ ...draft, seo: { ...draft.seo, robots: e.target.value } }) }}><option value="index,follow">Разрешить индексацию и переходы</option><option value="noindex,follow">Скрыть страницу из поиска</option><option value="index,nofollow">Индексировать без переходов</option><option value="noindex,nofollow">Запретить индексацию и переходы</option></select></div><div className="col-md-6"><label className="form-label">SEO Image URL</label><input className="form-control" value={draft.seo?.image || ''} onChange={e => { setDirty(true); setDraft({ ...draft, seo: { ...draft.seo, image: e.target.value } }) }} /></div><div className="col-12"><div className="card card-sm"><div className="card-header"><h4 className="card-title">SEO-аудит страницы</h4><span className="badge bg-secondary-lt">{seoAudit.length}</span></div><div className="list-group list-group-flush">{seoAudit.map((issue, index) => <div key={index} className="list-group-item d-flex align-items-start gap-2"><span className={`badge ${issue.level === 'error' ? 'bg-danger-lt' : issue.level === 'warning' ? 'bg-warning-lt' : 'bg-success-lt'}`}>{issue.level === 'error' ? 'Ошибка' : issue.level === 'warning' ? 'Внимание' : 'Готово'}</span><span>{issue.message}</span></div>)}</div></div></div><div className="col-12"><div className="card card-sm"><div className="card-header"><h4 className="card-title">Предпросмотр поисковой выдачи и ссылки</h4></div><div className="card-body"><div className="fw-semibold">{draft.seo?.title || draft.title || 'Заголовок страницы'}</div><div className="text-success small">https://rusty-lub.online/{draft.slug === '/' ? '' : draft.slug}</div><div className="text-secondary small">{draft.seo?.description || 'Добавьте описание страницы для поисковых систем.'}</div>{(draft.seo?.ogImage || draft.seo?.image) && <img src={draft.seo.ogImage || draft.seo.image} alt="Open Graph preview" className="mt-3 rounded border" style={{display:'block',maxWidth:420,maxHeight:220,objectFit:'cover'}} onError={e=>{e.currentTarget.style.display='none'}}/>}<div className="text-secondary small mt-2">Open Graph: {draft.seo?.ogTitle || draft.seo?.title || draft.title} · {draft.seo?.robots || 'index,follow'}</div></div></div></div></div></div><div className="card-footer d-flex flex-wrap justify-content-between gap-2"><div className="btn-list"><button className="btn btn-outline-secondary" onClick={() => void createVersion()} disabled={saving}><IconHistory size={18} /> Снимок версии</button></div><div className="btn-list"><button className="btn btn-outline-danger" onClick={() => void deletePage()} disabled={saving}><IconTrash size={18} /> Удалить</button><button className="btn btn-primary" onClick={() => void savePage()} disabled={saving}><IconDeviceFloppy size={18} /> {saving ? 'Сохранение…' : 'Сохранить страницу'}</button></div></div></div>
        <VisualPageBuilder
          pageKey={draft.id + ':' + (draft.updatedAt || '')}
          sections={(draft.sections || []) as BuilderSection[]}
          onChange={sections => { setDirty(true); setDraft(current => current ? { ...current, sections: sections as Section[] } : current) }}
          onPickImage={(sectionId, itemIndex) => openMedia(sectionId, itemIndex)}
          onSave={() => void savePage()}
          onPublish={() => void publishPage()}
          onUnpublish={() => void unpublishPage()}
          dirty={dirty}
          saving={saving}
          published={draft.status === 'published'}
          language={draft.language || 'ru'}
          onLanguageChange={language => {
            const baseSlug = draft.slug.replace(/^en\//, '')
            const targetSlug = language === 'en' ? 'en/' + baseSlug : baseSlug
            const counterpart = pages.find(page => page.slug === targetSlug && (page.language || 'ru') === language)
            if (!counterpart) { setError(language === 'en' ? 'Английская версия страницы ещё не создана.' : 'Русская версия страницы ещё не создана.'); return }
            if (dirty && !window.confirm('Есть несохранённые изменения. Переключить язык и потерять их?')) return
            setDirty(false); setSelectedId(counterpart.id)
          }}
        />
        <div className="card"><div className="card-header"><h3 className="card-title">История версий</h3><button className="btn btn-sm btn-outline-secondary" onClick={() => { void loadVersions(); setHistoryModal(true) }}>Открыть историю</button></div><div className="card-body text-secondary small">Снимки хранятся в Firestore отдельно для каждой страницы и выбранного сайта.</div></div>
      </div> : <div className="card"><div className="empty"><p className="empty-title">Выберите страницу</p><p className="empty-subtitle text-secondary">Или создайте новую страницу для текущего сайта.</p></div></div>}</div>
    </div>

    {pageModal && <Modal title="Создать страницу" onClose={() => setPageModal(false)}><form onSubmit={createPage}><div className="mb-3"><label className="form-label" htmlFor="page-create-title">Название</label><input id="page-create-title" className="form-control" value={pageForm.title} onChange={e => setPageForm({ ...pageForm, title: sanitizeInputValue(e.target.value) })} required /></div><div className="mb-3"><label className="form-label" htmlFor="page-create-slug">URL / Slug</label><input id="page-create-slug" className="form-control" value={pageForm.slug} onChange={e => setPageForm({ ...pageForm, slug: e.target.value })} placeholder="guides/base-building или promo/new-year" required /></div><div className="row g-3 mb-3"><div className="col-md-6"><label className="form-label" htmlFor="page-create-category">Раздел / группа</label><select id="page-create-category" className="form-select" value={pageForm.category} onChange={e => setPageForm({ ...pageForm, category: e.target.value })}><option value="main">Основные</option><option value="game">Игровые</option><option value="store">Магазин</option><option value="news">Новости</option><option value="tools">Инструменты</option><option value="account">Аккаунт</option><option value="legal">Юридические</option><option value="custom">Новая категория</option></select></div><div className="col-md-6"><label className="form-label" htmlFor="page-create-language">Язык</label><select id="page-create-language" className="form-select" value={pageForm.language} onChange={e => setPageForm({ ...pageForm, language: e.target.value as "ru" | "en" })}><option value="ru">RU</option><option value="en">EN</option></select></div>{pageForm.category === "custom" && <div className="col-12"><label className="form-label" htmlFor="page-create-custom-category">Название новой категории (латиницей)</label><input id="page-create-custom-category" className="form-control" value={pageForm.customCategory} onChange={e => setPageForm({ ...pageForm, customCategory: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} placeholder="promo" required /></div>}</div><div className="form-hint mb-3">Страница создаётся как черновик. Для EN сервер добавит /en/ к URL. Публикация доступна после заполнения содержимого и SEO.</div><div className="modal-footer px-0 pb-0"><button type="button" className="btn btn-outline-secondary" onClick={() => setPageModal(false)}>Отмена</button><button className="btn btn-primary" disabled={saving}>Создать</button></div></form></Modal>}

    {mediaOpen && <MediaLibraryModal onClose={() => setMediaOpen(false)} onSelect={mediaTarget === null ? undefined : selectMedia} />}
    {historyModal && <Modal title="История версий" onClose={() => setHistoryModal(false)}><div className="list-group list-group-flush">{versions.map(version => <div className="list-group-item" key={version.id}><div className="d-flex align-items-center justify-content-between gap-2"><div><strong>{version.label}</strong><div className="text-secondary small">{date(version.createdAt)}</div><div className="text-secondary small">Автор: {version.createdBy || '—'}</div></div><button className="btn btn-sm btn-outline-primary" disabled={saving} onClick={() => void rollback(version.id)}>Откатить</button></div></div>)}{!versions.length && <div className="empty"><p className="empty-title">Сохранённых версий пока нет</p><p className="empty-subtitle text-secondary">Создайте снимок кнопкой «Снимок версии».</p></div>}</div></Modal>}
  </div>
}
