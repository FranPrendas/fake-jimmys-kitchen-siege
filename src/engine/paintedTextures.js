// ============================================================================
// GENERADOR DE TEXTURAS PBR HAND-PAINTED (ESTILO WOW / DIABLO · 512x512)
// Genera Albedo (sRGB) + Bump/Relieve estilizado con pinceladas, costuras y desgaste
// ============================================================================

import * as THREE from 'three';

const materialCache = new Map();

function hexToRgb(hex) {
  const c = new THREE.Color(hex);
  return { r: Math.round(c.r * 255), g: Math.round(c.g * 255), b: Math.round(c.b * 255) };
}

function rgbStr({ r, g, b }, a = 1) {
  return `rgba(${r},${g},${b},${a})`;
}

function makeCanvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return { c, ctx: c.getContext('2d') };
}

function toTex(canvas, isColor = true, repeat = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---- 1. PELAJE PINTADO A MANO ESTILO WOW (VULPERA / GNOLL / SKAVEN) ----
export function getPaintedFurMaterial(baseHex, darkHex, rimHex) {
  const key = `fur_${baseHex}_${darkHex}_${rimHex}`;
  if (materialCache.has(key)) return materialCache.get(key);

  const { c: colC, ctx: col } = makeCanvas(512);
  const { c: bmpC, ctx: bmp } = makeCanvas(512);

  const base = hexToRgb(baseHex);
  const dark = hexToRgb(darkHex);
  const rim = hexToRgb(rimHex);

  const grad = col.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, rgbStr(rim, 1));
  grad.addColorStop(0.35, rgbStr(base, 1));
  grad.addColorStop(1, rgbStr(dark, 1));
  col.fillStyle = grad;
  col.fillRect(0, 0, 512, 512);

  bmp.fillStyle = '#707070';
  bmp.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2800; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const len = 14 + Math.random() * 28;
    const w = 1.6 + Math.random() * 2.6;
    const tilt = (Math.random() - 0.5) * 6;
    const tone = Math.random();
    col.strokeStyle = tone < 0.36 ? rgbStr(dark, 0.52) : (tone < 0.72 ? rgbStr(base, 0.45) : rgbStr(rim, 0.48));
    col.lineWidth = w;
    col.lineCap = 'round';
    col.beginPath();
    col.moveTo(x, y);
    col.lineTo(x + tilt, y + len);
    col.stroke();

    const bv = tone < 0.4 ? 85 : 200;
    bmp.strokeStyle = `rgba(${bv},${bv},${bv},0.50)`;
    bmp.lineWidth = w;
    bmp.beginPath();
    bmp.moveTo(x, y);
    bmp.lineTo(x + tilt, y + len);
    bmp.stroke();
  }

  const m = new THREE.MeshStandardMaterial({
    map: toTex(colC, true, 1),
    bumpMap: toTex(bmpC, false, 1),
    bumpScale: 0.045,
    roughness: 0.84,
    metalness: 0.03
  });
  materialCache.set(key, m);
  return m;
}

// ---- 2. TELA GÓTICA BORDADA PARA CAPAS Y SOMBREROS ----
export function getPaintedFabricMaterial(baseHex, trimHex, doubleSide = false) {
  const key = `fab_${baseHex}_${trimHex}_${doubleSide}`;
  if (materialCache.has(key)) return materialCache.get(key);

  const { c: colC, ctx: col } = makeCanvas(512);
  const { c: bmpC, ctx: bmp } = makeCanvas(512);
  const base = hexToRgb(baseHex);
  const trim = hexToRgb(trimHex);

  const grad = col.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, rgbStr(base, 1));
  grad.addColorStop(0.75, `rgb(${Math.round(base.r * 0.72)},${Math.round(base.g * 0.72)},${Math.round(base.b * 0.72)})`);
  grad.addColorStop(1, `rgb(${Math.round(base.r * 0.48)},${Math.round(base.g * 0.48)},${Math.round(base.b * 0.48)})`);
  col.fillStyle = grad;
  col.fillRect(0, 0, 512, 512);

  bmp.fillStyle = '#808080';
  bmp.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 6) {
    const fold = Math.sin((x / 512) * Math.PI * 12) * 18;
    col.fillStyle = fold > 0 ? 'rgba(255,245,230,0.06)' : 'rgba(0,0,0,0.09)';
    col.fillRect(x, 0, 6, 512);
    bmp.fillStyle = fold > 0 ? 'rgba(205,205,205,0.20)' : 'rgba(48,48,48,0.20)';
    bmp.fillRect(x, 0, 3, 512);
  }
  for (let y = 0; y < 512; y += 5) {
    bmp.fillStyle = 'rgba(0,0,0,0.12)';
    bmp.fillRect(0, y, 512, 1.5);
  }

  // Cenefa bordada dorada inferior estilo WoW
  col.fillStyle = rgbStr(trim, 0.90);
  col.fillRect(0, 444, 512, 11);
  col.fillRect(0, 490, 512, 9);
  col.strokeStyle = rgbStr(trim, 0.85);
  col.lineWidth = 3;
  for (let x = 16; x < 512; x += 32) {
    col.beginPath();
    col.moveTo(x, 460);
    col.lineTo(x + 12, 473);
    col.lineTo(x, 486);
    col.lineTo(x - 12, 473);
    col.closePath();
    col.stroke();
  }
  bmp.fillStyle = '#dcdcdc';
  bmp.fillRect(0, 444, 512, 11);
  bmp.fillRect(0, 490, 512, 9);

  const m = new THREE.MeshStandardMaterial({
    map: toTex(colC, true, 1),
    bumpMap: toTex(bmpC, false, 1),
    bumpScale: 0.035,
    roughness: 0.82,
    metalness: 0.06,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide
  });
  materialCache.set(key, m);
  return m;
}

