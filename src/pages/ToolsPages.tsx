import { useMemo, useState, type ReactNode } from "react";
import {
  BIND_PRESETS, DATA_CHECKED, EXPLOSIVES, KEY_NAMES, RAW, RAID_TARGETS, RECIPES, RECYCLABLES, SAFE_ZONE_FACTOR, YIELD_NAMES,
  type ExplosiveKey, type Lang,
} from "../data/rustTools";

const TOOLS = [
  { slug: "raid", icon: "💥", ru: ["Рейд-калькулятор", "Сколько C4, ракет и сумок нужно на стены и двери, и во сколько это обойдётся в сере и угле."], en: ["Raid calculator", "How many C4, rockets and satchels your walls and doors need, and what it costs in sulfur and charcoal."] },
  { slug: "recycler", icon: "♻️", ru: ["Переработчик", "Что вы получите из предметов в переработчике: обычном и в безопасной зоне."], en: ["Recycler", "What items give in the recycler, standard and safe zone."] },
  { slug: "craft", icon: "🛠️", ru: ["Крафт-калькулятор", "Полный список ресурсов для крафта, включая цепочки: порох, взрывчатка, C4, ракеты, оружие."], en: ["Craft calculator", "The full raw-resource list for a craft, including chains: gunpowder, explosives, C4, rockets, weapons."] },
  { slug: "binds", icon: "⌨️", ru: ["Бинды", "Конструктор команд для консоли F1: выберите клавишу и действие, скопируйте готовую строку."], en: ["Binds", "A command builder for the F1 console: pick a key and an action, copy the ready line."] },
] as const;

export const toolsMeta: Record<string, { title: string; description: string }> = {
  "/tools": { title: "Инструменты для Rust — калькуляторы и бинды", description: "Рейд-калькулятор, переработчик, крафт-калькулятор и бинды для Rust от Rusty.Lub." },
  "/tools/raid": { title: "Рейд-калькулятор Rust — C4, ракеты, сера", description: "Посчитайте, сколько C4, ракет и сумок нужно для рейда и сколько серы и угля это стоит." },
  "/tools/recycler": { title: "Переработчик Rust — что даёт предмет", description: "Таблица переработки Rust: скрап, МВК, фрагменты и компоненты, обычный переработчик и безопасная зона." },
  "/tools/craft": { title: "Крафт-калькулятор Rust", description: "Сколько ресурсов нужно для крафта оружия, C4, ракет и других предметов Rust." },
  "/tools/binds": { title: "Бинды Rust — конструктор команд", description: "Соберите команду bind для консоли Rust и скопируйте её одним кликом." },
  "/en/tools": { title: "Rust Tools — calculators and binds", description: "Raid calculator, recycler, crafting calculator and binds for Rust by Rusty.Lub." },
  "/en/tools/raid": { title: "Rust Raid Calculator — C4, rockets, sulfur", description: "Work out how many C4, rockets and satchels a raid needs and what it costs in sulfur and charcoal." },
  "/en/tools/recycler": { title: "Rust Recycler — what each item gives", description: "Rust recycling yields: scrap, HQM, fragments and components, standard and safe zone recycler." },
  "/en/tools/craft": { title: "Rust Crafting Calculator", description: "Raw resources needed to craft weapons, C4, rockets and other Rust items." },
  "/en/tools/binds": { title: "Rust Binds — command builder", description: "Build a Rust console bind command and copy it in one click." },
};

const tr = (lang: Lang, ru: string, en: string) => (lang === "ru" ? ru : en);
const num = (n: number, lang: Lang) => Math.round(n).toLocaleString(lang === "ru" ? "ru-RU" : "en-US");

function Shell({ lang, title, lead, back, children }: { lang: Lang; title: string; lead: string; back?: boolean; children: ReactNode }) {
  const p = lang === "en" ? "/en" : "";
  return <section className="content-section page-section page-tools">
    <div className="section-heading page-heading"><div><h1>{title}</h1><p className="page-lead">{lead}</p></div></div>
    {back && <a className="tl-back" href={p + "/tools"}>{tr(lang, "← Все инструменты", "← All tools")}</a>}
    {children}
    <p className="tl-note">{tr(lang, `Данные из открытых справочников Rust, проверены ${DATA_CHECKED}. После патчей значения могут измениться: сверяйтесь с игрой. Для стен показаны значения «с твёрдой стороны», с мягкой стороны взрывчатки нужно меньше.`, `Data from public Rust references, checked ${DATA_CHECKED}. Values can change after patches: verify in game. Wall figures are for the hard side; the soft side needs fewer explosives.`)}</p>
  </section>;
}

