// === js/audio.js: Web Audio API звуковой движок ===
let audioCtx = null, noiseBuffer = null, brownNoiseBuffer = null, reverbNode = null, masterOut = null, distCurve = null;
let windGainNode = null, windFilterNode = null, rainGainNode = null, engineGainNode = null, engineOscNode = null;
let soundEnabled = true;

function makeDistortionCurve(a) {
  const k = typeof a === "number" ? a : 50, n = 44100, c = new Float32Array(n), d = Math.PI / 180;
  for (let i = 0; i < n; i++) { const x = (i * 2) / n - 1; c[i] = ((3 + k) * x * 20 * d) / (Math.PI + k * Math.abs(x)); }
  return c;
}
function createReverbImpulse(ac, d, dec) {
  const r = ac.sampleRate, l = Math.floor(r * d), b = ac.createBuffer(2, l, r);
  for (let c = 0; c < 2; c++) { const dt = b.getChannelData(c); for (let i = 0; i < l; i++) dt[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / l, dec); }
  return b;
}
function createBrownNoise(ac, d) {
  const l = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, l, ac.sampleRate), dt = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < l; i++) { last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04; dt[i] = last * 3.2; }
  return b;
}
function makeShaper(a) {
  const ws = audioCtx.createWaveShaper();
  ws.curve = a === 80 ? distCurve : makeDistortionCurve(a);
  ws.oversample = "2x";
  return ws;
}
function startAmbience(ac) {
  if (!noiseBuffer) return;
  const wSrc = ac.createBufferSource(); wSrc.buffer = brownNoiseBuffer || noiseBuffer; wSrc.loop = true;
  const wFlt = ac.createBiquadFilter(); wFlt.type = "bandpass"; wFlt.frequency.value = 300; wFlt.Q.value = 2.2;
  const wGain = ac.createGain(); wGain.gain.value = 0; wSrc.connect(wFlt); wFlt.connect(wGain); wGain.connect(masterOut); wSrc.start();
  windFilterNode = wFlt; windGainNode = wGain;
  const rSrc = ac.createBufferSource(); rSrc.buffer = noiseBuffer; rSrc.loop = true;
  const rFlt = ac.createBiquadFilter(); rFlt.type = "highpass"; rFlt.frequency.value = 1800;
  const rGain = ac.createGain(); rGain.gain.value = 0; rSrc.connect(rFlt); rFlt.connect(rGain); rGain.connect(masterOut); rSrc.start();
  rainGainNode = rGain;
  const eOsc = ac.createOscillator(); eOsc.type = "sawtooth"; eOsc.frequency.value = 42;
  const eFlt = ac.createBiquadFilter(); eFlt.type = "lowpass"; eFlt.frequency.value = 155;
  const eGain = ac.createGain(); eGain.gain.value = 0; eOsc.connect(eFlt); eFlt.connect(eGain); eGain.connect(masterOut); eOsc.start();
  engineOscNode = eOsc; engineGainNode = eGain;
  if (typeof updateAmbience === "function") updateAmbience();
}
function updateEngineSound(m) {
  if (!audioCtx || !engineGainNode) return;
  engineGainNode.gain.setTargetAtTime((soundEnabled && m && !paused) ? 0.14 : 0, audioCtx.currentTime, 0.08);
}
function updateAmbience() {
  if (!audioCtx || !windGainNode || !rainGainNode) return;
  const now = audioCtx.currentTime;
  if (!soundEnabled || phase === "menu" || paused) {
    windGainNode.gain.setTargetAtTime(0, now, 0.15);
    rainGainNode.gain.setTargetAtTime(0, now, 0.15);
    if (engineGainNode) engineGainNode.gain.setTargetAtTime(0, now, 0.1);
    return;
  }
  const wn = Math.min(1, Math.abs(wind) / 9);
  windGainNode.gain.setTargetAtTime(0.012 + wn * 0.095, now, 0.35);
  windFilterNode.frequency.setTargetAtTime(220 + wn * 520, now, 0.35);
  rainGainNode.gain.setTargetAtTime(currentWeather === "rain" ? 0.036 : (currentWeather === "storm" ? 0.058 : 0), now, 0.45);
}
function ensureAudio() {
  if (!soundEnabled) return null;
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    if (!audioCtx) {
      audioCtx = new AC(); masterOut = audioCtx.createDynamicsCompressor(); masterOut.connect(audioCtx.destination);
      distCurve = makeDistortionCurve(80);
      noiseBuffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
      const dt = noiseBuffer.getChannelData(0); for (let i = 0; i < dt.length; i++) dt[i] = Math.random() * 2 - 1;
      brownNoiseBuffer = createBrownNoise(audioCtx, 2.2);
      reverbNode = audioCtx.createConvolver(); reverbNode.buffer = createReverbImpulse(audioCtx, 1.65, 2.8);
      const rg = audioCtx.createGain(); rg.gain.value = 0.34; reverbNode.connect(rg); rg.connect(masterOut);
      startAmbience(audioCtx);
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    updateAmbience();
    return audioCtx;
  } catch (e) { return null; }
}
function connectWithReverb(n, v, rev) {
  const d = audioCtx.createGain(); d.gain.value = v; n.connect(d); d.connect(masterOut);
  if (rev && reverbNode) n.connect(reverbNode);
}
function updateSoundBtn() {
  const el = document.getElementById("btn-sound");
  if (el) el.textContent = soundEnabled ? "🔊" : "🔇";
}
function sfxClick() { const ac = ensureAudio(); if (!ac) return; const n = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(640, n); o.frequency.exponentialRampToValueAtTime(280, n + 0.04); g.gain.setValueAtTime(0.08, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.045); o.connect(g); g.connect(masterOut); o.start(n); o.stop(n + 0.05); }
function sfxTick() { const ac = ensureAudio(); if (!ac) return; const n = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(980, n); o.frequency.exponentialRampToValueAtTime(620, n + 0.035); g.gain.setValueAtTime(0.075, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.04); o.connect(g); g.connect(masterOut); o.start(n); o.stop(n + 0.045); }
function sfxCancel() { const ac = ensureAudio(); if (!ac) return; const n = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(340, n); o.frequency.exponentialRampToValueAtTime(210, n + 0.09); g.gain.setValueAtTime(0.08, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.1); o.connect(g); g.connect(masterOut); o.start(n); o.stop(n + 0.11); }
function sfxPickup() { const ac = ensureAudio(); if (!ac) return; const n = ac.currentTime; [587, 784, 1046].forEach(function (f, i) { const t = n + i * 0.055, o = ac.createOscillator(), g = ac.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(0.11, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16); o.connect(g); connectWithReverb(g, 0.85, true); o.start(t); o.stop(t + 0.18); }); }
function sfxHeal() { const ac = ensureAudio(); if (!ac) return; const n = ac.currentTime; [440, 554, 659, 880].forEach(function (f, i) { const t = n + i * 0.07, o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22); o.connect(g); connectWithReverb(g, 0.85, true); o.start(t); o.stop(t + 0.25); }); }
function sfxFallCrunch() { const ac = ensureAudio(); if (!ac) return; const n = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(115, n); o.frequency.exponentialRampToValueAtTime(22, n + 0.3); g.gain.setValueAtTime(0.45, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.32); o.connect(g); connectWithReverb(g, 0.9, true); o.start(n); o.stop(n + 0.34); }
function sfxTurnAlert(p) { const ac = ensureAudio(); if (!ac) return; const n = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(p ? 520 : 340, n); o.frequency.exponentialRampToValueAtTime(p ? 740 : 280, n + 0.14); g.gain.setValueAtTime(0.09, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.16); o.connect(g); g.connect(masterOut); o.start(n); o.stop(n + 0.18); }
function sfxJetFlyby() { const ac = ensureAudio(); if (!ac || !noiseBuffer) return; const n = ac.currentTime, s = ac.createBufferSource(); s.buffer = noiseBuffer; const f = ac.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.6; f.frequency.setValueAtTime(1200, n); f.frequency.exponentialRampToValueAtTime(240, n + 1.35); const g = ac.createGain(); g.gain.setValueAtTime(0.001, n); g.gain.linearRampToValueAtTime(0.28, n + 0.4); g.gain.exponentialRampToValueAtTime(0.001, n + 1.4); s.connect(f); f.connect(g); connectWithReverb(g, 0.9, true); s.start(n); s.stop(n + 1.45); }
function sfxFireCrackle() { const ac = ensureAudio(); if (!ac || !noiseBuffer || paused) return; const n = ac.currentTime, s = ac.createBufferSource(); s.buffer = noiseBuffer; const f = ac.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 2600 + Math.random() * 1400; const g = ac.createGain(); g.gain.setValueAtTime(0.038, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.045); s.connect(f); f.connect(g); g.connect(masterOut); s.start(n); s.stop(n + 0.05); }
function sfxEmpZap() { const ac = ensureAudio(); if (!ac) return; const n = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(1200, n); o.frequency.exponentialRampToValueAtTime(90, n + 0.36); g.gain.setValueAtTime(0.16, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.38); o.connect(g); connectWithReverb(g, 0.85, true); o.start(n); o.stop(n + 0.4); }
function sfxCannon(k) { const ac = ensureAudio(); if (!ac) return; const n = ac.currentTime, h = k === "he" || k === "cluster" || k === "napalm" || k === "buster", sh = makeShaper(h ? 95 : 70), sub = ac.createOscillator(), sg = ac.createGain(); sub.type = "sine"; sub.frequency.setValueAtTime(k === "heat" ? 210 : (h ? 145 : 175), n + 0.005); sub.frequency.exponentialRampToValueAtTime(h ? 22 : 30, n + 0.38); sg.gain.setValueAtTime(h ? 0.72 : 0.58, n + 0.005); sg.gain.exponentialRampToValueAtTime(0.001, n + 0.44); sub.connect(sh); sh.connect(sg); connectWithReverb(sg, 0.95, true); sub.start(n + 0.005); sub.stop(n + 0.48); if (brownNoiseBuffer) { const s = ac.createBufferSource(); s.buffer = brownNoiseBuffer; const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(2000, n + 0.005); f.frequency.exponentialRampToValueAtTime(110, n + 0.6); const g = ac.createGain(); g.gain.setValueAtTime(h ? 0.85 : 0.68, n + 0.005); g.gain.exponentialRampToValueAtTime(0.001, n + 0.66); s.connect(f); f.connect(g); connectWithReverb(g, 0.95, true); s.start(n + 0.005); s.stop(n + 0.7); } }
function sfxWhistle() { const ac = ensureAudio(); if (!ac || paused) return; const n = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(980, n); o.frequency.exponentialRampToValueAtTime(290, n + 0.48); g.gain.setValueAtTime(0.022, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.5); o.connect(g); g.connect(masterOut); o.start(n); o.stop(n + 0.52); }
function sfxSplit() { const ac = ensureAudio(); if (!ac || !noiseBuffer) return; const n = ac.currentTime, s = ac.createBufferSource(); s.buffer = noiseBuffer; const f = ac.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1850; const g = ac.createGain(); g.gain.setValueAtTime(0.32, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.16); s.connect(f); f.connect(g); connectWithReverb(g, 0.85, true); s.start(n); s.stop(n + 0.18); }
function sfxHitGround(m) { const ac = ensureAudio(); if (!ac) return; const n = ac.currentTime, d = m ? 0.34 : 0.72, sh = makeShaper(m ? 45 : 75), o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(m ? 105 : 85, n); o.frequency.exponentialRampToValueAtTime(20, n + d * 0.8); g.gain.setValueAtTime(m ? 0.34 : 0.58, n); g.gain.exponentialRampToValueAtTime(0.001, n + d); o.connect(sh); sh.connect(g); connectWithReverb(g, 0.95, true); o.start(n); o.stop(n + d + 0.04); }
function sfxSplashHit() { const ac = ensureAudio(); if (!ac) return; const n = ac.currentTime + 0.05, o = ac.createOscillator(), g = ac.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(460, n); o.frequency.exponentialRampToValueAtTime(160, n + 0.14); g.gain.setValueAtTime(0.22, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.16); o.connect(g); connectWithReverb(g, 0.85, true); o.start(n); o.stop(n + 0.18); }
function sfxHitTank(m) { const ac = ensureAudio(); if (!ac) return; const n = ac.currentTime, sh = makeShaper(80), b = ac.createOscillator(), bg = ac.createGain(); b.type = "sine"; b.frequency.setValueAtTime(m ? 140 : 120, n); b.frequency.exponentialRampToValueAtTime(24, n + 0.45); bg.gain.setValueAtTime(m ? 0.42 : 0.64, n); bg.gain.exponentialRampToValueAtTime(0.001, n + 0.48); b.connect(sh); sh.connect(bg); connectWithReverb(bg, 0.95, true); b.start(n); b.stop(n + 0.5); }
function sfxWaterPlunge() { const ac = ensureAudio(); if (!ac || !noiseBuffer) return; const n = ac.currentTime, s = ac.createBufferSource(); s.buffer = noiseBuffer; const f = ac.createBiquadFilter(); f.type = "bandpass"; f.frequency.setValueAtTime(1100, n); f.frequency.exponentialRampToValueAtTime(300, n + 0.32); const g = ac.createGain(); g.gain.setValueAtTime(0.24, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.34); s.connect(f); f.connect(g); connectWithReverb(g, 0.85, true); s.start(n); s.stop(n + 0.36); }
function sfxWaterExplosion(m) { const ac = ensureAudio(); if (!ac) return; const n = ac.currentTime, d = m ? 0.38 : 0.72, o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(m ? 92 : 70, n); o.frequency.exponentialRampToValueAtTime(18, n + d * 0.85); g.gain.setValueAtTime(m ? 0.34 : 0.56, n); g.gain.exponentialRampToValueAtTime(0.001, n + d); o.connect(g); connectWithReverb(g, 0.92, true); o.start(n); o.stop(n + d + 0.04); }
function sfxDrown() { const ac = ensureAudio(); if (!ac) return; const n = ac.currentTime; for (let i = 0; i < 6; i++) { const t = n + i * 0.09, o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(260 + i * 35, t); o.frequency.exponentialRampToValueAtTime(520 + i * 60, t + 0.07); g.gain.setValueAtTime(0.11, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08); o.connect(g); g.connect(masterOut); o.start(t); o.stop(t + 0.085); } }
function sfxTankAmmoExplosion() { const ac = ensureAudio(); if (!ac) return; const now = ac.currentTime, sh = makeShaper(95), sub = ac.createOscillator(), sg = ac.createGain(); sub.type = "sine"; sub.frequency.setValueAtTime(125, now); sub.frequency.exponentialRampToValueAtTime(16, now + 1.15); sg.gain.setValueAtTime(0.85, now); sg.gain.exponentialRampToValueAtTime(0.001, now + 1.3); sub.connect(sh); sh.connect(sg); connectWithReverb(sg, 1.0, true); sub.start(now); sub.stop(now + 1.35); }
function sfxApplause() { const ac = ensureAudio(); if (!ac || !noiseBuffer) return; const n = ac.currentTime; for (let i = 0; i < 28; i++) { const t = n + Math.random() * 2.1, s = ac.createBufferSource(); s.buffer = noiseBuffer; const f = ac.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1100 + Math.random() * 1400; const g = ac.createGain(); g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08); s.connect(f); f.connect(g); connectWithReverb(g, 0.7, true); s.start(t); s.stop(t + 0.12); } }
function sfxEnd(w) { const ac = ensureAudio(); if (!ac) return; const n = ac.currentTime; (w ? [523, 659, 784, 1046] : [311, 277, 220]).forEach(function (f, i) { const t = n + i * (w ? 0.1 : 0.18), o = ac.createOscillator(), g = ac.createGain(); o.type = w ? "triangle" : "sawtooth"; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(w ? 0.12 : 0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4); o.connect(g); connectWithReverb(g, 0.8, true); o.start(t); o.stop(t + 0.45); }); }
