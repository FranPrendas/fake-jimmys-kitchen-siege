// ============================================================================
// HUD DE ARMA EN PRIMERA PERSONA (ESTILO DOOM / HERETIC / HEXEN PIXEL ART)
// Dibuja el arma equipada de tu clase (con rareza y encantamiento) o la Escoba
// / Cacique / AXE cuando controlas a Fake Jimmy, con balanceo y golpe animado!
// ============================================================================

const RARITY_HEX = {
  common: null,
  uncommon: '#4ce870',
  rare: '#4da8ff',
  epic: '#c66bff',
  legendary: '#ffae2b'
};

const ENCHANT_HEX = {
  oven_fire: '#ff6622',
  garlic_ward: '#66f07a',
  butter_haste: '#ffe266',
  cheese_crit: '#ffae2b',
  sewer_vamp: '#ff3b5c',
  arcane_yeast: '#c27bff'
};

export class FpsWeaponHud {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.swingTimer = 0;
    this.swingDuration = 0.28;
    this.walkPhase = 0;
  }

  triggerSwing(dur = 0.28) {
    this.swingDuration = dur;
    this.swingTimer = dur;
  }

  render(dt, opts = {}) {
    const { visible, classId = 'melee', equipVis = {}, isJimmy = false, jimmyPhase = 1, moving = false } = opts;
    if (!visible) {
      this.canvas.style.display = 'none';
      return;
    }
    this.canvas.style.display = 'block';

    if (this.swingTimer > 0) this.swingTimer = Math.max(0, this.swingTimer - dt);
    if (moving) this.walkPhase += dt * 10;
    else this.walkPhase += dt * 1.6;

    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false;

    const swingT = this.swingTimer > 0 ? 1 - this.swingTimer / Math.max(0.01, this.swingDuration) : 0;
    const swingArc = swingT > 0 ? Math.sin(swingT * Math.PI) : 0;
    const bobX = Math.sin(this.walkPhase) * (moving ? 6 : 1.5);
    const bobY = Math.abs(Math.cos(this.walkPhase)) * (moving ? 6 : 1.5);

    const wCol = RARITY_HEX[equipVis.weaponRarity] || null;
    const eCol = ENCHANT_HEX[equipVis.weaponEnchant] || null;

    const px = (x, y, rw, rh, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(rw)), Math.max(1, Math.round(rh)));
    };
    const line = (x0, y0, x1, y1, thick, col) => {
      ctx.fillStyle = col;
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        ctx.fillRect(
          Math.round(x0 + (x1 - x0) * t - thick / 2),
          Math.round(y0 + (y1 - y0) * t - thick / 2),
          Math.max(1, Math.round(thick)),
          Math.max(1, Math.round(thick))
        );
      }
    };

    const ox = bobX;
    const oy = bobY;

    if (isJimmy) {
      // ---- FAKE JIMMY EN PRIMERA PERSONA (ESCOBA / CACIQUE / AXE) ----
      const sx = -swingArc * 74;
      const sy = swingArc * 22;
      if (jimmyPhase === 1) {
        // Palo de Escoba gigante cruzando al golpear
        line(188 + ox + sx, 148 + oy + sy, 134 + ox + sx * 1.15, 28 + oy + sy * 0.6, 12, '#693c1c');
        line(186 + ox + sx, 148 + oy + sy, 132 + ox + sx * 1.15, 28 + oy + sy * 0.6, 5, '#b87640');
        // Cabezal + cerdas doradas
        px(108 + ox + sx * 1.15, 22 + oy + sy * 0.6, 52, 14, '#4f2c14');
        px(102 + ox + sx * 1.15, 6 + oy + sy * 0.6, 64, 18, '#e3b846');
        for (let i = 0; i < 8; i++) px(106 + ox + sx * 1.15 + i * 8, 6 + oy + sy * 0.6, 3, 18, '#fff2ad');
        if (swingArc > 0.25) {
          line(36, 46, 124, 34, 10, '#ffae2b');
          line(44, 52, 118, 42, 4, '#fff7c2');
        }
      } else if (jimmyPhase === 2) {
        // Litro de Cacique gigante
        px(142 + ox + sx * 0.5, 48 + oy - swingArc * 16, 44, 86, '#238c43');
        px(148 + ox + sx * 0.5, 52 + oy - swingArc * 16, 14, 76, '#5ef087');
        px(154 + ox + sx * 0.5, 22 + oy - swingArc * 16, 20, 26, '#9ff7b8');
        px(148 + ox + sx * 0.5, 72 + oy - swingArc * 16, 32, 26, '#f5eedc');
        px(152 + ox + sx * 0.5, 82 + oy - swingArc * 16, 24, 6, '#c42b2b');
      } else {
        // AXE + Encendedor + Llamarada
        px(146 + ox + sx * 0.4, 58 + oy - swingArc * 12, 36, 74, '#1b1d26');
        px(146 + ox + sx * 0.4, 78 + oy - swingArc * 12, 36, 14, '#f5a623');
        px(158 + ox + sx * 0.4, 46 + oy - swingArc * 12, 12, 12, '#62697d');
        if (swingArc > 0.1) {
          px(72, 20, 88, 44, '#ff4500');
          px(86, 28, 62, 28, '#ff9d1c');
          px(102, 34, 34, 16, '#fff4a3');
        }
      }
      return;
    }

    // ---- ARMAS DE LAS 4 CLASES DE RATA EN PRIMERA PERSONA ----
    const steel = wCol || '#c2d1e6';
    const steelHi = '#f0f6ff';
    const steelDk = '#566275';

    if (classId === 'tank') {
      // Escudo tapa de olla a la izquierda + cucharón de hierro a la derecha
      const shY = oy - swingArc * 12;
      px(10 + ox * 0.6, 62 + shY, 62, 76, steelDk);
      px(16 + ox * 0.6, 68 + shY, 50, 64, steel);
      px(22 + ox * 0.6, 74 + shY, 16, 50, steelHi);
      px(34 + ox * 0.6, 94 + shY, 14, 14, '#d4a644');

      const rx = ox - swingArc * 64;
      const ry = oy + swingArc * 26;
      line(184 + rx, 144 + ry, 148 + rx, 44 + ry, 10, '#6e4022');
      px(128 + rx, 24 + ry, 38, 34, steelDk);
      px(132 + rx, 28 + ry, 30, 26, steel);
      px(136 + rx, 32 + ry, 14, 10, steelHi);
    } else if (classId === 'melee') {
      // Doble cuchillo mantequillero cruzándose al golpear
      const sl = swingArc * 56;
      line(28 + ox + sl, 144 + oy - sl * 0.3, 76 + ox + sl, 52 + oy - sl * 0.3, 12, steel);
      line(34 + ox + sl, 136 + oy - sl * 0.3, 74 + ox + sl, 56 + oy - sl * 0.3, 4, steelHi);
      px(20 + ox + sl, 122 + oy - sl * 0.3, 22, 10, '#d4a644');

      line(192 + ox - sl, 144 + oy - sl * 0.3, 144 + ox - sl, 52 + oy - sl * 0.3, 12, steel);
      line(186 + ox - sl, 136 + oy - sl * 0.3, 146 + ox - sl, 56 + oy - sl * 0.3, 4, steelHi);
      px(178 + ox - sl, 122 + oy - sl * 0.3, 22, 10, '#d4a644');
    } else if (classId === 'healer') {
      // Bastón incensario esmeralda + jarra curativa
      const lift = -swingArc * 24;
      px(16 + ox * 0.6, 86 + oy, 38, 48, '#85532c');
      px(20 + ox * 0.6, 80 + oy, 30, 12, '#fff2d6');

      line(174 + ox, 146 + oy + lift, 154 + ox - swingArc * 16, 44 + oy + lift, 10, '#6b3f20');
      px(132 + ox - swingArc * 16, 20 + oy + lift, 42, 42, wCol || '#2dc956');
      px(140 + ox - swingArc * 16, 28 + oy + lift, 26, 26, '#a8ffb8');
      px(148 + ox - swingArc * 16, 34 + oy + lift, 10, 10, '#ffffff');
    } else {
      // Mago: Grimorio abierto a la izquierda + Varita arcana a la derecha
      const thrust = -swingArc * 26;
      px(12 + ox * 0.6, 82 + oy + thrust * 0.4, 58, 48, wCol || '#5c2b91');
      px(18 + ox * 0.6, 86 + oy + thrust * 0.4, 46, 38, '#f7eedc');
      px(39 + ox * 0.6, 86 + oy + thrust * 0.4, 4, 38, '#5c2b91');

      line(180 + ox, 146 + oy + thrust, 152 + ox - swingArc * 20, 48 + oy + thrust, 9, '#4c2675');
      px(136 + ox - swingArc * 20, 26 + oy + thrust, 32, 32, wCol || '#b86bff');
      px(144 + ox - swingArc * 20, 34 + oy + thrust, 16, 16, '#f2dbff');
      px(148 + ox - swingArc * 20, 38 + oy + thrust, 8, 8, '#ffffff');
    }

    // Chispas de encantamiento + estela de ataque en primera persona
    if (eCol) {
      const spY = Math.sin(this.walkPhase * 2) * 6;
      px(144 + ox, 16 + oy + spY, 8, 8, eCol);
      px(174 + ox, 44 + oy - spY, 6, 6, eCol);
      px(146 + ox, 18 + oy + spY, 3, 3, '#ffffff');
    }
    if (swingArc > 0.25) {
      const slashCol = eCol || wCol || (classId === 'healer' ? '#70ff88' : (classId === 'mage' ? '#d485ff' : '#ffe07a'));
      line(46, 30, 168, 74, 8, slashCol);
      line(56, 36, 158, 70, 3, '#ffffff');
    }
  }
}