export function ToolsHub({ lang }: { lang: Lang }) {
  const p = lang === "en" ? "/en" : "";
  return <section className="content-section page-section page-tools">
    <div className="section-heading page-heading"><div><h1>{tr(lang, "Инструменты", "Tools")}</h1><p className="page-lead">{tr(lang, "Калькуляторы и справочники для Rust: считайте рейды, крафт и переработку, собирайте бинды.", "Calculators and references for Rust: plan raids, crafts and recycling, build binds.")}</p></div></div>
    <div className="tl-grid">
      {TOOLS.map((t) => <a key={t.slug} className="tl-card" href={`${p}/tools/${t.slug}`}>
        <span className="tl-icon" aria-hidden="true">{t.icon}</span>
        <h2>{t[lang][0]}</h2><p>{t[lang][1]}</p>
        <span className="tl-open">{tr(lang, "Открыть →", "Open →")}</span>
      </a>)}
    </div>
    <p className="tl-note">{tr(lang, "Нужна ещё какая-то утилита? Напишите нам в Discord.", "Need another tool? Tell us on Discord.")}</p>
  </section>;
}

/* ---------------- Raid ---------------- */
export function RaidTool({ lang }: { lang: Lang }) {
  const [rows, setRows] = useState<Record<string, number>>({ "stone-wall": 2, "wood-door": 1 });
  const [method, setMethod] = useState<"best" | ExplosiveKey>("best");
  const [reserve, setReserve] = useState(true);
  const set = (id: string, v: number) => setRows((r) => ({ ...r, [id]: Math.max(0, Math.min(99, v || 0)) }));
  const result = useMemo(() => {
    const keys = Object.keys(EXPLOSIVES) as ExplosiveKey[];
    const used: Record<ExplosiveKey, number> = { c4: 0, rocket: 0, satchel: 0 };
    const lines: { id: string; qty: number; key: ExplosiveKey; count: number; sulfur: number }[] = [];
    for (const target of RAID_TARGETS) {
      const qty = rows[target.id] || 0;
      if (!qty) continue;
      const options = keys.filter((k) => target.counts[k] != null);
      const pick = method === "best" ? options.sort((a, b) => target.counts[a]! * EXPLOSIVES[a].sulfur - target.counts[b]! * EXPLOSIVES[b].sulfur)[0]
        : (target.counts[method] != null ? method : options.sort((a, b) => target.counts[a]! * EXPLOSIVES[a].sulfur - target.counts[b]! * EXPLOSIVES[b].sulfur)[0]);
      const count = target.counts[pick]! * qty;
      used[pick] += count;
      lines.push({ id: target.id, qty, key: pick, count, sulfur: count * EXPLOSIVES[pick].sulfur });
    }
    const k = reserve ? 1.2 : 1;
    const totals = keys.map((key) => ({ key, count: Math.ceil(used[key] * k) }));
    const sulfur = totals.reduce((s, t) => s + t.count * EXPLOSIVES[t.key].sulfur, 0);
    const charcoal = totals.reduce((s, t) => s + t.count * EXPLOSIVES[t.key].charcoal, 0);
    return { lines, totals, sulfur, charcoal };
  }, [rows, method, reserve]);

  return <Shell lang={lang} back title={tr(lang, "Рейд-калькулятор", "Raid calculator")} lead={tr(lang, "Укажите, сколько стен и дверей нужно пробить.", "Enter how many walls and doors you need to break.")}>
    <div className="tl-layout">
      <div className="tl-panel">
        <h2>{tr(lang, "Что ломаем", "Targets")}</h2>
        <ul className="tl-rows">
          {RAID_TARGETS.map((t) => <li key={t.id}>
            <span>{t.name[lang]}<small>{num(t.hp, lang)} HP</small></span>
            <div className="tl-stepper">
              <button type="button" aria-label="−" onClick={() => set(t.id, (rows[t.id] || 0) - 1)}>−</button>
              <input inputMode="numeric" aria-label={t.name[lang]} value={rows[t.id] || 0} onChange={(e) => set(t.id, parseInt(e.target.value, 10))} />
              <button type="button" aria-label="+" onClick={() => set(t.id, (rows[t.id] || 0) + 1)}>+</button>
            </div>
          </li>)}
        </ul>
        <h2>{tr(lang, "Чем ломаем", "Method")}</h2>
        <div className="tl-chips" role="group">
          {(["best", "c4", "rocket", "satchel"] as const).map((m) => <button type="button" key={m} aria-pressed={method === m} onClick={() => setMethod(m)}>{m === "best" ? tr(lang, "Самое дешёвое", "Cheapest") : EXPLOSIVES[m].name[lang]}</button>)}
        </div>
        <label className="tl-check"><input type="checkbox" checked={reserve} onChange={(e) => setReserve(e.target.checked)} />{tr(lang, "Запас +20% (осечки сумок, промахи)", "+20% reserve (duds, misses)")}</label>
      </div>
      <div className="tl-panel tl-result">
        <h2>{tr(lang, "Итого", "Total")}</h2>
        {result.lines.length === 0 ? <p className="tl-empty">{tr(lang, "Добавьте цели слева.", "Add targets on the left.")}</p> : <>
          <div className="tl-kpis">
            <div><b>{num(result.sulfur, lang)}</b><span>{tr(lang, "серы", "sulfur")}</span></div>
            <div><b>{num(result.charcoal, lang)}</b><span>{tr(lang, "угля", "charcoal")}</span></div>
          </div>
          <ul className="tl-list">
            {result.totals.filter((t) => t.count > 0).map((t) => <li key={t.key}><span>{EXPLOSIVES[t.key].name[lang]}</span><b>× {num(t.count, lang)}</b></li>)}
          </ul>
          <h3>{tr(lang, "По целям", "By target")}</h3>
          <ul className="tl-list tl-list-dim">
            {result.lines.map((l) => <li key={l.id}><span>{RAID_TARGETS.find((t) => t.id === l.id)!.name[lang]} × {l.qty}</span><b>{l.count} {EXPLOSIVES[l.key].name[lang]}</b></li>)}
          </ul>
        </>}
      </div>
    </div>
  </Shell>;
}

