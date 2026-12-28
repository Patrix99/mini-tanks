// === js/render3d.js: HD 3D-рендер танков ===
function makeBox3D(cx, cy, cz, sx, sy, sz, sideC, topC, frontC, layer) {
  const hx = sx / 2, hy = sy / 2, hz = sz / 2, ly = layer || 0;
  const v = [
    [cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz],
    [cx - hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz + hz]
  ];
  return [
    { pts: [v[4], v[5], v[6], v[7]], c: frontC || sideC, layer: ly }, { pts: [v[1], v[0], v[3], v[2]], c: sideC, layer: ly },
    { pts: [v[0], v[4], v[7], v[3]], c: sideC, layer: ly }, { pts: [v[5], v[1], v[2], v[6]], c: sideC, layer: ly },
    { pts: [v[3], v[2], v[6], v[7]], c: topC || sideC, layer: ly }, { pts: [v[0], v[1], v[5], v[4]], c: "#0b0f17", layer: ly }
  ];
}
function addFullTrack(faces, len, h, z, width) {
  const trackBg = "#1e242c", trackEdge = "#3b4654";
  faces.push(...makeBox3D(0, h / 2, z, len, h, width, trackBg, trackEdge, "#181e25", 0));
  faces.push(...makeBox3D(-len / 2 - 2.5, h / 2 + 1.5, z, 8, h - 2.5, width, trackBg, trackEdge, "#181e25", 0));
  faces.push(...makeBox3D( len / 2 + 2.5, h / 2 + 1.5, z, 8, h - 2.5, width, trackBg, trackEdge, "#181e25", 0));
  for (let x = -len / 2 + 5; x <= len / 2 - 5; x += 11) faces.push(...makeBox3D(x, h + 0.8, z, 4.5, 1.4, width + 0.5, trackEdge, "#526072", trackEdge, 0));
}
function addRoundWheel3D(faces, x, y, z, r, trackW, tireC, rimC, hubC, wheelRot) {
  const segs = 12, sideSign = z >= 0 ? 1 : -1, outZ = z + sideSign * (trackW * 0.5 + 1.2);
  const outerPts = [], rimPts = [];
  for (let i = 0; i < segs; i++) { const a = (i / segs) * Math.PI * 2 + (wheelRot || 0); outerPts.push([x + Math.cos(a) * r, y + Math.sin(a) * r, outZ]); rimPts.push([x + Math.cos(a) * (r * 0.68), y + Math.sin(a) * (r * 0.68), outZ + sideSign * 0.35]); }
  const wTag = sideSign;
  faces.push({ pts: outerPts, c: tireC, stroke: "#090d16", wheelSide: wTag });
  faces.push({ pts: rimPts, c: rimC, stroke: "rgba(15,23,42,0.5)", wheelSide: wTag });
  const spokeZ = outZ + sideSign * 0.55;
  for (let s = 0; s < 3; s++) { const a = (wheelRot || 0) + s * (Math.PI / 3), dx = Math.cos(a) * r * 0.6, dy = Math.sin(a) * r * 0.6; faces.push({ pts: [[x - dx, y - dy, spokeZ], [x + dx, y + dy, spokeZ]], c: "#e2e8f0", isLine: true, lw: 1.5, wheelSide: wTag }); }
  const hubPts = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + (wheelRot || 0); hubPts.push([x + Math.cos(a) * (r * 0.28), y + Math.sin(a) * (r * 0.28), spokeZ + sideSign * 0.25]); }
  faces.push({ pts: hubPts, c: hubC, stroke: "#0f172a", wheelSide: wTag });
}
function addWheelRow(faces, xs, y, z, r, trackW, tireC, rimC, hubC, wheelRot) { for (let i = 0; i < xs.length; i++) addRoundWheel3D(faces, xs[i], y, z, r, trackW, tireC, rimC, hubC, wheelRot); }

