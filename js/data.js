// === js/data.js: Константы, ТТХ танков, камуфляжи, квесты, снаряды ===
const APP_VERSION = "1.9.0";
const TANK_SCALE = 1.45;
const TANK_HEIGHT = Math.round(28 * TANK_SCALE);
const SAFE_FALL_HEIGHT = TANK_HEIGHT * 2.5;
const MAX_CLIMB_RATIO = 2.05;
const TURN_TIME_LIMIT = 30;

const TANK_IDS = ["t34", "pz4", "sherman", "tiger1", "t49", "is7", "maus", "t57", "fv4005"];
const TANK_TYPES = {
  t34: {
    id: "t34", name: "Т-34", cls: "Средний танк", tier: 1, price: 0, shotsPerTurn: 1,
    maxHp: 100, armor: 0.08, dmgMult: 1.0, speed: 105, fuel: 259,
    bars: { hp: 54, dmg: 52, armor: 30, speed: 78, fuel: 82 },
    paint: { dark: "#1d2e20", body: "#35523a", light: "#4f7556", trim: "#739c79", hatch: "#142116", barrel: "#2b422f" },
    minElev: -0.20, maxElev: 0.95
  },
  pz4: {
    id: "pz4", name: "Pz.IV", cls: "Средний танк (Герм.)", tier: 1, price: 90, shotsPerTurn: 1,
    maxHp: 105, armor: 0.10, dmgMult: 1.04, speed: 94, fuel: 230,
    bars: { hp: 56, dmg: 54, armor: 36, speed: 70, fuel: 74 },
    paint: { dark: "#2b3036", body: "#4b545e", light: "#6d7885", trim: "#95a1ad", hatch: "#1d2126", barrel: "#3e464f" },
    minElev: -0.18, maxElev: 0.85
  },
  sherman: {
    id: "sherman", name: "Sherman", cls: "Средний танк (США)", tier: 1, price: 110, shotsPerTurn: 1,
    maxHp: 108, armor: 0.11, dmgMult: 0.98, speed: 112, fuel: 265,
    bars: { hp: 58, dmg: 50, armor: 40, speed: 84, fuel: 85 },
    paint: { dark: "#403d29", body: "#6e6945", light: "#968f60", trim: "#bab282", hatch: "#2e2c1d", barrel: "#595537" },
    minElev: -0.22, maxElev: 0.88
  },
  tiger1: {
    id: "tiger1", name: "Tiger I", cls: "Тяжёлый танк", tier: 2, price: 250, shotsPerTurn: 1,
    maxHp: 135, armor: 0.22, dmgMult: 1.18, speed: 68, fuel: 147,
    bars: { hp: 74, dmg: 64, armor: 68, speed: 50, fuel: 50 },
    paint: { dark: "#2f343a", body: "#525b66", light: "#75818f", trim: "#9ca8b5", hatch: "#202429", barrel: "#434a54" },
    minElev: -0.16, maxElev: 0.72
  },
  t49: {
    id: "t49", name: "T49", cls: "Лёгкий танк (США)", tier: 2, price: 320, shotsPerTurn: 1,
    maxHp: 78, armor: 0.05, dmgMult: 1.30, speed: 132, fuel: 310,
    bars: { hp: 40, dmg: 74, armor: 18, speed: 100, fuel: 100 },
    paint: { dark: "#45412b", body: "#756e48", light: "#9e9562", trim: "#c2b886", hatch: "#302d1e", barrel: "#5e583a" },
    minElev: -0.22, maxElev: 0.85
  },
  is7: {
    id: "is7", name: "ИС-7", cls: "Тяжёлый танк", tier: 2, price: 450, shotsPerTurn: 1,
    maxHp: 145, armor: 0.24, dmgMult: 1.28, speed: 84, fuel: 175,
    bars: { hp: 80, dmg: 72, armor: 76, speed: 64, fuel: 62 },
    paint: { dark: "#17261b", body: "#2c4732", light: "#436b4c", trim: "#65916e", hatch: "#101a12", barrel: "#223827" },
    minElev: -0.11, maxElev: 0.68
  },
  maus: {
    id: "maus", name: "Maus", cls: "Сверхтяжёлый танк", tier: 3, price: 700, shotsPerTurn: 1,
    maxHp: 185, armor: 0.32, dmgMult: 1.32, speed: 46, fuel: 109,
    bars: { hp: 100, dmg: 76, armor: 100, speed: 28, fuel: 38 },
    paint: { dark: "#24282c", body: "#424952", light: "#636d7a", trim: "#8c97a6", hatch: "#181b1e", barrel: "#353b42" },
    minElev: -0.14, maxElev: 0.56
  },
  t57: {
    id: "t57", name: "T57 Heavy", cls: "Премиум ТТ (2 сн./ход)", tier: 3, price: 0, gemPrice: 100, rentPrice: 10, shotsPerTurn: 2,
    maxHp: 145, armor: 0.16, dmgMult: 1.05, speed: 58, fuel: 115,
    bars: { hp: 80, dmg: 70, armor: 54, speed: 40, fuel: 42 },
    paint: { dark: "#3b3826", body: "#666142", light: "#8f885d", trim: "#b5ad7f", hatch: "#29271a", barrel: "#524e35" },
    minElev: -0.18, maxElev: 0.72
  },
  fv4005: {
    id: "fv4005", name: "FV4005", cls: "Премиум ПТ (≈60% HP)", tier: 3, price: 0, gemPrice: 120, rentPrice: 10, shotsPerTurn: 1,
    maxHp: 75, armor: 0.04, dmgMult: 1.65, pctDmg: 0.60, speed: 52, fuel: 110,
    bars: { hp: 38, dmg: 100, armor: 14, speed: 34, fuel: 38 },
    paint: { dark: "#574830", body: "#8c744f", light: "#b5986b", trim: "#d6bd92", hatch: "#3d3221", barrel: "#735f40" },
    minElev: -0.14, maxElev: 0.68
  }
};