/* ---------------- Craft ---------------- */
function resolve(id: string, qty: number, acc: Record<string, number>) {
  const r = RECIPES[id];
  if (!r) { acc[id] = (acc[id] || 0) + qty; return; }
  for (const [k, v] of Object.entries(r.needs)) resolve(k, v * qty, acc);
}
export function CraftTool({ lang }: { lang: Lang }) {
  const ids = Object.keys(RECIPES);
  const [id, setId] = useState("c4");
  const [qty, setQty] = useState(1);
  const raw = useMemo(() => { const a: Record<string, number> = {}; resolve(id, Math.max(1, qty), a); return Object.entries(a).sort((x, y) => y[1] - x[1]); }, [id, qty]);
  const direct = Object.entries(RECIPES[id].needs);
  return <Shell lang={lang} back title={tr(lang, "Крафт-калькулятор", "Craft calculator")} lead={tr(lang, "Выберите предмет и количество: покажем все ресурсы вплоть до базовых.", "Pick an item and amount: we show every resource down to the raw ones.")}>
    <div className="tl-layout">
      <div className="tl-panel">
        <h2>{tr(lang, "Предмет", "Item")}</h2>
        <div className="tl-chips">{ids.map((i) => <button type="button" key={i} aria-pressed={id === i} onClick={() => setId(i)}>{RECIPES[i].name[lang]}</button>)}</div>
        <h2>{tr(lang, "Количество", "Amount")}</h2>
        <div className="tl-stepper"><button type="button" aria-label="−" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
          <input inputMode="numeric" aria-label={tr(lang, "Количество", "Amount")} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(999, parseInt(e.target.value, 10) || 1)))} />
          <button type="button" aria-label="+" onClick={() => setQty(Math.min(999, qty + 1))}>+</button></div>
        <h3>{tr(lang, "Рецепт на 1 шт.", "Recipe for 1")}</h3>
        <ul className="tl-list tl-list-dim">{direct.map(([k, v]) => <li key={k}><span>{(RECIPES[k]?.name ?? RAW[k])[lang]}</span><b>× {num(v, lang)}</b></li>)}</ul>
      </div>
      <div className="tl-panel tl-result">
        <h2>{tr(lang, "Нужно ресурсов", "Raw resources")}</h2>
        <ul className="tl-list">{raw.map(([k, v]) => <li key={k}><span>{RAW[k]?.[lang] ?? k}</span><b>{num(v, lang)}</b></li>)}</ul>
      </div>
    </div>
  </Shell>;
}

