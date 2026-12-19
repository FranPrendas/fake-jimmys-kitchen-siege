// ============================================================================
// MINIMAPA TÁCTICO CIRCULAR (ESTILO DIABLO / WOW · BRÚJULA DE LA COCINA)
// ============================================================================

import {
  BOLLO_ALTAR_POS,
  DUNGEON_GATES,
  INTERACTABLES,
  SOLID_PROP_PLACEMENTS,
  WORLD_BOUNDS,
  WORLD_OBSTACLES
} from '../data/dungeon.js';
import { RARITIES } from '../data/items.js';

export class MinimapRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  render(snapshot, localPlayerId) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const r = cx - 3;

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    // Fondo de pergamino oscuro / piedra de radar
    const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    bg.addColorStop(0, '#21181d');
    bg.addColorStop(1, '#0d080b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const me = (snapshot?.players || []).find((p) => p.id === localPlayerId) || snapshot?.players?.[0];
    const camX = me ? me.x : -82;
    const camZ = me ? me.z : 0;
    const scale = 1.65; // pixeles por metro de dungeon (vista amplia de las 5 salas)

    const toMini = (wx, wz) => ({
      x: cx + (wx - camX) * scale,
      y: cy + (wz - camZ) * scale
    });

    // Suelo de la cocina (límites)
    const tl = toMini(WORLD_BOUNDS.minX, WORLD_BOUNDS.minZ);
    const br = toMini(WORLD_BOUNDS.maxX, WORLD_BOUNDS.maxZ);
    ctx.fillStyle = 'rgba(65, 48, 44, 0.45)';
    ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
    ctx.strokeStyle = 'rgba(201, 151, 56, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);

    // Obstáculos y props sólidos
    ctx.fillStyle = '#3b2c2d';
    for (const ob of WORLD_OBSTACLES) {
      const p = toMini(ob.x - ob.hw, ob.z - ob.hd);
      ctx.fillRect(p.x, p.y, ob.hw * 2 * scale, ob.hd * 2 * scale);
    }
    ctx.fillStyle = '#523b32';
    for (const pr of SOLID_PROP_PLACEMENTS) {
      if (!pr.hw || !pr.hd) continue;
      const p = toMini(pr.x - pr.hw, pr.z - pr.hd);
      ctx.fillRect(p.x, p.y, Math.max(2, pr.hw * 2 * scale), Math.max(2, pr.hd * 2 * scale));
    }

    // Compuertas cerradas (rojo) vs abiertas (tenue)
    for (const gate of DUNGEON_GATES) {
      const open = snapshot?.openGates?.includes(gate.id);
      if (open) continue;
      const p = toMini(gate.x - gate.hw, gate.z - gate.hd);
      ctx.fillStyle = 'rgba(255, 78, 56, 0.78)';
      ctx.fillRect(p.x, p.y, Math.max(3, gate.hw * 2 * scale), gate.hd * 2 * scale);
    }

    // Estaciones & Cofres
    for (const it of INTERACTABLES) {
      if (it.kind === 'chest' && snapshot?.openedChests?.includes(it.id)) continue;
      const p = toMini(it.x, it.z);
      ctx.fillStyle = it.kind === 'campfire' ? '#5fe372' : (it.kind === 'chest' ? '#ffd15c' : '#a985ff');
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bollo de Pan Sagrado (estrella dorada)
    const bp = toMini(BOLLO_ALTAR_POS.x, BOLLO_ALTAR_POS.z);
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff5cc';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Loot Drops
    for (const drop of snapshot?.lootDrops || []) {
      const p = toMini(drop.x, drop.z);
      ctx.fillStyle = RARITIES[drop.rarity]?.color || '#62e870';
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }

    // Enemigos y Fake Jimmy
    for (const e of snapshot?.enemies || []) {
      const p = toMini(e.x, e.z);
      if (e.isBoss) {
        ctx.fillStyle = '#ff3838';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        ctx.fillStyle = e.elite ? '#ff9b3d' : '#e04848';
        ctx.beginPath();
        ctx.arc(p.x, p.y, e.elite ? 3.4 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Aliados y Jugador Local
    for (const pl of snapshot?.players || []) {
      const p = toMini(pl.x, pl.z);
      const isSelf = pl.id === localPlayerId;
      ctx.fillStyle = pl.downed ? '#ff4a5a' : (isSelf ? '#ffe37a' : '#66c4ff');
      ctx.beginPath();
      ctx.arc(p.x, p.y, isSelf ? 4.2 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (isSelf) {
        ctx.strokeStyle = '#1b1106';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    }

    // Retícula sutil de brújula
    ctx.strokeStyle = 'rgba(220, 178, 92, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, 0); ctx.lineTo(cx, h);
    ctx.moveTo(0, cy); ctx.lineTo(w, cy);
    ctx.stroke();

    ctx.restore();
  }
}
