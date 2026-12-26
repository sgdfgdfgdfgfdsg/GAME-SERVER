import { useEffect, useMemo, useRef, useState } from 'react'
import {
  IconArrowDown, IconArrowUp, IconBox, IconColumns, IconHistory,
  IconDeviceFloppy, IconEye, IconEyeOff, IconGripVertical, IconLayout, IconLayoutGrid,
  IconPhoto, IconPlus, IconRefresh, IconTrash, IconTypography, IconWorld,
} from '@tabler/icons-react'

export type BuilderItem = { title?: string; text?: string; image?: string; value?: string }
export type BuilderSection = {
  id: string
  type: 'hero' | 'text' | 'cards' | 'table' | 'gallery' | 'faq' | 'callout' | 'divider' | 'html'
  title: string
  visible: boolean
  order: number
  design?: {
    background?: string; color?: string; borderRadius?: number; paddingTop?: number
    paddingBottom?: number; maxWidth?: number; widthPercent?: number; minHeight?: number; columns?: number; float?: 'left' | 'right' | 'none'; textAlign?: 'left' | 'center' | 'right'
  }
  content: {
    text?: string; eyebrow?: string; buttonText?: string; buttonUrl?: string
    image?: string; html?: string; items?: BuilderItem[]
  }
}

type Device = 'desktop' | 'tablet' | 'mobile'
type Props = {
  pageKey: string
  sections: BuilderSection[]
  onChange: (sections: BuilderSection[]) => void
  onPickImage: (sectionId: string, itemIndex?: number) => void
  onSave: () => void
  onPublish: () => void
  onUnpublish: () => void
  dirty: boolean
  saving: boolean
  published: boolean
  language?: 'ru' | 'en'
  onLanguageChange?: (language: 'ru' | 'en') => void
}

const blockTypes: { type: BuilderSection['type']; label: string; description: string; icon: typeof IconLayout }[] = [
  { type: 'hero', label: 'Обложка', description: 'Заголовок, описание и кнопка', icon: IconLayout },
  { type: 'text', label: 'Текст', description: 'Текстовый информационный блок', icon: IconTypography },
  { type: 'cards', label: 'Карточки', description: 'Карточки услуг, серверов и преимуществ', icon: IconLayoutGrid },
  { type: 'table', label: 'Таблица', description: 'Строки с описаниями и значениями', icon: IconColumns },
  { type: 'gallery', label: 'Галерея', description: 'Изображения с подписями', icon: IconPhoto },
  { type: 'faq', label: 'FAQ', description: 'Вопросы и ответы', icon: IconLayoutGrid },
  { type: 'callout', label: 'Предупреждение', description: 'Важное сообщение или заметка', icon: IconBox },
  { type: 'divider', label: 'Разделитель', description: 'Линия и отступ', icon: IconColumns },
  { type: 'html', label: 'HTML', description: 'Изолированный HTML-блок', icon: IconWorld },
]

const clone = (value: BuilderSection[]) => value.map(section => ({
  ...section,
  ...(section.design ? { design: { ...section.design } } : {}),
  content: {
    ...section.content,
    ...(Array.isArray(section.content.items) ? { items: section.content.items.map(item => ({ ...item })) } : {}),
  },
}))

function newBlock(type: BuilderSection['type']): BuilderSection {
  const labels: Record<BuilderSection['type'], string> = {
    hero: 'Новая обложка', text: 'Новый текстовый блок', cards: 'Новые карточки',
    table: 'Новая таблица', gallery: 'Новая галерея', faq: 'Вопросы и ответы', callout: 'Важное сообщение', divider: 'Разделитель', html: 'HTML-блок',
  }
  return {
    id: crypto.randomUUID(), type, title: labels[type], visible: true, order: 0,
    design: { textAlign: 'left', paddingTop: 24, paddingBottom: 24, maxWidth: 0, widthPercent: 100, float: 'none', borderRadius: 12 },
    content: { text: '', eyebrow: '', buttonText: '', buttonUrl: '', image: '', html: '', items: [] },
  }
}