// ---- 3. CUERO CURTIDO CON COSTURAS Y GRANO ----
export function getPaintedLeatherMaterial(baseHex = '#4a2e1d') {
  const key = `lth_${baseHex}`;
  if (materialCache.has(key)) return materialCache.get(key);

  const { c: colC, ctx: col } = makeCanvas(256);
  const { c: bmpC, ctx: bmp } = makeCanvas(256);
  const base = hexToRgb(baseHex);

  col.fillStyle = rgbStr(base, 1);
  col.fillRect(0, 0, 256, 256);
  bmp.fillStyle = '#808080';
  bmp.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 950; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1.5 + Math.random() * 4;
    col.fillStyle = Math.random() > 0.5 ? 'rgba(255,215,175,0.07)' : 'rgba(0,0,0,0.13)';
    col.beginPath();
    col.arc(x, y, r, 0, Math.PI * 2);
    col.fill();
    bmp.fillStyle = Math.random() > 0.5 ? 'rgba(215,215,215,0.24)' : 'rgba(40,40,40,0.24)';
    bmp.beginPath();
    bmp.arc(x, y, r, 0, Math.PI * 2);
    bmp.fill();
  }

  // Costuras sutiles a los bordes
  col.strokeStyle = 'rgba(225,190,145,0.32)';
  col.lineWidth = 2;
  col.setLineDash([7, 5]);
  col.strokeRect(10, 10, 236, 236);
  col.setLineDash([]);

  const m = new THREE.MeshStandardMaterial({
    map: toTex(colC, true, 1),
    bumpMap: toTex(bmpC, false, 1),
    bumpScale: 0.04,
    roughness: 0.68,
    metalness: 0.08
  });
  materialCache.set(key, m);
  return m;
}

// ---- 4. METAL FORJADO CON ARAÑAZOS Y REFLEJOS REALES (PMREM) ----
export function getPaintedMetalMaterial(baseHex = '#b5c0cf', roughness = 0.28, metalness = 0.85) {
  const key = `mtl_${baseHex}_${roughness}_${metalness}`;
  if (materialCache.has(key)) return materialCache.get(key);

  const { c: colC, ctx: col } = makeCanvas(256);
  const { c: bmpC, ctx: bmp } = makeCanvas(256);
  const base = hexToRgb(baseHex);

  const grad = col.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, `rgb(${Math.min(255, base.r + 28)},${Math.min(255, base.g + 28)},${Math.min(255, base.b + 28)})`);
  grad.addColorStop(0.5, rgbStr(base, 1));
  grad.addColorStop(1, `rgb(${Math.round(base.r * 0.62)},${Math.round(base.g * 0.62)},${Math.round(base.b * 0.62)})`);
  col.fillStyle = grad;
  col.fillRect(0, 0, 256, 256);

  bmp.fillStyle = '#808080';
  bmp.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 480; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const len = 10 + Math.random() * 34;
    const ang = (Math.random() - 0.5) * 0.5;
    col.strokeStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.15)';
    col.lineWidth = 1;
    col.beginPath();
    col.moveTo(x, y);
    col.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    col.stroke();

    bmp.strokeStyle = Math.random() > 0.5 ? 'rgba(220,220,220,0.30)' : 'rgba(35,35,35,0.30)';
    bmp.beginPath();
    bmp.moveTo(x, y);
    bmp.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bmp.stroke();
  }

  const m = new THREE.MeshStandardMaterial({
    map: toTex(colC, true, 1),
    bumpMap: toTex(bmpC, false, 1),
    bumpScale: 0.025,
    roughness,
    metalness
  });
  materialCache.set(key, m);
  return m;
}

