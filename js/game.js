// === js/game.js: Главный цикл, физика, рогатка, бот и инициализация ===
let selectedTankId = "t34", p2TankId = "pz4", gameMode = "bot", garagePickFor = 0;
let previewCamoId = "std", previewTuneKey = null, overviewToggle = false, targetCursorX = null;
let garageYaw = 0.65, garageYawVel = 0, garageDragging = false, garageLastX = 0;
let pendingConfirmAction = null, buyQty = 1, buyMaxQty = 1, buyUnitPrice = 0, buyItemName = "";

let profile = {
  name: "Игрок", wins: 0, losses: 0, coins: 0, gems: 0,
  eulaAccepted: false, tutorialDone: false,
  ownedTanks: ["t34"], ownedCamos: ["std"], selectedCamos: {}, selectedCamo: "std",
  rented: {}, upgrades: {},
  questProgress: { win1: 0, win5: 0, drown: 0, big50: 0 }, questClaimed: {},
  stash: { heat: 0, he: 0, cluster: 0, napalm: 0, airstrike: 0, emp: 0, buster: 0, medkit: 0 }
};
let settings = { sound: true, difficulty: "medium", weatherMode: "random", seasonMode: "random", timeOfDay: "auto", mapType: "random", graphics: "high" };

try {
  const sp = JSON.parse(localStorage.getItem("mini_tanks_profile") || "null");
  if (sp && typeof sp === "object") profile = Object.assign(profile, sp);
  if (!Array.isArray(profile.ownedCamos)) profile.ownedCamos = ["std"];
  if (!Array.isArray(profile.ownedTanks)) profile.ownedTanks = ["t34"];
  if (profile.ownedTanks.indexOf("t34") === -1) profile.ownedTanks.push("t34");
  if (!profile.selectedCamos || typeof profile.selectedCamos !== "object") profile.selectedCamos = {};
  if (!profile.rented || typeof profile.rented !== "object") profile.rented = {};
  if (!profile.upgrades || typeof profile.upgrades !== "object") profile.upgrades = {};
  if (!profile.questProgress || typeof profile.questProgress !== "object") profile.questProgress = { win1: 0, win5: 0, drown: 0, big50: 0 };
  if (!profile.questClaimed || typeof profile.questClaimed !== "object") profile.questClaimed = {};
  if (typeof profile.gems !== "number") profile.gems = 0;
  if (!profile.stash || typeof profile.stash !== "object") profile.stash = {};
  ["heat", "he", "cluster", "napalm", "airstrike", "emp", "buster", "medkit"].forEach(function (k) { if (typeof profile.stash[k] !== "number") profile.stash[k] = 0; });
  const ss = JSON.parse(localStorage.getItem("mini_tanks_settings") || "null");
  if (ss && typeof ss === "object") settings = Object.assign(settings, ss);
  soundEnabled = settings.sound;
  const savedTank = localStorage.getItem("mini_tanks_selected_tank");
  if (savedTank && TANK_TYPES[savedTank] && isTankAvailable(savedTank)) selectedTankId = savedTank;
  previewCamoId = getTankSelectedCamo(selectedTankId);
} catch (e) {}

const canvas = document.getElementById("game"), ctx = canvas.getContext("2d", { alpha: false });
const mmCanvas = document.getElementById("minimap"), mmCtx = mmCanvas.getContext("2d");
const gCanvas = document.getElementById("garage-canvas"), gCtx = gCanvas.getContext("2d");
const cancelBtn = document.getElementById("cancel-shot-btn");
const timerBox = document.getElementById("timer-box");

let W = window.innerWidth || 800, H = window.innerHeight || 500, WORLD_W = 1600, gW = 350, gH = 144;
function getCurrentDpr() { return Math.min(window.devicePixelRatio || 1, settings.graphics === "low" ? 1 : (settings.graphics === "medium" ? 1.5 : 2.5)); }
function resizeGarageCanvas() { const dpr = Math.min(window.devicePixelRatio || 1, 2.5), rect = gCanvas.getBoundingClientRect(); gW = Math.max(260, Math.round(rect.width || 350)); gH = Math.max(120, Math.round(rect.height || 144)); gCanvas.width = Math.round(gW * dpr); gCanvas.height = Math.round(gH * dpr); gCtx.setTransform(dpr, 0, 0, dpr, 0, 0); }
function resizeCanvasOnly() { const nW = Math.max(300, window.innerWidth), nH = Math.max(300, window.innerHeight), dpr = getCurrentDpr(); canvas.width = Math.round(nW * dpr); canvas.height = Math.round(nH * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); W = nW; H = nH; waterLevel = H * 0.78; resizeGarageCanvas(); }

let terrain = [], scorch = [], snowAccum = [], trackMarks = [], decoRocks = [], clouds = [], weatherParticles = [], drops = [];
let worldProps = [], buildings = [], currentMapType = "nature", currentSeason = SEASONS[3], currentWeather = "snow";
let flyingTurrets = [], waterRipples = [], fireZones = [];
let turnCounter = 0, wind = 0, turn = 0, phase = "menu", paused = false, selectedWeapon = "shell";
let turnTimeLeft = TURN_TIME_LIMIT, lastTickSec = -1, shotsLeftThisTurn = 1, specialUsedThisTurn = false;
let matchStats = { dmgP1: 0, shotsP1: 0, dropsP1: 0 };
let inventories = [{ shell: Infinity, heat: 0, he: 0, cluster: 0, napalm: 0, airstrike: 0, emp: 0, buster: 0, medkit: 1 }, { shell: Infinity, heat: 0, he: 0, cluster: 0, napalm: 0, airstrike: 0, emp: 0, buster: 0, medkit: 1 }];
let tanks = [], projectiles = [], particles = [], shockwaves = [], floatTexts = [];
let isDragging = false, dragStart = null, dragCurr = null, isCancelling = false, activePointerId = null;
let shakeTime = 0, shakeMag = 0, bgTime = 0, lightningAlpha = 0, flashAlpha = 0, waterEnabled = false, waterLevel = 0;
let gameOverTimer = null, victoryTimer = null, turnTimer = null, botShootTimer = null, bannerTimer = null, introTimer = null;
let moveDir = 0, keys = { left: false, right: false }, botMoveTimer = 0, botMoveDir = 0, fuel = 259, maxFuelCurrent = 259;
let cam = { x: 800, y: 250, zoom: 0.5, tx: 800, ty: 250, tz: 0.5 };

function clampGunAngle(t, rawAngle) {
  const tt = TANK_TYPES[t.type] || TANK_TYPES.t34, slope = t.slope || 0;
  const wx = Math.cos(rawAngle), wy = Math.sin(rawAngle), cosS = Math.cos(-slope), sinS = Math.sin(-slope);
  const lx = wx * cosS - wy * sinS, ly = wx * sinS + wy * cosS;
  if (Math.abs(lx) > 0.08) t.facing = lx >= 0 ? 1 : -1;
  const localElev = Math.max(tt.minElev, Math.min(tt.maxElev, Math.atan2(-ly, Math.abs(lx))));
  return (t.facing === 1 ? -localElev : Math.PI + localElev) + slope;
}
function getLocalGunElev(t) { const la = t.angle - (t.slope || 0); return t.facing === 1 ? -la : (la - Math.PI); }
function isTankAlive(t) { return !!(t && t.hp > 0 && !t.destroyed && !t.drowned); }
function isHumanTurn() { return phase === "aim" && (turn === 0 || gameMode === "pvp") && isTankAlive(tanks[turn]); }
function getActiveGarageTankId() { return garagePickFor === 0 ? selectedTankId : p2TankId; }
function drawGarageTank() {
  if (!gW || !gH) resizeGarageCanvas();
  gCtx.clearRect(0, 0, gW, gH);
  const platY = gH * 0.78, g = gCtx.createRadialGradient(gW / 2, platY, 12, gW / 2, platY, 134);
  g.addColorStop(0, "rgba(148,163,184,0.28)"); g.addColorStop(0.65, "rgba(30,41,59,0.75)"); g.addColorStop(1, "rgba(15,23,42,0)");
  gCtx.fillStyle = g; gCtx.beginPath(); gCtx.ellipse(gW / 2, platY, 140, 26, 0, 0, Math.PI * 2); gCtx.fill();
  gCtx.strokeStyle = "rgba(251,191,36,0.36)"; gCtx.lineWidth = 2; gCtx.beginPath(); gCtx.ellipse(gW / 2, platY, 118, 21, 0, 0, Math.PI * 2); gCtx.stroke();
  const tid = getActiveGarageTankId();
  render3DTank(gCtx, gW / 2, platY - 4, tid, getPaint(tid, garagePickFor === 0 ? previewCamoId : "std"), garagePickFor === 0 ? "#38bdf8" : "#fb7185", garageYaw, -0.34, tid === "fv4005" ? 0.94 : 1.02, 0.12, 0, false, 1, garageYaw * 1.8);
}