function CanvasBlock({ section, selected, device, onSelect, onInlineTitleChange, onInlineTextChange, onInlineItemChange }: {
  section: BuilderSection; selected: boolean; device: Device; onSelect: () => void
  onInlineTitleChange: (value: string) => void
  onInlineTextChange: (value: string) => void
  onInlineItemChange: (index: number, patch: Partial<BuilderItem>) => void
}) {
  const content = section.content || {}
  const design = section.design || {}
  const style: React.CSSProperties = {
    background: design.background || undefined, color: design.color || undefined,
    borderRadius: design.borderRadius ? design.borderRadius + 'px' : undefined,
    paddingTop: design.paddingTop ? design.paddingTop + 'px' : undefined,
    paddingBottom: design.paddingBottom ? design.paddingBottom + 'px' : undefined,
    maxWidth: design.maxWidth ? design.maxWidth + 'px' : undefined,
    textAlign: design.textAlign || 'left', margin: '0 auto 18px',
    minHeight: design.minHeight ? design.minHeight + 'px' : undefined,
    outline: selected ? '2px solid var(--tblr-primary)' : '1px solid var(--tblr-border-color)',
    outlineOffset: selected ? 2 : 0, cursor: 'pointer', opacity: section.visible ? 1 : .42,
  }
  return <article className="rl-builder-block" style={style} onClick={onSelect} aria-label={'Выбрать блок ' + section.title}>
    <div className="rl-builder-block-label">{section.title || 'Без названия'} <span>{blockTypes.find(item => item.type === section.type)?.label}</span></div>
    {section.type === 'hero' && <div className="rl-builder-hero" style={{ backgroundImage: content.image ? 'linear-gradient(90deg,rgba(0,0,0,.72),rgba(0,0,0,.18)),url("' + content.image.replace(/["'()]/g, '') + '")' : undefined }}>
      {content.eyebrow && <small>{content.eyebrow}</small>}<h1 contentEditable suppressContentEditableWarning onFocus={onSelect} onBlur={event => { const value = event.currentTarget.textContent || ''; if (value !== (section.title || 'Заголовок страницы')) onInlineTitleChange(value.slice(0, 160)) }}>{section.title || 'Заголовок страницы'}</h1>
      <p contentEditable suppressContentEditableWarning onFocus={onSelect} onBlur={event => { const value = event.currentTarget.textContent || ''; if (value !== (content.text || 'Добавьте описание блока в панели свойств.')) onInlineTextChange(value.slice(0, 12000)) }}>{content.text || 'Добавьте описание блока в панели свойств.'}</p>
      {content.buttonText && <span className="rl-builder-button">{content.buttonText}</span>}
    </div>}
    {section.type === 'text' && <div className="rl-builder-text"><h2 contentEditable={selected} suppressContentEditableWarning onBlur={event => { const value = event.currentTarget.textContent || ''; if (value !== (section.title || 'Заголовок блока')) onInlineTitleChange(value) }}>{section.title || 'Заголовок блока'}</h2><p contentEditable={selected} suppressContentEditableWarning onBlur={event => { const value = event.currentTarget.textContent || ''; if (value !== (content.text || 'Текстовый блок. Нажмите, чтобы изменить содержимое.')) onInlineTextChange(value) }}>{content.text || 'Текстовый блок. Нажмите, чтобы изменить содержимое.'}</p></div>}
    {(section.type === 'cards' || section.type === 'gallery') && <div className="rl-builder-content"><h2 contentEditable suppressContentEditableWarning onFocus={onSelect} onBlur={event => { const value = event.currentTarget.textContent || ''; if (value !== section.title) onInlineTitleChange(value.slice(0, 160)) }}>{section.title}</h2><div className={'rl-builder-cards ' + (device === 'mobile' ? 'is-mobile' : '')} style={{ gridTemplateColumns: device === 'mobile' ? '1fr' : 'repeat(' + (design.columns || 3) + ',minmax(0,1fr))' }}>
      {(content.items || []).length ? (content.items || []).map((item, index) => <div className="rl-builder-card" key={index}>{item.image && <img src={item.image} alt="" /> }<strong contentEditable={selected} suppressContentEditableWarning onBlur={event => { const value = event.currentTarget.textContent || ''; if (value !== (item.title || 'Название карточки')) onInlineItemChange(index, { title: value.slice(0, 160) }) }}>{item.title || 'Название карточки'}</strong><p contentEditable={selected} suppressContentEditableWarning onBlur={event => { const value = event.currentTarget.textContent || ''; if (value !== (item.text || 'Описание карточки')) onInlineItemChange(index, { text: value.slice(0, 2000) }) }}>{item.text || 'Описание карточки'}</p>{item.value && <small className="rl-builder-card-value">{item.value}</small>}</div>) : <div className="rl-builder-placeholder">Добавьте карточки в свойствах блока</div>}
    </div></div>}
    {section.type === 'table' && <div className="rl-builder-content"><h2 contentEditable suppressContentEditableWarning onFocus={onSelect} onBlur={event => { const value = event.currentTarget.textContent || ''; if (value !== section.title) onInlineTitleChange(value.slice(0, 160)) }}>{section.title}</h2><table><tbody>{(content.items || []).length ? (content.items || []).map((item, index) => <tr key={index}><td contentEditable suppressContentEditableWarning onFocus={onSelect} onBlur={event => { const value = event.currentTarget.textContent || ''; if (value !== (item.title || 'Позиция')) onInlineItemChange(index, { title: value.slice(0, 160) }) }}>{item.title || 'Позиция'}</td><td contentEditable suppressContentEditableWarning onFocus={onSelect} onBlur={event => { const value = event.currentTarget.textContent || ''; if (value !== (item.text || 'Описание')) onInlineItemChange(index, { text: value.slice(0, 2000) }) }}>{item.text || 'Описание'}</td><td contentEditable suppressContentEditableWarning onFocus={onSelect} onBlur={event => { const value = event.currentTarget.textContent || ''; if (value !== (item.value || 'Значение')) onInlineItemChange(index, { value: value.slice(0, 160) }) }}>{item.value || 'Значение'}</td></tr>) : <tr><td colSpan={3}>Добавьте строки таблицы в свойствах блока</td></tr>}</tbody></table></div>}
    {section.type === 'faq' && <div className="rl-builder-content"><h2>{section.title}</h2>{(content.items || []).length ? (content.items || []).map((item,index)=><details className="rl-builder-faq-item" key={index}><summary>{item.title || 'Вопрос'}</summary><p>{item.text || 'Ответ на вопрос'}</p></details>) : <div className="rl-builder-placeholder">Добавьте вопросы и ответы в свойствах блока</div>}</div>}
    {section.type === 'callout' && <div className="rl-builder-callout"><strong>{section.title}</strong><p>{content.text || 'Текст предупреждения или важной заметки'}</p></div>}
    {section.type === 'divider' && <div className="rl-builder-divider"><hr /></div>}
    {section.type === 'html' && <div className="rl-builder-content"><h3>{section.title}</h3>{content.html ? <iframe title={section.title || 'HTML-блок'} sandbox="" srcDoc={'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:14px system-ui;margin:12px;color:#222}img{max-width:100%}</style></head><body>' + content.html + '</body></html>'} style={{ width: '100%', minHeight: 180, border: 0, background: '#fff' }} /> : <div className="rl-builder-placeholder">Добавьте HTML-код в свойствах блока</div>}</div>}
  </article>
}

export function VisualPageBuilder({ pageKey, sections, onChange, onPickImage, onSave, onPublish, onUnpublish, dirty, saving, published, language = 'ru', onLanguageChange }: Props) {
  const ordered = useMemo(() => [...sections].sort((a, b) => a.order - b.order), [sections])
  const [selectedId, setSelectedId] = useState(ordered[0]?.id || '')
  const [device, setDevice] = useState<Device>('desktop')
  const [history, setHistory] = useState<BuilderSection[][]>([clone(ordered)])
  const [historyIndex, setHistoryIndex] = useState(0)
  const [dragId, setDragId] = useState('')
  const lastEmitted = useRef('')
  const textEditorRef = useRef<HTMLTextAreaElement | null>(null)
  const selected = ordered.find(section => section.id === selectedId) || null

  useEffect(() => {
    const next = clone(sections)
    setSelectedId(next[0]?.id || '')
    setHistory([next])
    setHistoryIndex(0)
    lastEmitted.current = JSON.stringify(next)
  }, [pageKey])

  useEffect(() => {
    const serialized = JSON.stringify(sections)
    if (serialized === lastEmitted.current) return
    const snapshot = clone(sections)
    setHistory(current => [...current.slice(0, historyIndex + 1), snapshot].slice(-50))
    setHistoryIndex(current => Math.min(current + 1, 49))
    lastEmitted.current = serialized
  }, [sections, historyIndex])

  function commit(next: BuilderSection[]) {
    const normalized = next.map((section, order) => ({ ...section, order }))
    const snapshot = clone(normalized)
    setHistory(current => [...current.slice(0, historyIndex + 1), snapshot].slice(-50))
    setHistoryIndex(current => Math.min(current + 1, 49))
    lastEmitted.current = JSON.stringify(normalized)
    onChange(normalized)
  }

  function updateSelected(patch: Partial<BuilderSection>) {
    if (!selected) return
    commit(ordered.map(section => section.id === selected.id ? {
      ...section, ...patch,
      content: patch.content ? { ...section.content, ...patch.content } : section.content,
      design: patch.design ? { ...section.design, ...patch.design } : section.design,
    } : section))
  }

  function updateItem(index: number, patch: Partial<BuilderItem>) {
    if (!selected) return
    const items = (selected.content.items || []).map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item)
    updateSelected({ content: { items } })
  }

  function formatText(prefix: string, suffix = prefix) {
    if (!selected) return
    const input = textEditorRef.current
    if (!input) return
    const value = selected.content.text || ''
    const start = input.selectionStart
    const end = input.selectionEnd
    const next = value.slice(0, start) + prefix + value.slice(start, end) + suffix + value.slice(end)
    updateSelected({ content: { text: next } })
    window.setTimeout(() => { input.focus(); input.setSelectionRange(start + prefix.length, end + prefix.length) }, 0)
  }

  function addBlock(type: BuilderSection['type']) {
    if (ordered.length >= 50) return
    const section = newBlock(type)
    commit([...ordered, section])
    setSelectedId(section.id)
  }

  function duplicateSelected() {
    if (!selected || ordered.length >= 50) return
    const index = ordered.findIndex(section => section.id === selected.id)
    const copy: BuilderSection = { ...clone([selected])[0], id: crypto.randomUUID(), title: (selected.title || 'Блок') + ' (копия)', order: index + 1 }
    const next = [...ordered]
    next.splice(index + 1, 0, copy)
    commit(next)
    setSelectedId(copy.id)
  }

  function removeSelected() {
    if (!selected || !window.confirm('Удалить блок «' + selected.title + '»?')) return
    const next = ordered.filter(section => section.id !== selected.id)
    commit(next)
    setSelectedId(next[0]?.id || '')
  }

  function move(fromId: string, toId: string) {
    if (!fromId || !toId || fromId === toId) return
    const next = [...ordered]
    const from = next.findIndex(section => section.id === fromId)
    const to = next.findIndex(section => section.id === toId)
    if (from < 0 || to < 0) return
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    commit(next)
  }

  function undo() {
    if (historyIndex <= 0) return
    const index = historyIndex - 1
    setHistoryIndex(index)
    lastEmitted.current = JSON.stringify(history[index])
    onChange(clone(history[index]))
  }

  function redo() {
    if (historyIndex >= history.length - 1) return
    const index = historyIndex + 1
    setHistoryIndex(index)
    lastEmitted.current = JSON.stringify(history[index])
    onChange(clone(history[index]))
  }

  return <section className="rl-visual-builder">
    <header className="rl-builder-toolbar">
      <div><strong>Визуальный редактор</strong><small>{ordered.length} блоков · {dirty ? 'Есть несохранённые изменения' : 'Все изменения сохранены'}</small></div>
      <div className="rl-builder-toolbar-actions">
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={undo} disabled={historyIndex <= 0} title="Отменить"><IconHistory size={16} /> Отменить</button>
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={redo} disabled={historyIndex >= history.length - 1} title="Повторить"><IconRefresh size={16} /> Повторить</button>
        <div className="btn-group btn-group-sm">
          {(['desktop', 'tablet', 'mobile'] as Device[]).map(value => <button type="button" key={value} className={'btn ' + (device === value ? 'btn-primary' : 'btn-outline-secondary')} onClick={() => setDevice(value)}>{value === 'desktop' ? 'ПК' : value === 'tablet' ? 'Планшет' : 'Телефон'}</button>)}
        </div>
        {onLanguageChange && <div className="btn-group btn-group-sm" aria-label="Язык предпросмотра"><button type="button" className={'btn ' + (language === 'ru' ? 'btn-primary' : 'btn-outline-secondary')} onClick={() => onLanguageChange('ru')}>RU</button><button type="button" className={'btn ' + (language === 'en' ? 'btn-primary' : 'btn-outline-secondary')} onClick={() => onLanguageChange('en')}>EN</button></div>}
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onSave} disabled={saving}><IconDeviceFloppy size={16} /> Сохранить</button>
        <button type="button" className={'btn btn-sm ' + (published ? 'btn-outline-warning' : 'btn-primary')} onClick={published ? onUnpublish : onPublish} disabled={saving}>{published ? 'Снять с публикации' : 'Опубликовать'}</button>
      </div>
    </header>

    <div className="rl-builder-workspace">
      <aside className="rl-builder-sidebar rl-builder-library">
        <div className="rl-builder-panel-title">Библиотека блоков</div>
        {blockTypes.map(item => <button type="button" key={item.type} className="rl-builder-add-block" onClick={() => addBlock(item.type)} disabled={ordered.length >= 50}>
          <item.icon size={19} /><span><strong>{item.label}</strong><small>{item.description}</small></span><IconPlus size={16} />
        </button>)}
        <div className="rl-builder-panel-title mt-3">Структура страницы</div>
        <div className="rl-builder-layer-list">
          {ordered.map((section, index) => <div key={section.id} className={'rl-builder-layer ' + (selectedId === section.id ? 'is-active' : '')}>
            <button type="button" onClick={() => setSelectedId(section.id)}><IconGripVertical size={15} /><span>{index + 1}. {section.title || 'Без названия'}</span></button>
            <button type="button" title={section.visible ? 'Скрыть' : 'Показать'} onClick={() => commit(ordered.map(item => item.id === section.id ? { ...item, visible: !item.visible } : item))}>{section.visible ? <IconEye size={15} /> : <IconEyeOff size={15} />}</button>
          </div>)}
          {!ordered.length && <p className="text-secondary small">Добавьте первый блок из библиотеки.</p>}
        </div>
      </aside>

      <main className="rl-builder-canvas-wrap">
        <div className="rl-builder-canvas-meta"><span>Предпросмотр страницы</span><span>{device === 'desktop' ? 'Ширина 100%' : device === 'tablet' ? '768 px' : '375 px'}</span></div>
        <div className={'rl-builder-canvas is-' + device} style={{ display: 'flow-root' }}>
          {ordered.filter(section => section.visible).map(section => <div key={section.id}
            draggable onDragStart={() => setDragId(section.id)} onDragOver={event => event.preventDefault()}
            onDrop={() => { move(dragId, section.id); setDragId('') }} onDragEnd={() => setDragId('')}
            className={selectedId === section.id ? 'is-selected' : ''} style={{ width: device === 'mobile' ? '100%' : section.design?.widthPercent && section.design.widthPercent < 100 ? section.design.widthPercent + '%' : '100%', float: device === 'mobile' ? 'none' : section.design?.float === 'left' || section.design?.float === 'right' ? section.design.float : 'none', clear: device === 'mobile' || (section.design?.float !== 'left' && section.design?.float !== 'right') ? 'both' : undefined, boxSizing: 'border-box' }}>
            <CanvasBlock section={section} selected={selectedId === section.id} device={device} onSelect={() => setSelectedId(section.id)} onInlineTitleChange={value => updateSelected({ title: value })} onInlineTextChange={value => updateSelected({ content: { text: value } })} onInlineItemChange={(index, patch) => updateItem(index, patch)} />
          </div>)}
          {!ordered.length && <div className="rl-builder-empty"><IconBox size={34} /><strong>Страница пока пустая</strong><span>Добавьте блок слева, и он появится здесь.</span></div>}
        </div>
      </main>

      <aside className="rl-builder-sidebar rl-builder-inspector">
        <div className="rl-builder-panel-title">Свойства элемента</div>
        {!selected ? <p className="text-secondary small">Выберите блок на странице или в структуре слева.</p> : <>
          <div className="rl-builder-selected-type">{blockTypes.find(item => item.type === selected.type)?.label}</div>
          <label className="form-label">Название блока</label>
          <input className="form-control form-control-sm mb-3" value={selected.title} maxLength={160} onChange={event => updateSelected({ title: event.target.value })} />
          {selected.type !== 'html' && <>
            {selected.type === 'hero' && <><label className="form-label">Надзаголовок</label><input className="form-control form-control-sm mb-3" value={selected.content.eyebrow || ''} maxLength={160} onChange={event => updateSelected({ content: { eyebrow: event.target.value } })} /></>}
            <label className="form-label">{selected.type === 'hero' ? 'Описание' : 'Текст'}</label>
            <div className="rl-builder-markdown-toolbar mb-2"><button type="button" onClick={() => formatText('**')} title="Жирный">B</button><button type="button" onClick={() => formatText('*')} title="Курсив">I</button><button type="button" onClick={() => formatText('## ', '')} title="Заголовок">H2</button><button type="button" onClick={() => formatText('- ', '')} title="Список">• Список</button><button type="button" onClick={() => formatText('[', '](https://)')} title="Ссылка">Ссылка</button></div><textarea ref={textEditorRef} className="form-control form-control-sm mb-3" rows={4} maxLength={12000} value={selected.content.text || ''} onChange={event => updateSelected({ content: { text: event.target.value } })} />
          </>}
          {selected.type === 'html' && <><label className="form-label">HTML-код</label><textarea className="form-control form-control-sm mb-3 font-monospace" rows={8} maxLength={30000} value={selected.content.html || ''} onChange={event => updateSelected({ content: { html: event.target.value } })} /></>}
          {selected.type === 'hero' && <>
            <label className="form-label">Фоновое изображение</label><div className="input-group input-group-sm mb-3"><input className="form-control" value={selected.content.image || ''} maxLength={2048} onChange={event => updateSelected({ content: { image: event.target.value } })} /><button type="button" className="btn btn-outline-secondary" onClick={() => onPickImage(selected.id)}>Выбрать</button></div>
            <label className="form-label">Текст кнопки</label><input className="form-control form-control-sm mb-2" value={selected.content.buttonText || ''} maxLength={80} onChange={event => updateSelected({ content: { buttonText: event.target.value } })} />
            <label className="form-label">Ссылка кнопки</label><input className="form-control form-control-sm mb-3" value={selected.content.buttonUrl || ''} maxLength={2048} onChange={event => updateSelected({ content: { buttonUrl: event.target.value } })} />
          </>}
          {['cards', 'gallery', 'table', 'faq'].includes(selected.type) && <div className="rl-builder-items">
            <div className="d-flex align-items-center justify-content-between mb-2"><strong className="small">Элементы</strong><button type="button" className="btn btn-sm btn-outline-primary" disabled={(selected.content.items || []).length >= 30} onClick={() => updateSelected({ content: { items: [...(selected.content.items || []), { title: '', text: '', image: '', value: '' }] } })}><IconPlus size={14} /> Добавить</button></div>
            {(selected.content.items || []).map((item, index) => <div className="rl-builder-item-editor" key={index}>
              <div className="d-flex justify-content-between align-items-center mb-2"><strong className="small">Элемент {index + 1}</strong><button type="button" className="btn btn-sm btn-ghost-danger" onClick={() => updateSelected({ content: { items: (selected.content.items || []).filter((_, i) => i !== index) } })}><IconTrash size={14} /></button></div>
              <label className="form-label">Заголовок</label><input className="form-control form-control-sm mb-2" value={item.title || ''} maxLength={160} onChange={event => updateItem(index, { title: event.target.value })} />
              <label className="form-label">Описание</label><textarea className="form-control form-control-sm mb-2" rows={2} maxLength={2000} value={item.text || ''} onChange={event => updateItem(index, { text: event.target.value })} />
              {selected.type !== 'table' && selected.type !== 'faq' && <><label className="form-label">Изображение</label><div className="input-group input-group-sm mb-2"><input className="form-control" value={item.image || ''} maxLength={2048} onChange={event => updateItem(index, { image: event.target.value })} /><button type="button" className="btn btn-outline-secondary" onClick={() => onPickImage(selected.id, index)}>Выбрать</button></div></>}
              {(selected.type === 'table' || selected.type === 'cards') && <><label className="form-label">{selected.type === 'cards' ? 'Цена / значение' : 'Значение'}</label><input className="form-control form-control-sm mb-2" value={item.value || ''} maxLength={160} onChange={event => updateItem(index, { value: event.target.value })} /></>}
            </div>)}
          </div>}
          <hr />
          <div className="rl-builder-panel-title">Оформление</div>
          <label className="form-label">Фон блока</label><input type="text" className="form-control form-control-sm mb-2" placeholder="#17191d или transparent" value={selected.design?.background || ''} onChange={event => updateSelected({ design: { background: event.target.value } })} />
          <label className="form-label">Цвет текста</label><input type="text" className="form-control form-control-sm mb-2" placeholder="#ffffff" value={selected.design?.color || ''} onChange={event => updateSelected({ design: { color: event.target.value } })} />
          <label className="form-label">Выравнивание</label><select className="form-select form-select-sm mb-2" value={selected.design?.textAlign || 'left'} onChange={event => updateSelected({ design: { textAlign: event.target.value as 'left' | 'center' | 'right' } })}><option value="left">Слева</option><option value="center">По центру</option><option value="right">Справа</option></select>
          {['cards', 'gallery'].includes(selected.type) && <><label className="form-label">Колонки карточек</label><select className="form-select form-select-sm mb-2" value={selected.design?.columns || 3} onChange={event => updateSelected({ design: { columns: Number(event.target.value) } })}><option value="1">1 колонка</option><option value="2">2 колонки</option><option value="3">3 колонки</option><option value="4">4 колонки</option></select></>}
          <label className="form-label">Ширина блока, %</label><input type="number" min="20" max="100" className="form-control form-control-sm mb-2" value={selected.design?.widthPercent ?? 100} onChange={event => updateSelected({ design: { widthPercent: Number(event.target.value) } })} />
          <label className="form-label">Расположение</label><select className="form-select form-select-sm mb-2" value={selected.design?.float || 'none'} onChange={event => updateSelected({ design: { float: event.target.value as 'left' | 'right' | 'none' } })}><option value="none">Отдельной строкой</option><option value="left">Слева</option><option value="right">Справа</option></select>
          <label className="form-label">Минимальная высота, px</label><input type="number" min="0" max="2400" className="form-control form-control-sm mb-2" value={selected.design?.minHeight || 0} onChange={event => updateSelected({ design: { minHeight: Number(event.target.value) } })} />
          <label className="form-label">Ширина контента, px (0 = авто)</label><input type="number" min="0" max="2400" className="form-control form-control-sm mb-2" value={selected.design?.maxWidth || 0} onChange={event => updateSelected({ design: { maxWidth: Number(event.target.value) } })} />
          <div className="row g-2"><div className="col-6"><label className="form-label">Отступ сверху</label><input type="number" min="0" max="2400" className="form-control form-control-sm" value={selected.design?.paddingTop || 0} onChange={event => updateSelected({ design: { paddingTop: Number(event.target.value) } })} /></div><div className="col-6"><label className="form-label">Отступ снизу</label><input type="number" min="0" max="2400" className="form-control form-control-sm" value={selected.design?.paddingBottom || 0} onChange={event => updateSelected({ design: { paddingBottom: Number(event.target.value) } })} /></div></div>
          <label className="form-label mt-2">Скругление, px</label><input type="number" min="0" max="240" className="form-control form-control-sm mb-3" value={selected.design?.borderRadius || 0} onChange={event => updateSelected({ design: { borderRadius: Number(event.target.value) } })} />
          <div className="d-flex gap-2"><button type="button" className="btn btn-sm btn-outline-secondary flex-fill" onClick={() => move(selected.id, ordered[Math.max(0, ordered.findIndex(item => item.id === selected.id) - 1)]?.id)}><IconArrowUp size={15} /> Вверх</button><button type="button" className="btn btn-sm btn-outline-secondary flex-fill" onClick={() => move(selected.id, ordered[Math.min(ordered.length - 1, ordered.findIndex(item => item.id === selected.id) + 1)]?.id)}><IconArrowDown size={15} /> Вниз</button></div>
          <button type="button" className="btn btn-sm btn-outline-primary w-100 mt-2" onClick={duplicateSelected}><IconPlus size={15} /> Дублировать блок</button>
          <button type="button" className="btn btn-sm btn-outline-danger w-100 mt-2" onClick={removeSelected}><IconTrash size={15} /> Удалить блок</button>
        </>}
      </aside>
    </div>
  </section>
}
