// === js/ui.js: Профиль, ангар, камуфляжи, тюнинг, магазин, квесты ===
function getCamoKey(tid, cid) { return cid === "std" ? "std" : (cid.indexOf("excl_") === 0 ? cid : (tid + ":" + cid)); }
function isCamoOwnedForTank(tid, cid) { return cid === "std" || profile.ownedCamos.indexOf(getCamoKey(tid, cid)) !== -1; }
function getTankSelectedCamo(tid) { const cid = (profile.selectedCamos && profile.selectedCamos[tid]) || "std"; return isCamoOwnedForTank(tid, cid) ? cid : "std"; }
function setTankSelectedCamo(tid, cid) { if (!profile.selectedCamos) profile.selectedCamos = {}; profile.selectedCamos[tid] = cid; profile.selectedCamo = cid; }
function getTankUpgrades(tid) { if (!profile.upgrades[tid]) profile.upgrades[tid] = { armor: 0, engine: 0, gun: 0 }; return profile.upgrades[tid]; }
function getEffectiveTankStats(tid, applyUpgrades) {
  const base = TANK_TYPES[tid] || TANK_TYPES.t34;
  if (!applyUpgrades) return Object.assign({}, base);
  const u = getTankUpgrades(tid);
  return Object.assign({}, base, {
    armor: Math.min(0.65, base.armor + u.armor * 0.04),
    speed: base.speed + u.engine * 10,
    fuel: base.fuel + u.engine * 18,
    dmgMult: Number((base.dmgMult * (1 + u.gun * 0.08)).toFixed(2))
  });
}
function isTankOwned(id) { return profile.ownedTanks.indexOf(id) !== -1; }
function isTankRented(id) { return !!(profile.rented && profile.rented[id] && profile.rented[id] > Date.now()); }
function isTankAvailable(id) { return isTankOwned(id) || isTankRented(id); }
function getPaint(tankId, camoId) { const camo = findCamoById(tankId, camoId); return (camo && camo.paint) ? camo.paint : TANK_TYPES[tankId].paint; }

function hasClaimableQuest() { return QUEST_DEFS.some(function (q) { return !profile.questClaimed[q.id] && (profile.questProgress[q.id] || 0) >= q.target; }); }
function updateQuestMenuBtn() { const btn = document.getElementById("menu-quests"); if (!btn) return; const ready = hasClaimableQuest(); btn.classList.toggle("quest-ready", ready); btn.textContent = ready ? "🏆 Задания (!)" : "🏆 Задания"; }
function addQuestProgress(id, val) { if (profile.questClaimed[id]) return; profile.questProgress[id] = Math.max(profile.questProgress[id] || 0, val); saveProfile(); }
function incQuestProgress(id, by) { if (profile.questClaimed[id]) return; profile.questProgress[id] = (profile.questProgress[id] || 0) + (by || 1); saveProfile(); }

function saveProfile() {
  try { localStorage.setItem("mini_tanks_profile", JSON.stringify(profile)); } catch (e) {}
  document.getElementById("menu-greeting").textContent = "Боец: " + profile.name;
  document.getElementById("hud-p1-name").textContent = profile.name.toUpperCase().slice(0, 8);
  document.getElementById("menu-coins").textContent = profile.coins || 0;
  document.getElementById("menu-gems").textContent = profile.gems || 0;
  document.getElementById("garage-coins").textContent = profile.coins || 0;
  document.getElementById("garage-gems").textContent = profile.gems || 0;
  document.getElementById("shop-coins").textContent = profile.coins || 0;
  updateQuestMenuBtn();
}
function saveSettings() {
  try { localStorage.setItem("mini_tanks_settings", JSON.stringify(settings)); } catch (e) {}
  soundEnabled = settings.sound; updateSoundBtn(); updateAmbience();
}

function openConfirm(title, text, btnText, onYes) {
  document.getElementById("confirm-qty-picker").classList.remove("show");
  document.getElementById("confirm-title").textContent = title;
  document.getElementById("confirm-text").textContent = text;
  document.getElementById("confirm-yes").textContent = btnText || "✓ Купить";
  pendingConfirmAction = onYes;
  document.getElementById("confirm-modal").classList.add("show");
}
function updateQtyConfirmUI() {
  const total = buyQty * buyUnitPrice;
  document.getElementById("qty-val").textContent = buyQty;
  document.getElementById("confirm-text").textContent = "Купить «" + buyItemName + "» ×" + buyQty + " за " + total + " 🪙?";
  document.getElementById("confirm-yes").textContent = "✓ Купить (" + total + " 🪙)";
}
function openQtyConfirm(item) {
  buyUnitPrice = item.price; buyItemName = item.name;
  buyMaxQty = Math.max(1, Math.min(20, Math.floor((profile.coins || 0) / item.price)));
  buyQty = 1;
  document.getElementById("confirm-title").textContent = "Покупка снарядов";
  document.getElementById("confirm-qty-picker").classList.add("show");
  updateQtyConfirmUI();
  pendingConfirmAction = function () {
    const total = buyQty * buyUnitPrice;
    if ((profile.coins || 0) >= total) { profile.coins -= total; profile.stash[item.id] = (profile.stash[item.id] || 0) + buyQty; sfxPickup(); saveProfile(); renderShopModal(); }
  };
  document.getElementById("confirm-modal").classList.add("show");
}