function updateTimerUI() { const sec = Math.max(0, Math.ceil(turnTimeLeft)); timerBox.textContent = tutorialMode ? "∞" : (sec + "s"); timerBox.classList.toggle("low", !tutorialMode && sec <= 7 && (phase === "aim" || phase === "botWait")); }
function showTurnBanner(text, isP1) { const el = document.getElementById("turn-banner"); el.textContent = text; el.className = "show " + (isP1 ? "p1" : "p2"); if (bannerTimer) clearTimeout(bannerTimer); sfxTurnAlert(isP1); bannerTimer = setTimeout(function () { el.classList.remove("show"); }, 950); }
function setBattleUIVisible(show) { ["hud", "top-sub-hud", "turn-badge", "controls"].forEach(function (id) { document.getElementById(id).classList.toggle("hidden", !show); }); document.getElementById("main-menu").classList.toggle("hidden", show); }
function clearTimers() { [gameOverTimer, victoryTimer, turnTimer, botShootTimer, bannerTimer, introTimer].forEach(function (t) { if (t) clearTimeout(t); }); gameOverTimer = victoryTimer = turnTimer = botShootTimer = bannerTimer = introTimer = null; }
function hideCancelUI() { cancelBtn.classList.remove("show", "hover"); document.getElementById("turn-badge").classList.remove("aim-hidden"); isCancelling = false; }
function resetDragState() { isDragging = false; activePointerId = null; dragStart = null; dragCurr = null; hideCancelUI(); }
function setPaused(p) { if (p) resetDragState(); paused = p; document.getElementById("pause-modal").classList.toggle("show", p); updateEngineSound(false); updateAmbience(); }
function openMainMenu() { tutorialMode = false; clearTutHighlights(); document.getElementById("tut-banner").classList.add("hidden"); clearTimers(); resetDragState(); setPaused(false); overviewToggle = false; targetCursorX = null; phase = "menu"; moveDir = 0; updateEngineSound(false); updateAmbience(); ["turn-banner", "over-modal", "bag-modal", "garage-modal", "shop-modal", "confirm-modal", "quests-modal", "store-modal", "eula-modal"].forEach(function (id) { document.getElementById(id).classList.remove("show"); }); setBattleUIVisible(false); }
function setTurnText(t) { document.getElementById("turn-badge").textContent = t; }
function randomizeWind() { const rng = (currentWeather === "storm" || currentWeather === "blizzard") ? 18 : 12; wind = Math.round((Math.random() * rng - rng / 2) * 10) / 10; document.getElementById("wind-txt").textContent = (wind > 0.2 ? "→" : (wind < -0.2 ? "←" : "•")) + " " + Math.abs(wind).toFixed(1); document.getElementById("season-icon").textContent = currentMapType === "city" ? "🏙" : (currentMapType === "desert" ? "🌵" : currentSeason.icon); document.getElementById("weather-icon").textContent = WEATHER_META[currentWeather].icon; updateAmbience(); }
function updateHUD() {
  if (!tanks.length) return;
  const t0 = tanks[0], t1 = tanks[1];
  document.getElementById("hud-p2-name").textContent = tutorialMode ? "МИШЕНЬ" : (gameMode === "pvp" ? "ИГРОК 2" : "БОТ");
  document.getElementById("hp-p1").style.width = Math.max(0, (t0.hp / t0.maxHp) * 100) + "%";
  document.getElementById("hp-p2").style.width = Math.max(0, (t1.hp / t1.maxHp) * 100) + "%";
  document.getElementById("hp-p1-txt").textContent = Math.max(0, t0.hp);
  document.getElementById("hp-p2-txt").textContent = Math.max(0, t1.hp);
  document.getElementById("fuel-fill").style.width = Math.max(0, (fuel / maxFuelCurrent) * 100) + "%";
  const canMove = isHumanTurn() && fuel > 0 && tanks[turn] && !tanks[turn].inAir;
  document.getElementById("btn-left").disabled = !canMove; document.getElementById("btn-right").disabled = !canMove;
  updateBagBtn(); updateTimerUI();
}
function updateBagBtn() {
  const inv = inventories[turn] || inventories[0], m = ITEM_META.find(function (x) { return x.id === selectedWeapon; }) || ITEM_META[0];
  document.getElementById("bag-active-icon").textContent = m.icon;
  document.getElementById("bag-count").textContent = (inv.heat || 0) + (inv.he || 0) + (inv.cluster || 0) + (inv.emp || 0) + (inv.buster || 0) + (inv.napalm || 0) + (inv.airstrike || 0) + (inv.medkit || 0);
  const active = isHumanTurn() && tanks[turn] && !tanks[turn].inAir;
  document.getElementById("btn-bag").disabled = !active; document.getElementById("btn-skip").disabled = !active;
}

function pickSeasonAndWeather() {
  if (settings.mapType === "random") { const m = ["nature", "city", "desert"]; currentMapType = m[Math.floor(Math.random() * m.length)]; } else currentMapType = settings.mapType;
  if (settings.seasonMode === "random") currentSeason = SEASONS[Math.floor(Math.random() * SEASONS.length)]; else currentSeason = SEASONS.find(function (s) { return s.id === settings.seasonMode; }) || SEASONS[0];
  if (settings.weatherMode === "random") currentWeather = currentSeason.weathers[Math.floor(Math.random() * currentSeason.weathers.length)]; else currentWeather = settings.weatherMode;
  waterEnabled = currentMapType === "nature" && Math.random() < 0.72;
}
function getRandomSpawnPositions() { const pL = Math.random() < 0.5; let lx = Math.round(WORLD_W * (0.10 + Math.random() * 0.18)), rx = Math.round(WORLD_W * (0.72 + Math.random() * 0.18)); return pL ? { x1: lx, x2: rx, f1: 1, f2: -1 } : { x1: rx, x2: lx, f1: -1, f2: 1 }; }
function pickBalancedBotTankId(p1Id) { const tier = (TANK_TYPES[p1Id] || TANK_TYPES.t34).tier; const pool = TANK_IDS.filter(function (id) { return TANK_TYPES[id].tier === tier; }); return pool.length ? pool[Math.floor(Math.random() * pool.length)] : "t34"; }

function buildWorldPreview() {
  resizeCanvasOnly(); pickSeasonAndWeather(); generateTerrain(); generateClouds(); initWeather();
  const sp = getRandomSpawnPositions(), pT = getEffectiveTankStats(selectedTankId, true);
  const bT = getEffectiveTankStats(gameMode === "pvp" ? p2TankId : pickBalancedBotTankId(selectedTankId), false);
  const y1 = Math.min(getGroundY(sp.x1), waterLevel - 16), y2 = Math.min(getGroundY(sp.x2), waterLevel - 16);
  tanks = [
    { id: 0, type: pT.id, maxHp: pT.maxHp, hp: pT.maxHp, armor: pT.armor, dmgMult: pT.dmgMult, pctDmg: pT.pctDmg || 0, speed: pT.speed, maxFuel: pT.fuel, shotsPerTurn: pT.shotsPerTurn || 1, x: sp.x1, y: y1, vx: 0, vy: 0, facing: sp.f1, slope: getSlopeAngle(sp.x1), hullPitch: 0, inAir: false, peakY: y1, tookFallDamage: false, empTurns: 0, angle: sp.f1 === 1 ? -0.26 : Math.PI + 0.26, paint: getPaint(pT.id, getTankSelectedCamo(pT.id)), marker: "#38bdf8", recoil: 0, drowned: false, destroyed: false, wheelRot: 0 },
    { id: 1, type: bT.id, maxHp: bT.maxHp, hp: bT.maxHp, armor: bT.armor, dmgMult: bT.dmgMult, pctDmg: bT.pctDmg || 0, speed: bT.speed, maxFuel: bT.fuel, shotsPerTurn: bT.shotsPerTurn || 1, x: sp.x2, y: y2, vx: 0, vy: 0, facing: sp.f2, slope: getSlopeAngle(sp.x2), hullPitch: 0, inAir: false, peakY: y2, tookFallDamage: false, empTurns: 0, angle: sp.f2 === 1 ? -0.26 : Math.PI + 0.26, paint: getPaint(bT.id, "std"), marker: "#fb7185", recoil: 0, drowned: false, destroyed: false, wheelRot: 0 }
  ];
  const ov = getOverviewZoom(); cam = { x: WORLD_W / 2, y: H / 2, zoom: ov, tx: WORLD_W / 2, ty: H / 2, tz: ov };
  projectiles = []; particles = []; shockwaves = []; floatTexts = []; drops = []; flyingTurrets = []; waterRipples = []; fireZones = []; flashAlpha = 0; randomizeWind();
}

function saveUnusedDropsToStash() {
  if (tutorialMode || gameMode !== "bot" || !inventories[0]) return;
  const inv = inventories[0];
  ["heat", "he", "cluster", "napalm", "airstrike", "emp", "buster"].forEach(function (k) { profile.stash[k] = Math.max(0, Math.floor(inv[k] || 0)); });
  profile.stash.medkit = Math.max(0, Math.floor((inv.medkit || 0) - 1));
  saveProfile();
}

