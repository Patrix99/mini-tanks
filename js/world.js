// === js/world.js: Генерация карт, погоды, разрушаемых зданий и ландшафта ===
function generateClouds() {
  clouds = [];
  const dk = currentWeather === "rain" || currentWeather === "storm";
  const cnt = settings.graphics === "low" ? 4 : 7;
  for (let i = 0; i < cnt; i++) {
    clouds.push({ x: Math.random() * W, y: H * (0.08 + Math.random() * 0.28), s: 0.65 + Math.random() * 0.9, sp: 6 + Math.random() * 14, a: dk ? 0.55 : 0.26 });
  }
}
function initWeather() {
  weatherParticles = [];
  if (currentWeather === "clear") return;
  const isSnow = currentWeather === "snow" || currentWeather === "blizzard";
  const mult = settings.graphics === "low" ? 0.4 : (settings.graphics === "medium" ? 0.7 : 1);
  const baseCnt = currentWeather === "storm" ? 95 : (currentWeather === "blizzard" ? 105 : (currentWeather === "snow" ? 72 : 65));
  const cnt = Math.round(baseCnt * mult);
  for (let i = 0; i < cnt; i++) {
    weatherParticles.push({
      x: Math.random() * W, y: Math.random() * H,
      r: isSnow ? (1.8 + Math.random() * 2.2) : (12 + Math.random() * 11),
      sp: (currentWeather === "rain" || currentWeather === "storm") ? (460 + Math.random() * 180) : (isSnow ? (28 + Math.random() * 34) : 32),
      rot: Math.random() * Math.PI * 2, rotSp: (Math.random() - 0.5) * 1.8, phase: Math.random() * Math.PI * 2
    });
  }
}
function canPlaceX(arr, x, minDist) {
  for (let i = 0; i < arr.length; i++) if (Math.abs(arr[i].x - x) < minDist) return false;
  return true;
}
function generateTerrain(forceMapType) {
  WORLD_W = Math.max(1500, Math.round(W * 1.95));
  terrain = new Float32Array(WORLD_W + 2); scorch = new Float32Array(WORLD_W + 2);
  snowAccum = new Float32Array(WORLD_W + 2); trackMarks = new Float32Array(WORLD_W + 2);
  worldProps = []; buildings = [];
  const mapT = forceMapType || currentMapType;

  if (mapT === "city") {
    const base = H * 0.70;
    for (let x = 0; x < terrain.length; x++) {
      const t = x / WORLD_W; terrain[x] = Math.max(H * 0.58, Math.min(H * 0.78, base + Math.sin(t * Math.PI * 2) * 16));
      snowAccum[x] = (currentWeather === "snow" || currentWeather === "blizzard" || currentSeason.id === "winter") ? (2.2 + Math.random() * 1.6) : 0;
    }
    const bTarget = settings.graphics === "low" ? 4 : (settings.graphics === "medium" ? 5 : 6);
    const colors = ["#334155", "#475569", "#3f3f46", "#52525b", "#4b5563"];
    for (let tries = 0; tries < 40 && buildings.length < bTarget; tries++) {
      const bx = 130 + Math.random() * (WORLD_W - 260); if (!canPlaceX(buildings, bx, 195)) continue;
      const bw = 60 + Math.random() * 38, bh = 74 + Math.random() * 88;
      buildings.push({ x: bx, baseY: getGroundY(bx), w: bw, h: bh, origH: bh, hp: 100, maxHp: 100, c: colors[Math.floor(Math.random() * colors.length)], roof: Math.random() < 0.5 ? "flat" : "gable", snowH: (currentSeason.id === "winter" || currentWeather === "snow" || currentWeather === "blizzard") ? (5 + Math.random() * 4) : 0, cols: Math.max(2, Math.floor(bw / 22)), rows: Math.max(2, Math.floor(bh / 26)) });
    }
  } else {
    const base = H * 0.64, amp1 = mapT === "desert" ? H * 0.08 : H * 0.11, amp2 = H * 0.045, p1 = Math.random() * Math.PI * 2, p2 = Math.random() * Math.PI * 2;
    for (let x = 0; x < terrain.length; x++) {
      const t = x / WORLD_W; let y = base + Math.sin(t * Math.PI * 4 + p1) * amp1 + Math.sin(t * Math.PI * 9 + p2) * amp2;
      const distC = Math.abs(t - 0.5);
      if (waterEnabled && distC < 0.14) y += Math.cos((distC / 0.14) * (Math.PI / 2)) * (H * 0.28);
      else if (!waterEnabled && distC < 0.16) y -= Math.cos((distC / 0.16) * (Math.PI / 2)) * (H * 0.12);
      terrain[x] = Math.max(H * 0.32, Math.min(H * 0.96, y));
      snowAccum[x] = (currentWeather === "snow" || currentWeather === "blizzard") ? (1.5 + Math.random() * 2) : 0;
    }
    const pTarget = settings.graphics === "low" ? 3 : (settings.graphics === "medium" ? 5 : 7);
    for (let tries = 0; tries < 50 && worldProps.length < pTarget; tries++) {
      const px = 110 + Math.random() * (WORLD_W - 220);
      if (waterEnabled && getGroundY(px) >= waterLevel - 10) continue;
      if (!canPlaceX(worldProps, px, 155)) continue;
      if (mapT === "desert") worldProps.push({ type: "cactus", x: px, s: 0.8 + Math.random() * 0.35 });
      else worldProps.push({ type: "tree", x: px, s: 0.82 + Math.random() * 0.4, var: Math.random() });
    }
  }
  decoRocks = [];
  const rCnt = settings.graphics === "low" ? 6 : 12;
  for (let i = 0; i < rCnt; i++) decoRocks.push({ x: 35 + Math.random() * (WORLD_W - 70), offsetY: 16 + Math.random() * 54, r: 4 + Math.random() * 6, c: i % 2 === 0 ? currentSeason.rock1 : currentSeason.rock2 });
}
function getGroundY(x) {
  if (!terrain.length) return H * 0.7;
  const c = Math.max(0, Math.min(terrain.length - 1.001, x)), i0 = Math.floor(c), f = c - i0;
  return terrain[i0] * (1 - f) + terrain[i0 + 1] * f;
}
function getSlopeAngle(x) { return Math.atan2(getGroundY(x + 22) - getGroundY(x - 22), 44) * 0.72; }
function getClimbSpeedFactor(fx, dir) {
  const px = Math.max(0, Math.min(WORLD_W - 1, fx + dir * 14)), dx = Math.abs(px - fx);
  if (dx < 0.5) return 0;
  const cl = getGroundY(fx) - getGroundY(px);
  if (cl <= 0) return 1;
  const r = cl / dx; if (r > MAX_CLIMB_RATIO) return 0;
  return Math.max(0.45, 1 - (r / MAX_CLIMB_RATIO) * 0.5);
}
function getOverviewZoom() { return Math.max(0.32, Math.min(0.85, W / (WORLD_W * 1.1))); }