// ---- 5. PIEL ESTILIZADA HAND-PAINTED PARA FAKE JIMMY ----
export function getPaintedSkinMaterial(baseHex = '#e4b296') {
  const key = `skin_${baseHex}`;
  if (materialCache.has(key)) return materialCache.get(key);

  const { c: colC, ctx: col } = makeCanvas(256);
  const { c: bmpC, ctx: bmp } = makeCanvas(256);
  const base = hexToRgb(baseHex);

  const grad = col.createRadialGradient(128, 100, 15, 128, 128, 160);
  grad.addColorStop(0, `rgb(${Math.min(255, base.r + 16)},${Math.min(255, base.g + 12)},${Math.min(255, base.b + 10)})`);
  grad.addColorStop(0.65, rgbStr(base, 1));
  grad.addColorStop(1, `rgb(${Math.round(base.r * 0.78)},${Math.round(base.g * 0.70)},${Math.round(base.b * 0.68)})`);
  col.fillStyle = grad;
  col.fillRect(0, 0, 256, 256);

  bmp.fillStyle = '#808080';
  bmp.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    col.fillStyle = Math.random() > 0.5 ? 'rgba(255,220,200,0.06)' : 'rgba(130,65,55,0.07)';
    col.fillRect(x, y, 3, 3);
    bmp.fillStyle = Math.random() > 0.5 ? 'rgba(155,155,155,0.18)' : 'rgba(105,105,105,0.18)';
    bmp.fillRect(x, y, 2, 2);
  }

  const m = new THREE.MeshStandardMaterial({
    map: toTex(colC, true, 1),
    bumpMap: toTex(bmpC, false, 1),
    bumpScale: 0.015,
    roughness: 0.62,
    metalness: 0.02
  });
  materialCache.set(key, m);
  return m;
}

// ---- 6. CAMISETA METAL "SOILED" DE FAKE JIMMY (512x512 CON PLIEGUES Y ARTE) ----
export function getJimmyShirtMaterial() {
  const key = 'jimmy_shirt_512';
  if (materialCache.has(key)) return materialCache.get(key);

  const { c: colC, ctx: col } = makeCanvas(512);
  const { c: bmpC, ctx: bmp } = makeCanvas(512);

  const grad = col.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#322f3c');
  grad.addColorStop(0.5, '#22202a');
  grad.addColorStop(1, '#14131a');
  col.fillStyle = grad;
  col.fillRect(0, 0, 512, 512);

  bmp.fillStyle = '#808080';
  bmp.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    col.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.09)';
    col.fillRect(x, y, 4, 2);
  }
  for (let k = 0; k < 8; k++) {
    const yy = 270 + k * 28;
    col.strokeStyle = 'rgba(0,0,0,0.24)';
    col.lineWidth = 6;
    col.beginPath();
    col.moveTo(36, yy);
    col.quadraticCurveTo(256, yy + 20, 476, yy);
    col.stroke();
    bmp.strokeStyle = 'rgba(38,38,38,0.38)';
    bmp.lineWidth = 6;
    bmp.beginPath();
    bmp.moveTo(36, yy);
    bmp.quadraticCurveTo(256, yy + 20, 476, yy);
    bmp.stroke();
  }

  col.save();
  col.translate(256, 178);
  col.strokeStyle = '#edf2fa';
  col.fillStyle = '#bcc6d4';
  col.lineWidth = 5;
  col.font = '900 66px Georgia, serif';
  col.textAlign = 'center';
  col.fillText('SOILED', 0, 0);
  col.strokeText('SOILED', 0, 0);

  col.strokeStyle = '#d4ddea';
  col.lineWidth = 4;
  col.beginPath();
  col.moveTo(-125, 22); col.quadraticCurveTo(-60, 52, 0, 102); col.quadraticCurveTo(60, 52, 125, 22);
  col.moveTo(-90, 40);  col.lineTo(0, 68); col.lineTo(90, 40);
  col.moveTo(-64, -60); col.lineTo(0, -86); col.lineTo(64, -60);
  col.stroke();
  col.restore();

  const m = new THREE.MeshStandardMaterial({
    map: toTex(colC, true, 1),
    bumpMap: toTex(bmpC, false, 1),
    bumpScale: 0.03,
    roughness: 0.78,
    metalness: 0.06
  });
  materialCache.set(key, m);
  return m;
}