function getTank3DFaces(id, p, markerColor, gunElev, recoil, destroyed, wheelRot) {
  const faces = [], exhaust = "#1e1b18", tireC = "#1f2937";
  const gunYOffset = id === "fv4005" || id === "maus" ? 56 : (id === "tiger1" || id === "t57" || id === "sherman" ? 48 : (id === "is7" ? 39 : 43));
  const gunPivotX = id === "fv4005" ? 20 : (id === "maus" ? 16 : (id === "tiger1" || id === "t57" ? 24 : (id === "is7" ? 28 : 22)));
  const pushHull = () => {
    if (id === "pz4") {
      addFullTrack(faces, 118, 17, -23, 13); addFullTrack(faces, 118, 17, 23, 13);
      addWheelRow(faces, [-46, -28, -10, 10, 28, 46], 7.5, -23, 6.2, 13, tireC, p.body, p.dark, wheelRot);
      addWheelRow(faces, [-46, -28, -10, 10, 28, 46], 7.5,  23, 6.2, 13, tireC, p.body, p.dark, wheelRot);
      faces.push(...makeBox3D(0, 24, 0, 112, 19, 40, p.dark, p.light, p.body));
      if (!destroyed) { faces.push(...makeBox3D(-2, 42, 0, 44, 17, 34, p.dark, p.trim, p.body)); faces.push(...makeBox3D(-10, 52, 0, 12, 4, 12, p.hatch, p.hatch, p.hatch)); if (markerColor) faces.push(...makeBox3D(-2, 44, 18, 16, 4, 2, markerColor, markerColor, markerColor)); }
    } else if (id === "sherman") {
      addFullTrack(faces, 116, 18, -23, 13); addFullTrack(faces, 116, 18, 23, 13);
      addWheelRow(faces, [-42, -21, 0, 21, 42], 8, -23, 6.8, 13, tireC, p.body, p.dark, wheelRot);
      addWheelRow(faces, [-42, -21, 0, 21, 42], 8,  23, 6.8, 13, tireC, p.body, p.dark, wheelRot);
      faces.push(...makeBox3D(0, 26, 0, 108, 22, 38, p.dark, p.light, p.body));
      faces.push(...makeBox3D(48, 24, 0, 18, 15, 34, p.body, p.trim, p.light));
      if (!destroyed) { faces.push(...makeBox3D(2, 46, 0, 42, 19, 32, p.dark, p.trim, p.body)); faces.push(...makeBox3D(-6, 57, 0, 13, 4.5, 13, p.hatch, p.hatch, p.hatch)); if (markerColor) faces.push(...makeBox3D(2, 48, 17, 16, 4, 2, markerColor, markerColor, markerColor)); }
    } else if (id === "fv4005") {
      addFullTrack(faces, 130, 18, -26, 14); addFullTrack(faces, 130, 18, 26, 14);
      addWheelRow(faces, [-50, -30, -10, 10, 30, 50], 8, -26, 7.2, 14, tireC, p.body, p.dark, wheelRot);
      addWheelRow(faces, [-50, -30, -10, 10, 30, 50], 8,  26, 7.2, 14, tireC, p.body, p.dark, wheelRot);
      faces.push(...makeBox3D(0, 23, 0, 126, 18, 44, p.dark, p.light, p.body)); faces.push(...makeBox3D(56, 21, 0, 20, 12, 40, p.body, p.trim, p.light));
      if (!destroyed) { faces.push(...makeBox3D(-4, 54, 0, 62, 44, 46, p.dark, p.trim, p.body)); faces.push(...makeBox3D(-4, 77, 0, 58, 3, 42, p.body, p.trim, p.light)); faces.push(...makeBox3D(27, 56, 0, 8, 20, 18, p.hatch, p.dark, p.hatch)); if (markerColor) faces.push(...makeBox3D(-4, 58, 24, 18, 4, 2, markerColor, markerColor, markerColor)); }
    } else if (id === "t49") {
      addFullTrack(faces, 108, 16, -21, 12); addFullTrack(faces, 108, 16, 21, 12);
      addWheelRow(faces, [-40, -20, 0, 20, 40], 7.5, -21, 7.0, 12, tireC, p.body, p.dark, wheelRot);
      addWheelRow(faces, [-40, -20, 0, 20, 40], 7.5,  21, 7.0, 12, tireC, p.body, p.dark, wheelRot);
      faces.push(...makeBox3D(0, 21, 0, 104, 15, 36, p.dark, p.light, p.body)); faces.push(...makeBox3D(44, 19, 0, 20, 11, 32, p.body, p.trim, p.light));
      if (!destroyed) { faces.push(...makeBox3D(2, 39, 0, 44, 19, 34, p.dark, p.trim, p.body)); faces.push(...makeBox3D(-10, 50, 0, 13, 4.5, 13, p.hatch, p.hatch, p.hatch)); faces.push(...makeBox3D(24, 39, 0, 9, 10, 14, p.dark, p.light, p.hatch)); if (markerColor) faces.push(...makeBox3D(2, 41, 18, 15, 4, 2, markerColor, markerColor, markerColor)); }
    } else if (id === "t57") {
      addFullTrack(faces, 132, 19, -27, 15); addFullTrack(faces, 132, 19, 27, 15);
      addWheelRow(faces, [-52, -31, -10, 10, 31, 52], 8.5, -27, 7.4, 15, tireC, p.body, p.dark, wheelRot);
      addWheelRow(faces, [-52, -31, -10, 10, 31, 52], 8.5,  27, 7.4, 15, tireC, p.body, p.dark, wheelRot);
      faces.push(...makeBox3D(0, 25, 0, 124, 20, 44, p.dark, p.light, p.body)); faces.push(...makeBox3D(54, 22, 0, 24, 14, 38, p.body, p.trim, p.light));
      if (!destroyed) { faces.push(...makeBox3D(-2, 41, 0, 46, 12, 36, p.dark, p.body, p.dark)); faces.push(...makeBox3D(-6, 52, 0, 62, 15, 32, p.body, p.trim, p.light)); faces.push(...makeBox3D(-28, 53, 0, 24, 13, 28, p.dark, p.light, p.dark)); if (markerColor) faces.push(...makeBox3D(-2, 53, 17, 18, 4, 2, markerColor, markerColor, markerColor)); }
    } else if (id === "t34") {
      addFullTrack(faces, 118, 17, -23, 13); addFullTrack(faces, 118, 17, 23, 13);
      addWheelRow(faces, [-44, -22, 0, 22, 44], 8, -23, 7.6, 13, tireC, p.body, p.dark, wheelRot);
      addWheelRow(faces, [-44, -22, 0, 22, 44], 8,  23, 7.6, 13, tireC, p.body, p.dark, wheelRot);
      addWheelRow(faces, [-57, 57], 11.5, -23, 6.2, 13, "#334155", p.light, p.hatch, wheelRot * 1.18);
      addWheelRow(faces, [-57, 57], 11.5,  23, 6.2, 13, "#334155", p.light, p.hatch, wheelRot * 1.18);
      faces.push(...makeBox3D(0, 19, -24, 122, 3, 15, p.dark, p.light, p.body)); faces.push(...makeBox3D(0, 19, 24, 122, 3, 15, p.dark, p.light, p.body));
      faces.push(...makeBox3D(-4, 24, 0, 108, 18, 38, p.dark, p.light, p.body)); faces.push(...makeBox3D(48, 22, 0, 26, 13, 36, p.body, p.trim, p.light));
      faces.push(...makeBox3D(-42, 33.5, 0, 24, 2, 26, "#141a12", "#1e261b", "#141a12"));
      faces.push(...makeBox3D(-46, 26, -24, 22, 8, 8, p.dark, p.body, p.dark)); faces.push(...makeBox3D(-46, 26, 24, 22, 8, 8, p.dark, p.body, p.dark));
      if (!destroyed) { faces.push(...makeBox3D(4, 42, 0, 48, 18, 32, p.dark, p.trim, p.body)); faces.push(...makeBox3D(4, 51, 0, 38, 4, 24, p.body, p.trim, p.light)); faces.push(...makeBox3D(-8, 54, 0, 14, 5, 14, p.hatch, p.hatch, p.hatch)); faces.push(...makeBox3D(28, 43, 0, 10, 11, 14, p.dark, p.light, p.hatch)); if (markerColor) faces.push(...makeBox3D(4, 44, 17, 16, 4, 2, markerColor, markerColor, markerColor)); }
    } else if (id === "tiger1") {
      addFullTrack(faces, 128, 20, -28, 17); addFullTrack(faces, 128, 20, 28, 17);
      addWheelRow(faces, [-48, -29, -10, 10, 29, 48], 9, -28, 8.0, 17, tireC, p.body, p.dark, wheelRot);
      addWheelRow(faces, [-48, -29, -10, 10, 29, 48], 9,  28, 8.0, 17, tireC, p.body, p.dark, wheelRot);
      addWheelRow(faces, [-62, 62], 12.5, -28, 6.8, 17, "#334155", p.light, p.hatch, wheelRot * 1.18);
      addWheelRow(faces, [-62, 62], 12.5,  28, 6.8, 17, "#334155", p.light, p.hatch, wheelRot * 1.18);
      faces.push(...makeBox3D(0, 22, -29, 132, 3.5, 19, p.dark, p.light, p.body)); faces.push(...makeBox3D(0, 22, 29, 132, 3.5, 19, p.dark, p.light, p.body));
      faces.push(...makeBox3D(0, 29, 0, 124, 22, 46, p.dark, p.light, p.body)); faces.push(...makeBox3D(61, 29, 0, 6, 18, 42, p.body, p.trim, p.light));
      faces.push(...makeBox3D(-63, 28, -11, 5, 16, 6, exhaust, exhaust, exhaust)); faces.push(...makeBox3D(-63, 28, 11, 5, 16, 6, exhaust, exhaust, exhaust));
      if (!destroyed) { faces.push(...makeBox3D(-2, 50, 0, 56, 22, 42, p.dark, p.trim, p.body)); faces.push(...makeBox3D(-2, 61.5, 0, 46, 3, 34, p.body, p.trim, p.light)); faces.push(...makeBox3D(-14, 65, -7, 15, 7, 15, p.hatch, p.dark, p.hatch)); faces.push(...makeBox3D(26, 50, 0, 10, 13, 24, p.dark, p.light, p.hatch)); if (markerColor) faces.push(...makeBox3D(-2, 52, 22, 18, 4, 2, markerColor, markerColor, markerColor)); }
    } else if (id === "is7") {
      addFullTrack(faces, 136, 18, -26, 15); addFullTrack(faces, 136, 18, 26, 15);
      addWheelRow(faces, [-54, -36, -18, 0, 18, 36, 54], 8, -26, 7.0, 15, tireC, p.body, p.dark, wheelRot);
      addWheelRow(faces, [-54, -36, -18, 0, 18, 36, 54], 8,  26, 7.0, 15, tireC, p.body, p.dark, wheelRot);
      faces.push(...makeBox3D(-6, 22, 0, 122, 17, 44, p.dark, p.light, p.body)); faces.push(...makeBox3D(54, 19, 0, 28, 12, 38, p.body, p.trim, p.light)); faces.push(...makeBox3D(66, 15, 0, 12, 8, 28, p.light, p.trim, p.trim));
      if (!destroyed) { faces.push(...makeBox3D(4, 39, 0, 62, 16, 40, p.dark, p.trim, p.body)); faces.push(...makeBox3D(2, 47.5, 0, 48, 4, 30, p.body, p.trim, p.light)); faces.push(...makeBox3D(-8, 51, 0, 14, 4, 14, p.hatch, p.hatch, p.hatch)); faces.push(...makeBox3D(34, 39, 0, 10, 10, 16, p.dark, p.light, p.hatch)); if (markerColor) faces.push(...makeBox3D(4, 41, 21, 18, 4, 2, markerColor, markerColor, markerColor)); }
    } else {
      addFullTrack(faces, 148, 16, -30, 16); addFullTrack(faces, 148, 16, 30, 16);
      addWheelRow(faces, [-60, -36, -12, 12, 36, 60], 7.5, -30, 6.4, 16, tireC, p.body, p.dark, wheelRot);
      addWheelRow(faces, [-60, -36, -12, 12, 36, 60], 7.5,  30, 6.4, 16, tireC, p.body, p.dark, wheelRot);
      faces.push(...makeBox3D(0, 26, -35, 152, 20, 8, p.dark, p.light, p.body)); faces.push(...makeBox3D(0, 26, 35, 152, 20, 8, p.dark, p.light, p.body));
      faces.push(...makeBox3D(0, 28, 0, 148, 32, 62, p.dark, p.light, p.body)); faces.push(...makeBox3D(72, 27, 0, 14, 24, 56, p.body, p.trim, p.light));
      if (!destroyed) { faces.push(...makeBox3D(-22, 56, 0, 76, 28, 48, p.dark, p.trim, p.body)); faces.push(...makeBox3D(-24, 71, 0, 62, 4, 38, p.body, p.trim, p.light)); faces.push(...makeBox3D(-34, 74, 0, 16, 4, 16, p.hatch, p.hatch, p.hatch)); faces.push(...makeBox3D(16, 56, 0, 12, 16, 24, p.dark, p.light, p.hatch)); if (markerColor) faces.push(...makeBox3D(-22, 58, 25, 22, 4, 2, markerColor, markerColor, markerColor)); }
    }
  };
  const pushGun = () => {
    if (destroyed) return;
    const len = id === "fv4005" ? 88 : (id === "t49" ? 42 : (id === "t57" ? 80 : (id === "maus" ? 86 : (id === "is7" ? 84 : (id === "tiger1" ? 76 : (id === "pz4" ? 66 : 58))))));
    const th = id === "fv4005" ? 13 : (id === "t49" ? 11.5 : (id === "maus" ? 9.5 : (id === "is7" || id === "t57" ? 8 : 7.2)));
    const rec = (recoil || 0) * 14, gunFaces = [];
    gunFaces.push(...makeBox3D(len / 2 - rec, 0, 0, len, th, th, p.dark, p.trim, p.barrel));
    if (id === "tiger1" || id === "is7" || id === "t57" || id === "pz4") gunFaces.push(...makeBox3D(len - rec, 0, 0, 13, th + 4.5, th + 4.5, p.hatch, p.light, p.dark));
    const c = Math.cos(gunElev || 0.14), s = Math.sin(gunElev || 0.14);
    gunFaces.forEach((f) => { f.pts = f.pts.map(([x, y, z]) => [gunPivotX + (x * c - y * s), gunYOffset + (x * s + y * c), z]); });
    faces.push(...gunFaces);
  };
  pushHull(); pushGun(); return faces;
}

