import { useCallback, useEffect, useState, useRef, type FormEvent } from 'react'
import { IconArrowDown, IconArrowUp, IconDeviceFloppy, IconEye, IconHistory, IconPlus, IconRefresh, IconTrash } from '@tabler/icons-react'
import { apiFetch, apiUpload } from '@/lib/api'
import { sanitizeInputValue } from '@/lib/input-validation'
import { useSite } from '@/context/site-provider'
import { useAdminAutoRefresh } from '@/hooks/use-admin-auto-refresh'

type SectionType = 'hero' | 'text' | 'cards' | 'table' | 'gallery' | 'html'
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
type Page = { id: string; slug: string; title: string; status: 'draft' | 'published'; seo: { title: string; description: string; image: string; ogTitle?: string; ogDescription?: string; ogImage?: string; canonical?: string; robots?: string }; sections: Section[]; order: number; createdAt: string | null; updatedAt: string | null }
type Version = { id: string; label: string; createdAt: string | null; createdBy: string | null }
const sectionTypes: { value: SectionType; label: string }[] = [
  { value: 'hero', label: 'Hero-баннер' },
  { value: 'text', label: 'Текстовый блок' },
  { value: 'cards', label: 'Карточки / Услуги / Серверы' },
  { value: 'table', label: 'Таблица / Прайс' },
  { value: 'gallery', label: 'Галерея' },
  { value: 'html', label: 'Кастомный HTML' },
]
const emptyContent = () => ({ text: '', eyebrow: '', buttonText: '', buttonUrl: '', image: '', html: '', items: [] as SectionItem[] })
const newSection = (type: SectionType = 'text'): Section => ({ id: crypto.randomUUID(), type, title: sectionTypes.find(x => x.value === type)?.label || 'Новая секция', visible: true, order: 0, content: emptyContent() })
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
function PreviewSection({ section }: { section: Section }) {
  const c = section.content || {}
  const d = section.design || {}
  const designStyle: React.CSSProperties = { backgroundColor: d.background || undefined, color: d.color || undefined, borderRadius: d.borderRadius ? d.borderRadius + 'px' : undefined, paddingTop: d.paddingTop ? d.paddingTop + 'px' : undefined, paddingBottom: d.paddingBottom ? d.paddingBottom + 'px' : undefined, maxWidth: d.maxWidth ? d.maxWidth + 'px' : undefined, textAlign: d.textAlign || undefined, marginLeft: 'auto', marginRight: 'auto' }
  if (!section.visible) return null
  if (section.type === 'html') return <div className="card mb-3" style={designStyle}><div className="card-header"><strong>{section.title}</strong><span className="badge bg-secondary-lt ms-2">Изолированный HTML</span></div><div className="card-body p-0"><iframe title={section.title || 'HTML section'} sandbox="" srcDoc={'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:16px system-ui;margin:16px;color:#222}img{max-width:100%}</style></head><body>' + (c.html || '') + '</body></html>'} style={{ width: '100%', minHeight: 220, border: 0 }} /></div></div>
  if (section.type === 'hero') return <div className="card mb-3 overflow-hidden" style={designStyle}><div className="card-body p-4 p-lg-5" style={{ background: c.image ? 'linear-gradient(90deg,rgba(0,0,0,.82),rgba(0,0,0,.3)),url("' + c.image.replace(/["'()]/g, '') + '") center/cover' : 'var(--tblr-bg-surface-secondary)' }}><div className="text-secondary mb-2">{c.eyebrow}</div><h2>{section.title}</h2><p className="mb-3">{c.text}</p>{c.buttonText && <span className="btn btn-primary">{c.buttonText}</span>}</div></div>
  if (section.type === 'text') return <article className="card mb-3" style={designStyle}><div className="card-body"><h3>{section.title}</h3><p className="text-secondary mb-0" style={{ whiteSpace: 'pre-wrap' }}>{c.text}</p></div></article>
  if (section.type === 'cards' || section.type === 'gallery') return <div className="card mb-3" style={designStyle}><div className="card-body"><h3>{section.title}</h3><div className="row g-3">{(c.items || []).map((item, i) => <div className="col-sm-6 col-lg-4" key={i}><div className="card h-100">{item.image && <img src={item.image} alt="" className="card-img-top" style={{ maxHeight: 160, objectFit: 'cover' }} />}<div className="card-body"><h4 className="h4">{item.title || 'Элемент'}</h4><p className="text-secondary mb-0">{item.text}</p></div></div></div>)}</div></div></div>
  return <div className="card mb-3" style={designStyle}><div className="card-body"><h3>{section.title}</h3><div className="table-responsive"><table className="table table-vcenter"><thead><tr><th>Позиция</th><th>Описание</th><th className="text-end">Значение</th></tr></thead><tbody>{(c.items || []).map((item, i) => <tr key={i}><td>{item.title}</td><td>{item.text}</td><td className="text-end">{item.value}</td></tr>)}</tbody></table></div></div></div>
}

export function PagesPage() {
  const { activeSiteId } = useSite()
  const [pages, setPages] = useState<Page[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [draft, setDraft] = useState<Page | null>(null)
  const [versions, setVersions] = useState<Version[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [pageModal, setPageModal] = useState(false)
  const [sectionModal, setSectionModal] = useState(false)
  const [previewModal, setPreviewModal] = useState(false)
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop')
  const [historyModal, setHistoryModal] = useState(false)
  const [editingSectionId, setEditingSectionId] = useState('')
  const [sectionForm, setSectionForm] = useState<Section>(newSection())
  const [itemsJson, setItemsJson] = useState('[]')
  const [pageForm, setPageForm] = useState({ title: '', slug: '', status: 'draft' as 'draft' | 'published' })
  const [dragId, setDragId] = useState('')
  const [mediaOpen, setMediaOpen] = useState(false)
  const [mediaTarget, setMediaTarget] = useState<'section' | number | null>(null)

  const loadPages = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const result = await apiFetch<{ pages: Page[] }>('/cms/pages')
      setPages(result.pages)
      setSelectedId(current => result.pages.some(page => page.id === current) ? current : result.pages[0]?.id || '')
    } catch (e) { setError(errorMessage(e)) }
    finally { setLoading(false) }
  }, [activeSiteId])

  const loadSelected = useCallback(async () => {
    if (!selectedId) { setDraft(null); return }
    try {
      const result = await apiFetch<{ page: Page }>('/cms/pages/' + encodeURIComponent(selectedId))
      setDraft(result.page)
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
    if (!serverPage || !draft || serverPage.updatedAt === draft.updatedAt) return
    void loadSelected()
  }, [pages, selectedId, draft?.updatedAt, loadSelected])

  async function createPage(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      const result = await apiFetch<{ page: Page }>('/cms/pages', { method: 'POST', body: { ...pageForm, seo: { title: pageForm.title, description: '', image: '' }, sections: [] } })
      setPages(current => [...current, result.page].sort((a, b) => a.order - b.order))
      setSelectedId(result.page.id); setDraft(result.page); setPageModal(false); setPageForm({ title: '', slug: '', status: 'draft' })
    } catch (e) { setError(errorMessage(e)) }
    finally { setSaving(false) }
  }

  async function savePage() {
    if (!draft) return
    setSaving(true); setError('')
    try {
      const result = await apiFetch<{ page: Page }>('/cms/pages/' + encodeURIComponent(draft.id), { method: 'PATCH', body: { title: draft.title, slug: draft.slug, status: draft.status, seo: draft.seo, sections: (draft.sections || []).map((section, order) => ({ ...section, order })) } })
      setDraft(result.page); setPages(current => current.map(page => page.id === result.page.id ? result.page : page))
    } catch (e) { setError(errorMessage(e)) }
    finally { setSaving(false) }
  }

  async function deletePage() {
    if (!draft || !window.confirm('Удалить страницу «' + draft.title + '» и её историю версий?')) return
    setSaving(true); setError('')
    try { await apiFetch('/cms/pages/' + encodeURIComponent(draft.id), { method: 'DELETE' }); setDraft(null); setSelectedId(''); await loadPages() }
    catch (e) { setError(errorMessage(e)) }
    finally { setSaving(false) }
  }

  function openMedia(target: 'section' | number | null = null) { setMediaTarget(target); setMediaOpen(true) }
  function selectMedia(url: string) {
    if (mediaTarget === 'section') setSectionForm(current => ({ ...current, content: { ...current.content, image: url } }))
    else if (typeof mediaTarget === 'number') updateSectionItem(mediaTarget, { image: url })
    setMediaOpen(false)
  }
  function openSection(section?: Section) {
    const value = section ? structuredClone(section) : newSection()
    setEditingSectionId(section?.id || '')
    setSectionForm(value)
    setItemsJson(JSON.stringify(value.content.items || [], null, 2))
    setSectionModal(true)
  }

  function updateSectionItem(index: number, patch: Partial<SectionItem>) {
    let items: SectionItem[] = []
    try { const parsed = JSON.parse(itemsJson || '[]'); if (Array.isArray(parsed)) items = parsed } catch {}
    items[index] = { ...(items[index] || {}), ...patch }
    setItemsJson(JSON.stringify(items, null, 2))
  }
  function addSectionItem() {
    let items: SectionItem[] = []
    try { const parsed = JSON.parse(itemsJson || '[]'); if (Array.isArray(parsed)) items = parsed } catch {}
    setItemsJson(JSON.stringify([...items, { title: '', text: '', image: '', value: '' }], null, 2))
  }
  function removeSectionItem(index: number) {
    let items: SectionItem[] = []
    try { const parsed = JSON.parse(itemsJson || '[]'); if (Array.isArray(parsed)) items = parsed } catch {}
    setItemsJson(JSON.stringify(items.filter((_, itemIndex) => itemIndex !== index), null, 2))
  }

  function saveSection(event: FormEvent) {
    event.preventDefault()
    if (!draft) return
    let items: SectionItem[] = []
    try { items = JSON.parse(itemsJson || '[]'); if (!Array.isArray(items)) throw new Error() }
    catch { setError('Список элементов должен быть корректным JSON-массивом.'); return }
    const updated = { ...sectionForm, content: { ...sectionForm.content, items }, order: 0 }
    setDraft(current => current ? ({ ...current, sections: editingSectionId ? current.sections.map(item => item.id === editingSectionId ? updated : item).map((item, order) => ({ ...item, order })) : [...current.sections, updated].map((item, order) => ({ ...item, order })) }) : current)
    setSectionModal(false); setError('')
  }

  function removeSection(id: string) {
    if (!draft || !window.confirm('Удалить эту секцию?')) return
    setDraft({ ...draft, sections: (draft.sections || []).filter(section => section.id !== id).map((section, order) => ({ ...section, order })) })
  }
  function moveSection(id: string, offset: number) {
    if (!draft) return
    const list = [...(draft.sections || [])].sort((a, b) => a.order - b.order)
    const from = list.findIndex(section => section.id === id)
    const to = from + offset
    if (from < 0 || to < 0 || to >= list.length) return
    ;[list[from], list[to]] = [list[to], list[from]]
    setDraft({ ...draft, sections: list.map((section, order) => ({ ...section, order })) })
  }
  function dropSection(targetId: string) {
    if (!draft || !dragId || dragId === targetId) return
    const list = [...(draft.sections || [])].sort((a, b) => a.order - b.order)
    const from = list.findIndex(section => section.id === dragId)
    const to = list.findIndex(section => section.id === targetId)
    if (from < 0 || to < 0) return
    const [moved] = list.splice(from, 1); list.splice(to, 0, moved)
    setDraft({ ...draft, sections: list.map((section, order) => ({ ...section, order })) }); setDragId('')
  }
  function toggleSection(id: string, visible: boolean) {
    if (!draft) return
    setDraft({ ...draft, sections: (draft.sections || []).map(section => section.id === id ? { ...section, visible } : section) })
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
      setDraft(result.page); setPages(current => current.map(page => page.id === result.page.id ? result.page : page)); await loadVersions()
    } catch (e) { setError(errorMessage(e)) }
    finally { setSaving(false) }
  }

  const orderedSections = [...(draft?.sections || [])].sort((a, b) => a.order - b.order)
  const seoAudit = draft ? auditPageSeo(draft, pages) : []
  let visualItems: SectionItem[] = []
  try { const parsed = JSON.parse(itemsJson || '[]'); if (Array.isArray(parsed)) visualItems = parsed } catch {}
  return <div className="rl-pages-module">
    <div className="page-header d-print-none mb-3"><div className="row align-items-center"><div className="col"><div className="page-pretitle">CMS / {activeSiteId}</div><h2 className="page-title">CMS / Контент сайта</h2><div className="text-secondary">Управление страницами, секциями, публикацией и поисковым представлением сайта. Сайт: {activeSiteId}.</div></div><div className="col-auto ms-auto d-print-none"><div className="btn-list"><button className="btn btn-outline-secondary" onClick={() => openMedia()}>▧ Медиатека</button><button className="btn btn-outline-secondary" onClick={() => void loadPages()} disabled={loading}><IconRefresh size={18} /> Обновить</button><button className="btn btn-primary" onClick={() => setPageModal(true)}><IconPlus size={18} /> Новая страница</button></div></div></div></div>
    {error && <div className="alert alert-danger" role="alert">{error}<button className="btn-close float-end" onClick={() => setError('')} aria-label="Закрыть" /></div>}
    <div className="row g-3 align-items-start">
      <div className="col-12 col-xl-3"><div className="card"><div className="card-header"><h3 className="card-title">Страницы сайта</h3><div className="card-actions"><span className="badge bg-secondary-lt">{pages.length}</span></div></div><div className="list-group list-group-flush">{pages.map(page => <button key={page.id} type="button" onClick={() => setSelectedId(page.id)} className={`list-group-item list-group-item-action ${selectedId === page.id ? 'active' : ''}`}><div className="d-flex justify-content-between align-items-center gap-2"><span className="fw-semibold text-truncate">{page.title}</span><span className={`badge ${page.status === 'published' ? 'bg-success-lt' : 'bg-secondary-lt'}`}>{page.status === 'published' ? 'Опубликована' : 'Черновик'}</span></div><small className="text-secondary">/{page.slug === '/' ? '' : page.slug}</small></button>)}{!pages.length && <div className="p-3 text-secondary">{loading ? 'Загрузка…' : 'Страниц пока нет.'}</div>}</div></div></div>
      <div className="col-12 col-xl-9">{draft ? <div className="d-flex flex-column gap-3">
        <div className="card"><div className="card-header"><div><h3 className="card-title mb-1">{draft.title}</h3><div className="text-secondary small">/{draft.slug === '/' ? '' : draft.slug} · Обновлено: {date(draft.updatedAt)}</div></div><div className="card-actions"><span className={`badge ${draft.status === 'published' ? 'bg-success-lt' : 'bg-secondary-lt'}`}>{draft.status === 'published' ? 'Опубликовано' : 'Черновик'}</span></div></div><div className="card-body"><div className="row g-3"><div className="col-md-6"><label className="form-label">Название страницы</label><input className="form-control" value={draft.title} onChange={e => setDraft({ ...draft, title: sanitizeInputValue(e.target.value) })} /></div><div className="col-md-6"><label className="form-label">Slug</label><input className="form-control" value={draft.slug} onChange={e => setDraft({ ...draft, slug: e.target.value })} placeholder="например, rules или /" /></div><div className="col-md-6"><label className="form-label">SEO Title</label><input className="form-control" maxLength={160} value={draft.seo?.title || ''} onChange={e => setDraft({ ...draft, seo: { ...draft.seo, title: sanitizeInputValue(e.target.value) } })} /><div className="form-hint">{(draft.seo?.title || '').length}/160 символов</div></div><div className="col-md-6"><label className="form-label">SEO Description</label><textarea className="form-control" rows={2} maxLength={320} value={draft.seo?.description || ''} onChange={e => setDraft({ ...draft, seo: { ...draft.seo, description: sanitizeInputValue(e.target.value, 'multilineText') } })} /><div className="form-hint">{(draft.seo?.description || '').length}/320 символов</div></div><div className="col-md-6"><label className="form-label">Open Graph Title</label><input className="form-control" maxLength={160} value={draft.seo?.ogTitle || ''} onChange={e => setDraft({ ...draft, seo: { ...draft.seo, ogTitle: sanitizeInputValue(e.target.value) } })} /></div><div className="col-md-6"><label className="form-label">Open Graph Description</label><textarea className="form-control" rows={2} maxLength={320} value={draft.seo?.ogDescription || ''} onChange={e => setDraft({ ...draft, seo: { ...draft.seo, ogDescription: sanitizeInputValue(e.target.value, 'multilineText') } })} /></div><div className="col-md-6"><label className="form-label">Open Graph Image URL</label><input className="form-control" value={draft.seo?.ogImage || draft.seo?.image || ''} onChange={e => setDraft({ ...draft, seo: { ...draft.seo, ogImage: e.target.value } })} /></div><div className="col-md-6"><label className="form-label">Canonical URL</label><input className="form-control" placeholder="https://rusty-lub.online/..." value={draft.seo?.canonical || ''} onChange={e => setDraft({ ...draft, seo: { ...draft.seo, canonical: e.target.value } })} /></div><div className="col-md-6"><label className="form-label">Индексация поисковиками</label><select className="form-select" value={draft.seo?.robots || 'index,follow'} onChange={e => setDraft({ ...draft, seo: { ...draft.seo, robots: e.target.value } })}><option value="index,follow">Разрешить индексацию и переходы</option><option value="noindex,follow">Скрыть страницу из поиска</option><option value="index,nofollow">Индексировать без переходов</option><option value="noindex,nofollow">Запретить индексацию и переходы</option></select></div><div className="col-md-6"><label className="form-label">SEO Image URL</label><input className="form-control" value={draft.seo?.image || ''} onChange={e => setDraft({ ...draft, seo: { ...draft.seo, image: e.target.value } })} /></div><div className="col-12"><div className="card card-sm"><div className="card-header"><h4 className="card-title">SEO-аудит страницы</h4><span className="badge bg-secondary-lt">{seoAudit.length}</span></div><div className="list-group list-group-flush">{seoAudit.map((issue, index) => <div key={index} className="list-group-item d-flex align-items-start gap-2"><span className={`badge ${issue.level === 'error' ? 'bg-danger-lt' : issue.level === 'warning' ? 'bg-warning-lt' : 'bg-success-lt'}`}>{issue.level === 'error' ? 'Ошибка' : issue.level === 'warning' ? 'Внимание' : 'Готово'}</span><span>{issue.message}</span></div>)}</div></div></div><div className="col-12"><div className="card card-sm"><div className="card-header"><h4 className="card-title">Предпросмотр поисковой выдачи и ссылки</h4></div><div className="card-body"><div className="fw-semibold">{draft.seo?.title || draft.title || 'Заголовок страницы'}</div><div className="text-success small">https://rusty-lub.online/{draft.slug === '/' ? '' : draft.slug}</div><div className="text-secondary small">{draft.seo?.description || 'Добавьте описание страницы для поисковых систем.'}</div>{(draft.seo?.ogImage || draft.seo?.image) && <img src={draft.seo.ogImage || draft.seo.image} alt="Open Graph preview" className="mt-3 rounded border" style={{display:'block',maxWidth:420,maxHeight:220,objectFit:'cover'}} onError={e=>{e.currentTarget.style.display='none'}}/>}<div className="text-secondary small mt-2">Open Graph: {draft.seo?.ogTitle || draft.seo?.title || draft.title} · {draft.seo?.robots || 'index,follow'}</div></div></div></div><div className="col-12"><label className="form-check form-switch"><input className="form-check-input" type="checkbox" checked={draft.status === 'published'} onChange={e => setDraft({ ...draft, status: e.target.checked ? 'published' : 'draft' })} /><span className="form-check-label">Страница опубликована</span></label></div></div></div><div className="card-footer d-flex flex-wrap justify-content-between gap-2"><div className="btn-list"><button className="btn btn-outline-secondary" onClick={() => setPreviewModal(true)}><IconEye size={18} /> Предпросмотр</button><button className="btn btn-outline-secondary" onClick={() => void createVersion()} disabled={saving}><IconHistory size={18} /> Снимок версии</button></div><div className="btn-list"><button className="btn btn-outline-danger" onClick={() => void deletePage()} disabled={saving}><IconTrash size={18} /> Удалить</button><button className="btn btn-primary" onClick={() => void savePage()} disabled={saving}><IconDeviceFloppy size={18} /> {saving ? 'Сохранение…' : 'Сохранить страницу'}</button></div></div></div>
        <div className="card"><div className="card-header"><h3 className="card-title">Секции страницы</h3><div className="card-actions"><span className="badge bg-secondary-lt">{orderedSections.length} блоков</span><button className="btn btn-sm btn-primary ms-2" onClick={() => openSection()}><IconPlus size={16} /> Добавить секцию</button></div></div><div className="card-body"><div className="text-secondary small mb-3">Перетаскивайте блоки для изменения порядка или используйте стрелки. Изменения вступят в силу после сохранения страницы.</div>
          {orderedSections.map((section, index) => <div key={section.id} className="card card-sm mb-2" draggable onDragStart={() => setDragId(section.id)} onDragOver={event => event.preventDefault()} onDrop={() => dropSection(section.id)} onDragEnd={() => setDragId('')}><div className="card-body"><div className="row align-items-center g-2"><div className="col-auto"><span className="text-secondary" style={{ cursor: 'grab' }}>⠿</span></div><div className="col"><div className="d-flex flex-wrap align-items-center gap-2"><strong>{section.title || sectionTypes.find(x => x.value === section.type)?.label}</strong><span className="badge bg-azure-lt">{sectionTypes.find(x => x.value === section.type)?.label}</span><span className={`badge ${section.visible ? 'bg-success-lt' : 'bg-secondary-lt'}`}>{section.visible ? 'Видима' : 'Скрыта'}</span></div><div className="text-secondary small text-truncate">{section.content?.text || (section.type === 'html' ? 'HTML-код изолируется в sandbox iframe' : 'Содержимое секции')}</div></div><div className="col-auto"><div className="btn-list flex-nowrap"><button className="btn btn-sm btn-outline-secondary" title="Вверх" disabled={index === 0} onClick={() => moveSection(section.id, -1)}><IconArrowUp size={16} /></button><button className="btn btn-sm btn-outline-secondary" title="Вниз" disabled={index === orderedSections.length - 1} onClick={() => moveSection(section.id, 1)}><IconArrowDown size={16} /></button><label className="form-check form-switch mb-0"><input className="form-check-input" type="checkbox" checked={section.visible} onChange={e => toggleSection(section.id, e.target.checked)} aria-label="Видимость секции" /></label><button className="btn btn-sm btn-outline-secondary" onClick={() => openSection(section)}>Изменить</button><button className="btn btn-sm btn-outline-danger" onClick={() => removeSection(section.id)}><IconTrash size={16} /></button></div></div></div></div></div>)}
          {!orderedSections.length && <div className="empty"><div className="empty-icon"><IconPlus /></div><p className="empty-title">На странице пока нет секций</p><p className="empty-subtitle text-secondary">Добавьте Hero, текст, карточки, таблицу, галерею или HTML-блок.</p><button className="btn btn-primary" onClick={() => openSection()}>Добавить первую секцию</button></div>}
        </div></div>
        <div className="card"><div className="card-header"><h3 className="card-title">История версий</h3><button className="btn btn-sm btn-outline-secondary" onClick={() => { void loadVersions(); setHistoryModal(true) }}>Открыть историю</button></div><div className="card-body text-secondary small">Снимки хранятся в Firestore отдельно для каждой страницы и выбранного сайта.</div></div>
      </div> : <div className="card"><div className="empty"><p className="empty-title">Выберите страницу</p><p className="empty-subtitle text-secondary">Или создайте новую страницу для текущего сайта.</p></div></div>}</div>
    </div>

    {pageModal && <Modal title="Создать страницу" onClose={() => setPageModal(false)}><form onSubmit={createPage}><div className="mb-3"><label className="form-label" htmlFor="page-create-title">Название</label><input id="page-create-title" className="form-control" value={pageForm.title} onChange={e => setPageForm({ ...pageForm, title: sanitizeInputValue(e.target.value) })} required /></div><div className="mb-3"><label className="form-label" htmlFor="page-create-slug">Slug</label><input id="page-create-slug" className="form-control" value={pageForm.slug} onChange={e => setPageForm({ ...pageForm, slug: e.target.value })} placeholder="например, contacts" required /></div><div className="mb-3"><label className="form-label">Статус</label><select className="form-select" value={pageForm.status} onChange={e => setPageForm({ ...pageForm, status: e.target.value as 'draft' | 'published' })}><option value="draft">Черновик</option><option value="published">Опубликовано</option></select></div><div className="modal-footer px-0 pb-0"><button type="button" className="btn btn-outline-secondary" onClick={() => setPageModal(false)}>Отмена</button><button className="btn btn-primary" disabled={saving}>Создать</button></div></form></Modal>}

    {sectionModal && <Modal title={editingSectionId ? 'Редактировать секцию' : 'Новая секция'} onClose={() => setSectionModal(false)} wide><form onSubmit={saveSection}><div className="row g-3"><div className="col-md-6"><label className="form-label">Тип секции</label><select className="form-select" value={sectionForm.type} onChange={e => setSectionForm({ ...sectionForm, type: e.target.value as SectionType })}>{sectionTypes.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}</select></div><div className="col-md-6"><label className="form-label">Заголовок</label><input className="form-control" value={sectionForm.title} onChange={e => setSectionForm({ ...sectionForm, title: sanitizeInputValue(e.target.value) })} required /></div><div className="col-12"><label className="form-label">Надзаголовок</label><input className="form-control" value={sectionForm.content.eyebrow || ''} onChange={e => setSectionForm({ ...sectionForm, content: { ...sectionForm.content, eyebrow: sanitizeInputValue(e.target.value) } })} /></div><div className="col-12"><hr className="my-1" /><h4 className="mb-0">Оформление блока</h4><div className="text-secondary small">Параметры применяются и на опубликованной странице.</div></div><div className="col-md-4"><label className="form-label">Фон (HEX)</label><input className="form-control" placeholder="#17191d" value={sectionForm.design?.background || ''} onChange={e => setSectionForm({ ...sectionForm, design: { ...sectionForm.design, background: e.target.value } })} /></div><div className="col-md-4"><label className="form-label">Цвет текста</label><input className="form-control" placeholder="#ffffff" value={sectionForm.design?.color || ''} onChange={e => setSectionForm({ ...sectionForm, design: { ...sectionForm.design, color: e.target.value } })} /></div><div className="col-md-4"><label className="form-label">Выравнивание</label><select className="form-select" value={sectionForm.design?.textAlign || 'left'} onChange={e => setSectionForm({ ...sectionForm, design: { ...sectionForm.design, textAlign: e.target.value as 'left'|'center'|'right' } })}><option value="left">Слева</option><option value="center">По центру</option><option value="right">Справа</option></select></div><div className="col-md-3"><label className="form-label">Скругление, px</label><input className="form-control" type="number" min="0" max="240" value={sectionForm.design?.borderRadius ?? 0} onChange={e => setSectionForm({ ...sectionForm, design: { ...sectionForm.design, borderRadius: Number(e.target.value) } })} /></div><div className="col-md-3"><label className="form-label">Отступ сверху, px</label><input className="form-control" type="number" min="0" max="240" value={sectionForm.design?.paddingTop ?? 0} onChange={e => setSectionForm({ ...sectionForm, design: { ...sectionForm.design, paddingTop: Number(e.target.value) } })} /></div><div className="col-md-3"><label className="form-label">Отступ снизу, px</label><input className="form-control" type="number" min="0" max="240" value={sectionForm.design?.paddingBottom ?? 0} onChange={e => setSectionForm({ ...sectionForm, design: { ...sectionForm.design, paddingBottom: Number(e.target.value) } })} /></div><div className="col-md-3"><label className="form-label">Ширина, px (0 — авто)</label><input className="form-control" type="number" min="0" max="2400" value={sectionForm.design?.maxWidth ?? 0} onChange={e => setSectionForm({ ...sectionForm, design: { ...sectionForm.design, maxWidth: Number(e.target.value) } })} /></div><div className="col-12"><label className="form-label">{sectionForm.type === 'html' ? 'HTML-код (будет показан только в sandbox iframe без JavaScript)' : 'Текст / описание'}</label>{sectionForm.type === 'html' ? <textarea className="form-control font-monospace" rows={10} value={sectionForm.content.html || ''} onChange={e => setSectionForm({ ...sectionForm, content: { ...sectionForm.content, html: e.target.value } })} /> : <textarea className="form-control" rows={5} value={sectionForm.content.text || ''} onChange={e => setSectionForm({ ...sectionForm, content: { ...sectionForm.content, text: sanitizeInputValue(e.target.value, 'multilineText') } })} />}</div><div className="col-md-6"><label className="form-label">Изображение URL</label><div className="input-group"><input className="form-control" value={sectionForm.content.image || ''} onChange={e => setSectionForm({ ...sectionForm, content: { ...sectionForm.content, image: e.target.value } })} /><button type="button" className="btn btn-outline-primary" onClick={() => openMedia('section')}>Выбрать</button></div></div><div className="col-md-6"><label className="form-label">Текст кнопки</label><input className="form-control" value={sectionForm.content.buttonText || ''} onChange={e => setSectionForm({ ...sectionForm, content: { ...sectionForm.content, buttonText: sanitizeInputValue(e.target.value) } })} /></div><div className="col-12"><div className="d-flex align-items-center justify-content-between gap-2"><label className="form-label mb-0">Элементы секции</label><button type="button" className="btn btn-sm btn-outline-primary" onClick={addSectionItem}><IconPlus size={15} /> Добавить элемент</button></div><div className="text-secondary small mb-2">Карточки, строки таблицы и изображения редактируются здесь — JSON вручную вводить не нужно.</div>{visualItems.map((item, index) => <div className="card card-sm mb-2" key={index}><div className="card-body"><div className="d-flex justify-content-between align-items-center mb-2"><strong>Элемент {index + 1}</strong><button type="button" className="btn btn-sm btn-outline-danger" onClick={() => removeSectionItem(index)}><IconTrash size={15} /> Удалить</button></div><div className="row g-2"><div className="col-md-4"><label className="form-label">Заголовок</label><input className="form-control" value={item.title || ''} onChange={e => updateSectionItem(index, { title: e.target.value })} /></div><div className="col-md-4"><label className="form-label">Изображение URL</label><div className="input-group"><input className="form-control" value={item.image || ''} onChange={e => updateSectionItem(index, { image: e.target.value })} /><button type="button" className="btn btn-outline-primary" aria-label="Выбрать изображение" onClick={() => openMedia(index)}>Выбрать</button></div></div><div className="col-md-4"><label className="form-label">Значение таблицы</label><input className="form-control" value={item.value || ''} onChange={e => updateSectionItem(index, { value: e.target.value })} /></div><div className="col-12"><label className="form-label">Описание</label><textarea className="form-control" rows={2} value={item.text || ''} onChange={e => updateSectionItem(index, { text: e.target.value })} /></div></div></div></div>)}{!visualItems.length && <div className="text-secondary small py-3">Элементов пока нет.</div>}</div><div className="col-12"><label className="form-check form-switch"><input className="form-check-input" type="checkbox" checked={sectionForm.visible} onChange={e => setSectionForm({ ...sectionForm, visible: e.target.checked })} /><span className="form-check-label">Секция видима на странице</span></label></div></div><div className="modal-footer px-0 pb-0 mt-3"><button type="button" className="btn btn-outline-secondary" onClick={() => setSectionModal(false)}>Отмена</button><button className="btn btn-primary">Применить секцию</button></div></form></Modal>}

    {previewModal && draft && <Modal title={'Предпросмотр: ' + draft.title} onClose={() => setPreviewModal(false)} wide><div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3"><div className="text-secondary small">Предпросмотр текущего черновика · {activeSiteId}</div><div className="btn-group" role="group" aria-label="Размер предпросмотра"><button type="button" className={'btn btn-sm ' + (previewDevice === 'desktop' ? 'btn-primary' : 'btn-outline-secondary')} onClick={() => setPreviewDevice('desktop')}>ПК</button><button type="button" className={'btn btn-sm ' + (previewDevice === 'tablet' ? 'btn-primary' : 'btn-outline-secondary')} onClick={() => setPreviewDevice('tablet')}>Планшет</button><button type="button" className={'btn btn-sm ' + (previewDevice === 'mobile' ? 'btn-primary' : 'btn-outline-secondary')} onClick={() => setPreviewDevice('mobile')}>Телефон</button></div></div><div className="rl-page-preview mx-auto" style={{ width: previewDevice === 'mobile' ? '375px' : previewDevice === 'tablet' ? '768px' : '100%', maxWidth: '100%', minHeight: 420, padding: 16, background: '#101216', border: '1px solid var(--tblr-border-color)', borderRadius: 12, overflow: 'auto' }}>{orderedSections.filter(section => section.visible).map(section => <PreviewSection key={section.id} section={section} />)}{!orderedSections.some(section => section.visible) && <div className="empty"><p className="empty-title">Нет видимых секций</p></div>}</div></Modal>}

    {mediaOpen && <MediaLibraryModal onClose={() => setMediaOpen(false)} onSelect={mediaTarget === null ? undefined : selectMedia} />}
    {historyModal && <Modal title="История версий" onClose={() => setHistoryModal(false)}><div className="list-group list-group-flush">{versions.map(version => <div className="list-group-item" key={version.id}><div className="d-flex align-items-center justify-content-between gap-2"><div><strong>{version.label}</strong><div className="text-secondary small">{date(version.createdAt)}</div><div className="text-secondary small">Автор: {version.createdBy || '—'}</div></div><button className="btn btn-sm btn-outline-primary" disabled={saving} onClick={() => void rollback(version.id)}>Откатить</button></div></div>)}{!versions.length && <div className="empty"><p className="empty-title">Сохранённых версий пока нет</p><p className="empty-subtitle text-secondary">Создайте снимок кнопкой «Снимок версии».</p></div>}</div></Modal>}
  </div>
}
