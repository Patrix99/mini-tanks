// === js/tutorial.js: Стартовое окно (ник + соглашение) и интерактивное обучение ===
let tutorialMode = false;
let tutStep = 0; // 0 = move, 1 = shoot, 2 = bag
let tutMoveDist = 0;

function checkFirstTimeWelcome() {
  if (!profile.eulaAccepted) {
    const modal = document.getElementById("welcome-modal");
    const chk = document.getElementById("welcome-eula-check");
    const bTut = document.getElementById("welcome-start-tut");
    const bSkip = document.getElementById("welcome-skip-tut");
    const inp = document.getElementById("welcome-name-input");
    inp.value = (profile.name && profile.name !== "Игрок") ? profile.name : "";
    modal.classList.add("show");

    const syncBtns = function () { bTut.disabled = !chk.checked; bSkip.disabled = !chk.checked; };
    chk.onchange = syncBtns;

    const acceptAndSave = function () {
      const val = inp.value.trim();
      if (val) profile.name = val;
      profile.eulaAccepted = true;
      saveProfile();
      modal.classList.remove("show");
    };
    bTut.onclick = function () { ensureAudio(); sfxClick(); acceptAndSave(); startTutorial(); };
    bSkip.onclick = function () { ensureAudio(); sfxClick(); acceptAndSave(); };
  }
}

function clearTutHighlights() {
  ["btn-left", "btn-right", "btn-bag"].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove("tut-pulse");
  });
}

function updateTutBanner() {
  const ban = document.getElementById("tut-banner");
  const txt = document.getElementById("tut-text");
  clearTutHighlights();
  if (!tutorialMode) { ban.classList.add("hidden"); return; }
  ban.classList.remove("hidden");
  if (tutStep === 0) {
    txt.textContent = "Шаг 1/3: Нажми ◀ или ▶, чтобы проехать";
    document.getElementById("btn-left").classList.add("tut-pulse");
    document.getElementById("btn-right").classList.add("tut-pulse");
  } else if (tutStep === 1) {
    txt.textContent = "Шаг 2/3: Потяни экран назад и выстрели в цель!";
  } else if (tutStep === 2) {
    txt.textContent = "Шаг 3/3: Открой 🎒 сумку со спецснарядами!";
    document.getElementById("btn-bag").classList.add("tut-pulse");
  }
}

function startTutorial() {
  clearTimers(); resetDragState(); setPaused(false);
  tutorialMode = true; tutStep = 0; tutMoveDist = 0;
  currentMapType = "nature"; currentSeason = SEASONS[1]; currentWeather = "clear"; waterEnabled = false;
  resizeCanvasOnly(); generateTerrain("nature"); generateClouds(); initWeather();
  const x1 = Math.round(WORLD_W * 0.30), x2 = Math.round(WORLD_W * 0.64);
  tanks = [
    { id: 0, type: "t34", maxHp: 100, hp: 100, armor: 0.08, dmgMult: 1.0, pctDmg: 0, speed: 110, maxFuel: 300, shotsPerTurn: 1, x: x1, y: getGroundY(x1), vx: 0, vy: 0, facing: 1, slope: getSlopeAngle(x1), hullPitch: 0, inAir: false, peakY: getGroundY(x1), tookFallDamage: false, empTurns: 0, angle: -0.35, paint: TANK_TYPES.t34.paint, marker: "#38bdf8", recoil: 0, drowned: false, destroyed: false, wheelRot: 0 },
    { id: 1, type: "pz4", maxHp: 100, hp: 100, armor: 0.05, dmgMult: 1.0, pctDmg: 0, speed: 0, maxFuel: 0, shotsPerTurn: 1, x: x2, y: getGroundY(x2), vx: 0, vy: 0, facing: -1, slope: getSlopeAngle(x2), hullPitch: 0, inAir: false, peakY: getGroundY(x2), tookFallDamage: false, empTurns: 0, angle: Math.PI + 0.3, paint: TANK_TYPES.pz4.paint, marker: "#fb7185", recoil: 0, drowned: false, destroyed: false, wheelRot: 0 }
  ];
  inventories = [
    { shell: Infinity, heat: 1, he: 0, cluster: 0, emp: 0, buster: 0, napalm: 0, airstrike: 1, medkit: 1 },
    { shell: Infinity, heat: 0, he: 0, cluster: 0, emp: 0, buster: 0, napalm: 0, airstrike: 0, medkit: 0 }
  ];
  projectiles = []; particles = []; shockwaves = []; floatTexts = []; drops = []; fireZones = []; flyingTurrets = []; waterRipples = [];
  selectedWeapon = "shell"; turn = 0; phase = "aim"; fuel = 300; maxFuelCurrent = 300; turnTimeLeft = 999; wind = 0;
  cam = { x: WORLD_W / 2, y: H * 0.5, zoom: getOverviewZoom(), tx: WORLD_W / 2, ty: H * 0.5, tz: getOverviewZoom() };
  setBattleUIVisible(true);
  setTurnText("Полигон • Обучение");
  updateHUD();
  updateTutBanner();
}

function finishTutorial(reward) {
  tutorialMode = false;
  clearTutHighlights();
  document.getElementById("tut-banner").classList.add("hidden");
  if (reward && !profile.tutorialDone) {
    profile.tutorialDone = true;
    profile.coins = (profile.coins || 0) + 50;
    sfxPickup();
    saveProfile();
    openConfirm("🎓 Обучение пройдено!", "Отличная работа! За прохождение обучения ты получаешь +50 🪙.", "В меню", function () { openMainMenu(); });
  } else {
    openMainMenu();
  }
}

function drawTutorialGestureOverlay() {
  if (!tutorialMode || tutStep !== 1 || isDragging) return;
  const cycle = (bgTime * 0.65) % 1;
  const sx = W * 0.56, sy = H * 0.58;
  const dx = -110 * cycle, dy = 52 * cycle;
  ctx.save();
  try {
    ctx.strokeStyle = "rgba(253, 224, 71, " + (1 - cycle * 0.4) + ")";
    ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + dx, sy + dy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(253, 224, 71, 0.9)";
    ctx.beginPath(); ctx.arc(sx + dx, sy + dy, 13, 0, Math.PI * 2); ctx.fill();
    ctx.font = "22px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("👆", sx + dx + 8, sy + dy + 22);
  } finally { ctx.restore(); }
}