function initGame() {
  tutorialMode = false; clearTutHighlights(); document.getElementById("tut-banner").classList.add("hidden");
  clearTimers(); resetDragState(); setPaused(false); previewTuneKey = null; overviewToggle = false; targetCursorX = null;
  ["turn-banner", "over-modal", "garage-modal", "bag-modal", "shop-modal", "confirm-modal", "quests-modal", "store-modal", "eula-modal"].forEach(function (id) { document.getElementById(id).classList.remove("show"); });
  buildWorldPreview(); setBattleUIVisible(true);
  turnCounter = 0; matchStats = { dmgP1: 0, shotsP1: 0, dropsP1: 0 };
  const st = profile.stash || {};
  inventories = [{ shell: Infinity, heat: st.heat || 0, he: st.he || 0, cluster: st.cluster || 0, emp: st.emp || 0, buster: st.buster || 0, napalm: st.napalm || 0, airstrike: st.airstrike || 0, medkit: 1 + (st.medkit || 0) }, { shell: Infinity, heat: 0, he: 0, cluster: 0, emp: 0, buster: 0, napalm: 0, airstrike: 0, medkit: 1 }];
  selectedWeapon = "shell"; turn = Math.random() < 0.5 ? 0 : 1; phase = "intro"; turnTimeLeft = TURN_TIME_LIMIT; lastTickSec = -1;
  maxFuelCurrent = tanks[turn].maxFuel; fuel = maxFuelCurrent; shotsLeftThisTurn = tanks[turn].shotsPerTurn || 1; specialUsedThisTurn = false;
  moveDir = 0; keys.left = false; keys.right = false; updateHUD(); updateSoundBtn(); updateEngineSound(false); updateAmbience();
  const mapLabel = currentMapType === "city" ? "Город" : (currentMapType === "desert" ? "Пустыня" : currentSeason.name);
  setTurnText(mapLabel + " • Тир " + TANK_TYPES[tanks[0].type].tier + " • " + WEATHER_META[currentWeather].name);
  introTimer = setTimeout(startTurn, 1800);
}

function startTurn() {
  if (tutorialMode) { phase = "aim"; turn = 0; fuel = 300; maxFuelCurrent = 300; updateHUD(); updateTutBanner(); return; }
  for (let i = fireZones.length - 1; i >= 0; i--) {
    const fz = fireZones[i];
    tanks.forEach(function (t) { if (!t.drowned && !t.destroyed && Math.abs(t.x - fz.x) <= fz.radius) { t.hp = Math.max(0, t.hp - 14); floatTexts.push({ x: t.x, y: t.y - 60, txt: "-14 🔥", life: 1.2, maxLife: 1.2, color: "#fb923c" }); if (t.hp <= 0) triggerBigTankExplosion(t); } });
    fz.turnsLeft--; if (fz.turnsLeft <= 0) fireZones.splice(i, 1);
  }
  if (checkGameOver()) return;
  overviewToggle = false; targetCursorX = null;
  const ovBtn = document.getElementById("btn-overview"); if (ovBtn) ovBtn.classList.remove("active");
  const cur = tanks[turn], isEmp = cur.empTurns > 0; if (isEmp) cur.empTurns--;
  maxFuelCurrent = cur.maxFuel; fuel = isEmp ? 0 : maxFuelCurrent; turnTimeLeft = TURN_TIME_LIMIT; lastTickSec = -1;
  shotsLeftThisTurn = cur.shotsPerTurn || 1; specialUsedThisTurn = false; selectedWeapon = "shell";
  const sHint = (shotsLeftThisTurn > 1 ? (" • Барабан: " + shotsLeftThisTurn + "/" + shotsLeftThisTurn) : "") + (isEmp ? " • ⚡ ЭМИ!" : "");
  if (turn === 0) { phase = "aim"; setTurnText(TANK_TYPES[cur.type].name + " — ход Игрока 1!" + sHint); showTurnBanner(gameMode === "pvp" ? "ХОД ИГРОКА 1" : "ТВОЙ ХОД!", true); }
  else if (gameMode === "pvp") { phase = "aim"; setTurnText(TANK_TYPES[cur.type].name + " — ход Игрока 2!" + sHint); showTurnBanner("ХОД ИГРОКА 2", false); }
  else { phase = "botWait"; setTurnText("Ход бота (" + TANK_TYPES[cur.type].name + ")..." + sHint); showTurnBanner("ХОД БОТА", false); botMoveDir = chooseBotMoveDir(cur); botMoveTimer = isEmp ? 0 : 0.75; botShootTimer = setTimeout(botAct, 1300); }
  updateHUD();
}

function chooseBotMoveDir(bot) {
  for (let i = 0; i < fireZones.length; i++) if (Math.abs(bot.x - fireZones[i].x) <= fireZones[i].radius + 36) return bot.x >= fireZones[i].x ? 1 : -1;
  let bestDrop = null, bestDist = 260;
  drops.forEach(function (d) { if (d.landed && (!waterEnabled || d.y < waterLevel - 10)) { const dist = Math.abs(d.x - bot.x); if (dist < bestDist) { bestDist = dist; bestDrop = d; } } });
  return bestDrop ? (bestDrop.x > bot.x ? 1 : -1) : (Math.random() < 0.5 ? -1 : 1);
}