/* ---------------- Recycler ---------------- */
export function RecyclerTool({ lang }: { lang: Lang }) {
  const [qty, setQty] = useState<Record<string, number>>({ metalpipe: 10 });
  const [safe, setSafe] = useState(false);
  const f = safe ? SAFE_ZONE_FACTOR : 1;
  const totals = useMemo(() => {
    const a: Record<string, number> = {};
    for (const it of RECYCLABLES) { const n = qty[it.id] || 0; if (!n) continue; for (const y of it.out) a[y.item] = (a[y.item] || 0) + y.amount * (y.chance ?? 1) * n * f; }
    return Object.entries(a).sort((x, y) => y[1] - x[1]);
  }, [qty, f]);
  const set = (id: string, v: number) => setQty((q) => ({ ...q, [id]: Math.max(0, Math.min(9999, v || 0)) }));
  return <Shell lang={lang} back title={tr(lang, "Переработчик", "Recycler")} lead={tr(lang, "Добавьте предметы и узнайте, сколько ресурсов получите.", "Add items to see how many resources you get.")}>
    <div className="tl-layout">
      <div className="tl-panel">
        <h2>{tr(lang, "Тип переработчика", "Recycler type")}</h2>
        <div className="tl-chips" role="group">
          <button type="button" aria-pressed={!safe} onClick={() => setSafe(false)}>{tr(lang, "Обычный (монументы)", "Standard (monuments)")}</button>
          <button type="button" aria-pressed={safe} onClick={() => setSafe(true)}>{tr(lang, "Безопасная зона", "Safe zone")}</button>
        </div>
        <h2>{tr(lang, "Предметы", "Items")}</h2>
        <ul className="tl-rows">{RECYCLABLES.map((it) => <li key={it.id}><span>{it.name[lang]}</span>
          <div className="tl-stepper"><button type="button" aria-label="−" onClick={() => set(it.id, (qty[it.id] || 0) - 1)}>−</button>
            <input inputMode="numeric" aria-label={it.name[lang]} value={qty[it.id] || 0} onChange={(e) => set(it.id, parseInt(e.target.value, 10))} />
            <button type="button" aria-label="+" onClick={() => set(it.id, (qty[it.id] || 0) + 1)}>+</button></div></li>)}</ul>
      </div>
      <div className="tl-panel tl-result">
        <h2>{tr(lang, "Вы получите", "You get")}</h2>
        {totals.length === 0 ? <p className="tl-empty">{tr(lang, "Добавьте предметы слева.", "Add items on the left.")}</p>
          : <ul className="tl-list">{totals.map(([k, v]) => <li key={k}><span>{YIELD_NAMES[k][lang]}</span><b>≈ {num(v, lang)}</b></li>)}</ul>}
        <p className="tl-note">{tr(lang, "Это среднее значение: редкие компоненты выпадают с шансом.", "These are averages: rare outputs drop with a chance.")}</p>
      </div>
    </div>
  </Shell>;
}

/* ---------------- Binds ---------------- */
export function BindsTool({ lang }: { lang: Lang }) {
  const [key, setKey] = useState("f5");
  const [preset, setPreset] = useState(BIND_PRESETS[0].id);
  const base = BIND_PRESETS.find((p) => p.id === preset)!;
  const [cmd, setCmd] = useState(base.cmd);
  const [copied, setCopied] = useState(false);
  const line = `bind ${key} "${cmd.replace(/"/g, "'")}"`;
  const choose = (id: string) => { setPreset(id); setCmd(BIND_PRESETS.find((p) => p.id === id)!.cmd); };
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ } };
  return <Shell lang={lang} back title={tr(lang, "Бинды", "Binds")} lead={tr(lang, "Соберите команду и вставьте её в консоль (F1).", "Build a command and paste it into the console (F1).")}>
    <div className="tl-layout">
      <div className="tl-panel">
        <h2>{tr(lang, "Действие", "Action")}</h2>
        <div className="tl-chips">{BIND_PRESETS.map((p) => <button type="button" key={p.id} aria-pressed={preset === p.id} onClick={() => choose(p.id)}>{p.label[lang]}</button>)}</div>
        {base.note && <p className="tl-note">{base.note[lang]}</p>}
        <h2>{tr(lang, "Команда", "Command")}</h2>
        <input className="tl-text" value={cmd} onChange={(e) => setCmd(e.target.value)} aria-label={tr(lang, "Команда", "Command")} spellCheck={false} />
        <h2>{tr(lang, "Клавиша", "Key")}</h2>
        <select className="tl-text" value={key} onChange={(e) => setKey(e.target.value)} aria-label={tr(lang, "Клавиша", "Key")}>{KEY_NAMES.map((k) => <option key={k} value={k}>{k}</option>)}</select>
      </div>
      <div className="tl-panel tl-result">
        <h2>{tr(lang, "Готовая строка", "Ready line")}</h2>
        <pre className="tl-code">{line}</pre>
        <button type="button" className="tl-copy" onClick={() => copy(line)}>{copied ? tr(lang, "Скопировано ✓", "Copied ✓") : tr(lang, "Копировать", "Copy")}</button>
        <h3>{tr(lang, "Полезно знать", "Good to know")}</h3>
        <ul className="tl-list tl-list-dim">
          <li><span>{tr(lang, "Снять бинд", "Remove a bind")}</span><b>unbind {key}</b></li>
          <li><span>{tr(lang, "Сохранить настройки", "Save config")}</span><b>writecfg</b></li>
        </ul>
      </div>
    </div>
  </Shell>;
}

export const ToolsPageRu = () => <ToolsHub lang="ru" />;
