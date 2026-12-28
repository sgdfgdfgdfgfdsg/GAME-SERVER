import { useMemo, useState, type ReactNode } from "react";
import fandomIcons from "../data/fandomIcons.json";
import {
  BINDS, DATA_CHECKED, ICON_ALIASES, RAID_TARGETS, RAID_WEAPONS, RECYCLER_ITEMS,
  type Lang, type WeaponId,
} from "../data/rustTools";

const tr = (lang: Lang, ru: string, en: string) => (lang === "ru" ? ru : en);
const num = (n: number, lang: Lang) => Math.round(n).toLocaleString(lang === "ru" ? "ru-RU" : "en-US");

/* ---------- Icons: official Facepunch inventory artwork, wiki mirror as a fallback ---------- */
const SHORT: Record<string, string> = {
  metal: "metal.fragments", pipes: "metalpipe", explosives: "explosives", charcoal: "charcoal", lowgrade: "lowgradefuel", stash: "stash.small", techTrash: "techparts",
  coffee_helmet: "coffeecan.helmet", sulfur: "sulfur", gunpowder: "gunpowder", scrap: "scrap", cloth: "cloth", leather: "leather", rope: "rope", wood: "wood",
  metal_fragments: "metal.fragments", high_quality_metal: "metal.refined", metal_spring: "metalspring", road_signs: "roadsigns", tech_trash: "techparts",
  smg_body: "smgbody", semi_body: "semibody", rifle_body: "riflebody", metal_pipe: "metalpipe", sewing_kit: "sewingkit", sheet_metal: "sheetmetal",
  metal_blade: "metalblade", propane_tank: "propanetank", gears: "gears", fuse: "fuse", tarp: "tarp",
  bandage: "bandage", medical_syringe: "syringe.medical", medical_honey_bandage: "medical.honey.bandage", honey: "honey",
};
const RUSTHELP_IMAGE_SLUGS: Record<string, string> = {
  "wall.wood": "wood-wall", "wall.stone": "stone-wall", "wall.metal": "metal-wall", "wall.hard": "armored-wall",
  "floor.wood": "wood-floor", "floor.stone": "stone-floor", "floor.metal": "metal-floor", "floor.hard": "armored-floor",
  "wall.external.high": "wall-external-high", "wall.external.high.stone": "wall-external-high-stone",
  "floor.ladder.hatch": "ladder-hatch", "floor.ladder.hatch.toptier": "armored-ladder-hatch",
  "ammo.rocket.hv": "ammo-rocket-hv", "ammo.rocket.basic": "ammo-rocket-basic", "explosive.timed": "explosive-timed",
  "syringe.medical": "syringe-medical", "medical.honey.bandage": "medical-honey-bandage"
};
const FAN = fandomIcons as Record<string, string>;
function iconSources(id: string): string[] {
  const fromFandom = FAN[id]?.split("/").pop()?.replace(/\.png$/, "");
  const short = SHORT[id] ?? ICON_ALIASES[id] ?? fromFandom ?? id.replace(/_/g, ".");
  const slug = RUSTHELP_IMAGE_SLUGS[short] ?? short.replace(/\./g, "-");
  const out = [`https://cdn.rusthelp.com/images/256/${slug}.webp`, `https://files.facepunch.com/rust/item/${short}_512.png`];
  const mirror = FAN[id] ?? FAN[short];
  if (mirror) out.push(mirror);
  return out;
}
const GLYPHS: Record<string, string> = {
  weapon: "M3 14h12l2-3h4v3l-2 2h-5l-1 3H9l1-3H5zM15 11V9h3",
  blast: "M10 21a6 6 0 100-12 6 6 0 000 12zM14 9l3-3M17 6l1-3M18 8l3-1M20 4l1 1",
  wall: "M3 5h18v14H3zM3 10h18M3 15h18M9 5v5M15 10v5M9 15v4",
  door: "M6 3h12v18H6zM14 12h.01",
  hatch: "M4 6h16v12H4zM9 6v12M4 12h5M12 10h5M12 14h5",
  gear: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  cube: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
};
function glyphFor(id: string): string {
  if (/rifle|smg|shotgun|pistol|crossbow|sar|bolt|thompson|mp5|m249|hmlmg|ak|lr300|l96|spas|m16|m39|revolver|waterpipe|barrel|custom/.test(id)) return "weapon";
  if (/c4|rocket|satchel|beancan|grenade|explosive|propane|molotov|landmine|mlrs|ammo|timed/.test(id)) return "blast";
  if (/hatch|ladder/.test(id)) return "hatch";
  if (/door|gate|garage/.test(id)) return "door";
  if (/wall|floor|fence|window|bars|embrasure|cell|shop|grill|vending|turret|trap|tc$|cupboard/.test(id)) return "wall";
  if (/armor|facemask|plate|jacket|kilt|hazmat|helmet/.test(id)) return "shield";
  if (/gear|pipe|spring|body|blade|fuse|sewing|tarp|tech|battery|signs|sheet/.test(id)) return "gear";
  return "cube";
}
function Icon({ id, size = 40 }: { id: string; size?: number }) {
  const sources = useMemo(() => iconSources(id), [id]);
  const [i, setI] = useState(0);
  if (i >= sources.length) return <svg className="tl-ico tl-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: "#8d847a", padding: size * 0.16 }}><path d={GLYPHS[glyphFor(id)]} /></svg>;
  return <img className="tl-ico" src={sources[i]} width={size} height={size} alt="" loading="lazy" decoding="async" onError={() => setI(i + 1)} />;
}