function spawnDrop() {
  if (drops.length >= 2) return;
  let dx = WORLD_W * (0.2 + Math.random() * 0.6);
  const pool = ["medkit", "heat", "he", "cluster", "emp", "buster", "napalm", "airstrike"], loot = pool[Math.floor(Math.random() * pool.length)];
  drops.push({ x: dx, y: -36, vy: 48, loot: loot, landed: false, swayPhase: Math.random() * Math.PI * 2 });
  floatTexts.push({ x: dx, y: 40, txt: "📦 ДРОП!", life: 1.5, maxLife: 1.5, color: "#fde047" });
}
function useMedkit(idx) {
  const inv = inventories[idx]; if (inv.medkit <= 0) return; inv.medkit--;
  const t = tanks[idx], heal = Math.min(35, t.maxHp - t.hp); t.hp = Math.min(t.maxHp, t.hp + 35); sfxHeal();
  floatTexts.push({ x: t.x, y: t.y - 54, txt: "+" + heal + " HP", life: 1.35, maxLife: 1.35, color: "#4ade80" });
  updateHUD(); beginTurnDelay();
}
function spawnWaterGeyser(x, intensity) {
  sfxWaterPlunge(); waterRipples.push({ x: x, r: 8, maxR: 55 + intensity * 38, life: 0.75, maxLife: 0.75 });
  for (let i = 0; i < Math.round(14 + intensity * 14); i++) particles.push({ x: x + (Math.random() - 0.5) * 20, y: waterLevel, vx: (Math.random() - 0.5) * (95 + intensity * 85), vy: -(110 + Math.random() * (140 + intensity * 120)), life: 0.55 + Math.random() * 0.45, maxLife: 1.0, r: 2.5 + Math.random() * 4.5, color: Math.random() < 0.45 ? "#e0f2fe" : "#7dd3fc", grav: 360 });
}
function spawnAirstrike(targetX, ownerIdx, dmgMult) {
  sfxJetFlyby(); floatTexts.push({ x: targetX, y: Math.max(80, getGroundY(targetX) - 90), txt: "✈️ АВИАУДАР!", life: 1.6, maxLife: 1.6, color: "#fca5a5" });
  for (let i = 0; i < 5; i++) { const rx = Math.max(40, Math.min(WORLD_W - 40, targetX + (i - 2) * 34)); projectiles.push({ x: rx, y: -80 - i * 95, vx: wind * 4, vy: 360 + i * 25, type: "rocket", owner: ownerIdx, dmgMult: dmgMult || 1, pctDmg: 0, split: true, life: 0.2, trail: [], inWater: false }); }
}
function launchPointStrike(targetX, ownerIdx, type) {
  const t = tanks[ownerIdx]; if (!isTankAlive(t)) return;
  if (ownerIdx === 0) matchStats.shotsP1++;
  specialUsedThisTurn = true; shotsLeftThisTurn = Math.max(0, shotsLeftThisTurn - 1); targetCursorX = null;
  if (type === "airstrike") spawnAirstrike(targetX, ownerIdx, t.dmgMult);
  else { const gy = getGroundY(targetX); explode(targetX, gy, 40, 24, "napalm", false, waterEnabled && gy >= waterLevel, t.dmgMult, ownerIdx, 0); }
  phase = "projectile"; updateHUD();
}
function fire(idx, vx, vy, type) {
  const t = tanks[idx]; if (!isTankAlive(t)) return;
  overviewToggle = false; const raw = Math.atan2(vy, vx), clamped = clampGunAngle(t, raw), speed = Math.hypot(vx, vy);
  if (idx === 0) matchStats.shotsP1++;
  if (type === "napalm" || type === "airstrike") specialUsedThisTurn = true;
  shotsLeftThisTurn = Math.max(0, shotsLeftThisTurn - 1); t.angle = clamped; t.recoil = 1;
  t.hullPitch = -t.facing * (t.type === "fv4005" ? 0.16 : 0.08);
  const sx = t.x + Math.cos(clamped) * 40, sy = (t.y - 24) + Math.sin(clamped) * 40;
  projectiles.push({ x: sx, y: sy, vx: Math.cos(clamped) * speed, vy: Math.sin(clamped) * speed, type: type || "shell", owner: idx, dmgMult: t.dmgMult, pctDmg: t.pctDmg || 0, split: false, life: 0, trail: [], inWater: false });
  shakeTime = 0.08; shakeMag = 4; sfxCannon(t.type === "fv4005" ? "he" : type); setTimeout(sfxWhistle, 130);
  if (tutorialMode && tutStep === 1) { tutStep = 2; updateTutBanner(); }
  phase = "projectile"; updateHUD();
}
function triggerBigTankExplosion(t) {
  if (t.destroyed) return; t.destroyed = true; flashAlpha = 0.72; shakeTime = 0.65; shakeMag = 16; sfxTankAmmoExplosion();
  shockwaves.push({ x: t.x, y: t.y - 18, r: 10, maxR: 155, life: 0.55, maxLife: 0.55 });
  flyingTurrets.push({ x: t.x, y: t.y - 24, vx: (Math.random() - 0.5) * 180, vy: -320, rot: 0, rotSp: 5, type: t.type, color: t.paint.dark });
  checkGameOver();
}
function checkDrown() {
  if (!waterEnabled || phase === "menu" || tutorialMode) return;
  tanks.forEach(function (t) {
    if (!t.drowned && t.y > waterLevel + 14) {
      t.drowned = true; t.hp = 0; spawnWaterGeyser(t.x, 1.4); sfxDrown();
      floatTexts.push({ x: t.x, y: waterLevel - 34, txt: "УТОНУЛ!", life: 2.2, maxLife: 2.2, color: "#38bdf8" });
      if (t.id === 1 && gameMode === "bot") addQuestProgress("drown", 1);
      updateHUD(); checkGameOver();
    }
  });
}
function carveCrater(cx, cy, r, deep) {
  const st = Math.max(0, Math.floor(cx - r * 1.15)), en = Math.min(terrain.length - 1, Math.ceil(cx + r * 1.15)), dm = deep ? 2.4 : 0.88;
  for (let x = st; x <= en; x++) { const dx = x - cx; if (Math.abs(dx) <= r) { const dy = Math.sqrt(Math.max(0, r * r - dx * dx)); if (terrain[x] < cy + dy * dm) terrain[x] = Math.min(H - 8, Math.max(terrain[x], cy + dy * dm)); scorch[x] = Math.min(1, scorch[x] + 0.9); if (snowAccum[x] !== undefined) snowAccum[x] = 0; } }
  checkDrown();
}
function damageBuildingsNear(x, y, radius, dmg) {
  if (currentMapType !== "city") return;
  buildings.forEach(function (b) { if (b.hp <= 0) return; if (Math.abs(b.x - x) <= b.w * 0.5 + radius + 12) { b.hp = Math.max(0, b.hp - dmg); b.h = b.hp <= 0 ? 18 : Math.round(b.origH * Math.max(0.22, b.hp / b.maxHp)); } });
}
function explode(x, y, radius, maxDmg, pType, isDirect, underwater, dmgMult, owner, pctDmg) {
  if (pType === "airstrike") { spawnAirstrike(x, owner, dmgMult); return; }
  if (pType === "napalm" && !underwater) fireZones.push({ x: x, radius: 52, turnsLeft: 2 });
  const isMini = pType === "mini" || pType === "rocket", isHe = pType === "he" || pType === "buster" || (pctDmg && pctDmg > 0), isEmp = pType === "emp";
  carveCrater(x, y, radius, pType === "buster"); damageBuildingsNear(x, y, radius, isHe ? 45 : 24);
  shockwaves.push({ x: x, y: y, r: 8, maxR: radius * 2.2, life: 0.35, maxLife: 0.35 }); shakeTime = 0.28; shakeMag = isHe ? 13 : 6;
  if (isEmp) sfxEmpZap(); else if (underwater) { sfxWaterExplosion(isMini); spawnWaterGeyser(x, 1.1); } else if (isDirect) sfxHitTank(isMini); else sfxHitGround(isMini);
  for (let i = 0; i < 24; i++) { const a = Math.random() * Math.PI * 2, sp = 45 + Math.random() * radius * 5; particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 55, life: 0.5, maxLife: 0.5, r: 4, color: isEmp ? "#38bdf8" : "#fbbf24", grav: 260 }); }
  tanks.forEach(function (t) {
    if (t.drowned || (tutorialMode && t.id === 0)) return;
    const dx = t.x - x, dy = (t.y - 18) - y, d = Math.hypot(dx, dy), br = radius + 38;
    if (d < br) {
      const fo = 1 - Math.max(0, d - 10) / br;
      const dmg = (pctDmg && pctDmg > 0) ? Math.max(10, Math.round(t.maxHp * pctDmg * (isDirect ? 1 : Math.max(0.35, fo)))) : Math.max(6, Math.round(maxDmg * (dmgMult || 1) * fo * (1 - (t.armor || 0))));
      t.hp = Math.max(0, t.hp - dmg); if (isEmp) t.empTurns = 1;
      if (owner === 0 && t.id === 1 && !tutorialMode) { matchStats.dmgP1 += dmg; if (dmg >= 50 && gameMode === "bot") addQuestProgress("big50", 1); }
      floatTexts.push({ x: t.x, y: t.y - 56, txt: "-" + dmg, life: 1.25, maxLife: 1.25, color: isEmp ? "#38bdf8" : "#fde047" });
      const nx = d > 1 ? dx / d : 1, ny = d > 1 ? dy / d : -1, imp = (isHe ? 275 : 180) * (0.45 + 0.55 * fo);
      t.vx += nx * imp; t.vy += Math.min(-95, ny * imp - 75); t.inAir = true; t.peakY = t.y; t.tookFallDamage = false;
      if (!tutorialMode && t.hp <= 0) triggerBigTankExplosion(t);
    }
  });
  updateHUD();
}
function checkGameOver() {
  if (tutorialMode || !tanks.length) return false;
  if (tanks[0].hp <= 0 || tanks[1].hp <= 0) {
    if (phase !== "ending" && phase !== "victoryCam" && phase !== "gameover") {
      phase = "ending"; moveDir = 0; resetDragState(); updateEngineSound(false); updateHUD();
      if (botShootTimer) { clearTimeout(botShootTimer); botShootTimer = null; }
      const loser = tanks[0].hp <= 0 ? tanks[0] : tanks[1], winner = loser.id === 0 ? tanks[1] : tanks[0], win = winner.id === 0;
      cam.tx = loser.x; cam.ty = Math.min(loser.y - 20, H - 60); cam.tz = 1.65;
      setTurnText(loser.drowned ? "🌊 Танк уходит ко дну!" : "💥 Взрыв боеукладки!");
      gameOverTimer = setTimeout(function () {
        phase = "victoryCam"; cam.tx = winner.x; cam.ty = winner.y - 24; cam.tz = 1.75; sfxEnd(win); sfxApplause();
        victoryTimer = setTimeout(function () {
          phase = "gameover"; saveUnusedDropsToStash();
          const coinsEarned = gameMode === "bot" ? (win ? 65 + Math.round(matchStats.dmgP1 * 0.25) : 20) : 0;
          if (gameMode === "bot") { if (win) { profile.wins++; incQuestProgress("win1", 1); incQuestProgress("win5", 1); } else profile.losses++; profile.coins = (profile.coins || 0) + coinsEarned; saveProfile(); }
          document.getElementById("over-title").textContent = gameMode === "pvp" ? (win ? "🏆 Победил Игрок 1!" : "🏆 Победил Игрок 2!") : (win ? "🏆 Победа!" : "💥 Поражение");
          document.getElementById("over-sub").textContent = gameMode === "pvp" ? "Отличная дуэль!" : "Неиспользованные дропы сохранены в сумке.";
          document.getElementById("os-dmg").textContent = matchStats.dmgP1; document.getElementById("os-drops").textContent = matchStats.dropsP1;
          document.getElementById("os-shots").textContent = matchStats.shotsP1; document.getElementById("os-coins").textContent = "+" + coinsEarned;
          document.getElementById("over-modal").classList.add("show");
        }, 2000);
      }, 2000);
    }
    return true;
  }
  return false;
}
function botAct() {
  if (phase !== "botWait" || paused || !isTankAlive(tanks[1])) return;
  const bot = tanks[1], target = tanks[0], inv = inventories[1];
  if (bot.hp < bot.maxHp * 0.36 && inv.medkit > 0) { useMedkit(1); return; }
  let w = "shell";
  if (bot.empTurns <= 0) {
    const r = Math.random();
    if (r < 0.22 && inv.heat > 0) { w = "heat"; inv.heat--; }
    else if (r < 0.38 && inv.he > 0) { w = "he"; inv.he--; }
    else if (r < 0.52 && inv.emp > 0) { w = "emp"; inv.emp--; }
    else if (r < 0.65 && inv.buster > 0) { w = "buster"; inv.buster--; }
    else if (r < 0.78 && inv.napalm > 0 && !specialUsedThisTurn) { inv.napalm--; launchPointStrike(target.x + (Math.random() - 0.5) * 60, 1, "napalm"); return; }
  }
  const dx = target.x - bot.x, dy = target.y - bot.y, ft = 2.0 + Math.random() * 0.65, wa = w === "heat" ? wind * 5 : wind * 18;
  const sp = settings.difficulty === "easy" ? 120 : (settings.difficulty === "hard" ? 26 : 68);
  fire(1, (dx - 0.5 * wa * ft * ft) / ft + (Math.random() - 0.5) * sp, (dy - 0.5 * 380 * ft * ft) / ft + (Math.random() - 0.5) * (sp * 0.42), w);
}
function beginTurnDelay() {
  if (checkGameOver()) return;
  phase = "turnDelay"; moveDir = 0; resetDragState(); updateEngineSound(false);
  if (turnTimer) clearTimeout(turnTimer);
  turnTimer = setTimeout(function () { if (checkGameOver() || paused) return; turnCounter++; if (turnCounter % 2 === 0 && Math.random() < 0.85) spawnDrop(); turn = turn === 0 ? 1 : 0; startTurn(); }, 900);
}

