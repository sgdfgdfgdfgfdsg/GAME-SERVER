// Data for /tools. Figures come from public Rust references (Facepunch wiki, RustLabs-derived charts).
// They change with patches: keep this file the single place to update, and bump DATA_CHECKED.
export const DATA_CHECKED = "2026-12-22";

export type Lang = "ru" | "en";
export type L = Record<Lang, string>;

/* ---------- Raid ---------- */
export const EXPLOSIVES = {
  c4: { name: { ru: "C4", en: "C4" }, sulfur: 2200, charcoal: 3000 },
  rocket: { name: { ru: "Ракета", en: "Rocket" }, sulfur: 1400, charcoal: 1950 },
  satchel: { name: { ru: "Сумка с зарядом", en: "Satchel charge" }, sulfur: 480, charcoal: 720 },
} as const;
export type ExplosiveKey = keyof typeof EXPLOSIVES;

export type RaidTarget = { id: string; name: L; hp: number; counts: Record<ExplosiveKey, number | null> };
export const RAID_TARGETS: RaidTarget[] = [
  { id: "stone-wall", name: { ru: "Каменная стена", en: "Stone wall" }, hp: 500, counts: { c4: 2, rocket: 4, satchel: 10 } },
  { id: "metal-wall", name: { ru: "Стена из листового металла", en: "Sheet metal wall" }, hp: 1000, counts: { c4: 4, rocket: 8, satchel: 23 } },
  { id: "armored-wall", name: { ru: "Бронированная стена", en: "Armored wall" }, hp: 2000, counts: { c4: 8, rocket: 15, satchel: 46 } },
  { id: "wood-door", name: { ru: "Деревянная дверь", en: "Wooden door" }, hp: 200, counts: { c4: 1, rocket: 1, satchel: 2 } },
  { id: "metal-door", name: { ru: "Металлическая дверь", en: "Sheet metal door" }, hp: 250, counts: { c4: 1, rocket: 2, satchel: 4 } },
  { id: "garage-door", name: { ru: "Гаражная дверь", en: "Garage door" }, hp: 600, counts: { c4: 2, rocket: 3, satchel: null } },
  { id: "armored-door", name: { ru: "Бронированная дверь", en: "Armored door" }, hp: 1000, counts: { c4: 3, rocket: 5, satchel: 15 } },
  { id: "tc", name: { ru: "Шкаф (TC)", en: "Tool cupboard" }, hp: 100, counts: { c4: 1, rocket: 1, satchel: 1 } },
];

/* ---------- Crafting ---------- */
export type Recipe = { name: L; out?: number; needs: Record<string, number> };
// Anything not listed in RECIPES is treated as a raw resource.
export const RAW: Record<string, L> = {
  sulfur: { ru: "Сера", en: "Sulfur" }, charcoal: { ru: "Уголь", en: "Charcoal" }, cloth: { ru: "Ткань", en: "Cloth" },
  techtrash: { ru: "Техно-мусор", en: "Tech trash" }, scrap: { ru: "Скрап", en: "Scrap" }, frags: { ru: "Металл. фрагменты", en: "Metal fragments" },
  hqm: { ru: "МВК (HQM)", en: "High quality metal" }, wood: { ru: "Дерево", en: "Wood" }, spring: { ru: "Пружина", en: "Metal spring" },
  riflebody: { ru: "Корпус винтовки", en: "Rifle body" }, semibody: { ru: "Корпус полуавтомата", en: "Semi-auto body" }, gears: { ru: "Шестерни", en: "Gears" },
};
export const RECIPES: Record<string, Recipe> = {
  gunpowder: { name: { ru: "Порох", en: "Gunpowder" }, needs: { sulfur: 2, charcoal: 3 } },
  explosives: { name: { ru: "Взрывчатка", en: "Explosives" }, needs: { gunpowder: 50, sulfur: 10 } },
  metalpipe: { name: { ru: "Металлическая труба", en: "Metal pipe" }, needs: { scrap: 20 } },
  beancan: { name: { ru: "Бобовая граната", en: "Beancan grenade" }, needs: { gunpowder: 60, frags: 20 } },
  c4: { name: { ru: "C4", en: "C4" }, needs: { explosives: 20, cloth: 5, techtrash: 2 } },
  rocket: { name: { ru: "Ракета", en: "Rocket" }, needs: { gunpowder: 150, explosives: 10, metalpipe: 2 } },
  ak: { name: { ru: "Автомат Калашникова", en: "Assault rifle" }, needs: { hqm: 50, wood: 200, riflebody: 1, spring: 4 } },
  semi: { name: { ru: "Полуавтоматическая винтовка", en: "Semi-automatic rifle" }, needs: { frags: 450, hqm: 4, spring: 1, semibody: 1 } },
  garage: { name: { ru: "Гаражная дверь", en: "Garage door" }, needs: { frags: 300, gears: 2 } },
};