/* ---------- Names ---------- */
const WEAPON_NAME: Record<WeaponId, { ru: string; en: string }> = {
  c4: { ru: "C4", en: "C4" }, rocket: { ru: "Ракета", en: "Rocket" }, satchel: { ru: "Сачель", en: "Satchel" },
  explosive_ammo: { ru: "Разрывной патрон", en: "Explosive ammo" }, beancan: { ru: "Бобовая граната", en: "Beancan" },
  propane: { ru: "Пропановая бомба (катапульта)", en: "Catapult propane bomb" }, mlrs: { ru: "Ракета MLRS", en: "MLRS rocket" },
};
const TARGET_EN: Record<string, string> = {
  wood_wall: "Wood wall / foundation", stone_wall: "Stone wall / foundation", sheet_wall: "Sheet metal wall", armored_wall: "Armored wall",
  wood_floor: "Wood floor / ceiling", stone_floor: "Stone floor / ceiling", sheet_floor: "Sheet metal floor / ceiling", armored_floor: "Armored floor / ceiling",
  high_wood_wall: "High external wood wall", high_stone_wall: "High external stone wall", wood_gate: "Wood external gate", stone_gate: "Stone external gate",
  wood_window_bars: "Wood window bars", sheet_window_bars: "Metal window bars", reinforced_glass_window: "Reinforced glass window", strengthened_glass_window: "Strengthened glass window",
  metal_embrasure: "Metal embrasure", chain_link_fence: "Chain link fence", chain_link_gate: "Chain link gate", prison_cell_wall: "Prison cell wall", prison_cell_gate: "Prison cell gate",
  wood_door: "Wooden door", double_wood_door: "Double wooden door", sheet_door: "Sheet metal door", double_sheet_door: "Double sheet metal door", garage_door: "Garage door",
  armored_door: "Armored door", double_armored_door: "Double armored door", armored_hatch: "Armored hatch", ladder_hatch: "Ladder hatch", triangle_ladder_hatch: "Triangle ladder hatch",
  armored_triangle_ladder_hatch: "Armored triangle ladder hatch", tc: "Tool cupboard", auto_turret: "Auto turret", guntrap: "Shotgun trap", flametrap: "Flame turret",
  floor_grill: "Floor grill", metal_shop_front: "Metal shop front", vending_machine: "Vending machine",
};
const RESOURCE: Record<string, { ru: string; en: string }> = {
  sulfur: { ru: "Сера", en: "Sulfur" }, charcoal: { ru: "Уголь", en: "Charcoal" }, gunpowder: { ru: "Порох", en: "Gunpowder" }, metal: { ru: "Металл. фрагменты", en: "Metal fragments" },
  scrap: { ru: "Скрап", en: "Scrap" }, metal_fragments: { ru: "Металл. фрагменты", en: "Metal fragments" }, high_quality_metal: { ru: "МВК", en: "HQM" }, cloth: { ru: "Ткань", en: "Cloth" },
  leather: { ru: "Кожа", en: "Leather" }, rope: { ru: "Верёвка", en: "Rope" }, wood: { ru: "Дерево", en: "Wood" }, metal_spring: { ru: "Пружина", en: "Metal spring" },
  road_signs: { ru: "Дорожные знаки", en: "Road signs" }, tech_trash: { ru: "Техно-мусор", en: "Tech trash" }, techTrash: { ru: "Техно-мусор", en: "Tech trash" }, smg_body: { ru: "Корпус ПП", en: "SMG body" },
  semi_body: { ru: "Корпус полуавтомата", en: "Semi body" }, rifle_body: { ru: "Корпус винтовки", en: "Rifle body" }, metal_pipe: { ru: "Труба", en: "Metal pipe" }, pipes: { ru: "Трубы", en: "Metal pipes" },
  sewing_kit: { ru: "Швейный набор", en: "Sewing kit" }, tarp: { ru: "Брезент", en: "Tarp" }, explosives: { ru: "Взрывчатка", en: "Explosives" }, beancan: { ru: "Бобовые гранаты", en: "Beancans" },
  stash: { ru: "Маленький тайник", en: "Small stash" }, lowgrade: { ru: "Топливо НК", en: "Low grade fuel" }, lowgradefuel: { ru: "Топливо НК", en: "Low grade fuel" },
  propanetank: { ru: "Пропановый баллон", en: "Propane tank" }, honey: { ru: "Мёд", en: "Honey" },
};
const resName = (k: string, lang: Lang) => RESOURCE[k]?.[lang] ?? k;