// === События UI и управления ===
function getPos(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
function screenToWorldX(sx) { return Math.max(40, Math.min(WORLD_W - 40, (sx - W / 2) / cam.zoom + cam.x)); }
function isPointerInCancel(e) { const r = cancelBtn.getBoundingClientRect(); return e.clientX >= r.left - 16 && e.clientX <= r.right + 16 && e.clientY >= r.top - 16 && e.clientY <= r.bottom + 16; }

canvas.addEventListener("pointerdown", function (e) {
  ensureAudio();
  if (paused || !isHumanTurn() || !tanks[turn] || tanks[turn].inAir) return;
  if (isPointTargetWeapon(selectedWeapon)) {
    const inv = inventories[turn];
    if (specialUsedThisTurn || tanks[turn].empTurns > 0 || (inv[selectedWeapon] || 0) <= 0) { selectedWeapon = "shell"; targetCursorX = null; updateBagBtn(); return; }
    const wx = screenToWorldX(getPos(e).x); inv[selectedWeapon]--; const w = selectedWeapon; selectedWeapon = "shell"; launchPointStrike(wx, turn, w); return;
  }
  if (isDragging) resetDragState();
  activePointerId = e.pointerId; try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  isDragging = true; isCancelling = false; dragStart = getPos(e); dragCurr = dragStart;
  cancelBtn.classList.add("show"); document.getElementById("turn-badge").classList.add("aim-hidden");
});
window.addEventListener("pointermove", function (e) {
  if (isHumanTurn() && isPointTargetWeapon(selectedWeapon) && !paused) { targetCursorX = screenToWorldX(getPos(e).x); return; }
  if (!isDragging || paused || !isHumanTurn() || !tanks[turn] || (activePointerId !== null && e.pointerId !== activePointerId)) return;
  dragCurr = getPos(e); isCancelling = isPointerInCancel(e); cancelBtn.classList.toggle("hover", isCancelling);
  if (!isCancelling && dragStart && dragCurr) { const dx = dragStart.x - dragCurr.x, dy = dragStart.y - dragCurr.y; if (Math.hypot(dx, dy) > 8) tanks[turn].angle = clampGunAngle(tanks[turn], Math.atan2(dy, dx)); }
});
function finishDrag(e, forceCancel) {
  if (!isDragging || (e && activePointerId !== null && e.pointerId !== activePointerId)) return;
  const pid = activePointerId, cancelled = forceCancel || isCancelling, start = dragStart, curr = dragCurr;
  resetDragState(); if (pid !== null) try { canvas.releasePointerCapture(pid); } catch (err) {}
  if (cancelled || paused || !start || !curr || !isHumanTurn() || !tanks[turn]) { if (cancelled) sfxCancel(); return; }
  const dx = start.x - curr.x, dy = start.y - curr.y, dist = Math.hypot(dx, dy); if (!Number.isFinite(dist) || dist < 16) return;
  const power = Math.min(dist, 210) * 4.2, angle = clampGunAngle(tanks[turn], Math.atan2(dy, dx)), inv = inventories[turn] || inventories[0];
  let w = selectedWeapon;
  if (w !== "shell") { if ((w === "napalm" || w === "airstrike") && specialUsedThisTurn || tanks[turn].empTurns > 0) w = "shell"; else if ((inv[w] || 0) > 0) inv[w]--; else w = "shell"; }
  fire(turn, Math.cos(angle) * power, Math.sin(angle) * power, w);
  if (selectedWeapon !== "shell" && ((inv[selectedWeapon] || 0) <= 0 || ((selectedWeapon === "napalm" || selectedWeapon === "airstrike") && specialUsedThisTurn))) selectedWeapon = "shell";
  updateBagBtn();
}
window.addEventListener("pointerup", function (e) { finishDrag(e, false); });
window.addEventListener("pointercancel", function (e) { finishDrag(e, true); });
window.addEventListener("blur", function () { resetDragState(); });

const bindMove = function (id, dir) { const el = document.getElementById(id); el.addEventListener("pointerdown", function (e) { e.preventDefault(); e.stopPropagation(); ensureAudio(); if (!paused && isHumanTurn() && fuel > 0 && tanks[turn] && !tanks[turn].inAir) moveDir = dir; }); const s = function () { if (moveDir === dir) moveDir = 0; }; el.addEventListener("pointerup", s); el.addEventListener("pointerleave", s); el.addEventListener("pointercancel", s); };
bindMove("btn-left", -1); bindMove("btn-right", 1);
window.addEventListener("keydown", function (e) { if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = true; if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true; });
window.addEventListener("keyup", function (e) { if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false; if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false; });

const garageDragArea = document.getElementById("garage-drag-area");
garageDragArea.addEventListener("pointerdown", function (e) { garageDragging = true; garageLastX = e.clientX; garageYawVel = 0; });
window.addEventListener("pointermove", function (e) { if (!garageDragging) return; const dx = e.clientX - garageLastX; garageLastX = e.clientX; garageYawVel = dx * 0.014; garageYaw += garageYawVel; });
window.addEventListener("pointerup", function () { garageDragging = false; });

document.getElementById("qty-minus").onclick = function () { if (buyQty > 1) { sfxClick(); buyQty--; updateQtyConfirmUI(); } };
document.getElementById("qty-plus").onclick = function () { if (buyQty < buyMaxQty) { sfxClick(); buyQty++; updateQtyConfirmUI(); } };
document.getElementById("confirm-yes").onclick = function () { document.getElementById("confirm-modal").classList.remove("show"); if (pendingConfirmAction) { const fn = pendingConfirmAction; pendingConfirmAction = null; fn(); } };
document.getElementById("confirm-no").onclick = function () { sfxCancel(); pendingConfirmAction = null; document.getElementById("confirm-modal").classList.remove("show"); };

document.querySelectorAll(".mode-btn").forEach(function (el) { el.onclick = function () { sfxClick(); gameMode = el.getAttribute("data-mode"); document.querySelectorAll(".mode-btn").forEach(function (b) { b.classList.toggle("active", b === el); }); }; });
const garageModal = document.getElementById("garage-modal");
document.getElementById("menu-play").onclick = function () { ensureAudio(); sfxClick(); garagePickFor = 0; previewTuneKey = null; previewCamoId = getTankSelectedCamo(selectedTankId); document.getElementById("main-menu").classList.add("hidden"); resizeGarageCanvas(); renderGarageSpecs(); garageModal.classList.add("show"); };
document.getElementById("menu-quests").onclick = function () { ensureAudio(); sfxClick(); renderQuestsModal(); document.getElementById("quests-modal").classList.add("show"); };
document.getElementById("close-quests").onclick = function () { sfxClick(); document.getElementById("quests-modal").classList.remove("show"); };
document.getElementById("menu-store").onclick = function () { ensureAudio(); sfxClick(); document.getElementById("store-modal").classList.add("show"); };
document.getElementById("close-store").onclick = function () { sfxClick(); document.getElementById("store-modal").classList.remove("show"); };
document.getElementById("menu-eula").onclick = function () { ensureAudio(); sfxClick(); document.getElementById("eula-modal").classList.add("show"); };
document.getElementById("close-eula").onclick = function () { sfxClick(); document.getElementById("eula-modal").classList.remove("show"); };
document.getElementById("menu-tutorial").onclick = function () { ensureAudio(); sfxClick(); startTutorial(); };
document.getElementById("tut-exit-btn").onclick = function () { sfxClick(); finishTutorial(false); };

document.querySelectorAll(".tank-tab").forEach(function (el) {
  el.onclick = function () {
    sfxClick(); const tid = el.getAttribute("data-tank"); previewTuneKey = null;
    if (garagePickFor === 0) { selectedTankId = tid; previewCamoId = getTankSelectedCamo(tid); if (isTankAvailable(tid)) try { localStorage.setItem("mini_tanks_selected_tank", selectedTankId); } catch (e) {} } else p2TankId = tid;
    renderGarageSpecs();
  };
});
document.getElementById("garage-fight").onclick = function () {
  const tid = getActiveGarageTankId(), tt = TANK_TYPES[tid];
  if (gameMode === "bot" && garagePickFor === 0 && !isTankAvailable(tid)) {
    if (tt.gemPrice) {
      if ((profile.gems || 0) < tt.gemPrice) { sfxCancel(); openConfirm("Недостаточно алмазов", "Нужно " + tt.gemPrice + " 💎. Пока можешь взять в аренду за 10 🪙!", "Понятно", function () {}); return; }
      sfxClick(); openConfirm("Премиум танк", "Купить «" + tt.name + "» за " + tt.gemPrice + " 💎?", "💎 Купить", function () { if ((profile.gems || 0) >= tt.gemPrice && !isTankOwned(tid)) { profile.gems -= tt.gemPrice; profile.ownedTanks.push(tid); sfxPickup(); saveProfile(); renderGarageSpecs(); } });
      return;
    }
    if ((profile.coins || 0) < tt.price) { sfxCancel(); return; }
    sfxClick(); openConfirm("Покупка танка", "Купить «" + tt.name + "» за " + tt.price + " 🪙?", "✓ Купить", function () { if ((profile.coins || 0) >= tt.price && !isTankOwned(tid)) { profile.coins -= tt.price; profile.ownedTanks.push(tid); sfxPickup(); saveProfile(); renderGarageSpecs(); } });
    return;
  }
  sfxClick(); if (gameMode === "pvp" && garagePickFor === 0) { garagePickFor = 1; previewTuneKey = null; renderGarageSpecs(); return; }
  initGame();
};
document.getElementById("garage-back").onclick = function () { sfxClick(); previewTuneKey = null; if (gameMode === "pvp" && garagePickFor === 1) { garagePickFor = 0; renderGarageSpecs(); return; } garageModal.classList.remove("show"); document.getElementById("main-menu").classList.remove("hidden"); };
document.getElementById("garage-shop-btn").onclick = function () { sfxClick(); renderShopModal(); document.getElementById("shop-modal").classList.add("show"); };
document.getElementById("close-shop").onclick = function () { sfxClick(); document.getElementById("shop-modal").classList.remove("show"); };

document.getElementById("btn-bag").onclick = function () {
  if (!isHumanTurn() || !tanks[turn] || tanks[turn].inAir) return;
  sfxClick();
  if (tutorialMode && tutStep === 2) { finishTutorial(true); return; }
  const inv = inventories[turn], tCur = tanks[turn], empLocked = tCur && tCur.empTurns > 0, list = document.getElementById("bag-list"); list.innerHTML = "";
  ITEM_META.forEach(function (item) {
    const qty = inv[item.id] || 0, btn = document.createElement("button");
    btn.className = "bag-item" + (item.kind === "weapon" && selectedWeapon === item.id ? " selected" : "");
    const specBlocked = (item.isSpecial && specialUsedThisTurn) || (empLocked && item.id !== "shell" && item.kind === "weapon");
    const dis = qty <= 0 || specBlocked || (item.id === "medkit" && tCur && tCur.hp >= tCur.maxHp);
    btn.disabled = dis;
    btn.innerHTML = '<div class="bag-left"><div class="bag-icon">' + item.icon + '</div><div><div class="bag-name">' + item.name + '</div><div class="bag-desc">' + item.desc + '</div></div></div><div class="bag-qty">' + (qty === Infinity ? "∞" : ("×" + qty)) + '</div>';
    btn.onclick = function () { if (!isHumanTurn() || dis) return; sfxClick(); if (item.kind === "weapon") { selectedWeapon = item.id; targetCursorX = isPointTargetWeapon(selectedWeapon) ? (tanks[turn === 0 ? 1 : 0] ? tanks[turn === 0 ? 1 : 0].x : WORLD_W / 2) : null; updateBagBtn(); document.getElementById("bag-modal").classList.remove("show"); } else { useMedkit(turn); document.getElementById("bag-modal").classList.remove("show"); } };
    list.appendChild(btn);
  });
  document.getElementById("bag-modal").classList.add("show");
};
document.getElementById("close-bag").onclick = function () { sfxClick(); document.getElementById("bag-modal").classList.remove("show"); };
document.getElementById("btn-overview").onclick = function () { sfxClick(); overviewToggle = !overviewToggle; document.getElementById("btn-overview").classList.toggle("active", overviewToggle); };
document.getElementById("btn-skip").onclick = function () { if (!isHumanTurn() || !tanks[turn] || tanks[turn].inAir) return; sfxClick(); beginTurnDelay(); };
document.getElementById("btn-pause").onclick = function () { sfxClick(); setPaused(true); };
document.getElementById("pause-resume").onclick = function () { sfxClick(); setPaused(false); };
document.getElementById("pause-restart").onclick = function () { sfxClick(); saveUnusedDropsToStash(); initGame(); };
document.getElementById("pause-menu").onclick = function () { sfxClick(); saveUnusedDropsToStash(); openMainMenu(); };
document.getElementById("over-menu").onclick = function () { sfxClick(); openMainMenu(); };
document.getElementById("play-again").onclick = function () { sfxClick(); initGame(); };
document.getElementById("btn-sound").onclick = function () { settings.sound = !settings.sound; saveSettings(); if (settings.sound) { ensureAudio(); sfxClick(); } };

document.getElementById("menu-profile").onclick = function () { ensureAudio(); sfxClick(); document.getElementById("prof-name-input").value = profile.name; const tot = profile.wins + profile.losses; document.getElementById("stat-wins").textContent = profile.wins; document.getElementById("stat-losses").textContent = profile.losses; document.getElementById("stat-games").textContent = tot; document.getElementById("stat-wr").textContent = (tot > 0 ? Math.round((profile.wins / tot) * 100) : 0) + "%"; document.getElementById("profile-modal").classList.add("show"); };
document.getElementById("save-profile").onclick = function () { sfxClick(); const v = document.getElementById("prof-name-input").value.trim(); if (v) profile.name = v; saveProfile(); document.getElementById("profile-modal").classList.remove("show"); };
document.getElementById("close-profile").onclick = function () { sfxClick(); document.getElementById("profile-modal").classList.remove("show"); };

function syncSettingsUI() {
  document.getElementById("set-sound-on").classList.toggle("active", settings.sound); document.getElementById("set-sound-off").classList.toggle("active", !settings.sound);
  document.querySelectorAll("[data-gfx]").forEach(function (el) { el.classList.toggle("active", el.getAttribute("data-gfx") === settings.graphics); });
  document.querySelectorAll("[data-map]").forEach(function (el) { el.classList.toggle("active", el.getAttribute("data-map") === settings.mapType); });
  document.querySelectorAll("[data-season]").forEach(function (el) { el.classList.toggle("active", el.getAttribute("data-season") === settings.seasonMode); });
  document.querySelectorAll("[data-wm]").forEach(function (el) { el.classList.toggle("active", el.getAttribute("data-wm") === settings.weatherMode); });
  document.querySelectorAll("[data-tod]").forEach(function (el) { el.classList.toggle("active", el.getAttribute("data-tod") === settings.timeOfDay); });
}
document.getElementById("menu-settings").onclick = function () { ensureAudio(); sfxClick(); syncSettingsUI(); document.getElementById("settings-modal").classList.add("show"); };
document.getElementById("set-sound-on").onclick = function () { settings.sound = true; saveSettings(); syncSettingsUI(); ensureAudio(); sfxClick(); };
document.getElementById("set-sound-off").onclick = function () { settings.sound = false; saveSettings(); syncSettingsUI(); };
document.querySelectorAll("[data-gfx]").forEach(function (el) { el.onclick = function () { sfxClick(); settings.graphics = el.getAttribute("data-gfx"); saveSettings(); resizeCanvasOnly(); syncSettingsUI(); }; });
document.querySelectorAll("[data-map]").forEach(function (el) { el.onclick = function () { sfxClick(); settings.mapType = el.getAttribute("data-map"); saveSettings(); syncSettingsUI(); if (phase === "menu") buildWorldPreview(); }; });
document.querySelectorAll("[data-season]").forEach(function (el) { el.onclick = function () { sfxClick(); settings.seasonMode = el.getAttribute("data-season"); saveSettings(); syncSettingsUI(); if (phase === "menu") buildWorldPreview(); }; });
document.querySelectorAll("[data-wm]").forEach(function (el) { el.onclick = function () { sfxClick(); settings.weatherMode = el.getAttribute("data-wm"); saveSettings(); syncSettingsUI(); if (phase === "menu") buildWorldPreview(); }; });
document.querySelectorAll("[data-tod]").forEach(function (el) { el.onclick = function () { sfxClick(); settings.timeOfDay = el.getAttribute("data-tod"); saveSettings(); syncSettingsUI(); }; });
document.getElementById("close-settings").onclick = function () { sfxClick(); document.getElementById("settings-modal").classList.remove("show"); };
window.addEventListener("resize", function () { const oldW = W; resizeCanvasOnly(); if (Math.abs(W - oldW) > 160 && phase === "menu") buildWorldPreview(); });

// === Отрисовка ===
function getDuskAmount() { if (settings.timeOfDay === "morning") return 0.25; if (settings.timeOfDay === "day") return 0.0; if (settings.timeOfDay === "evening") return 0.55; if (settings.timeOfDay === "night") return 0.92; return 0.5 - 0.5 * Math.cos(bgTime * 0.045); }
function drawRectRounded(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); ctx.fill(); }
function drawSkyAndParallax() {
  const s = currentSeason, sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, s.sky[0]); sky.addColorStop(0.5, s.sky[2]); sky.addColorStop(1, s.sky[4]); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const dusk = getDuskAmount(); if (dusk > 0.02) { ctx.fillStyle = "rgba(10,16,32," + (dusk * 0.58) + ")"; ctx.fillRect(0, 0, W, H); }
  clouds.forEach(function (c) { ctx.save(); try { ctx.translate(c.x, c.y); ctx.scale(c.s, c.s * 0.72); ctx.fillStyle = s.cloudColor + c.a + ")"; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.arc(24, -6, 22, 0, Math.PI * 2); ctx.arc(-24, 4, 18, 0, Math.PI * 2); ctx.fill(); } finally { ctx.restore(); } });
  const px2 = cam.x * 0.25, mg = ctx.createLinearGradient(0, H * 0.5, 0, H * 0.85); mg.addColorStop(0, s.mt2[0]); mg.addColorStop(1, s.mt2[1]); ctx.fillStyle = mg; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 24) ctx.lineTo(x, H * 0.65 - Math.sin((x + px2) * 0.006 + 2.2) * H * 0.055); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  if (flashAlpha > 0.01) { ctx.fillStyle = "rgba(255,248,220," + flashAlpha + ")"; ctx.fillRect(0, 0, W, H); }
}
function drawBuildings(isNight) {
  if (currentMapType !== "city") return;
  buildings.forEach(function (b) {
    const bx = b.x - b.w / 2, topY = b.baseY - b.h;
    ctx.fillStyle = b.hp <= 0 ? "#1e293b" : b.c; ctx.fillRect(bx, topY, b.w, b.baseY + 260 - topY);
    if (b.hp > 0) { const winW = (b.w - 14) / b.cols - 4; for (let r = 0; r < b.rows; r++) for (let c = 0; c < b.cols; c++) { const wy = topY + 12 + r * 24; if (wy + 12 > b.baseY - 10) continue; ctx.fillStyle = isNight && ((r * 3 + c * 7) % 3 !== 0) ? "rgba(253,224,71,0.82)" : "rgba(15,23,42,0.65)"; ctx.fillRect(bx + 9 + c * (winW + 4), wy, winW, 12); } }
  });
}
function drawWorldProps() {
  worldProps.forEach(function (pr) {
    const y = getGroundY(pr.x); if (waterEnabled && y >= waterLevel - 4) return;
    ctx.save(); try { ctx.translate(pr.x, y); ctx.scale(pr.s, pr.s); if (pr.type === "cactus") { ctx.fillStyle = "#15803d"; ctx.fillRect(-5, -36, 10, 38); } else { ctx.fillStyle = "#451a03"; ctx.fillRect(-3.5, -32, 7, 34); ctx.fillStyle = currentSeason.id === "autumn" ? "#ea580c" : "#16a34a"; ctx.beginPath(); ctx.arc(0, -38, 15, 0, Math.PI * 2); ctx.fill(); } } finally { ctx.restore(); }
  });
}
function drawTerrain() {
  const s = currentSeason, deepY = H + 2200, pal = currentMapType === "desert" ? DESERT_GROUND : (currentMapType === "city" ? CITY_GROUND : s.ground);
  ctx.beginPath(); ctx.moveTo(-2200, deepY); for (let x = 0; x < terrain.length; x += 4) ctx.lineTo(x, terrain[x]); ctx.lineTo(WORLD_W + 2200, deepY); ctx.closePath();
  const g = ctx.createLinearGradient(0, H * 0.32, 0, H + 480); g.addColorStop(0, pal[0]); g.addColorStop(0.55, pal[2]); g.addColorStop(1, pal[3]); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = currentMapType === "desert" ? "#fde68a" : (currentMapType === "city" ? "#94a3b8" : s.topEdge); ctx.lineWidth = 4; ctx.beginPath(); for (let x = 0; x < terrain.length; x += 8) { if (x === 0) ctx.moveTo(x, terrain[x]); else ctx.lineTo(x, terrain[x]); } ctx.stroke();
}
function drawWaterOverlay() { if (!waterEnabled) return; ctx.fillStyle = "rgba(14,165,233,0.52)"; ctx.fillRect(-2200, waterLevel, WORLD_W + 4400, 2200); }
function drawFireZones() { fireZones.forEach(function (fz) { for (let x = Math.floor(fz.x - fz.radius); x <= Math.ceil(fz.x + fz.radius); x += 12) { ctx.fillStyle = "rgba(249,115,22,0.75)"; ctx.beginPath(); ctx.ellipse(x, getGroundY(x) - 6, 7, 12, 0, 0, Math.PI * 2); ctx.fill(); } }); }
function drawDrops() { drops.forEach(function (d) { ctx.save(); try { ctx.translate(d.x, d.y); ctx.fillStyle = "#b45309"; drawRectRounded(-11, -18, 22, 18, 4); ctx.font = "12px sans-serif"; ctx.textAlign = "center"; ctx.fillText("📦", 0, -5); } finally { ctx.restore(); } }); }
function drawTank(t) { ctx.save(); try { ctx.translate(t.x, t.y); ctx.rotate(t.slope + (t.hullPitch || 0)); ctx.scale(t.facing, 1); render3DTank(ctx, 0, 0, t.type, t.paint, t.marker, 0.14, -0.22, t.type === "fv4005" ? 0.58 : 0.62, getLocalGunElev(t), t.recoil, t.destroyed, 1, t.wheelRot); } finally { ctx.restore(); } }
function drawPointTargetReticle() {
  if (!isHumanTurn() || !isPointTargetWeapon(selectedWeapon) || targetCursorX === null) return;
  const x = Math.max(40, Math.min(WORLD_W - 40, targetCursorX)), gy = getGroundY(x), r = selectedWeapon === "airstrike" ? 80 : 52;
  ctx.save(); try { ctx.fillStyle = "rgba(239,68,68,0.2)"; ctx.fillRect(x - r, 0, r * 2, gy); ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, gy, 18, 0, Math.PI * 2); ctx.stroke(); } finally { ctx.restore(); }
}
function drawAimPreview() {
  if (!isDragging || isCancelling || !isHumanTurn() || isPointTargetWeapon(selectedWeapon) || !dragStart || !dragCurr || !tanks[turn]) return;
  const dx = dragStart.x - dragCurr.x, dy = dragStart.y - dragCurr.y, dist = Math.hypot(dx, dy); if (dist < 16) return;
  const t0 = tanks[turn], angle = clampGunAngle(t0, Math.atan2(dy, dx)), power = Math.min(dist, 210) * 4.2, vx = Math.cos(angle) * power, vy = Math.sin(angle) * power, wa = selectedWeapon === "heat" ? wind * 5 : wind * 18;
  const sx = t0.x + Math.cos(angle) * 40, sy = (t0.y - 24) + Math.sin(angle) * 40, pts = [];
  for (let i = 1; i <= 55; i++) { const t = i * 0.05, px = sx + vx * t + 0.5 * wa * t * t, py = sy + vy * t + 0.5 * 380 * t * t; pts.push([px, py]); if (px >= 0 && px < terrain.length && py >= getGroundY(px)) break; }
  const show = Math.max(2, Math.floor(pts.length * 0.7));
  for (let i = 0; i < show; i++) { ctx.fillStyle = "rgba(255,250,210," + (1 - i / show) + ")"; ctx.beginPath(); ctx.arc(pts[i][0], pts[i][1], 2.6, 0, Math.PI * 2); ctx.fill(); }
}
function drawMinimap() {
  if (phase === "menu") return;
  const mw = mmCanvas.width, mh = mmCanvas.height; mmCtx.clearRect(0, 0, mw, mh); mmCtx.fillStyle = "rgba(15,23,42,0.65)"; mmCtx.fillRect(0, 0, mw, mh);
  mmCtx.beginPath(); mmCtx.moveTo(0, mh); for (let i = 0; i <= mw; i += 4) mmCtx.lineTo(i, (getGroundY((i / mw) * WORLD_W) / H) * mh); mmCtx.lineTo(mw, mh); mmCtx.closePath(); mmCtx.fillStyle = currentSeason.ground[1]; mmCtx.fill();
  tanks.forEach(function (t) { if (t.hp > 0) { mmCtx.fillStyle = t.marker; mmCtx.beginPath(); mmCtx.arc((t.x / WORLD_W) * mw, Math.max(3, (t.y / H) * mh - 2), 3, 0, Math.PI * 2); mmCtx.fill(); } });
}
function drawWeather() {
  if (currentWeather === "clear") return;
  ctx.fillStyle = "rgba(241,245,249,0.75)";
  weatherParticles.forEach(function (p) { ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill(); });
}

