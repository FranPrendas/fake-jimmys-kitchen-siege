// ============================================================================
// MOTOR DE PIXEL ART HD-2D 128-BIT (SPRITES 128x128 HI-BIT + TEXTURAS 64x64)
// Estilo Octopath Traveler / Blasphemous / Metal Slug con contorno pixelado 2px
// ============================================================================

import * as THREE from 'three';
import { CAPE_OPTIONS, CLASSES, EYE_OPTIONS, FUR_OPTIONS } from '../data/classes.js';

const texCache = new Map();
const matCache = new Map();

function makePixelCanvas(w, h, drawFn, addOutline = false) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const px = (x, y, rw, rh, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(rw)), Math.max(1, Math.round(rh)));
  };

  // Elipse pixelada exacta (sin antialiasing borroso)
  const ell = (cx, cy, rx, ry, col) => {
    ctx.fillStyle = col;
    const x0 = Math.floor(cx - rx);
    const x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) {
      const dy = (y - cy) / Math.max(0.5, ry);
      if (dy * dy > 1) continue;
      const span = Math.sqrt(1 - dy * dy) * rx;
      const sx = Math.round(cx - span);
      const sw = Math.max(1, Math.round(span * 2));
      ctx.fillRect(sx, y, sw, 1);
    }
  };

  // Línea pixelada Bresenham con grosor
  const line = (x0, y0, x1, y1, thick, col) => {
    ctx.fillStyle = col;
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = Math.round(x0 + (x1 - x0) * t - thick / 2);
      const y = Math.round(y0 + (y1 - y0) * t - thick / 2);
      ctx.fillRect(x, y, Math.max(1, Math.round(thick)), Math.max(1, Math.round(thick)));
    }
  };

  drawFn(ctx, { px, ell, line }, w, h);

  // Contorno pixel-art automático de 2px estilo 128-bit (hace resaltar todos los sprites)
  if (addOutline) {
    const src = ctx.getImageData(0, 0, w, h);
    const d = src.data;
    const out = new Uint8ClampedArray(d);
    const isSolid = (x, y) => x >= 0 && x < w && y >= 0 && y < h && d[(y * w + x) * 4 + 3] > 80;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        if (d[idx + 3] > 80) continue;
        if (
          isSolid(x - 1, y) || isSolid(x + 1, y) || isSolid(x, y - 1) || isSolid(x, y + 1) ||
          isSolid(x - 2, y) || isSolid(x + 2, y) || isSolid(x, y - 2) || isSolid(x, y + 2) ||
          isSolid(x - 1, y - 1) || isSolid(x + 1, y - 1) || isSolid(x - 1, y + 1) || isSolid(x + 1, y + 1)
        ) {
          out[idx] = 18;
          out[idx + 1] = 10;
          out[idx + 2] = 16;
          out[idx + 3] = 255;
        }
      }
    }
    ctx.putImageData(new ImageData(out, w, h), 0, 0);
  }

  return c;
}

export function makePixelTexture(cacheKey, w, h, drawFn, opts = {}) {
  if (cacheKey && texCache.has(cacheKey)) return texCache.get(cacheKey);
  const c = makePixelCanvas(w, h, drawFn, Boolean(opts.outline));
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeatX || opts.repeatY) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeatX || 1, opts.repeatY || 1);
  }
  tex.needsUpdate = true;
  if (cacheKey) texCache.set(cacheKey, tex);
  return tex;
}

// ============================================================================
// 1. TEXTURAS 64x64 HI-BIT PARA EL MUNDO 3D ISOMÉTRICO (6 ZONAS)
// ============================================================================
export function getPixelWorldMaterial(kind, repeatX = 1, repeatY = 1) {
  const key = `wmat128_${kind}_${repeatX}_${repeatY}`;
  if (matCache.has(key)) return matCache.get(key);

  let tex;
  let roughness = 0.84;
  let metalness = 0.08;

  if (kind === 'floor_tiles') {
    tex = makePixelTexture(`wt64_floor_${repeatX}_${repeatY}`, 64, 64, (ctx, { px }) => {
      px(0, 0, 64, 64, '#150f13');
      const tile = (ox, oy, light) => {
        const base = light ? '#8c7665' : '#2e2328';
        const hi = light ? '#a8907b' : '#3d3036';
        const sh = light ? '#6f5c4e' : '#21191d';
        px(ox + 2, oy + 2, 28, 28, base);
        px(ox + 2, oy + 2, 28, 2, hi);
        px(ox + 2, oy + 2, 2, 28, hi);
        px(ox + 2, oy + 28, 28, 2, sh);
        px(ox + 28, oy + 2, 2, 28, sh);
        // Dithering y grietas pixel-art
        px(ox + 8, oy + 9, 4, 2, sh);
        px(ox + 18, oy + 20, 5, 2, sh);
        px(ox + 12, oy + 15, 2, 2, hi);
        px(ox + 22, oy + 7, 2, 4, '#1a1317');
      };
      tile(0, 0, true);
      tile(32, 0, false);
      tile(0, 32, false);
      tile(32, 32, true);
    }, { repeatX, repeatY });
    roughness = 0.76;
  } else if (kind === 'wall_stone') {
    tex = makePixelTexture(`wt64_wall_${repeatX}_${repeatY}`, 64, 64, (ctx, { px }) => {
      px(0, 0, 64, 64, '#171115');
      for (let row = 0; row < 4; row++) {
        const y = row * 16;
        const off = (row % 2) * 16;
        for (let col = -1; col < 3; col++) {
          const x = col * 32 + off;
          const idx = row * 3 + col + 4;
          const base = idx % 3 === 0 ? '#503f3e' : (idx % 2 === 0 ? '#443637' : '#5b4846');
          px(x + 2, y + 2, 28, 12, base);
          px(x + 2, y + 2, 28, 2, '#6f5a56');
          px(x + 2, y + 12, 28, 2, '#2d2326');
          px(x + 6, y + 5, 4, 2, '#3a2d2f');
          if (idx % 4 === 1) {
            px(x + 4, y + 10, 6, 3, '#3c573a');
            px(x + 6, y + 9, 3, 2, '#53784e');
          }
        }
      }
    }, { repeatX, repeatY });
    roughness = 0.9;
  } else if (kind === 'wood_planks') {
    tex = makePixelTexture(`wt64_wood_${repeatX}_${repeatY}`, 64, 64, (ctx, { px }) => {
      px(0, 0, 64, 64, '#241610');
      for (let row = 0; row < 4; row++) {
        const y = row * 16;
        px(0, y + 2, 64, 12, row % 2 === 0 ? '#6b442a' : '#5e3b24');
        px(0, y + 2, 64, 2, '#875938');
        px(0, y + 12, 64, 2, '#3e2516');
        px(10 + row * 9, y + 6, 16, 2, '#52321e');
        const seam = (row * 19 + 12) % 52 + 6;
        px(seam, y + 2, 2, 12, '#241610');
        px(seam - 4, y + 6, 2, 2, '#1a1518');
        px(seam + 4, y + 6, 2, 2, '#1a1518');
      }
    }, { repeatX, repeatY });
    roughness = 0.84;
  } else if (kind === 'metal_oven') {
    tex = makePixelTexture(`wt64_metal_${repeatX}_${repeatY}`, 64, 64, (ctx, { px }) => {
      px(0, 0, 64, 64, '#1b1c22');
      px(2, 2, 60, 60, '#323642');
      px(4, 4, 56, 3, '#52586b');
      px(4, 57, 56, 3, '#17181e');
      for (const [rx, ry] of [[6, 6], [54, 6], [6, 54], [54, 54], [30, 6], [30, 54]]) {
        px(rx, ry, 4, 4, '#7d859c');
        px(rx, ry, 2, 2, '#aeb7cf');
      }
      for (let y = 16; y <= 44; y += 8) {
        px(12, y, 40, 4, '#15161c');
        px(14, y + 2, 36, 2, '#3e1a12');
      }
    }, { repeatX, repeatY });
    roughness = 0.42;
    metalness = 0.68;
  } else {
    tex = makePixelTexture(`wt64_marble_${repeatX}_${repeatY}`, 64, 64, (ctx, { px }) => {
      px(0, 0, 64, 64, '#d1c7ba');
      px(0, 0, 64, 3, '#ece4d8');
      px(0, 61, 64, 3, '#8c8072');
      px(8, 12, 14, 2, '#aea395');
      px(20, 14, 12, 2, '#9e9284');
      px(36, 30, 18, 2, '#b5aa9c');
      px(14, 44, 16, 2, '#9c9082');
    }, { repeatX, repeatY });
    roughness = 0.38;
    metalness = 0.16;
  }

  const m = new THREE.MeshStandardMaterial({ map: tex, roughness, metalness });
  matCache.set(key, m);
  return m;
}