function render3DTank(targetCtx, cx, cy, id, paint, markerColor, yaw, pitch, scaleFactor, gunElev, recoil, destroyed, shadowScale, wheelRot) {
  const faces = getTank3DFaces(id, paint, markerColor, gunElev, recoil, destroyed, wheelRot);
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw), cosX = Math.cos(pitch), sinX = Math.sin(pitch), fov = 460;
  if (shadowScale !== false) {
    const sh = typeof shadowScale === "number" ? shadowScale : 1;
    targetCtx.fillStyle = "rgba(0,0,0," + (0.48 * sh) + ")";
    targetCtx.beginPath();
    targetCtx.ellipse(cx, cy + 4, (id === "maus" ? 96 : 82) * (scaleFactor || 1) * sh, 16 * (scaleFactor || 1) * sh, 0, 0, Math.PI * 2);
    targetCtx.fill();
  }
  const frontWheelSide = cosY >= 0 ? -1 : 1;
  const projected = faces.map(function (f) {
    let zSum = 0;
    const pts2d = f.pts.map(function (pt) {
      const x0 = pt[0], y0 = pt[1], z0 = pt[2], x1 = x0 * cosY - z0 * sinY, z1 = x0 * sinY + z0 * cosY, y2 = y0 * cosX - z1 * sinX, z2 = y0 * sinX + z1 * cosX, persp = fov / (fov + z2 + 120);
      zSum += z2; return [cx + x1 * persp * scaleFactor, cy - y2 * persp * scaleFactor];
    });
    return { pts: pts2d, z: (zSum / f.pts.length) - (f.wheelSide && f.wheelSide === frontWheelSide ? 40 : 0), c: f.c, stroke: f.stroke, isLine: f.isLine, lw: f.lw };
  });
  projected.sort(function (a, b) { return b.z - a.z; });
  projected.forEach(function (f) {
    if (f.isLine) { targetCtx.beginPath(); targetCtx.moveTo(f.pts[0][0], f.pts[0][1]); targetCtx.lineTo(f.pts[1][0], f.pts[1][1]); targetCtx.strokeStyle = f.c; targetCtx.lineWidth = Math.max(0.8, (f.lw || 1.4) * scaleFactor); targetCtx.stroke(); return; }
    targetCtx.beginPath(); targetCtx.moveTo(f.pts[0][0], f.pts[0][1]); for (let i = 1; i < f.pts.length; i++) targetCtx.lineTo(f.pts[i][0], f.pts[i][1]);
    targetCtx.closePath(); targetCtx.fillStyle = f.c; targetCtx.fill(); targetCtx.strokeStyle = f.stroke || "rgba(15,23,42,0.36)"; targetCtx.lineWidth = Math.max(0.5, 0.85 * scaleFactor); targetCtx.stroke();
  });
}