function renderQuestsModal() {
  const list = document.getElementById("quests-list"); list.innerHTML = "";
  QUEST_DEFS.forEach(function (q) {
    const cur = Math.min(q.target, profile.questProgress[q.id] || 0), done = cur >= q.target, claimed = !!profile.questClaimed[q.id];
    const rewardTxt = (q.coins ? (q.coins + " 🪙 ") : "") + (q.gems ? (q.gems + " 💎") : "");
    const card = document.createElement("div"); card.className = "quest-card" + (done && !claimed ? " done" : "");
    card.innerHTML = '<div class="quest-top"><span>' + q.title + '</span><span style="color:#fde047">' + rewardTxt + '</span></div><div class="quest-desc">' + q.desc + ' (' + cur + '/' + q.target + ')</div><div class="quest-bar"><div class="quest-fill" style="width:' + Math.round((cur / q.target) * 100) + '%"></div></div><button class="quest-claim" ' + ((!done || claimed) ? 'disabled' : '') + '>' + (claimed ? '✓ Получено' : (done ? 'Забрать награду' : 'В процессе')) + '</button>';
    const btn = card.querySelector("button");
    if (done && !claimed) btn.onclick = function () { sfxPickup(); profile.questClaimed[q.id] = true; profile.coins = (profile.coins || 0) + q.coins; profile.gems = (profile.gems || 0) + q.gems; saveProfile(); renderQuestsModal(); };
    list.appendChild(card);
  });
}

function renderShopModal() {
  document.getElementById("shop-coins").textContent = profile.coins || 0;
  const list = document.getElementById("shop-list"); list.innerHTML = "";
  ITEM_META.filter(function (it) { return it.id !== "shell"; }).forEach(function (item) {
    const qty = (profile.stash[item.id] || 0), btn = document.createElement("button");
    btn.className = "bag-item";
    btn.innerHTML = '<div class="bag-left"><div class="bag-icon">' + item.icon + '</div><div><div class="bag-name">' + item.name + ' <span style="color:#94a3b8;font-size:11px">(есть: ' + qty + ')</span></div><div class="bag-desc">' + item.desc + '</div></div></div><div class="bag-qty">🪙 ' + item.price + '</div>';
    btn.onclick = function () { if ((profile.coins || 0) < item.price) { sfxCancel(); return; } sfxClick(); openQtyConfirm(item); };
    list.appendChild(btn);
  });
}

function renderCamoRow() {
  const row = document.getElementById("camo-row"), bar = document.getElementById("camo-action-bar");
  if (garagePickFor !== 0) { row.innerHTML = ""; bar.classList.remove("show"); return; }
  const tid = getActiveGarageTankId(), camos = getCamosForTank(tid);
  if (!camos.some(function (c) { return c.id === previewCamoId; })) previewCamoId = getTankSelectedCamo(tid);
  row.innerHTML = "";
  camos.forEach(function (c) {
    const owned = isCamoOwnedForTank(tid, c.id), isExcl = c.id.indexOf("excl_") === 0, btn = document.createElement("button");
    btn.className = "camo-btn" + (previewCamoId === c.id ? " active" : "") + (isExcl ? " excl" : "");
    btn.textContent = (owned ? "" : "🔒") + c.name;
    btn.onclick = function () { sfxClick(); previewCamoId = c.id; if (owned) { setTankSelectedCamo(tid, c.id); saveProfile(); } renderCamoRow(); };
    row.appendChild(btn);
  });
  const cur = findCamoById(tid, previewCamoId);
  if (!isCamoOwnedForTank(tid, cur.id)) {
    bar.classList.add("show"); document.getElementById("camo-preview-label").textContent = (cur.fullName || cur.name) + " (для " + TANK_TYPES[tid].name + ")";
    const buyBtn = document.getElementById("camo-buy-btn"); buyBtn.textContent = "🪙 Купить (" + cur.price + ")";
    buyBtn.onclick = function () {
      if ((profile.coins || 0) < cur.price) { sfxCancel(); return; }
      sfxClick();
      openConfirm("Покупка камуфляжа", "Купить «" + (cur.fullName || cur.name) + "» для «" + TANK_TYPES[tid].name + "» за " + cur.price + " 🪙?", "✓ Купить (" + cur.price + " 🪙)", function () {
        const key = getCamoKey(tid, cur.id);
        if ((profile.coins || 0) >= cur.price && !isCamoOwnedForTank(tid, cur.id)) { profile.coins -= cur.price; profile.ownedCamos.push(key); setTankSelectedCamo(tid, cur.id); sfxPickup(); saveProfile(); renderCamoRow(); }
      });
    };
  } else bar.classList.remove("show");
}