// ============================================================================
// 2. RATAS HÉROE 128x128 HI-BIT (4 CLASES + EQUIPO VISIBLE + ENCANTAMIENTOS)
// ============================================================================
export function getRatHeroTextures(playerData) {
  const cls = CLASSES[playerData.classId] || CLASSES.melee;
  const fur = FUR_OPTIONS.find((f) => f.id === playerData.appearance?.fur) || FUR_OPTIONS[0];
  const cape = CAPE_OPTIONS.find((c) => c.id === playerData.appearance?.cape) || CAPE_OPTIONS[0];
  const eye = EYE_OPTIONS.find((e) => e.id === playerData.appearance?.eyes) || EYE_OPTIONS[0];
  const hatId = playerData.appearance?.hat || cls.defaultHat;
  const eq = playerData.equipVis || {};
  const rarColors = {
    common: null,
    uncommon: '#4ce870',
    rare: '#4da8ff',
    epic: '#c66bff',
    legendary: '#ffae2b'
  };
  const enchColors = {
    oven_fire: '#ff6622',
    garlic_ward: '#66f07a',
    butter_haste: '#ffe266',
    cheese_crit: '#ffae2b',
    sewer_vamp: '#ff3b5c',
    arcane_yeast: '#c27bff'
  };
  const wCol = rarColors[eq.weaponRarity] || null;
  const aCol = rarColors[eq.armorRarity] || null;
  const hCol = rarColors[eq.hatRarity] || null;
  const eCol = enchColors[eq.weaponEnchant] || null;
  const hasRing = Boolean(eq.ringRarity && eq.ringRarity !== 'common');

  const baseKey = `rat128_${cls.id}_${fur.id}_${cape.id}_${hatId}_${eye.id}_${eq.weaponRarity || 'n'}_${eq.weaponEnchant || 'n'}_${eq.armorRarity || 'n'}_${eq.hatRarity || 'n'}_${hasRing ? 1 : 0}`;
  const out = {};

  const drawRatFrame = (frame) => {
    return makePixelTexture(`${baseKey}_${frame}`, 128, 128, (ctx, { px, ell, line }) => {
      const pink = '#e3889b';
      const pinkHi = '#f7b2c0';
      const pinkDk = '#ad5568';
      const leather = '#4f2f1c';
      const leatherHi = '#73472c';
      const steel = '#b9c8db';
      const steelHi = '#e4eefc';
      const steelDk = '#657285';

      if (frame === 'downed') {
        // Rata tumbada en el piso con el meme del condón en la cola (128x128)
        // Cola + funda rosa translúcida detallada
        line(16, 98, 42, 98, 7, pinkDk);
        line(16, 97, 42, 97, 4, pink);
        ell(24, 97, 15, 9, 'rgba(255,192,226,0.78)');
        px(35, 89, 5, 16, '#ff85c0');
        ell(10, 97, 4, 4, '#ffe3f3');
        // Cuerpo acostado
        ell(62, 96, 26, 13, fur.dark);
        ell(62, 94, 24, 11, fur.hex);
        ell(64, 96, 16, 6, fur.rim);
        // Capa caída encima
        ell(56, 92, 18, 8, cape.hex);
        px(44, 96, 24, 3, cape.trim);
        // Cabeza tumbada + ojos X
        ell(94, 92, 16, 13, fur.hex);
        ell(107, 94, 8, 6, fur.rim);
        ell(114, 94, 4, 3, pink);
        ell(86, 82, 7, 7, fur.dark);
        ell(86, 82, 4, 4, pink);
        line(92, 87, 98, 93, 2, '#ff4545');
        line(98, 87, 92, 93, 2, '#ff4545');
        return;
      }

      const bob = frame === 'walk1' ? -3 : (frame === 'walk2' ? 3 : 0);
      const ox = frame === 'attack' ? 8 : 0;
      const oy = bob;

      // 1. Cola curva orgánica pixelada detrás
      const tailWave = frame === 'walk1' ? -4 : (frame === 'walk2' ? 4 : 0);
      line(46 + ox, 94 + oy, 26 + ox, 98 + oy + tailWave, 7, pinkDk);
      line(26 + ox, 98 + oy + tailWave, 14 + ox, 86 + oy + tailWave, 5, pink);
      line(14 + ox, 86 + oy + tailWave, 10 + ox, 76 + oy + tailWave, 3, pinkHi);

      // 2. Capa bordada con pliegues y borde dorado
      px(32 + ox, 58 + oy, 36, 46, cape.hex);
      px(34 + ox, 58 + oy, 8, 44, 'rgba(0,0,0,0.22)');
      px(52 + ox, 62 + oy, 6, 40, 'rgba(255,255,255,0.12)');
      px(32 + ox, 99 + oy, 36, 5, cape.trim);
      px(34 + ox, 100 + oy, 32, 2, '#fff0b8');

      // 3. Piernas y botas esculpidas (alternan en walk1/walk2)
      const legLY = frame === 'walk1' ? 98 : 104;
      const legRY = frame === 'walk2' ? 98 : 104;
      // Pierna trasera
      px(45 + ox, legLY - 4, 12, 16, fur.dark);
      px(44 + ox, legLY + 6, 15, 11, leather);
      px(46 + ox, legLY + 7, 11, 3, leatherHi);
      px(57 + ox, legLY + 11, 5, 5, pink);
      // Pierna delantera
      px(64 + ox, legRY - 4, 12, 16, fur.dark);
      px(63 + ox, legRY + 6, 16, 11, leather);
      px(65 + ox, legRY + 7, 12, 3, leatherHi);
      px(77 + ox, legRY + 11, 5, 5, pink);

      // 4. Torso + Pecho peludo + Armadura/Túnica por clase
      ell(60 + ox, 78 + oy, 22, 24, fur.dark);
      ell(60 + ox, 77 + oy, 20, 22, fur.hex);
      ell(65 + ox, 79 + oy, 12, 15, fur.rim);

      if (cls.id === 'tank') {
        // Peto de acero forjado + hombreras
        px(44 + ox, 60 + oy, 32, 24, steelDk);
        px(46 + ox, 62 + oy, 28, 19, steel);
        px(48 + ox, 63 + oy, 24, 5, steelHi);
        px(58 + ox, 64 + oy, 4, 14, cape.trim);
        ell(44 + ox, 63 + oy, 10, 8, steel);
        ell(44 + ox, 61 + oy, 7, 4, steelHi);
      } else if (cls.id === 'healer') {
        // Túnica esmeralda + estola dorada
        px(43 + ox, 61 + oy, 34, 34, '#215434');
        px(46 + ox, 62 + oy, 28, 31, '#317a4b');
        px(57 + ox, 62 + oy, 8, 32, '#d9ad48');
        px(59 + ox, 64 + oy, 4, 28, '#ffe285');
      } else if (cls.id === 'mage') {
        // Túnica arcana púrpura con runas
        px(43 + ox, 61 + oy, 34, 34, '#361c5c');
        px(46 + ox, 62 + oy, 28, 31, '#542d8f');
        px(57 + ox, 62 + oy, 8, 32, '#9e5cf5');
        px(59 + ox, 66 + oy, 4, 4, '#f0d6ff');
        px(59 + ox, 76 + oy, 4, 4, '#f0d6ff');
      } else {
        // Pícaro: peto de cuero + correa cruzada con remaches
        px(45 + ox, 62 + oy, 30, 26, '#2b1b18');
        line(46 + ox, 62 + oy, 74 + ox, 86 + oy, 6, leather);
        line(47 + ox, 62 + oy, 73 + ox, 85 + oy, 2, leatherHi);
        px(56 + ox, 70 + oy, 4, 4, cape.trim);
      }

      // Cinturón de cuero + hebilla dorada forjada + brillo de Armadura equipada!
      if (aCol) {
        // Hombreras y ribetes épicos/legendarios visibles al equipar armadura mejorada
        ell(42 + ox, 63 + oy, 11, 8, aCol);
        ell(77 + ox, 63 + oy, 9, 7, aCol);
        px(46 + ox, 62 + oy, 28, 3, aCol);
        px(58 + ox, 66 + oy, 4, 15, aCol);
      }
      if (hasRing) {
        // Runa/aura flotante por anillo o abalorio equipado
        const rCol = rarColors[eq.ringRarity] || '#ffe266';
        ell(22 + ox, 48 + oy, 5, 5, rCol);
        px(21 + ox, 46 + oy, 2, 2, '#ffffff');
      }
      px(42 + ox, 85 + oy, 36, 7, leather);
      px(44 + ox, 86 + oy, 32, 2, leatherHi);
      px(58 + ox, 84 + oy, 10, 9, aCol || cape.trim);
      px(61 + ox, 86 + oy, 4, 5, leather);

      // 5. Cabeza esculpida 128-bit (orejas, hocico ahusado, bigotes, ojos brillantes)
      // Oreja trasera
      ell(47 + ox, 36 + oy, 10, 12, fur.dark);
      ell(48 + ox, 36 + oy, 6, 8, pink);
      // Cráneo y mejilla
      ell(60 + ox, 47 + oy, 19, 16, fur.dark);
      ell(60 + ox, 46 + oy, 17, 14, fur.hex);
      ell(64 + ox, 51 + oy, 11, 8, fur.rim);
      // Hocico estilizado hacia la derecha
      ell(77 + ox, 49 + oy, 13, 8, fur.hex);
      ell(82 + ox, 50 + oy, 9, 5, fur.rim);
      // Nariz fina oscura-rosada + brillo
      ell(91 + ox, 49 + oy, 4, 3, pinkDk);
      px(91 + ox, 47 + oy, 2, 2, pinkHi);
      // Colmillos blancos sutiles
      px(82 + ox, 55 + oy, 3, 4, '#fff8e6');
      px(86 + ox, 55 + oy, 2, 3, '#e6dcc5');
      // Bigotes finos
      line(78 + ox, 51 + oy, 94 + ox, 47 + oy, 1, '#261a1e');
      line(78 + ox, 53 + oy, 96 + ox, 53 + oy, 1, '#261a1e');
      line(78 + ox, 55 + oy, 92 + ox, 59 + oy, 1, '#261a1e');
      // Oreja delantera
      ell(56 + ox, 35 + oy, 10, 12, fur.hex);
      ell(57 + ox, 36 + oy, 6, 8, pinkHi);
      // Ojo fiero brillante + ceja
      ell(70 + ox, 44 + oy, 4, 4, '#12080c');
      ell(71 + ox, 44 + oy, 3, 3, eye.hex);
      px(72 + ox, 42 + oy, 2, 2, '#ffffff');
      line(65 + ox, 38 + oy, 75 + ox, 41 + oy, 3, fur.dark);

      // 6. Sombreros 128-bit detallados
      if (hatId === 'capirote') {
        for (let i = 0; i < 28; i++) {
          const hw = Math.max(2, Math.round(18 - i * 0.6));
          px(60 + ox - hw, 34 + oy - i, hw * 2, 2, i % 4 === 0 ? cape.hex : cape.hex);
        }
        px(44 + ox, 32 + oy, 32, 5, cape.trim);
        px(59 + ox, 14 + oy, 4, 14, cape.trim);
        px(54 + ox, 19 + oy, 14, 4, cape.trim);
      } else if (hatId === 'pothelm') {
        px(43 + ox, 18 + oy, 34, 17, steelDk);
        px(45 + ox, 20 + oy, 30, 13, steel);
        px(47 + ox, 21 + oy, 26, 4, steelHi);
        px(41 + ox, 32 + oy, 38, 4, cape.trim);
        px(55 + ox, 12 + oy, 10, 6, cape.trim);
      } else if (hatId === 'chef') {
        ell(52 + ox, 18 + oy, 11, 9, '#f7f4ed');
        ell(68 + ox, 18 + oy, 11, 9, '#f7f4ed');
        ell(60 + ox, 14 + oy, 13, 10, '#ffffff');
        px(46 + ox, 24 + oy, 28, 11, '#e8e0d3');
        px(46 + ox, 32 + oy, 28, 3, '#cfc5b4');
      } else if (hatId === 'mitre') {
        for (let i = 0; i < 22; i++) {
          const hw = Math.round(16 - i * 0.35);
          px(60 + ox - hw, 33 + oy - i, hw * 2, 2, '#d4a644');
        }
        px(57 + ox, 13 + oy, 6, 20, cape.hex);
        ell(60 + ox, 23 + oy, 4, 4, eye.hex);
        px(59 + ox, 21 + oy, 2, 2, '#ffffff');
      } else {
        // wizard
        ell(60 + ox, 33 + oy, 24, 5, cape.hex);
        for (let i = 0; i < 24; i++) {
          const hw = Math.max(2, Math.round(16 - i * 0.62));
          const bend = Math.round(i * i * 0.025);
          px(60 + ox - hw - bend, 32 + oy - i, hw * 2, 2, cape.hex);
        }
        px(46 + ox, 29 + oy, 28, 4, '#9b5de5');
        px(58 + ox, 27 + oy, 4, 4, '#ffe275');
      }

      if (hCol) {
        // Gema / halo de rareza visible en el sombrero equipado
        ell(60 + ox, 16 + oy, 5, 5, hCol);
        px(59 + ox, 14 + oy, 2, 2, '#ffffff');
      }

      // 7. Armas de clase en alta definición 128-bit (con pose animada de ataque + rareza + encantamiento!)
      const isAtk = frame === 'attack';
      const swing = isAtk ? 14 : 0;
      const wpHi = wCol || steelHi;
      const wpMain = wCol || steel;
      if (cls.id === 'tank') {
        // Escudo tapa de olla forjado + cucharón/maza pesada
        const shX = isAtk ? 74 : 80;
        ell(shX + ox, 78 + oy, 13, 18, steelDk);
        ell(shX + ox, 78 + oy, 10, 15, aCol || steel);
        ell(shX + ox, 78 + oy, 5, 6, wCol || cape.trim);
        if (isAtk) {
          // Golpe horizontal pesado hacia adelante
          line(76 + ox, 66 + oy, 118 + ox, 70 + oy, 7, leather);
          ell(118 + ox, 70 + oy, 11, 11, wpMain);
          ell(116 + ox, 67 + oy, 6, 6, wpHi);
        } else {
          line(88 + ox, 82 + oy, 104 + ox, 42 + oy, 6, leather);
          ell(106 + ox, 38 + oy, 10, 10, wpMain);
          ell(104 + ox, 36 + oy, 5, 5, wpHi);
        }
      } else if (cls.id === 'melee') {
        if (isAtk) {
          // Estocada doble cruzada de cuchillos mantequilleros
          line(72 + ox, 84 + oy, 120 + ox, 44 + oy, 7, wpHi);
          line(72 + ox, 56 + oy, 120 + ox, 88 + oy, 6, wpMain);
          px(68 + ox, 78 + oy, 8, 6, wCol || cape.trim);
        } else {
          // Dagas dobles curvas brillantes
          line(78 + ox, 76 + oy, 110 + ox, 62 + oy, 7, wpHi);
          line(78 + ox, 78 + oy, 108 + ox, 66 + oy, 3, steelDk);
          px(72 + ox, 74 + oy, 8, 6, wCol || cape.trim);
          line(42 + ox, 80 + oy, 22 + ox, 72 + oy, 5, wpMain);
        }
      } else if (cls.id === 'healer') {
        if (isAtk) {
          // Bastón incensario alzado al frente liberando onda bendita
          line(78 + ox, 98 + oy, 112 + ox, 32 + oy, 6, leather);
          ell(113 + ox, 28 + oy, 15, 15, wCol || '#4cf576');
          ell(113 + ox, 28 + oy, 9, 9, '#d0ffd9');
          px(111 + ox, 25 + oy, 4, 4, '#ffffff');
        } else {
          // Bastón incensario esmeralda brillante + jarra
          line(84 + ox, 106 + oy, 94 + ox, 28 + oy, 6, leather);
          ell(95 + ox, 24 + oy, 12, 12, wCol || '#2db84e');
          ell(95 + ox, 23 + oy, 7, 7, '#a8ffb8');
          px(93 + ox, 20 + oy, 4, 4, '#ffffff');
          px(34 + ox, 74 + oy, 12, 14, '#8c5a32');
          px(35 + ox, 72 + oy, 10, 4, '#fff4dc');
        }
      } else {
        if (isAtk) {
          // Varita arcana proyectada al frente + grimorio abierto brillante
          line(78 + ox, 74 + oy, 116 + ox, 54 + oy, 5, '#5e2e91');
          ell(117 + ox, 52 + oy, 12, 12, wCol || '#c77dff');
          ell(117 + ox, 52 + oy, 7, 7, '#ffffff');
          px(24 + ox, 62 + oy, 18, 16, wCol || '#7b3ec9');
          px(26 + ox, 64 + oy, 14, 12, '#fff7e6');
        } else {
          // Varita arcana con cristal + grimorio abierto flotante
          line(84 + ox, 92 + oy, 100 + ox, 42 + oy, 5, '#4c2675');
          ell(101 + ox, 36 + oy, 10, 10, wCol || '#a855f7');
          ell(101 + ox, 35 + oy, 5, 5, '#f2d9ff');
          px(100 + ox, 33 + oy, 3, 3, '#ffffff');
          px(28 + ox, 70 + oy, 16, 14, wCol || '#592c8a');
          px(30 + ox, 72 + oy, 12, 10, '#f7f0df');
        }
      }
      // Chispas de encantamiento alrededor del arma
      if (eCol) {
        const sparkOff = frame === 'walk1' ? -3 : (frame === 'walk2' ? 3 : 0);
        ell(104 + ox + swing * 0.5, 30 + oy + sparkOff, 4, 4, eCol);
        ell(112 + ox + swing * 0.5, 48 + oy - sparkOff, 3, 3, eCol);
        px(100 + ox + swing * 0.5, 22 + oy, 3, 3, '#ffffff');
      }

      // 8. Estela pixel-art de ataque integrada al sprite
      if (isAtk) {
        const arcCol = eCol || wCol || (cls.id === 'healer' ? '#70ff88' : (cls.id === 'mage' ? '#d485ff' : (cls.id === 'tank' ? '#70c4ff' : '#ffe07a')));
        line(102, 24, 124, 58, 9, arcCol);
        line(124, 58, 100, 96, 9, arcCol);
        line(108, 36, 120, 58, 4, '#ffffff');
        line(120, 58, 106, 84, 4, '#ffffff');
      }
    }, { outline: true });
  };

  out.idle = drawRatFrame('idle');
  out.walk1 = drawRatFrame('walk1');
  out.walk2 = drawRatFrame('walk2');
  out.attack = drawRatFrame('attack');
  out.downed = drawRatFrame('downed');
  return out;
}