const QUEST_DEFS = [
  { id: "win1",  title: "Первая кровь",     desc: "Одержи 1 победу против бота",           target: 1,  coins: 50,  gems: 0 },
  { id: "win5",  title: "Опытный танкист",  desc: "Одержи 5 побед против бота",            target: 5,  coins: 0,   gems: 10 },
  { id: "drown", title: "Морской волк",     desc: "Утопи вражеский танк в воде",           target: 1,  coins: 0,   gems: 15 },
  { id: "big50", title: "Снайпер",          desc: "Нанеси 50+ урона одним выстрелом",      target: 1,  coins: 100, gems: 10 }
];

const SEASON_CAMOS = [
  { id: "std",    name: "Стандарт", price: 0,  paint: null },
  { id: "winter", name: "Зима",     price: 80, paint: { dark: "#64748b", body: "#cbd5e1", light: "#e2e8f0", trim: "#f8fafc", hatch: "#475569", barrel: "#94a3b8" } },
  { id: "desert", name: "Пустыня",  price: 80, paint: { dark: "#785a32", body: "#c29b59", light: "#dfc080", trim: "#f2dfae", hatch: "#594122", barrel: "#9e7b42" } },
  { id: "forest", name: "Лес",      price: 80, paint: { dark: "#1b3320", body: "#2f5735", light: "#4d7c4f", trim: "#78a676", hatch: "#142618", barrel: "#26472b" } }
];