function renderTuneRow() {
  const row = document.getElementById("tune-row"), bar = document.getElementById("tune-action-bar"), tid = getActiveGarageTankId();
  if (garagePickFor !== 0 || !isTankAvailable(tid)) { row.innerHTML = ""; bar.classList.remove("show"); return; }
  const u = getTankUpgrades(tid);
  const items = [
    { key: "armor",  lbl: "🛡 Броня",  cost: 60, gain: "+4% броня" },
    { key: "engine", lbl: "⚙ Движок", cost: 50, gain: "+10 скор. / +18 топл." },
    { key: "gun",    lbl: "🎯 Орудие", cost: 75, gain: "+8% урон" }
  ];
  row.innerHTML = "";
  items.forEach(function (it) {
    const lv = u[it.key] || 0, max = 3, btn = document.createElement("button");
    btn.className = "tune-btn" + (previewTuneKey === it.key ? " active" : "");
    btn.disabled = lv >= max;
    btn.textContent = lv >= max ? (it.lbl + " MAX") : (it.lbl + " " + lv + "/3");
    btn.onclick = function () { if (lv >= max) return; sfxClick(); previewTuneKey = (previewTuneKey === it.key) ? null : it.key; renderGarageSpecs(); };
    row.appendChild(btn);
  });
  if (previewTuneKey) {
    const it = items.find(function (x) { return x.key === previewTuneKey; }), lv = u[it.key] || 0;
    if (it && lv < 3) {
      const price = it.cost * (lv + 1);
      bar.classList.add("show"); document.getElementById("tune-preview-label").textContent = it.lbl + ": " + it.gain;
      const buyBtn = document.getElementById("tune-buy-btn"); buyBtn.textContent = "🪙 " + price;
      buyBtn.onclick = function () {
        if ((profile.coins || 0) < price) { sfxCancel(); return; }
        sfxClick();
        openConfirm("Тюнинг танка", "Прокачать «" + it.lbl + "» (" + it.gain + ") до ур. " + (lv + 1) + " за " + price + " 🪙?", "✓ Улучшить (" + price + " 🪙)", function () {
          if ((profile.coins || 0) >= price && (u[it.key] || 0) < 3) { profile.coins -= price; u[it.key] = (u[it.key] || 0) + 1; previewTuneKey = null; sfxPickup(); saveProfile(); renderGarageSpecs(); }
        });
      };
    } else { previewTuneKey = null; bar.classList.remove("show"); }
  } else bar.classList.remove("show");
}