// ============================================================================
// 3. FAKE JIMMY · RAID BOSS 128x128 HI-BIT (3 FASES: ESCOBA / CACIQUE / AXE)
// ============================================================================
export function getFakeJimmyTextures() {
  const phases = {};
  for (const phase of [1, 2, 3]) {
    phases[phase] = {};
    for (const frame of ['idle', 'walk', 'windup', 'attack']) {
      phases[phase][frame] = makePixelTexture(`jimmy128_p${phase}_${frame}`, 128, 128, (ctx, { px, ell, line }) => {
        const skin = '#e6b292';
        const skinHi = '#f5cbb0';
        const skinSh = '#bd8362';
        const hair = '#1a1417';
        const hairHi = '#34292e';
        const shirt = '#1e1c25';
        const shirtHi = '#322f3d';
        const cargo = '#333947';
        const cargoHi = '#495266';
        const boot = '#18161d';
        const silver = '#d4e2f2';
        const silverHi = '#ffffff';

        const bob = frame === 'walk' ? -3 : 0;
        const atk = frame === 'attack' ? 7 : 0;

        // 1. Piernas cargo detalladas + bolsillos laterales + botas de combate
        const lY = frame === 'walk' ? 88 : 92;
        const rY = frame === 'walk' ? 94 : 92;
        // Pierna izq
        px(36, lY, 20, 22, cargo);
        px(38, lY + 2, 10, 18, cargoHi);
        px(33, lY + 6, 6, 10, '#262b36');
        px(34, lY + 8, 3, 2, silver);
        px(35, lY + 20, 22, 12, boot);
        px(35, lY + 29, 23, 3, '#383847');
        // Pierna der
        px(66, rY, 20, 22, cargo);
        px(68, rY + 2, 10, 18, cargoHi);
        px(83, rY + 6, 6, 10, '#262b36');
        px(85, rY + 8, 3, 2, silver);
        px(65, rY + 20, 22, 12, boot);
        px(65, rY + 29, 23, 3, '#383847');

        // 2. Torso corpulento con camiseta negra metalera "SOILED"
        ell(61, 69 + bob, 29, 26, shirt);
        px(34, 48 + bob, 54, 45, shirt);
        px(38, 50 + bob, 46, 6, shirtHi);
        // Logo metalero "SOILED" plateado con estilo gótico pixelado
        px(41, 60 + bob, 40, 3, '#8f99ad');
        px(43, 63 + bob, 36, 4, silver);
        px(46, 67 + bob, 30, 4, '#a2acc2');
        px(49, 71 + bob, 24, 3, '#757f94');
        // Picos decorativos del logo
        px(41, 65 + bob, 3, 6, silver);
        px(78, 65 + bob, 3, 6, silver);
        px(59, 74 + bob, 4, 5, silver);

        // 3. Collar de cadena con púas plateadas
        ell(61, 49 + bob, 18, 5, silver);
        for (let i = 0; i < 7; i++) {
          const sx = 45 + i * 5;
          px(sx, 51 + bob, 2, 5, silverHi);
        }

        // 4. Mullet colocho denso + púas plateadas
        ell(61, 28 + bob, 23, 18, hair);
        px(38, 28 + bob, 46, 22, hair);
        // Rizos con brillo
        for (const [cx, cy] of [[42, 22], [50, 16], [61, 14], [72, 16], [80, 22], [40, 36], [82, 36]]) {
          ell(cx, cy + bob, 6, 5, hair);
          px(cx - 2, cy - 2 + bob, 3, 2, hairHi);
        }
        // Púas plateadas en la corona del pelo
        for (const sx of [46, 56, 66, 76]) {
          line(sx, 14 + bob, sx, 6 + bob, 3, silver);
          px(sx - 1, 6 + bob, 2, 3, silverHi);
        }

        // 5. Cabeza y rostro furioso (ojos fuego + cejas gruesas + aretes)
        ell(61, 31 + bob, 16, 15, skin);
        ell(61, 38 + bob, 14, 7, skinSh);
        ell(58, 28 + bob, 6, 4, skinHi);
        // Orejas + aretes plateados
        px(44, 30 + bob, 4, 6, skinSh);
        px(43, 35 + bob, 3, 3, silver);
        px(74, 30 + bob, 4, 6, skinSh);
        px(76, 35 + bob, 3, 3, silver);
        // Cejas furiosas + ojos encendidos
        line(49, 25 + bob, 58, 28 + bob, 3, hair);
        line(73, 25 + bob, 64, 28 + bob, 3, hair);
        px(51, 29 + bob, 6, 4, '#fff4ea');
        px(53, 29 + bob, 3, 3, '#ff7718');
        px(65, 29 + bob, 6, 4, '#fff4ea');
        px(66, 29 + bob, 3, 3, '#ff7718');
        // Boca enojada
        px(55, 39 + bob, 12, 3, '#633329');

        // 6. Brazos musculosos + muñequeras de cuero con púas
        // Brazo izquierdo
        px(20, 52 + bob, 15, 30, skin);
        px(22, 54 + bob, 5, 24, skinHi);
        px(19, 71 + bob, 17, 7, '#2d1c16');
        for (let i = 0; i < 4; i++) px(20 + i * 4, 73 + bob, 2, 3, silverHi);
        // Brazo derecho
        px(87, 50 + bob, 15, 30, skin);
        px(89, 52 + bob, 5, 24, skinHi);
        px(86, 69 + bob, 17, 7, '#2d1c16');
        for (let i = 0; i < 4; i++) px(87 + i * 4, 71 + bob, 2, 3, silverHi);

        // 7. Arma de fase 1 / 2 / 3 en 128-bit con poses reales de carga (windup) y golpe (attack)!
        if (phase === 1) {
          // FASE I: PALO DE ESCOBA GIGANTE
          if (frame === 'windup') {
            // Escoba alzada por encima de la cabeza lista para el garrotazo!
            line(28, 42 + bob, 106, 16 + bob, 7, '#8f582c');
            line(28, 40 + bob, 106, 14 + bob, 3, '#c98a52');
            px(96, 8 + bob, 26, 9, '#5c3418');
            px(92, 1 + bob, 32, 10, '#f5c84c');
            for (let i = 0; i < 6; i++) px(94 + i * 5, 1 + bob, 2, 10, '#fff3b0');
            // Brillo de carga en la punta
            ell(108, 7 + bob, 7, 4, '#ffe680');
          } else if (frame === 'attack') {
            // Barrido horizontal brutal de escoba con estela dorada!
            line(34, 72 + bob, 114, 56 + bob, 7, '#8f582c');
            line(34, 70 + bob, 114, 54 + bob, 3, '#c98a52');
            px(104, 44 + bob, 10, 26, '#5c3418');
            px(112, 38 + bob, 13, 38, '#f0bf42');
            for (let i = 0; i < 6; i++) px(114, 40 + bob + i * 6, 11, 2, '#fff4b8');
            // Estela de barrido pixel-art
            line(88, 22 + bob, 124, 56 + bob, 9, '#ffae2b');
            line(124, 56 + bob, 84, 92 + bob, 9, '#ffae2b');
            line(96, 30 + bob, 120, 56 + bob, 4, '#fff7c2');
            line(120, 56 + bob, 92, 84 + bob, 4, '#fff7c2');
          } else {
            line(98, 94 + bob, 108, 14 + bob, 6, '#8f582c');
            line(97, 94 + bob, 107, 14 + bob, 2, '#ba7c47');
            px(96, 12 + bob, 24, 7, '#5c3418');
            px(93, 3 + bob, 30, 10, '#d9b252');
            for (let i = 0; i < 6; i++) px(95 + i * 5, 3 + bob, 2, 10, '#f5d47a');
          }
        } else if (phase === 2) {
          // FASE II: LITRO DE CACIQUE VERDE BRILLANTE
          if (frame === 'windup') {
            // Botella alzada brillando
            px(92, 22 + bob, 18, 32, '#2b9c4d');
            px(95, 24 + bob, 6, 28, '#75ff9c');
            px(97, 10 + bob, 8, 12, '#b8ffd0');
            ell(101, 10 + bob, 8, 6, '#96ff57');
          } else if (frame === 'attack') {
            // Botella inclinada lanzando chorro de Cacique tóxico!
            line(88, 56 + bob, 118, 44 + bob, 14, '#2b9c4d');
            line(92, 54 + bob, 118, 43 + bob, 6, '#75ff9c');
            ell(120, 42 + bob, 8, 12, '#6eff78');
            line(108, 28 + bob, 125, 52 + bob, 7, '#7dff59');
            line(125, 52 + bob, 104, 78 + bob, 6, '#4ae064');
          } else {
            px(96, 42 + bob, 18, 32, '#2b9c4d');
            px(99, 44 + bob, 6, 28, '#5ef087');
            px(101, 30 + bob, 8, 12, '#9ff7b8');
            px(99, 52 + bob, 12, 12, '#f5eedc');
            px(101, 56 + bob, 8, 3, '#c42b2b');
          }
        } else {
          // FASE III: AXE + ENCENDEDOR + LLAMARADA INFERNAL
          px(94 + atk, 56 + bob, 14, 22, '#191a22');
          px(94 + atk, 63 + bob, 14, 5, '#f5a623');
          px(99 + atk, 52 + bob, 5, 4, '#595f70');
          // Jet de fuego multi-capa
          ell(115 + atk, 55 + bob, 12, 15, '#ff3d00');
          ell(114 + atk, 55 + bob, 8, 10, '#ff8c1a');
          ell(112 + atk, 55 + bob, 5, 6, '#ffe866');
          if (frame === 'attack' || frame === 'windup') {
            ell(118, 48 + bob, 12, 26, '#ff4800');
            ell(118, 48 + bob, 7, 18, '#ffae2b');
            ell(118, 48 + bob, 4, 12, '#fff7b0');
          }
        }
      }, { outline: true });
    }
  }
  return phases;
}