function draw() {
  const dpr = getCurrentDpr(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1;
  ctx.save(); try { drawSkyAndParallax(); } finally { ctx.restore(); }
  ctx.save();
  try {
    const sx = shakeTime > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0, sy = shakeTime > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
    ctx.translate(W / 2 + sx, H / 2 + sy); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-cam.x, -cam.y);
    drawBuildings(getDuskAmount() > 0.45); drawWorldProps(); drawTerrain(); drawFireZones(); drawDrops(); tanks.forEach(drawTank); drawWaterOverlay(); drawPointTargetReticle(); drawAimPreview();
    shockwaves.forEach(function (sw) { const p = 1 - sw.life / sw.maxLife; ctx.strokeStyle = "rgba(254,240,138," + (1 - p) + ")"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r + sw.maxR * p, 0, Math.PI * 2); ctx.stroke(); });
    projectiles.forEach(function (p) { ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2); ctx.fill(); });
    particles.forEach(function (pt) { ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife); ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1; ctx.textAlign = "center"; ctx.font = "800 18px sans-serif";
    floatTexts.forEach(function (ft) { ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife); ctx.fillStyle = ft.color; ctx.fillText(ft.txt, ft.x, ft.y); });
    ctx.globalAlpha = 1;
  } finally { ctx.restore(); }
  drawWeather(); drawMinimap(); drawTutorialGestureOverlay();
}