/* ---------- Recycler ---------- */
export type Yield = { item: string; amount: number; chance?: number };
export type Recyclable = { id: string; name: L; out: Yield[] };
// Standard recycler values. Safe-zone recycler returns about 2/3 of them (40% vs 60% efficiency).
export const SAFE_ZONE_FACTOR = 2 / 3;
export const YIELD_NAMES: Record<string, L> = {
  scrap: RAW.scrap, hqm: RAW.hqm, frags: RAW.frags, cloth: RAW.cloth, wood: RAW.wood, spring: RAW.spring, riflebody: RAW.riflebody, semibody: RAW.semibody,
};
export const RECYCLABLES: Recyclable[] = [
  { id: "metalpipe", name: RECIPES.metalpipe.name, out: [{ item: "scrap", amount: 6 }, { item: "hqm", amount: 1 }, { item: "hqm", amount: 1, chance: 0.2 }] },
  { id: "roadsigns", name: { ru: "Дорожные знаки", en: "Road signs" }, out: [{ item: "scrap", amount: 5.5 }, { item: "hqm", amount: 1 }, { item: "frags", amount: 5 }] },
  { id: "propane", name: { ru: "Пустой газовый баллон", en: "Empty propane tank" }, out: [{ item: "scrap", amount: 1 }, { item: "frags", amount: 50 }] },
  { id: "blade", name: { ru: "Металлическое лезвие", en: "Metal blade" }, out: [{ item: "scrap", amount: 3 }, { item: "frags", amount: 15 }] },
  { id: "spring", name: { ru: "Пружина", en: "Metal spring" }, out: [{ item: "scrap", amount: 6 }, { item: "hqm", amount: 1 }, { item: "frags", amount: 10 }] },
  { id: "sheet", name: { ru: "Листовой металл", en: "Sheet metal" }, out: [{ item: "scrap", amount: 8 }, { item: "hqm", amount: 1 }, { item: "frags", amount: 100 }] },
  { id: "sewing", name: { ru: "Швейный набор", en: "Sewing kit" }, out: [{ item: "scrap", amount: 2 }, { item: "cloth", amount: 24 }] },
  { id: "tarp", name: { ru: "Брезент", en: "Tarp" }, out: [{ item: "cloth", amount: 50 }] },
  { id: "rope", name: { ru: "Верёвка", en: "Rope" }, out: [{ item: "cloth", amount: 36 }] },
  { id: "fuse", name: { ru: "Электрический предохранитель", en: "Electric fuse" }, out: [{ item: "cloth", amount: 24 }] },
  { id: "semi", name: RECIPES.semi.name, out: [{ item: "frags", amount: 270 }, { item: "hqm", amount: 2 }, { item: "spring", amount: 1, chance: 0.6 }, { item: "semibody", amount: 1, chance: 0.6 }, { item: "hqm", amount: 1, chance: 0.4 }] },
  { id: "ak", name: RECIPES.ak.name, out: [{ item: "hqm", amount: 30 }, { item: "wood", amount: 120 }, { item: "spring", amount: 2 }, { item: "riflebody", amount: 1, chance: 0.6 }, { item: "spring", amount: 1, chance: 0.4 }] },
];

/* ---------- Binds ---------- */
export const BIND_PRESETS: { id: string; label: L; cmd: string; note?: L }[] = [
  { id: "chat", label: { ru: "Быстрое сообщение в чат", en: "Quick chat message" }, cmd: 'chat.say "gg"', note: { ru: "Замените gg на свой текст.", en: "Replace gg with your text." } },
  { id: "craft", label: { ru: "Быстрый крафт предмета", en: "Quick craft" }, cmd: "craft.add 1545779598 1", note: { ru: "Пример: Автомат Калашникова (ID 1545779598). Подставьте нужный ID предмета.", en: "Example: Assault rifle (ID 1545779598). Use any item ID." } },
  { id: "seat", label: { ru: "Пересесть на другое место в транспорте", en: "Swap vehicle seat" }, cmd: "swapseat" },
  { id: "kill", label: { ru: "Самоубийство (быстрый респавн)", en: "Suicide (fast respawn)" }, cmd: "kill", note: { ru: "Осторожно: сработает сразу по нажатию клавиши.", en: "Careful: triggers instantly on key press." } },
];
export const KEY_NAMES = ["f1","f2","f3","f4","f5","f6","f7","f8","f9","f10","f11","f12","mouse3","mouse4","mouse5","leftshift","leftcontrol","leftalt","capslock","tab","space","backquote","keypad0","keypad1","keypad2","keypad3","keypad4","keypad5","keypad6","keypad7","keypad8","keypad9","insert","delete","home","end","pageup","pagedown","[","]",";","'",",",".","/","\\","-","=","a","b","c","e","f","g","h","j","k","l","m","n","o","p","q","r","t","u","v","x","y","z","0","1","2","3","4","5","6","7","8","9"];