// ============================================================================
// 4. ENEMIGOS 96x96 HI-BIT ANIMADOS
// ============================================================================
export function getEnemyTextures(enemyType) {
  const frames = {};
  for (const frame of ['idle', 'walk', 'attack']) {
    const key = `en96_${enemyType}_${frame}`;
    if (enemyType === 'roach' || enemyType === 'king_roach') {
      const isKing = enemyType === 'king_roach';
      frames[frame] = makePixelTexture(key, 96, 72, (ctx, { px, ell, line }) => {
        const body = isKing ? '#8f4f18' : '#5e2e16';
        const hi = isKing ? '#d98f38' : '#8f4c28';
        const dk = '#2e1409';
        const legOff = frame === 'walk' ? 4 : 0;
        const atk = frame === 'attack' ? 6 : 0;

        // 6 patas articuladas
        for (let i = 0; i < 3; i++) {
          const lx = 24 + i * 16 + (i % 2 === 0 ? legOff : -legOff);
          line(lx, 48, lx - 5, 65, 4, dk);
          line(lx + 4, 48, lx + 8, 63, 3, '#451e0e');
        }
        // Caparazón brillante segmentado
        ell(42 + atk, 41, 28, 16, dk);
        ell(42 + atk, 39, 26, 14, body);
        ell(40 + atk, 34, 18, 6, hi);
        // Cabeza + ojos rojos/dorados + antenas largas
        ell(71 + atk, 44, 10, 9, dk);
        ell(75 + atk, 42, 4, 4, isKing ? '#ffd447' : '#ff3838');
        px(76 + atk, 40, 2, 2, '#ffffff');
        line(77 + atk, 38, 88 + atk, 22, 2, dk);
        line(74 + atk, 36, 84 + atk, 18, 2, dk);
        // Corona real para Rey Cucaracha
        if (isKing) {
          px(34 + atk, 14, 28, 12, '#d49a24');
          px(34 + atk, 8, 6, 8, '#ffe066');
          px(45 + atk, 6, 6, 10, '#ffe066');
          px(56 + atk, 8, 6, 8, '#ffe066');
          ell(48 + atk, 20, 4, 4, '#ff2e4c');
        }
      }, { outline: true });
    } else if (enemyType === 'ant') {
      frames[frame] = makePixelTexture(key, 84, 64, (ctx, { px, ell, line }) => {
        const red = '#a81e1e';
        const hi = '#de4545';
        const dk = '#4d0b0b';
        const legOff = frame === 'walk' ? 4 : 0;
        const atk = frame === 'attack' ? 6 : 0;
        for (let i = 0; i < 3; i++) {
          const lx = 22 + i * 15 + (i % 2 === 0 ? legOff : -legOff);
          line(lx, 42, lx - 4, 57, 3, dk);
        }
        ell(22 + atk, 34, 14, 11, red);
        ell(20 + atk, 30, 8, 5, hi);
        ell(41 + atk, 37, 9, 8, dk);
        ell(58 + atk, 33, 12, 10, red);
        ell(63 + atk, 31, 3, 3, '#ffaa22');
        line(68 + atk, 38, 76 + atk, 43, 3, dk);
        line(68 + atk, 34, 77 + atk, 35, 3, dk);
      }, { outline: true });
    } else if (enemyType === 'moth') {
      frames[frame] = makePixelTexture(key, 96, 84, (ctx, { px, ell }) => {
        const flap = frame === 'walk' ? -8 : (frame === 'attack' ? 6 : 0);
        // Alas detalladas con manchas ocelares
        ell(24, 38 + flap, 20, 16, '#ded0b8');
        ell(22, 36 + flap, 9, 7, '#a87446');
        ell(22, 36 + flap, 4, 4, '#3a261c');
        ell(72, 38 + flap, 20, 16, '#ded0b8');
        ell(74, 36 + flap, 9, 7, '#a87446');
        ell(74, 36 + flap, 4, 4, '#3a261c');
        // Cuerpo peludo + ojos brillantes
        ell(48, 42, 10, 22, '#6b5746');
        ell(48, 36, 7, 10, '#8f7762');
        ell(44, 26, 3, 4, '#ffd44d');
        ell(52, 26, 3, 4, '#ffd44d');
      }, { outline: true });
    } else if (enemyType === 'rag') {
      frames[frame] = makePixelTexture(key, 96, 104, (ctx, { px, ell }) => {
        const sw = frame === 'walk' ? 3 : 0;
        ell(48 + sw, 42, 26, 28, '#366945');
        px(24 + sw, 40, 48, 38, '#3f7850');
        px(30 + sw, 44, 36, 26, '#5aa36d');
        // Jirones rasgados flotando
        px(24 + sw, 76, 11, 14, '#366945');
        px(42 + sw, 74, 12, 18, '#366945');
        px(61 + sw, 76, 11, 13, '#366945');
        // Ojos tóxicos brillantes
        ell(38 + sw, 42, 6, 5, '#c8ff59');
        ell(58 + sw, 42, 6, 5, '#c8ff59');
        px(37 + sw, 40, 2, 2, '#ffffff');
        px(57 + sw, 40, 2, 2, '#ffffff');
        // Halo tóxico inferior
        ell(48, 95, 28, 4, '#7bf542');
      }, { outline: true });
    } else if (enemyType === 'blender') {
      frames[frame] = makePixelTexture(key, 104, 120, (ctx, { px, ell }) => {
        const sh = frame === 'attack' ? 4 : (frame === 'walk' ? 2 : 0);
        // Base roja metálica
        px(22 + sh, 74, 60, 38, '#bf2c2c');
        px(26 + sh, 78, 52, 8, '#e64949');
        ell(52 + sh, 96, 9, 9, '#d9e3f0');
        // Ojos furiosos
        px(30 + sh, 82, 12, 6, '#ffbe2e');
        px(62 + sh, 82, 12, 6, '#ffbe2e');
        // Vaso translúcido + vórtice naranja
        px(26 + sh, 24, 52, 50, 'rgba(155,235,230,0.65)');
        px(30 + sh, 28, 8, 42, 'rgba(255,255,255,0.4)');
        ell(52 + sh, 48, 17, 18, '#ff682b');
        ell(52 + sh, 48, 10, 11, '#ffd454');
        // Cuchillas arcanas giratorias
        const bx = frame === 'walk' ? 12 : 4;
        px(bx + sh, 54, 104 - bx * 2, 7, '#6ef2ff');
        px(bx + sh + 6, 56, 92 - bx * 2, 3, '#ffffff');
        // Tapa negra
        px(20 + sh, 12, 64, 12, '#262833');
        px(24 + sh, 14, 56, 4, '#464a5e');
      }, { outline: true });
    } else {
      const isKami = enemyType === 'summon_kamikaze';
      frames[frame] = makePixelTexture(key, 64, 52, (ctx, { ell }) => {
        const col = isKami ? '#ff7b29' : '#b870ff';
        const hi = isKami ? '#ffe26a' : '#f0dcff';
        const b = frame === 'walk' ? -3 : 0;
        ell(32, 30 + b, 18, 11, col);
        ell(46, 28 + b, 8, 6, hi);
        ell(12, 32 + b, 7, 3, hi);
      }, { outline: true });
    }
  }
  return frames;
}