let lastTime = performance.now();
function loop(now) {
  try {
    const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000)); lastTime = now; bgTime += dt;
    if (garageModal.classList.contains("show")) { if (!garageDragging && Math.abs(garageYawVel) > 0.0005) { garageYaw += garageYawVel; garageYawVel *= Math.pow(0.05, dt); } drawGarageTank(); }
    if (!paused) {
      if (fireZones.length > 0 && Math.random() < 0.06) sfxFireCrackle();
      if (!tutorialMode && (phase === "aim" || phase === "botWait")) { turnTimeLeft -= dt; updateTimerUI(); if (turnTimeLeft <= 0 && tanks[turn]) beginTurnDelay(); }
      let anyMoving = false;
      if (isHumanTurn() && tanks[turn] && !tanks[turn].inAir && fuel > 0) {
        let dir = moveDir; if (keys.left) dir = -1; else if (keys.right) dir = 1;
        if (dir !== 0) {
          const t = tanks[turn], cf = getClimbSpeedFactor(t.x, dir);
          if (cf > 0) { anyMoving = true; const dx = dir * t.speed * cf * dt; t.x = Math.max(40, Math.min(WORLD_W - 40, t.x + dx)); if (t.facing !== dir) { t.facing = dir; t.angle = clampGunAngle(t, t.angle); } t.wheelRot += dir * dt * 11 * cf; fuel = Math.max(0, fuel - dt * 36); if (tutorialMode && tutStep === 0) { tutMoveDist += Math.abs(dx); if (tutMoveDist > 38) { tutStep = 1; updateTutBanner(); } } updateHUD(); checkDrown(); }
        }
      }
      if (phase === "botWait" && turn === 1 && tanks[1] && !tanks[1].inAir && botMoveTimer > 0) { botMoveTimer -= dt; const b = tanks[1], cf = getClimbSpeedFactor(b.x, botMoveDir); if (cf > 0) { anyMoving = true; b.x = Math.max(40, Math.min(WORLD_W - 40, b.x + botMoveDir * b.speed * 0.85 * cf * dt)); b.facing = botMoveDir; b.wheelRot += botMoveDir * dt * 10 * cf; } }
      updateEngineSound(anyMoving);

      let anyUnsettled = false;
      tanks.forEach(function (t) {
        const gb = getGroundY(t.x);
        if (!t.inAir) { if (t.y >= gb - 14) { const nx = Math.max(40, Math.min(WORLD_W - 40, t.x + t.vx * dt)); if (t.y - getGroundY(nx) <= 16) { t.x = nx; t.y = getGroundY(nx); } else t.vx = 0; t.vy = 0; t.vx *= Math.pow(0.06, dt); } else { t.inAir = true; t.peakY = t.y; t.tookFallDamage = false; } }
        if (t.inAir) { t.vy += 420 * dt; const nx = Math.max(40, Math.min(WORLD_W - 40, t.x + t.vx * dt)); if (t.y - getGroundY(nx) <= 22) t.x = nx; else t.vx = -t.vx * 0.25; t.y += t.vy * dt; const ga = getGroundY(t.x); if (t.y >= ga) { t.y = ga; t.vy = 0; t.inAir = false; } }
        t.slope += (getSlopeAngle(t.x) - t.slope) * Math.min(1, dt * 10); t.hullPitch *= Math.pow(0.03, dt); if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 5);
        if (t.inAir || Math.abs(t.vx) >= 4) anyUnsettled = true;
      });
      const ov = getOverviewZoom();
      if (phase === "menu" || phase === "intro" || overviewToggle || tutorialMode || (isHumanTurn() && isPointTargetWeapon(selectedWeapon))) { cam.tz = ov; cam.tx = WORLD_W / 2; cam.ty = H * 0.52; }
      else if (phase === "aim" && tanks[turn]) { cam.tz = isDragging ? Math.max(0.28, ov * 0.68) : 1; cam.tx = isDragging ? (tanks[0].x + tanks[1].x) * 0.5 : tanks[turn].x + tanks[turn].facing * W * 0.12; cam.ty = H * 0.5; }
      else if (phase === "projectile" && projectiles.length > 0) { cam.tz = 1; cam.tx = projectiles[0].x; cam.ty = Math.min(H * 0.54, Math.max(H * 0.22, projectiles[0].y)); }
      cam.x += (cam.tx - cam.x) * Math.min(1, dt * 4); cam.y += (cam.ty - cam.y) * Math.min(1, dt * 4); cam.zoom += (cam.tz - cam.zoom) * Math.min(1, dt * 4);
      if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt); if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 2.4);

      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i]; p.life += dt; p.vx += (p.type === "heat" ? wind * 5 : wind * 18) * dt; p.vy += 380 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x < -120 || p.x > WORLD_W + 120 || p.y > H + 120) { projectiles.splice(i, 1); continue; }
        let hit = false; for (let j = 0; j < tanks.length; j++) { const t = tanks[j]; if (t.drowned || (p.life < 0.14 && t.id === p.owner)) continue; if (Math.hypot(p.x - t.x, p.y - (t.y - 18)) < 28) { explode(p.x, p.y, p.type === "he" ? 68 : 40, p.type === "heat" ? 55 : 34, p.type, true, false, p.dmgMult, p.owner, p.pctDmg || 0); hit = true; break; } }
        if (hit) { projectiles.splice(i, 1); continue; }
        if (p.x >= 0 && p.x < terrain.length && p.y >= getGroundY(p.x)) { explode(p.x, p.y, p.type === "he" ? 68 : 40, p.type === "heat" ? 55 : 34, p.type, false, false, p.dmgMult, p.owner, p.pctDmg || 0); projectiles.splice(i, 1); }
      }
      if (phase === "projectile" && projectiles.length === 0) phase = "settling";
      if (phase === "settling" && !anyUnsettled) {
        if (tutorialMode) { phase = "aim"; updateHUD(); }
        else if (!checkGameOver()) {
          if (shotsLeftThisTurn > 0 && isTankAlive(tanks[turn])) { turnTimeLeft = TURN_TIME_LIMIT; phase = (turn === 0 || gameMode === "pvp") ? "aim" : "botWait"; if (phase === "botWait") botShootTimer = setTimeout(botAct, 900); updateHUD(); }
          else beginTurnDelay();
        }
      }
      for (let i = particles.length - 1; i >= 0; i--) { const pt = particles[i]; pt.life -= dt; pt.vy += (pt.grav || 260) * dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; if (pt.life <= 0) particles.splice(i, 1); }
      for (let i = shockwaves.length - 1; i >= 0; i--) { shockwaves[i].life -= dt; if (shockwaves[i].life <= 0) shockwaves.splice(i, 1); }
      for (let i = floatTexts.length - 1; i >= 0; i--) { const ft = floatTexts[i]; ft.life -= dt; ft.y -= 38 * dt; if (ft.life <= 0) floatTexts.splice(i, 1); }
    }
    draw();
  } catch (err) {
    console.error("Frame error:", err);
    const dpr = getCurrentDpr(); try { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1; } catch (e) {}
    resetDragState();
  }
  requestAnimationFrame(loop);
}

// Старт игры
saveProfile();
saveSettings();
buildWorldPreview();
setBattleUIVisible(false);
checkFirstTimeWelcome();
requestAnimationFrame(loop);