// ---- 7. TELA CARGO SLATE CON COSTURAS (PANTALONES DE FAKE JIMMY) ----
export function getCargoFabricMaterial(baseHex = '#323744') {
  const key = `cargo_${baseHex}`;
  if (materialCache.has(key)) return materialCache.get(key);

  const { c: colC, ctx: col } = makeCanvas(256);
  const { c: bmpC, ctx: bmp } = makeCanvas(256);
  const base = hexToRgb(baseHex);

  col.fillStyle = rgbStr(base, 1);
  col.fillRect(0, 0, 256, 256);
  bmp.fillStyle = '#808080';
  bmp.fillRect(0, 0, 256, 256);

  // Sarga diagonal (twill)
  for (let i = -256; i < 512; i += 6) {
    col.strokeStyle = i % 12 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.09)';
    col.lineWidth = 2;
    col.beginPath();
    col.moveTo(i, 0);
    col.lineTo(i + 256, 256);
    col.stroke();
    bmp.strokeStyle = i % 12 === 0 ? 'rgba(175,175,175,0.18)' : 'rgba(70,70,70,0.18)';
    bmp.beginPath();
    bmp.moveTo(i, 0);
    bmp.lineTo(i + 256, 256);
    bmp.stroke();
  }

  // Costuras de bolsillo / rodilla
  col.strokeStyle = 'rgba(180,190,210,0.22)';
  col.lineWidth = 2;
  col.setLineDash([6, 4]);
  col.beginPath();
  col.moveTo(128, 0); col.lineTo(128, 256);
  col.moveTo(0, 128); col.lineTo(256, 128);
  col.stroke();
  col.setLineDash([]);

  const m = new THREE.MeshStandardMaterial({
    map: toTex(colC, true, 1),
    bumpMap: toTex(bmpC, false, 1),
    bumpScale: 0.032,
    roughness: 0.80,
    metalness: 0.05
  });
  materialCache.set(key, m);
  return m;
}

// ---- 8. QUITINA BRILLANTE ORGÁNICA PARA INSECTOS (CUCARACHAS / HORMIGAS) ----
export function getPaintedChitinMaterial(baseHex = '#5c2d16') {
  const key = `chitin_${baseHex}`;
  if (materialCache.has(key)) return materialCache.get(key);

  const { c: colC, ctx: col } = makeCanvas(256);
  const { c: bmpC, ctx: bmp } = makeCanvas(256);
  const base = hexToRgb(baseHex);

  const grad = col.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, `rgb(${Math.min(255, base.r + 40)},${Math.min(255, base.g + 26)},${Math.min(255, base.b + 16)})`);
  grad.addColorStop(0.5, rgbStr(base, 1));
  grad.addColorStop(1, `rgb(${Math.round(base.r * 0.44)},${Math.round(base.g * 0.38)},${Math.round(base.b * 0.32)})`);
  col.fillStyle = grad;
  col.fillRect(0, 0, 256, 256);

  bmp.fillStyle = '#808080';
  bmp.fillRect(0, 0, 256, 256);

  for (let y = 32; y < 240; y += 34) {
    col.strokeStyle = 'rgba(0,0,0,0.48)';
    col.lineWidth = 4;
    col.beginPath();
    col.moveTo(0, y);
    col.quadraticCurveTo(128, y + 14, 256, y);
    col.stroke();

    col.strokeStyle = 'rgba(255,215,165,0.22)';
    col.lineWidth = 2;
    col.beginPath();
    col.moveTo(0, y + 4);
    col.quadraticCurveTo(128, y + 18, 256, y + 4);
    col.stroke();

    bmp.strokeStyle = 'rgba(20,20,20,0.68)';
    bmp.lineWidth = 5;
    bmp.beginPath();
    bmp.moveTo(0, y);
    bmp.quadraticCurveTo(128, y + 14, 256, y);
    bmp.stroke();
  }

  const m = new THREE.MeshStandardMaterial({
    map: toTex(colC, true, 1),
    bumpMap: toTex(bmpC, false, 1),
    bumpScale: 0.05,
    roughness: 0.30,
    metalness: 0.34
  });
  materialCache.set(key, m);
  return m;
}