// ============================================================================
// 5. PROPS, ESTACIONES, BOLLO DE PAN Y LOOT EN 64x64 HI-BIT
// ============================================================================
export function getPropTexture(kind) {
  return makePixelTexture(`prop64_${kind}`, 64, 64, (ctx, { px, ell }) => {
    if (kind === 'torch_1' || kind === 'torch_2') {
      const f = kind === 'torch_1' ? 0 : 3;
      px(27, 28, 10, 32, '#734828');
      px(29, 30, 4, 28, '#966138');
      px(22, 24, 20, 7, '#595f6e');
      ell(32, 16 + f, 12, 12 - f * 0.5, '#ff621a');
      ell(32, 15 + f, 8, 9 - f * 0.4, '#ffbe33');
      ell(32, 18 + f, 4, 5, '#fff6bd');
    } else if (kind === 'campfire_1' || kind === 'campfire_2') {
      const f = kind === 'campfire_1' ? 0 : 4;
      px(10, 46, 44, 11, '#6e4222');
      px(14, 48, 36, 4, '#8f5932');
      ell(32, 32 + f, 18, 18 - f * 0.5, '#ff5e1a');
      ell(32, 30 + f, 11, 14 - f * 0.4, '#ffc233');
      ell(32, 36 + f, 6, 8, '#fff7c2');
    } else if (kind === 'chest_closed' || kind === 'chest_gold' || kind === 'chest_open') {
      const gold = kind === 'chest_gold';
      px(8, 20, 48, 36, gold ? '#d49a2a' : '#7a4824');
      px(10, 22, 44, 10, gold ? '#f5c756' : '#965c32');
      px(8, 32, 48, 5, gold ? '#ffe985' : '#d9a438');
      px(27, 29, 10, 12, gold ? '#fff2a8' : '#f2c14e');
      if (kind === 'chest_open') {
        px(10, 22, 44, 12, '#1c1012');
        px(16, 26, 32, 6, '#ffe26a');
      }
    } else if (kind === 'anvil') {
      px(8, 22, 48, 12, '#8b99b0');
      px(10, 24, 44, 4, '#b8c7de');
      px(20, 34, 24, 12, '#586275');
      px(12, 46, 40, 10, '#454d5c');
      px(25, 25, 14, 4, '#c78cff');
    } else if (kind === 'bollo_pan') {
      ell(32, 36, 24, 15, '#d98f32');
      ell(32, 32, 20, 10, '#f7cf79');
      px(18, 24, 4, 9, '#fff2c2');
      px(30, 23, 4, 10, '#fff2c2');
      px(42, 24, 4, 9, '#fff2c2');
      px(30, 6, 4, 11, '#ffe885');
      px(12, 10, 4, 4, '#ffe885');
      px(48, 10, 4, 4, '#ffe885');
    } else if (kind === 'barrel') {
      ell(32, 34, 20, 24, '#7d4d2a');
      px(14, 14, 36, 40, '#7d4d2a');
      px(20, 14, 8, 40, '#996238');
      px(12, 20, 40, 6, '#4c5261');
      px(12, 42, 40, 6, '#4c5261');
    } else if (kind === 'crate' || kind === 'crate_buns') {
      px(10, 14, 44, 42, '#8f5e34');
      px(15, 19, 34, 32, '#6e4523');
      px(15, 32, 34, 4, '#a67140');
      if (kind === 'crate_buns') {
        ell(22, 13, 9, 6, '#e8ae54');
        ell(40, 13, 10, 6, '#f5c770');
      }
    } else if (kind === 'banner_red' || kind === 'banner_green' || kind === 'banner_blue') {
      const col = kind === 'banner_red' ? '#9e1c24' : (kind === 'banner_green' ? '#247542' : '#254f94');
      px(12, 5, 40, 6, '#d4a644');
      px(16, 11, 32, 46, col);
      px(28, 20, 8, 20, '#f2c86b');
      px(22, 26, 20, 8, '#f2c86b');
    } else if (kind === 'pot') {
      ell(32, 38, 22, 18, '#3b3e4a');
      ell(32, 26, 18, 6, '#59cc62');
      ell(28, 25, 4, 3, '#a6ffad');
      px(6, 28, 6, 8, '#70778a');
      px(52, 28, 6, 8, '#70778a');
    } else if (kind === 'candle') {
      px(20, 32, 7, 24, '#f0e6d2');
      px(29, 26, 7, 30, '#f7f0e1');
      px(38, 36, 7, 20, '#e6dac5');
      ell(23, 28, 3, 4, '#ffbd38');
      ell(32, 21, 3, 5, '#ffe16b');
      ell(41, 32, 3, 4, '#ffbd38');
    } else if (kind === 'lantern') {
      px(28, 30, 8, 28, '#3a3d47');
      px(21, 14, 22, 18, '#494e5c');
      px(25, 18, 14, 10, '#ffcf54');
      px(28, 20, 8, 6, '#fff5bd');
    } else {
      px(6, 22, 52, 12, '#8c5832');
      px(12, 34, 8, 20, '#5e381e');
      px(44, 34, 8, 20, '#5e381e');
      px(20, 15, 24, 7, '#d9e3f0');
    }
  }, { outline: true });
}