const EXCLUSIVE_CAMOS = {
  t34:     { id: "excl_t34",     name: "★ Звезда",   fullName: "Красная звезда",       price: 200, paint: { dark: "#4c1218", body: "#8c1d28", light: "#c8323e", trim: "#fde047", hatch: "#330c10", barrel: "#69161e" } },
  pz4:     { id: "excl_pz4",     name: "★ Африка",   fullName: "Африканский корпус",   price: 200, paint: { dark: "#634c26", body: "#9c7a3f", light: "#c9a663", trim: "#f0d9a3", hatch: "#47361b", barrel: "#826534" } },
  sherman: { id: "excl_sherman", name: "★ Ярость",   fullName: "Ярость (Fury)",        price: 200, paint: { dark: "#1f2b22", body: "#324536", light: "#526e58", trim: "#e2e8f0", hatch: "#161f18", barrel: "#28382b" } },
  tiger1:  { id: "excl_tiger1",  name: "★ Циммерит", fullName: "Циммерит 1944",        price: 200, paint: { dark: "#3a4028", body: "#6b7346", light: "#c2a86b", trim: "#e0cf9e", hatch: "#2b301d", barrel: "#545c36" } },
  t49:     { id: "excl_t49",     name: "★ Шеридан",  fullName: "Шеридан",              price: 200, paint: { dark: "#1e3a4c", body: "#2e5c78", light: "#5ca0c4", trim: "#facc15", hatch: "#142733", barrel: "#244960" } },
  is7:     { id: "excl_is7",     name: "★ Об.260",   fullName: "Объект 260",           price: 200, paint: { dark: "#1f2429", body: "#37414a", light: "#a8763e", trim: "#e3b36d", hatch: "#14181c", barrel: "#2b333a" } },
  maus:    { id: "excl_maus",    name: "★ Барон",    fullName: "Чёрный барон",         price: 200, paint: { dark: "#0f1115", body: "#22262e", light: "#ca8a04", trim: "#fef08a", hatch: "#090a0d", barrel: "#1a1d24" } },
  t57:     { id: "excl_t57",     name: "★ Орёл",     fullName: "Чёрный орёл",          price: 200, paint: { dark: "#12151a", body: "#262c36", light: "#38bdf8", trim: "#e0f2fe", hatch: "#0b0d10", barrel: "#1c2129" } },
  fv4005:  { id: "excl_fv4005",  name: "★ Кромвель", fullName: "Королевский Кромвель", price: 200, paint: { dark: "#1a2e22", body: "#2b4d38", light: "#ca8a04", trim: "#fde047", hatch: "#101c15", barrel: "#213b2b" } }
};

const ITEM_META = [
  { id: "shell",     icon: "🚀", name: "Снаряд",        desc: "Обычный выстрел",                   kind: "weapon", price: 0 },
  { id: "heat",      icon: "🎯", name: "Кумулятив",     desc: "Точный пробивной (до 55 HP)",       kind: "weapon", price: 35 },
  { id: "he",        icon: "💣", name: "Фугас",         desc: "Огромный взрыв и отбрасывание",     kind: "weapon", price: 45 },
  { id: "cluster",   icon: "💥", name: "Кассета",       desc: "Делится на 4 заряда",               kind: "weapon", price: 50 },
  { id: "emp",       icon: "⚡", name: "ЭМИ-снаряд",    desc: "Глушит движок и спец. на 1 ход",    kind: "weapon", price: 50 },
  { id: "buster",    icon: "⛏", name: "Бункер-бастер", desc: "Глубокая вертикальная воронка",     kind: "weapon", price: 60 },
  { id: "napalm",    icon: "🔥", name: "Напалм",        desc: "Точечный удар • огонь на 2 хода",   kind: "weapon", price: 55, isSpecial: true },
  { id: "airstrike", icon: "✈️", name: "Авиаудар",      desc: "Точечный удар • 5 ракет с неба",    kind: "weapon", price: 80, isSpecial: true },
  { id: "medkit",    icon: "🧰", name: "Аптечка",       desc: "Лечит +35 HP (тратит ход)",         kind: "usable", price: 40 }
];