/* ---------- Shell with sub-navigation ---------- */
const TABS = [
  { slug: "", ru: "Рейд", en: "Raid", lead: ["Сколько взрывчатки и ресурсов нужно, чтобы пробить базу.", "How much explosive and resources it takes to break a base."] },
  { slug: "recycler", ru: "Переработчик", en: "Recycler", lead: ["Сколько ресурсов даст переработка предметов.", "What recycling items gives you."] },
  { slug: "craft", ru: "Крафт", en: "Craft", lead: ["Ресурсы для крафта взрывчатки и гранат.", "Resources to craft explosives and grenades."] },
  { slug: "binds", ru: "Бинды", en: "Binds", lead: ["Готовые команды для консоли (F1).", "Ready-made commands for the console (F1)."] },
] as const;
export const toolsMeta: Record<string, { title: string; description: string }> = {
  "/tools": { title: "Рейд-калькулятор Rust — C4, ракеты, сера", description: "Посчитайте, сколько C4, ракет и других взрывчаток нужно для рейда и сколько серы, угля и пороха это стоит." },
  "/tools/raid": { title: "Рейд-калькулятор Rust — C4, ракеты, сера", description: "Посчитайте, сколько C4, ракет и других взрывчаток нужно для рейда и сколько серы, угля и пороха это стоит." },
  "/tools/recycler": { title: "Переработчик Rust — что даёт предмет", description: "Сколько скрапа, МВК и фрагментов даёт переработка предметов Rust в разных типах переработчика." },
  "/tools/craft": { title: "Крафт-калькулятор Rust", description: "Сколько серы, угля и других ресурсов нужно для крафта C4, ракет, гранат." },
  "/tools/binds": { title: "Бинды Rust — готовые команды", description: "Рабочие бинды Rust для консоли: управление, PvP, медицина, фарм." },
  "/en/tools": { title: "Rust Raid Calculator — C4, rockets, sulfur", description: "Work out how much C4, rockets and other explosives a raid needs and the sulfur, charcoal and gunpowder cost." },
  "/en/tools/raid": { title: "Rust Raid Calculator — C4, rockets, sulfur", description: "Work out how much C4, rockets and other explosives a raid needs and the sulfur, charcoal and gunpowder cost." },
  "/en/tools/recycler": { title: "Rust Recycler — what each item gives", description: "How much scrap, HQM and fragments Rust items give in different recyclers." },
  "/en/tools/craft": { title: "Rust Crafting Calculator", description: "Sulfur, charcoal and other resources needed to craft C4, rockets and grenades." },
  "/en/tools/binds": { title: "Rust Binds — ready commands", description: "Working Rust console binds: movement, PvP, medical, farming." },
};

function Shell({ lang, tab, children }: { lang: Lang; tab: string; children: ReactNode }) {
  const p = lang === "en" ? "/en" : "";
  const current = TABS.find((t) => t.slug === tab)!;
  return <section className="content-section page-section page-tools rl-tools-workspace">
    <header className="rl-tools-header"><div><span className="rl-tools-kicker">RUSTY.LUB / UTILITIES</span><h1>{tr(lang, "Инструменты Rust", "Rust tools")}</h1><p>{tr(lang, "Практические расчёты для рейдов, крафта и повседневной игры. Выбери инструмент ниже.", "Practical calculators for raiding, crafting and everyday play. Choose a tool below.")}</p></div><div className="rl-tools-current"><small>{tr(lang, "ОТКРЫТЫЙ ИНСТРУМЕНТ","ACTIVE TOOL")}</small><strong>{current[lang]}</strong><span>{tr(lang, "РАСЧЁТ ОБНОВЛЯЕТСЯ АВТОМАТИЧЕСКИ","LIVE CALCULATION")}</span></div></header>
    <nav className="tl-tabs rl-tools-nav" aria-label={tr(lang, "Инструменты", "Tools")}>
      <div className="rl-tools-nav-label">{tr(lang, "КАТЕГОРИИ","CATEGORIES")}</div>
      {TABS.map((t, i) => <a key={t.slug} href={`${p}/tools${t.slug ? "/" + t.slug : ""}`} aria-current={t.slug === tab ? "page" : undefined}><small>{String(i + 1).padStart(2,"0")}</small><span>{t[lang]}</span></a>)}
    </nav>
    <div className="rl-tools-content">{children}</div>
    <p className="tl-note">{tr(lang, `Данные собраны из открытых справочников Rust и проверены ${DATA_CHECKED}. После патчей значения могут измениться.`, `Data from public Rust references, checked ${DATA_CHECKED}. Values can change after patches.`)}</p>
  </section>;
}