export function getLootTexture(slot, rarityHex = '#ffd24c') {
  return makePixelTexture(`loot32_${slot}_${rarityHex}`, 32, 32, (ctx, { px, ell, line }) => {
    px(3, 3, 26, 26, rarityHex);
    px(5, 5, 22, 22, '#1a1116');
    if (slot === 'flask') {
      px(12, 7, 8, 5, '#d9d2c5');
      ell(16, 19, 7, 7, '#3de05e');
      px(13, 16, 3, 5, '#b8ffc4');
    } else if (slot === 'weapon') {
      line(10, 23, 23, 9, 4, '#e6f0ff');
      px(8, 21, 6, 5, '#d4a644');
    } else if (slot === 'hat') {
      px(8, 19, 16, 5, '#d4a644');
      ell(16, 14, 7, 6, rarityHex);
    } else if (slot === 'armor') {
      px(9, 9, 14, 14, '#8d9bb0');
      px(13, 12, 6, 8, rarityHex);
    } else {
      ell(16, 16, 7, 7, rarityHex);
      ell(16, 16, 4, 4, '#1a1116');
      px(14, 7, 4, 4, '#ffffff');
    }
  }, { outline: true });
}

// ============================================================================
// 6. SPRITES DE VFX PIXEL-ART (ESTELAS DE CORTE, EXPLOSIONES, RAYOS, CURAS)
// ============================================================================
export function getVfxTexture(kind, hex = '#ffaa33') {
  const isWide = kind === 'broom_sweep';
  const w = isWide ? 128 : (kind === 'broom_slam' || kind === 'rat_slash' || kind === 'cross_slash' || kind === 'magic_burst' ? 96 : 64);
  const h = kind === 'heal_pillar' ? 96 : (isWide ? 64 : w);

  return makePixelTexture(`vfx_${kind}_${hex}`, w, h, (ctx, { px, ell, line }) => {
    if (kind === 'broom_sweep') {
      // Gran estela de escobazo pixel-art (arco dorado con cerdas + polvo)
      line(10, 48, 36, 18, 12, hex);
      line(36, 18, 86, 14, 14, hex);
      line(86, 14, 118, 40, 12, hex);
      line(18, 46, 42, 22, 6, '#ffe985');
      line(42, 22, 84, 20, 7, '#ffffff');
      line(84, 20, 110, 40, 5, '#ffe985');
      // Cerdas y chispas de polvo
      for (const [dx, dy] of [[24, 34], [52, 28], [76, 26], [98, 34], [64, 38], [40, 44]]) {
        px(dx, dy, 6, 4, '#fff2b0');
        px(dx + 4, dy + 6, 4, 4, hex);
      }
    } else if (kind === 'broom_slam') {
      // Impacto sísmico pixel-art con grietas radiales + anillo brillante
      ell(48, 48, 42, 42, hex);
      ctx.globalCompositeOperation = 'destination-out';
      ell(48, 48, 31, 31, '#000000');
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        line(48 + Math.cos(a) * 10, 48 + Math.sin(a) * 10, 48 + Math.cos(a) * 44, 48 + Math.sin(a) * 44, 5, hex);
        line(48 + Math.cos(a) * 12, 48 + Math.sin(a) * 12, 48 + Math.cos(a) * 34, 48 + Math.sin(a) * 34, 2, '#fff4bd');
      }
      ell(48, 48, 12, 12, '#ffffff');
    } else if (kind === 'rat_slash') {
      // Arco de corte direccional nítido para ataques de ratas
      line(14, 72, 34, 24, 10, hex);
      line(34, 24, 72, 18, 11, hex);
      line(72, 18, 84, 56, 9, hex);
      line(22, 64, 38, 28, 4, '#ffffff');
      line(38, 28, 70, 23, 5, '#ffffff');
      line(70, 23, 78, 50, 3, '#fff6cc');
    } else if (kind === 'cross_slash') {
      // Doble corte en X del Pícaro (críticos / remate)
      line(14, 14, 82, 82, 10, hex);
      line(82, 14, 14, 82, 10, hex);
      line(20, 20, 76, 76, 4, '#ffffff');
      line(76, 20, 20, 76, 4, '#ffffff');
      ell(48, 48, 10, 10, '#ffffff');
    } else if (kind === 'magic_burst') {
      // Estrella rúnica arcana / fuego para Mago y Healer
      ell(48, 48, 34, 34, hex);
      ctx.globalCompositeOperation = 'destination-out';
      ell(48, 48, 26, 26, '#000000');
      ctx.globalCompositeOperation = 'source-over';
      px(44, 8, 8, 80, hex);
      px(8, 44, 80, 8, hex);
      line(20, 20, 76, 76, 5, hex);
      line(76, 20, 20, 76, 5, hex);
      ell(48, 48, 14, 14, '#fff7cc');
      ell(48, 48, 7, 7, '#ffffff');
    } else if (kind === 'heal_pillar') {
      // Columna de luz curativa con cruces pixel-art ascendentes
      px(22, 8, 20, 84, hex);
      px(28, 4, 8, 88, '#e8ffe8');
      for (const [cx, cy] of [[14, 26], [46, 42], [18, 66], [48, 72]]) {
        px(cx - 2, cy - 6, 4, 12, '#ffffff');
        px(cx - 6, cy - 2, 12, 4, '#ffffff');
      }
    } else if (kind === 'slash') {
      // Media luna de corte pixel-art
      line(12, 10, 48, 22, 9, hex);
      line(48, 22, 54, 44, 9, hex);
      line(54, 44, 24, 56, 8, hex);
      line(18, 14, 45, 25, 4, '#ffffff');
      line(45, 25, 49, 42, 4, '#ffffff');
    } else if (kind === 'ring') {
      // Onda expansiva pixel-art
      ell(32, 32, 28, 28, hex);
      ctx.globalCompositeOperation = 'destination-out';
      ell(32, 32, 21, 21, '#000000');
      ctx.globalCompositeOperation = 'source-over';
      px(30, 4, 4, 4, '#ffffff');
      px(30, 56, 4, 4, '#ffffff');
      px(4, 30, 4, 4, '#ffffff');
      px(56, 30, 4, 4, '#ffffff');
    } else if (kind === 'spark') {
      // Estrella / destello de impacto crítico
      px(28, 4, 8, 56, hex);
      px(4, 28, 56, 8, hex);
      line(14, 14, 50, 50, 5, hex);
      line(50, 14, 14, 50, 5, hex);
      ell(32, 32, 10, 10, '#ffffff');
    } else {
      // Proyectil de bola de fuego / magia pixel-art
      ell(32, 32, 20, 20, hex);
      ell(32, 32, 12, 12, '#fff0a8');
      ell(30, 28, 6, 6, '#ffffff');
    }
  });
}