function renderGarageSpecs() {
  const tid = getActiveGarageTankId(), baseTt = TANK_TYPES[tid];
  const isP1Owned = garagePickFor === 0 && isTankAvailable(tid);
  const tt = getEffectiveTankStats(tid, isP1Owned);
  const u = isP1Owned ? getTankUpgrades(tid) : { armor: 0, engine: 0, gun: 0 };
  const owned = isTankOwned(tid), rented = isTankRented(tid), available = owned || rented;
  const locked = gameMode === "bot" && garagePickFor === 0 && !available;
  const rentBtn = document.getElementById("garage-rent-btn"), fightBtn = document.getElementById("garage-fight");

  document.getElementById("garage-title").textContent = gameMode === "pvp" ? (garagePickFor === 0 ? "🚜 ИГРОК 1 — ВЫБОР" : "🚜 ИГРОК 2 — ВЫБОР") : "🚜 ВЫБОР ТАНКА";
  const tierTag = "Тир " + baseTt.tier + " • ";
  if (gameMode === "bot" && garagePickFor === 0 && baseTt.gemPrice && !owned) {
    if (rented) {
      const minsLeft = Math.max(1, Math.ceil((profile.rented[tid] - Date.now()) / 60000));
      document.getElementById("garage-class").textContent = tierTag + baseTt.cls + " • Аренда: " + minsLeft + "м";
      rentBtn.classList.remove("show"); fightBtn.textContent = "⚔ В БОЙ!";
    } else {
      document.getElementById("garage-class").textContent = tierTag + baseTt.cls + " • Премиум 🔒";
      rentBtn.classList.add("show"); rentBtn.textContent = "⏱ Взять в аренду на 1 час (" + baseTt.rentPrice + " 🪙)";
      rentBtn.onclick = function () {
        if ((profile.coins || 0) < baseTt.rentPrice) { sfxCancel(); return; }
        sfxClick();
        openConfirm("Аренда " + baseTt.name, "Взять «" + baseTt.name + "» в аренду на 1 час за " + baseTt.rentPrice + " 🪙?", "✓ Арендовать (10 🪙)", function () {
          if ((profile.coins || 0) >= baseTt.rentPrice) { profile.coins -= baseTt.rentPrice; profile.rented[tid] = Date.now() + 3600 * 1000; try { localStorage.setItem("mini_tanks_selected_tank", tid); } catch (e) {} sfxPickup(); saveProfile(); renderGarageSpecs(); }
        });
      };
      fightBtn.textContent = "💎 КУПИТЬ (" + baseTt.gemPrice + ")";
    }
  } else {
    rentBtn.classList.remove("show");
    document.getElementById("garage-class").textContent = tierTag + baseTt.cls + (locked ? " • 🔒" : "");
    fightBtn.textContent = locked ? ("🪙 КУПИТЬ (" + baseTt.price + ")") : ((gameMode === "pvp" && garagePickFor === 0) ? "ДАЛЕЕ → ИГРОК 2" : "⚔ В БОЙ!");
  }

  const pGun = previewTuneKey === "gun" && u.gun < 3, pArmor = previewTuneKey === "armor" && u.armor < 3, pEng = previewTuneKey === "engine" && u.engine < 3;
  const rows = [
    { lbl: "Прочность", val: tt.maxHp + " HP", pct: baseTt.bars.hp, gainPct: 0, gainTxt: "", c: "#4ade80" },
    { lbl: "Урон",      val: tt.pctDmg ? ("≈" + Math.round(tt.pctDmg * 100) + "% HP") : ("×" + tt.dmgMult.toFixed(2)), pct: Math.min(100, baseTt.bars.dmg + u.gun * 6), gainPct: pGun ? 6 : 0, gainTxt: pGun ? "+8%" : "", c: "#fb7185" },
    { lbl: "Броня",     val: "-" + Math.round(tt.armor * 100) + "%", pct: Math.min(100, baseTt.bars.armor + u.armor * 8), gainPct: pArmor ? 8 : 0, gainTxt: pArmor ? "+4%" : "", c: "#38bdf8" },
    { lbl: "Скорость",  val: tt.speed, pct: Math.min(100, baseTt.bars.speed + u.engine * 7), gainPct: pEng ? 7 : 0, gainTxt: pEng ? "+10" : "", c: "#fbbf24" },
    { lbl: "Запас хода",val: tt.fuel, pct: Math.min(100, baseTt.bars.fuel + u.engine * 6), gainPct: pEng ? 6 : 0, gainTxt: pEng ? "+18" : "", c: "#a78bfa" }
  ];
  document.getElementById("garage-specs").innerHTML = rows.map(function (r) {
    const gainBar = r.gainPct > 0 ? ('<div class="spec-fill-gain" style="left:' + Math.min(100 - r.gainPct, r.pct) + '%;width:' + r.gainPct + '%"></div>') : '';
    const gainLabel = r.gainTxt ? ('<span class="spec-gain-txt">' + r.gainTxt + '</span>') : '';
    return '<div class="spec-row' + (r.gainPct > 0 ? ' previewing' : '') + '"><div class="spec-lbl">' + r.lbl + '</div><div class="spec-bar"><div class="spec-fill" style="width:' + r.pct + '%;background:' + r.c + '"></div>' + gainBar + '</div><div class="spec-val">' + r.val + gainLabel + '</div></div>';
  }).join("");
  document.querySelectorAll(".tank-tab").forEach(function (el) {
    const id = el.getAttribute("data-tank"), isLk = gameMode === "bot" && garagePickFor === 0 && !isTankAvailable(id);
    el.classList.toggle("active", id === tid); el.classList.toggle("locked", isLk);
    const shortName = id === "t57" ? "★ T57" : (id === "fv4005" ? "★ FV4005" : TANK_TYPES[id].name);
    el.textContent = shortName + (isLk ? " 🔒" : "");
  });
  renderCamoRow(); renderTuneRow();
}