const SEASONS = [
  { id: "spring", name: "Весна", icon: "🌸", sky: ["#0c4a6e", "#0284c7", "#7dd3fc", "#bae6fd", "#fef3c7"], sunColor: "#fef9c3", sunGlow: "rgba(253,224,71,0.25)", cloudColor: "rgba(255,255,255,", mt1: "rgba(21,128,61,0.42)", mt2: ["rgba(34,197,94,0.62)", "rgba(20,83,45,0.85)"], ground: ["#86efac", "#22c55e", "#6b4423", "#362012"], topEdge: "#bbf7d0", topSlice: "rgba(187,247,208,0.35)", rock1: "rgba(54,32,18,0.35)", rock2: "rgba(255,255,255,0.28)", dust: "rgba(134,239,172,0.55)", weathers: ["clear", "rain", "spores"] },
  { id: "summer", name: "Лето", icon: "☀️", sky: ["#10203a", "#2b4d78", "#d97b54", "#f7c98b", "#fde68a"], sunColor: "#fff8dc", sunGlow: "rgba(245,130,82,0.24)", cloudColor: "rgba(255,242,224,", mt1: "rgba(59,64,98,0.5)", mt2: ["rgba(120,74,68,0.7)", "rgba(62,42,46,0.88)"], ground: ["#4ade80", "#16a34a", "#6b4423", "#362012"], topEdge: "#bbf7d0", topSlice: "rgba(187,247,208,0.28)", rock1: "rgba(68,40,24,0.35)", rock2: "rgba(255,232,190,0.22)", dust: "rgba(187,247,208,0.55)", weathers: ["clear", "storm", "spores"] },
  { id: "autumn", name: "Осень", icon: "🍂", sky: ["#1e1b4b", "#4c1d95", "#b45309", "#f59e0b", "#fde68a"], sunColor: "#fef08a", sunGlow: "rgba(245,158,11,0.26)", cloudColor: "rgba(254,243,199,", mt1: "rgba(120,53,15,0.52)", mt2: ["rgba(180,83,9,0.72)", "rgba(69,26,3,0.9)"], ground: ["#f59e0b", "#b45309", "#78350f", "#2f1407"], topEdge: "#fcd34d", topSlice: "rgba(252,211,77,0.3)", rock1: "rgba(69,26,3,0.4)", rock2: "rgba(254,243,199,0.2)", dust: "rgba(217,119,6,0.55)", weathers: ["clear", "rain", "storm"] },
  { id: "winter", name: "Зима", icon: "❄️", sky: ["#0f172a", "#1e3a5f", "#4b79a1", "#b8d0e5", "#e2e8f0"], sunColor: "#f0f9ff", sunGlow: "rgba(186,230,253,0.26)", cloudColor: "rgba(241,245,249,", mt1: "rgba(71,85,105,0.5)", mt2: ["rgba(148,163,184,0.75)", "rgba(51,65,85,0.9)"], ground: ["#f1f5f9", "#cbd5e1", "#64748b", "#1e293b"], topEdge: "#ffffff", topSlice: "rgba(255,255,255,0.45)", rock1: "rgba(51,65,85,0.35)", rock2: "rgba(255,255,255,0.4)", dust: "rgba(241,245,249,0.75)", weathers: ["snow", "blizzard", "clear"] }
];
const DESERT_GROUND = ["#f6d08d", "#d9a05b", "#9a6632", "#4a2e16"];
const CITY_GROUND = ["#64748b", "#475569", "#334155", "#1e293b"];
const WEATHER_META = {
  clear: { name: "Ясно", icon: "🌤" },
  rain: { name: "Дождь", icon: "🌧" },
  storm: { name: "Гроза", icon: "⛈" },
  snow: { name: "Снег", icon: "🌨" },
  blizzard: { name: "Метель", icon: "💨" },
  spores: { name: "Пыльца", icon: "✨" }
};

function getCamosForTank(tid) { return SEASON_CAMOS.concat([EXCLUSIVE_CAMOS[tid]]); }
function findCamoById(tid, cid) { return getCamosForTank(tid).find(function (c) { return c.id === cid; }) || SEASON_CAMOS[0]; }
function isPointTargetWeapon(w) { return w === "airstrike" || w === "napalm"; }