function Stepper({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return <div className="tl-stepper">
    <button type="button" aria-label="−" onClick={() => onChange(Math.max(0, value - 1))}>−</button>
    <input inputMode="numeric" aria-label={label} value={value} onChange={(e) => onChange(Math.max(0, Math.min(999, parseInt(e.target.value, 10) || 0)))} />
    <button type="button" aria-label="+" onClick={() => onChange(Math.min(999, value + 1))}>+</button>
  </div>;
}
function Segments<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return <div className="tl-seg" role="group">{options.map((o) => <button type="button" key={String(o.v)} aria-pressed={value === o.v} onClick={() => onChange(o.v)}>{o.label}</button>)}</div>;
}
function Totals({ rows, lang }: { rows: [string, number][]; lang: Lang }) {
  return <ul className="tl-list">{rows.map(([k, v]) => <li key={k}><span><Icon id={k} size={26} />{resName(k, lang)}</span><b>{num(v, lang)}</b></li>)}</ul>;
}

/* ---------------- Raid ---------------- */
const CATS = [["walls", "Стены и полы", "Walls & floors"], ["doors", "Двери и люки", "Doors & hatches"], ["deployables", "Предметы", "Deployables"]] as const;
export function RaidTool({ lang }: { lang: Lang }) {
  const [qty, setQty] = useState<Record<string, number>>({});
  const [cat, setCat] = useState<(typeof CATS)[number][0]>("walls");
  const [method, setMethod] = useState<"best" | WeaponId>("best");
  const [reserve, setReserve] = useState(false);
  const [query, setQuery] = useState("");
  const crafted = RAID_WEAPONS.filter((w) => w.craftable !== false);
  const targetName = (t: (typeof RAID_TARGETS)[number]) => (lang === "ru" ? t.name : TARGET_EN[t.id] ?? t.name);
  const visible = RAID_TARGETS.filter((t) => t.category === cat && (!query || targetName(t).toLowerCase().includes(query.toLowerCase())));
  const selected = RAID_TARGETS.filter((t) => (qty[t.id] || 0) > 0);
  const objectCount = selected.reduce((s, t) => s + (qty[t.id] || 0), 0);

  const result = useMemo(() => {
    const need: Partial<Record<WeaponId, number>> = {};
    const lines: { id: string; qty: number; weapon: WeaponId; count: number }[] = [];
    for (const t of RAID_TARGETS) {
      const n = qty[t.id] || 0;
      if (!n) continue;
      const opts = crafted.filter((w) => t[w.id] > 0);
      if (!opts.length) continue;
      const cheapest = [...opts].sort((a, b) => t[a.id] * a.sulfurPer - t[b.id] * b.sulfurPer)[0].id;
      const weapon = method !== "best" && t[method] > 0 ? method : cheapest;
      const count = t[weapon] * n;
      need[weapon] = (need[weapon] || 0) + count;
      lines.push({ id: t.id, qty: n, weapon, count });
    }
    const factor = reserve ? 1.2 : 1;
    const weapons = RAID_WEAPONS.map((w) => ({ w, count: Math.ceil((need[w.id] || 0) * factor) })).filter((x) => x.count > 0);
    const craftableWeapons = weapons.filter((x) => x.w.craftable !== false);
    const sum = (field: (w: (typeof crafted)[number]) => number) => craftableWeapons.reduce((s, x) => s + field(x.w) * x.count, 0);
    const extra: Record<string, number> = {};
    for (const { w, count } of craftableWeapons) for (const e of w.extraCosts ?? []) extra[e.id] = (extra[e.id] || 0) + e.amount * count;
    return { lines, weapons, sulfur: sum((w) => w.sulfurPer), charcoal: sum((w) => w.charcoalPer), gp: sum((w) => w.gpPer), metal: sum((w) => w.metalPer), extra };
  }, [qty, method, reserve, crafted]);

  const set = (id: string, value: number) => setQty((current) => {
    const next = { ...current };
    if (value > 0) next[id] = Math.min(999, value);
    else delete next[id];
    return next;
  });
  const clearAll = () => setQty({});
  const methodLabel = method === "best" ? tr(lang, "Самый дешёвый способ", "Lowest sulfur cost") : WEAPON_NAME[method][lang];
  const methodOptions = [{ id: "best" as const, label: tr(lang, "Авто", "Auto") }, ...RAID_WEAPONS.map((w) => ({ id: w.id, label: WEAPON_NAME[w.id][lang] }))];

  return <Shell lang={lang} tab="">
    <div className="tl-raid-workspace">
      <section className="tl-raid-picker" aria-label={tr(lang, "Выбор целей рейда", "Raid target selection")}>
        <div className="tl-raid-section-head">
          <div><span className="tl-raid-eyebrow">{tr(lang, "ШАГ 1", "STEP 1")}</span><h2>{tr(lang, "Что будем взрывать?", "What are you raiding?")}</h2><p>{tr(lang, "Добавляй объекты из разных категорий. Выбор не сбрасывается при переключении.", "Add targets from different categories. Your selection stays when switching categories.")}</p></div>
          <div className="tl-raid-counter"><b>{num(objectCount, lang)}</b><span>{tr(lang, "объектов", "objects")}</span><small>{num(selected.length, lang)} {tr(lang, "типов", "types")}</small></div>
        </div>
        <div className="tl-raid-toolbar">
          <div className="tl-seg" role="group" aria-label={tr(lang, "Категории", "Categories")}>
            {CATS.map(([value, ru, en]) => <button type="button" key={value} aria-pressed={cat === value} onClick={() => setCat(value)}>{tr(lang, ru, en)} <small>{RAID_TARGETS.filter((t) => t.category === value).length}</small></button>)}
          </div>
          <label className="tl-raid-search"><span aria-hidden="true">⌕</span><input type="search" placeholder={tr(lang, "Найти стену, дверь или предмет…", "Find a wall, door or item…")} value={query} onChange={(e) => setQuery(e.target.value)} /><button type="button" disabled={!query} onClick={() => setQuery("")} aria-label={tr(lang, "Очистить поиск", "Clear search")}>×</button></label>
        </div>
        <div className="tl-raid-target-grid">
          {visible.map((t) => {
            const count = qty[t.id] || 0;
            return <article className="tl-raid-target" key={t.id} data-selected={count > 0 || undefined}>
              <Icon id={t.id} size={42} />
              <div className="tl-raid-target-info"><strong>{targetName(t)}</strong><small>{num(t.hp, lang)} HP</small></div>
              {count > 0 ? <div className="tl-stepper"><button type="button" onClick={() => set(t.id, count - 1)} aria-label={tr(lang, "Уменьшить", "Decrease")}>−</button><input inputMode="numeric" aria-label={targetName(t)} value={count} onChange={(e) => set(t.id, Math.max(0, Math.min(999, parseInt(e.target.value, 10) || 0)))} /><button type="button" onClick={() => set(t.id, count + 1)} aria-label={tr(lang, "Увеличить", "Increase")}>+</button></div> : <button className="tl-raid-add" type="button" onClick={() => set(t.id, 1)}><span>+</span>{tr(lang, "Добавить", "Add")}</button>}
            </article>;
          })}
          {visible.length === 0 && <p className="tl-empty">{tr(lang, "Ничего не найдено. Попробуй другое название.", "Nothing found. Try another name.")}</p>}
        </div>
      </section>

      <aside className="tl-raid-summary" aria-label={tr(lang, "Расчёт рейда", "Raid calculation")}>
        <div className="tl-raid-summary-head"><div><span className="tl-raid-eyebrow">{tr(lang, "ШАГ 2", "STEP 2")}</span><h2>{tr(lang, "Расчёт рейда", "Raid estimate")}</h2></div><button type="button" className="tl-raid-clear" onClick={clearAll} disabled={selected.length === 0}>{tr(lang, "Очистить всё", "Clear all")}</button></div>
        <div className="tl-raid-method">
          <label>{tr(lang, "Способ разрушения", "Raid method")}</label>
          <select value={method} onChange={(e) => setMethod(e.target.value as "best" | WeaponId)}>
            {methodOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
          <p>{method === "best" ? tr(lang, "Для каждой цели автоматически выбран вариант с наименьшей стоимостью серы.", "Automatically selects the lowest-sulfur option for each target.") : tr(lang, "Если выбранный способ недоступен для конкретного объекта, будет рассчитан самый дешёвый доступный вариант.", "If this method cannot damage a target, the cheapest available option is used.")}</p>
          <label className="tl-raid-reserve"><input type="checkbox" checked={reserve} onChange={(e) => setReserve(e.target.checked)} /><span><b>{tr(lang, "Добавить запас 20%", "Add 20% reserve")}</b><small>{tr(lang, "На случай промахов и неточностей", "For missed shots and rounding")}</small></span></label>
        </div>

        {selected.length === 0 ? <div className="tl-raid-empty"><span>＋</span><strong>{tr(lang, "Пока ничего не выбрано", "Nothing selected yet")}</strong><p>{tr(lang, "Добавь стены, двери или предметы слева. Здесь появится список взрывчатки и стоимость рейда.", "Add walls, doors or deployables. Your explosives and raid cost will appear here.")}</p></div> : <>
          <div className="tl-raid-selected-head"><strong>{tr(lang, "Выбранные цели", "Selected targets")}</strong><span>{selected.length}</span></div>
          <ul className="tl-raid-selected">
            {selected.map((t) => <li key={t.id}><Icon id={t.id} size={30} /><div><strong>{targetName(t)}</strong><small>{num(t.hp, lang)} HP</small></div><div className="tl-stepper"><button type="button" onClick={() => set(t.id, (qty[t.id] || 0) - 1)} aria-label="−">−</button><input inputMode="numeric" aria-label={targetName(t)} value={qty[t.id]} onChange={(e) => set(t.id, Math.max(0, Math.min(999, parseInt(e.target.value, 10) || 0)))} /><button type="button" onClick={() => set(t.id, (qty[t.id] || 0) + 1)} aria-label="+">+</button></div><button className="tl-raid-remove" type="button" onClick={() => set(t.id, 0)} aria-label={tr(lang, "Удалить", "Remove")}>×</button></li>)}
          </ul>
          <div className="tl-raid-cost">
            <div className="tl-raid-cost-head"><strong>{tr(lang, "Необходимая взрывчатка", "Explosives required")}</strong><small>{methodLabel}</small></div>
            <ul className="tl-list">{result.weapons.map(({ w, count }) => <li key={w.id}><span><Icon id={w.id} size={27} />{WEAPON_NAME[w.id][lang]}</span><b>× {num(count, lang)}</b></li>)}</ul>
            {reserve && <p className="tl-raid-reserve-note">{tr(lang, "Количество уже включает запас 20%.", "Counts already include the 20% reserve.")}</p>}
          </div>
          <div className="tl-raid-kpis"><div><span>{tr(lang, "Сера", "Sulfur")}</span><b>{num(result.sulfur, lang)}</b></div><div><span>{tr(lang, "Уголь", "Charcoal")}</span><b>{num(result.charcoal, lang)}</b></div></div>
          <details className="tl-more tl-raid-details"><summary>{tr(lang, "Все ресурсы для изготовления", "All crafting resources")}</summary><Totals lang={lang} rows={[["gunpowder", result.gp], ["metal", result.metal], ...Object.entries(result.extra)].filter(([, value]) => (value as number) > 0) as [string, number][]} /></details>
          <div className="tl-raid-actions"><button type="button" onClick={clearAll}>{tr(lang, "Сбросить расчёт", "Reset calculation")}</button></div>
        </>}
      </aside>
    </div>
  </Shell>;
}

/* ---------------- Recycler ---------------- */
const REC_CATS = [["all", "Все", "All"], ["components", "Компоненты", "Components"], ["weapons", "Оружие", "Weapons"], ["armor", "Броня", "Armor"], ["utilities", "Прочее", "Other"]] as const;
export function RecyclerTool({ lang }: { lang: Lang }) {
  const [queue, setQueue] = useState<Record<string, number>>({ metal_pipe: 10 });
  const [eff, setEff] = useState<100 | 80 | 66.6 | 53.3>(100);
  const [cat, setCat] = useState<(typeof REC_CATS)[number][0]>("all");
  const [query, setQuery] = useState("");
  const items = RECYCLER_ITEMS.filter((i) => (cat === "all" || i.category === cat) && i.name[lang].toLowerCase().includes(query.toLowerCase()));
  const totals = useMemo(() => {
    const a: Record<string, number> = {};
    for (const it of RECYCLER_ITEMS) { const n = queue[it.id] || 0; if (!n) continue; for (const [k, v] of Object.entries(it.yields)) { const r = Math.round(v * (eff / 100) * n); if (r > 0) a[k] = (a[k] || 0) + r; } }
    return Object.entries(a).sort((x, y) => y[1] - x[1]);
  }, [queue, eff]);
  const set = (id: string, v: number) => setQueue((q) => ({ ...q, [id]: v }));
  return <Shell lang={lang} tab="recycler">
    <div className="tl-layout">
      <div className="tl-main">
        <div className="tl-bar">
          <Segments value={cat} onChange={setCat} options={REC_CATS.map(([v, ru, en]) => ({ v, label: tr(lang, ru, en) }))} />
          <input className="tl-search" type="search" placeholder={tr(lang, "Поиск предмета", "Search")} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={tr(lang, "Поиск предмета", "Search")} />
        </div>
        <ul className="tl-rows">{items.map((it) => <li key={it.id} data-active={queue[it.id] ? "" : undefined}>
          <Icon id={it.id} /><span className="tl-name">{it.name[lang]}<small>{Object.entries(it.yields).map(([k, v]) => `${v} ${resName(k, lang)}`).join(" · ")}</small></span>
          <Stepper value={queue[it.id] || 0} onChange={(v) => set(it.id, v)} label={it.name[lang]} />
        </li>)}
          {items.length === 0 && <li className="tl-empty">{tr(lang, "Ничего не найдено", "Nothing found")}</li>}</ul>
      </div>
      <aside className="tl-side">
        <div className="tl-side-head"><span>{tr(lang, "Переработчик", "Recycler")}</span></div>
        <Segments value={eff} onChange={setEff} options={[{ v: 100, label: tr(lang, "Красный 100%", "Red 100%") }, { v: 80, label: tr(lang, "Зелёный с питанием 80%", "Powered green 80%") }, { v: 66.6, label: tr(lang, "Зелёный 66,6%", "Green 66.6%") }, { v: 53.3, label: tr(lang, "Жёлтый 53,3%", "Yellow 53.3%") }]} />
        <h3>{tr(lang, "Вы получите", "You get")}</h3>
        {totals.length === 0 ? <p className="tl-empty">{tr(lang, "Добавьте предметы.", "Add items.")}</p> : <Totals lang={lang} rows={totals} />}
        <p className="tl-hint">{tr(lang, "Расчёт ориентировочный по типу утилизатора; случайные бонусные выпадения отдельных предметов не учитываются.", "Estimated output by recycler type; random bonus yields for individual items are not included.")}</p>
      </aside>
    </div>
  </Shell>;
}

/* ---------------- Craft ---------------- */
type Res = Record<string, number>;
const RECIPES: Record<string, { yields: number; ingredients: Res }> = {
  c4: { yields: 1, ingredients: { explosives: 20, cloth: 5, techTrash: 2 } },
  rocket: { yields: 1, ingredients: { explosives: 10, gunpowder: 150, pipes: 2 } },
  satchel: { yields: 1, ingredients: { beancan: 4, stash: 1, rope: 1 } },
  explosive_ammo: { yields: 2, ingredients: { gunpowder: 20, sulfur: 10, metal: 10 } },
  beancan: { yields: 1, ingredients: { gunpowder: 60, metal: 20 } },
  f1_grenade: { yields: 1, ingredients: { gunpowder: 30, metal: 25 } },
  landmine: { yields: 1, ingredients: { gunpowder: 30, metal: 50 } },
  molotov: { yields: 1, ingredients: { lowgrade: 50, cloth: 10 } },
  hv_rocket: { yields: 1, ingredients: { gunpowder: 100, pipes: 1 } },
  bandage: { yields: 1, ingredients: { cloth: 4 } },
  medical_syringe: { yields: 1, ingredients: { cloth: 15, metal: 10, lowgrade: 10 } },
  medical_honey_bandage: { yields: 1, ingredients: { cloth: 4, honey: 2 } },
};
const CRAFT_NAMES: Record<string, { ru: string; en: string }> = { ...WEAPON_NAME, f1_grenade: { ru: "F1 граната", en: "F1 grenade" }, landmine: { ru: "Самодельная мина", en: "Homemade landmine" }, molotov: { ru: "Коктейль Молотова", en: "Molotov cocktail" }, hv_rocket: { ru: "Скоростная ракета", en: "HV rocket" }, bandage: { ru: "Бинт", en: "Bandage" }, medical_syringe: { ru: "Медицинский шприц", en: "Medical syringe" }, medical_honey_bandage: { ru: "Медицинский бинт с мёдом", en: "Medical honey bandage" } };
export function CraftTool({ lang }: { lang: Lang }) {
  const [qty, setQty] = useState<Record<string, number>>({ c4: 1 });
  const [query, setQuery] = useState("");
  const set = (id: string, v: number) => setQty((q) => ({ ...q, [id]: v }));
  const visibleRecipes = Object.keys(RECIPES).filter((id) => CRAFT_NAMES[id][lang].toLowerCase().includes(query.toLowerCase()));
  const totals = useMemo(() => {
    const r: Res = {}; const add = (k: string, v: number) => { r[k] = (r[k] || 0) + v; };
    for (const [id, n] of Object.entries(qty)) { const rc = RECIPES[id]; if (!rc || !n) continue; for (const [k, v] of Object.entries(rc.ingredients)) add(k, Math.ceil(n / rc.yields) * v); }
    if (r.beancan) { add("gunpowder", r.beancan * 60); add("metal", r.beancan * 20); delete r.beancan; }
    if (r.explosives) { add("gunpowder", r.explosives * 50); add("lowgrade", r.explosives * 3); add("sulfur", r.explosives * 10); add("metal", r.explosives * 10); delete r.explosives; }
    if (r.gunpowder) { add("sulfur", r.gunpowder * 2); add("charcoal", r.gunpowder * 3); delete r.gunpowder; }
    return Object.entries(r).sort((x, y) => y[1] - x[1]);
  }, [qty]);
  return <Shell lang={lang} tab="craft">
    <div className="tl-layout">
      <div className="tl-main">
        <div className="tl-bar"><span className="tl-result-count">{tr(lang, "Выберите предметы для расчёта", "Choose items to calculate")}</span><input className="tl-search" type="search" placeholder={tr(lang, "Найти предмет…", "Find an item…")} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={tr(lang, "Поиск предмета", "Search items")} /></div>
        <ul className="tl-rows">{visibleRecipes.map((id) => <li key={id} data-active={qty[id] ? "" : undefined}>
          <Icon id={id} /><span className="tl-name">{CRAFT_NAMES[id][lang]}<small>{Object.entries(RECIPES[id].ingredients).map(([k, v]) => `${v} ${resName(k, lang)}`).join(" · ")}{RECIPES[id].yields > 1 ? ` → ×${RECIPES[id].yields}` : ""}</small></span>
          <Stepper value={qty[id] || 0} onChange={(v) => set(id, v)} label={CRAFT_NAMES[id][lang]} />
        </li>)}</ul>
      </div>
      <aside className="tl-side">
        <div className="tl-side-head"><span>{tr(lang, "Нужно ресурсов", "Resources")}</span></div>
        {totals.length === 0 ? <p className="tl-empty">{tr(lang, "Добавьте предметы.", "Add items.")}</p> : <Totals lang={lang} rows={totals} />}
      </aside>
    </div>
  </Shell>;
}

/* ---------------- Binds ---------------- */
const BIND_CATS: Record<string, { ru: string; en: string }> = { all: { ru: "Все", en: "All" }, "УПРАВЛЕНИЕ": { ru: "Управление", en: "Controls" }, PVP: { ru: "PvP", en: "PvP" }, "МЕДИЦИНА": { ru: "Медицина", en: "Medical" }, "ФАРМ": { ru: "Фарм", en: "Farming" }, QOL: { ru: "Удобство", en: "Quality of life" } };
export function BindsTool({ lang }: { lang: Lang }) {
  const [cat, setCat] = useState("all");
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState("");
  const list = BINDS.filter((b) => (cat === "all" || b.category === cat) && (b.desc[lang].toLowerCase().includes(query.toLowerCase()) || b.cmd.toLowerCase().includes(query.toLowerCase()) || b.explanation?.[lang].toLowerCase().includes(query.toLowerCase())));
  const copy = async (cmd: string) => { try { await navigator.clipboard.writeText(cmd); setCopied(cmd); setTimeout(() => setCopied(""), 1500); } catch { /* clipboard blocked */ } };
  return <Shell lang={lang} tab="binds">
    <div className="tl-bar"><Segments value={cat} onChange={setCat} options={Object.entries(BIND_CATS).map(([v, l]) => ({ v, label: l[lang] }))} /><input className="tl-search" type="search" placeholder={tr(lang, "Поиск бинда или команды…", "Search bind or command…")} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={tr(lang, "Поиск бинда", "Search binds")} /></div>
    <ul className="tl-binds">{list.map((b) => <li key={b.cmd}>
      <div><strong>{b.desc[lang]}</strong>{b.explanation && <p>{b.explanation[lang]}</p>}<code>{b.cmd}</code></div>
      <button type="button" onClick={() => copy(b.cmd)}>{copied === b.cmd ? tr(lang, "Скопировано", "Copied") : tr(lang, "Копировать", "Copy")}</button>
    </li>)}</ul>
    <p className="tl-hint">{tr(lang, "Вставьте строку в консоль (F1). Клавиши в примерах можно заменить. Чтобы убрать бинд: unbind <клавиша>.", "Paste the line into the console (F1). Keys in examples can be changed. To remove a bind: unbind <key>.")}</p>
  </Shell>;
}
