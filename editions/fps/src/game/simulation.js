// ============================================================================
// SIMULACIÓN AUTORITATIVA DEL HOST (COMBATE, AGGRO, FASES DE JIMMY, LOOT, WIPE)
// ============================================================================

import { CLASSES } from '../data/classes.js';
import {
  BOLLO_ALTAR_POS,
  BOSS_STAGING_SPAWN,
  buildDungeonSpawns,
  DEFAULT_HOST_CONFIG,
  DUNGEON_GATES,
  ENEMY_DEFS,
  HUB_SPAWN,
  INTERACTABLES,
  JIMMY_ARENA_SPAWN,
  JIMMY_PHASES,
  JIMMY_PLAYER_SKILLS,
  SOLID_PROP_PLACEMENTS,
  WORLD_BOUNDS,
  WORLD_OBSTACLES
} from '../data/dungeon.js';
import { RARITIES, rollDropsForEnemy } from '../data/items.js';

let eidCounter = 1;
function nextId(prefix) {
  return `${prefix}_${eidCounter++}`;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function dist(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class DungeonSimulation {
  constructor(hostConfig = DEFAULT_HOST_CONFIG, callbacks = {}) {
    this.config = { ...DEFAULT_HOST_CONFIG, ...hostConfig };
    this.onEvent = callbacks.onEvent || (() => {});
    this.onReward = callbacks.onReward || (() => {});
    this.onGuildClear = callbacks.onGuildClear || (() => {});
    this.onOpenStation = callbacks.onOpenStation || (() => {});

    this.players = new Map();
    this.resetDungeon(false);
  }

  computePartyScaling(count = this.players.size) {
    const n = Math.max(1, count);
    const extra = Math.max(0, n - 1);
    return {
      count: n,
      bossHpBonusPct: extra * 35,
      mobHpBonusPct: extra * 22,
      dmgBonusPct: extra * 10,
      dropBonusPct: extra * 15,
      bossHpMultTotal: Number((this.config.bossHpMult * (1 + extra * 0.35)).toFixed(2)),
      mobHpMultTotal: Number((this.config.mobHpMult * (1 + extra * 0.22)).toFixed(2)),
      dmgMultTotal: Number((this.config.bossDmgMult * (1 + extra * 0.10)).toFixed(2)),
      dropMultTotal: Number((this.config.dropRateMult * (1 + extra * 0.15)).toFixed(2))
    };
  }

  enterWaitingRoom() {
    this.time = 0;
    this.runElapsed = 0;
    this.matchState = 'waiting';
    this.openGates = [];
    this.openedChests = [];
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.lootDrops = [];
    this.summons = [];
    this.bossStarted = false;
    this.jimmyControllerId = null;
    let idx = 0;
    for (const p of this.players.values()) {
      p.isJimmy = false;
      p.x = HUB_SPAWN.x;
      p.z = clamp((idx - (this.players.size - 1) / 2) * 2.4, -10, 10);
      p.hp = p.maxHp;
      p.mana = p.maxMana;
      p.downed = false;
      idx++;
    }
  }

  startDungeonRun() {
    this.resetDungeon(true);
    const sc = this.computePartyScaling(this.players.size);
    this.emit('chat', {
      sender: 'SISTEMA',
      text: `⚔ ¡Incursión iniciada con ${sc.count} jugador(es)! Escalado: Boss HP ${sc.bossHpMultTotal}x (+${sc.bossHpBonusPct}%), Mobs ${sc.mobHpMultTotal}x (+${sc.mobHpBonusPct}%), Daño +${sc.dmgBonusPct}%, Loot ${sc.dropMultTotal}x.`
    });
  }

  resetDungeon(keepPlayers = true) {
    this.time = 0;
    this.runElapsed = 0;
    this.matchState = 'playing'; // 'playing' | 'victory' | 'wipe'
    this.openGates = this.config.startAtBoss ? DUNGEON_GATES.map((g) => g.id) : [];
    this.openedChests = [];
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.lootDrops = [];
    this.summons = [];
    this.bossStarted = false;
    this.jimmyControllerId = null;

    const spawns = buildDungeonSpawns();
    for (const sp of spawns) {
      if (this.config.startAtBoss && sp.zone < 6) continue;
      this.spawnEnemy(sp.type, sp.x, sp.z, sp.zone);
    }

    if (keepPlayers) {
      let idx = 0;
      for (const p of this.players.values()) {
        const baseSpawn = this.config.startAtBoss ? BOSS_STAGING_SPAWN : HUB_SPAWN;
        const spawnZ = (idx - (this.players.size - 1) / 2) * 2.4;
        p.isJimmy = false;
        p.x = baseSpawn.x;
        p.z = clamp(spawnZ, -10, 10);
        p.hp = p.maxHp;
        p.mana = p.maxMana;
        p.shield = 0;
        p.flasks = 3;
        p.downed = false;
        p.bleed = 0;
        p.poison = 0;
        p.burn = 0;
        p.slowTimer = 0;
        p.cooldowns = [0, 0, 0, 0, 0, 0];
        p.dodgeCd = 0;
        idx++;
      }
      this.assignJimmyController();
    }

    this.emit('announce', {
      title: this.config.startAtBoss ? '¡ASALTO DIRECTO A FAKE JIMMY!' : '¡ASEDIO A LA COCINA DE FAKE JIMMY!',
      subtitle: 'Derroten a Fake Jimmy para robar el Bollo de Pan Sagrado.'
    });
  }

  spawnEnemy(type, x, z, zone) {
    const def = ENEMY_DEFS[type] || ENEMY_DEFS.roach;
    const isBoss = Boolean(def.isBoss);
    const sc = this.computePartyScaling(this.players.size);
    const hpMult = isBoss ? sc.bossHpMultTotal : sc.mobHpMultTotal;
    const dmgBase = isBoss ? this.config.bossDmgMult : this.config.mobDmgMult;
    const dmgMult = dmgBase * (1 + sc.dmgBonusPct / 100);
    const maxHp = Math.round(def.hp * hpMult);

    this.enemies.push({
      id: nextId('en'),
      type: def.type,
      name: def.name,
      zone,
      x,
      z,
      homeX: x,
      homeZ: z,
      rot: Math.PI, // mirando hacia el oeste (de donde vienen las ratas)
      hp: maxHp,
      maxHp,
      atk: Math.round(def.atk * dmgMult),
      speed: def.speed,
      attackRange: def.attackRange,
      aggroRange: def.aggroRange,
      attackCd: def.attackCd,
      cdTimer: 0.8 + Math.random() * 0.6,
      specialTimer: isBoss ? 3.5 : 4.5,
      radius: def.radius,
      xp: def.xp,
      role: def.role,
      elite: Boolean(def.elite),
      isBoss,
      dead: false,
      engaged: false,
      phase: 1,
      animState: 'idle',
      animTimer: 0,
      moving: false,
      steerSign: Math.random() > 0.5 ? 1 : -1,
      steerTimer: 0,
      strafeSign: Math.random() > 0.5 ? 1 : -1,
      strafeTimer: 1.5 + Math.random() * 2.0,
      summonedAdds: false,
      threat: {},
      bleedStacks: 0,
      bleedTimer: 0,
      poisonStacks: 0,
      poisonTimer: 0,
      slowTimer: 0,
      stunned: 0,
      vulnTimer: 0,
      // Boss casting (para Trago de Cacique interrumpible!)
      casting: null
    });
  }

  addPlayer(profile) {
    const cls = CLASSES[profile.classId] || CLASSES.melee;
    const stats = profile.stats;
    const baseSpawn = this.config.startAtBoss ? BOSS_STAGING_SPAWN : HUB_SPAWN;
    const spawnX = baseSpawn.x;
    const spawnZ = ((this.players.size % 5) - 2) * 2.3;

    const p = {
      id: profile.id,
      name: profile.name || 'RATA',
      classId: cls.id,
      appearance: profile.appearance || {},
      equipVis: profile.equipVis || {},
      level: profile.level || 1,
      stats: { ...stats },
      x: spawnX,
      z: spawnZ,
      rot: 0,
      inputX: 0,
      inputZ: 0,
      cursorX: spawnX + 5,
      cursorZ: spawnZ,
      hp: stats.hp,
      maxHp: stats.hp,
      mana: stats.mana,
      maxMana: stats.mana,
      shield: 0,
      shieldTimer: 0,
      dmgReduce: 0,
      dmgReduceTimer: 0,
      armorBuff: 0,
      armorBuffTimer: 0,
      dmgBuff: 0,
      dmgBuffTimer: 0,
      speedBuff: 0,
      speedBuffTimer: 0,
      hotTimer: 0,
      hotPower: 0,
      bleed: 0,
      poison: 0,
      burn: 0,
      slowTimer: 0,
      flasks: 3,
      flaskCd: 0,
      cooldowns: [0, 0, 0, 0, 0, 0],
      dodgeCd: 0,
      dodgeTimer: 0,
      dodgeVx: 0,
      dodgeVz: 0,
      animState: 'idle',
      animTimer: 0,
      downed: false,
      reviveProgress: 0,
      damageDealt: 0,
      healingDone: 0,
      isJimmy: false
    };
    this.players.set(p.id, p);
    if (this.players.size >= 2 && !this.jimmyControllerId && this.config.jimmyMode && this.config.jimmyMode !== 'ai') {
      this.assignJimmyController();
    }
    return p;
  }

  assignJimmyController() {
    const boss = this.enemies.find((e) => e.isBoss && !e.dead);
    for (const pl of this.players.values()) pl.isJimmy = false;
    if (boss) boss.controllerId = null;
    this.jimmyControllerId = null;

    // Condición estricta: requiere MÁS DE 1 jugador en la sala
    if (!boss || this.players.size < 2 || !this.config.jimmyMode || this.config.jimmyMode === 'ai') {
      return;
    }

    const list = Array.from(this.players.values());
    let chosen = null;
    if (this.config.jimmyMode === 'select' && this.config.jimmyPlayerId) {
      chosen = this.players.get(this.config.jimmyPlayerId) || null;
    }
    if (!chosen) {
      chosen = list[Math.floor(Math.random() * list.length)];
    }
    if (!chosen) return;

    chosen.isJimmy = true;
    chosen.downed = false;
    chosen.x = boss.x;
    chosen.z = boss.z;
    chosen.hp = boss.hp;
    chosen.maxHp = boss.maxHp;
    chosen.mana = 100;
    chosen.maxMana = 100;
    chosen.cooldowns = [0, 0, 0, 0, 0, 0];
    boss.controllerId = chosen.id;
    boss.engaged = true;
    this.jimmyControllerId = chosen.id;

    this.emit('announce', {
      title: `👑 ¡${chosen.name} ES FAKE JIMMY!`,
      subtitle: 'Defiende el Bollo de Pan con tus habilidades de Boss [1–6] o acaba con las ratas.'
    });
    this.emit('chat', { sender: 'SISTEMA', text: `👑 ${chosen.name} ha tomado el control de FAKE JIMMY.` });
  }

  updatePlayerProfile(playerId, profile) {
    const p = this.players.get(playerId);
    if (!p) return;
    const hpRatio = p.hp / Math.max(1, p.maxHp);
    const manaRatio = p.mana / Math.max(1, p.maxMana);
    p.name = profile.name || p.name;
    p.classId = CLASSES[profile.classId] ? profile.classId : p.classId;
    p.appearance = profile.appearance || p.appearance;
    if (profile.equipVis) p.equipVis = profile.equipVis;
    p.level = profile.level || p.level;
    p.stats = { ...profile.stats };
    p.maxHp = p.stats.hp;
    p.maxMana = p.stats.mana;
    p.hp = p.downed ? 0 : Math.max(1, Math.round(p.maxHp * hpRatio));
    p.mana = Math.round(p.maxMana * manaRatio);
  }

  removePlayer(playerId) {
    const wasJimmy = this.jimmyControllerId === playerId;
    this.players.delete(playerId);
    if (wasJimmy) this.assignJimmyController();
  }

  setPlayerInput(playerId, input) {
    const p = this.players.get(playerId);
    if (!p) return;
    p.inputX = clamp(Number(input.moveX) || 0, -1, 1);
    p.inputZ = clamp(Number(input.moveZ) || 0, -1, 1);
    if (Number.isFinite(input.cursorX)) p.cursorX = input.cursorX;
    if (Number.isFinite(input.cursorZ)) p.cursorZ = input.cursorZ;
  }

  emit(type, payload) {
    this.onEvent({ type, ...payload });
  }

  // ---- RESOLUCIÓN DE COLISIONES CON MUROS, OBSTÁCULOS Y COMPUERTAS ----
  resolveCollisions(entity, radius = 0.7) {
    entity.x = clamp(entity.x, WORLD_BOUNDS.minX + radius, WORLD_BOUNDS.maxX - radius);
    entity.z = clamp(entity.z, WORLD_BOUNDS.minZ + radius, WORLD_BOUNDS.maxZ - radius);

    const resolveBox = (bx, bz, hw, hd) => {
      const cx = clamp(entity.x, bx - hw, bx + hw);
      const cz = clamp(entity.z, bz - hd, bz + hd);
      const dx = entity.x - cx;
      const dz = entity.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        if (d2 > 0.00001) {
          const d = Math.sqrt(d2);
          entity.x += (dx / d) * (radius - d);
          entity.z += (dz / d) * (radius - d);
        } else {
          // Empujar fuera por el eje más corto
          const ox = hw + radius - Math.abs(entity.x - bx);
          const oz = hd + radius - Math.abs(entity.z - bz);
          if (ox < oz) entity.x += entity.x >= bx ? ox : -ox;
          else entity.z += entity.z >= bz ? oz : -oz;
        }
      }
    };

    for (const ob of WORLD_OBSTACLES) resolveBox(ob.x, ob.z, ob.hw, ob.hd);
    for (const pr of SOLID_PROP_PLACEMENTS) {
      if (pr.hw > 0 && pr.hd > 0) resolveBox(pr.x, pr.z, pr.hw, pr.hd);
    }
    for (const it of INTERACTABLES) {
      if (it.hw > 0 && it.hd > 0) resolveBox(it.x, it.z, it.hw, it.hd);
    }
    for (const gate of DUNGEON_GATES) {
      if (!this.openGates.includes(gate.id)) resolveBox(gate.x, gate.z, gate.hw, gate.hd);
    }
  }

  isBlockedAt(x, z, radius = 0.7) {
    if (x < WORLD_BOUNDS.minX + radius || x > WORLD_BOUNDS.maxX - radius) return true;
    if (z < WORLD_BOUNDS.minZ + radius || z > WORLD_BOUNDS.maxZ - radius) return true;
    const hitBox = (bx, bz, hw, hd) => {
      const cx = clamp(x, bx - hw, bx + hw);
      const cz = clamp(z, bz - hd, bz + hd);
      const dx = x - cx;
      const dz = z - cz;
      return (dx * dx + dz * dz) < radius * radius;
    };
    for (const ob of WORLD_OBSTACLES) if (hitBox(ob.x, ob.z, ob.hw, ob.hd)) return true;
    for (const pr of SOLID_PROP_PLACEMENTS) {
      if (pr.hw > 0 && pr.hd > 0 && hitBox(pr.x, pr.z, pr.hw, pr.hd)) return true;
    }
    for (const it of INTERACTABLES) {
      if (it.hw > 0 && it.hd > 0 && hitBox(it.x, it.z, it.hw, it.hd)) return true;
    }
    for (const gate of DUNGEON_GATES) {
      if (!this.openGates.includes(gate.id) && hitBox(gate.x, gate.z, gate.hw, gate.hd)) return true;
    }
    return false;
  }

  alertNearbyPack(sourceEnemy, targetPlayer) {
    if (!targetPlayer) return;
    for (const other of this.enemies) {
      if (other.dead || other.engaged || other.id === sourceEnemy.id) continue;
      if (other.zone !== sourceEnemy.zone) continue;
      if (dist(sourceEnemy.x, sourceEnemy.z, other.x, other.z) <= 8.5) {
        other.engaged = true;
        other.threat[targetPlayer.id] = (other.threat[targetPlayer.id] || 0) + 25;
        this.emit('floater', { x: other.x, y: other.isBoss ? 4.8 : 2.2, z: other.z, text: '!', kind: 'crit' });
      }
    }
  }

  moveEnemySmart(e, desiredDirX, desiredDirZ, speed, dt) {
    const r = e.radius * 0.85;
    // Repulsión suave entre enemigos (evita apilamiento en un solo punto)
    let sepX = 0;
    let sepZ = 0;
    for (const other of this.enemies) {
      if (other.dead || other.id === e.id) continue;
      const minD = e.radius + other.radius + 0.45;
      const dx = e.x - other.x;
      const dz = e.z - other.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 0.0001 && d2 < minD * minD) {
        const d = Math.sqrt(d2);
        const w = (minD - d) / minD;
        sepX += (dx / d) * w * 1.4;
        sepZ += (dz / d) * w * 1.4;
      }
    }

    let vx = desiredDirX + sepX;
    let vz = desiredDirZ + sepZ;
    const len = Math.hypot(vx, vz);
    if (len < 0.02) {
      e.moving = false;
      return;
    }
    vx /= len;
    vz /= len;

    const stepDist = speed * dt;
    const lookAhead = Math.max(stepDist * 2.2, 0.75);
    let chosenX = vx;
    let chosenZ = vz;

    if (this.isBlockedAt(e.x + vx * lookAhead, e.z + vz * lookAhead, r)) {
      if (e.steerTimer <= 0) {
        e.steerTimer = 0.6;
        // Probar ambos lados para rodear cajas y pilares
        const baseA = Math.atan2(vz, vx);
        const candidates = [0.65, -0.65, 1.2, -1.2, 1.65, -1.65];
        for (const off of candidates) {
          const a = baseA + off * e.steerSign;
          const cx = Math.cos(a);
          const cz = Math.sin(a);
          if (!this.isBlockedAt(e.x + cx * lookAhead, e.z + cz * lookAhead, r)) {
            chosenX = cx;
            chosenZ = cz;
            if (off < 0) e.steerSign = -e.steerSign;
            break;
          }
        }
      } else {
        const baseA = Math.atan2(vz, vx);
        const testAngles = [0.75, 1.25, 1.75];
        for (const off of testAngles) {
          const a = baseA + off * e.steerSign;
          const cx = Math.cos(a);
          const cz = Math.sin(a);
          if (!this.isBlockedAt(e.x + cx * lookAhead, e.z + cz * lookAhead, r)) {
            chosenX = cx;
            chosenZ = cz;
            break;
          }
        }
      }
    }

    e.x += chosenX * stepDist;
    e.z += chosenZ * stepDist;
    this.resolveCollisions(e, r);
    e.moving = true;
  }

  separateEntityFromEnemies(player, playerRadius = 0.72) {
    for (const e of this.enemies) {
      if (e.dead) continue;
      const minD = playerRadius + e.radius * 0.78;
      const dx = player.x - e.x;
      const dz = player.z - e.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD) {
        const d = Math.sqrt(d2) || 0.001;
        const push = minD - d;
        player.x += (dx / d) * push;
        player.z += (dz / d) * push;
      }
    }
  }

  // ---- ACCIONES DEL JUGADOR (HABILIDADES 1-6, ESQUIVE, FRASCO, INTERACTUAR) ----
  handlePlayerAction(playerId, action) {
    const p = this.players.get(playerId);
    if (!p || this.matchState !== 'playing') return;

    if (p.isJimmy) {
      const boss = this.enemies.find((e) => e.isBoss && !e.dead);
      if (boss && action.kind === 'skill') {
        this.castJimmyPlayerSkill(p, boss, action.index);
      }
      return;
    }

    if (action.kind === 'interact') {
      this.tryInteract(p);
      return;
    }
    if (action.kind === 'loot_target') {
      if (action.dropId) {
        const idx = this.lootDrops.findIndex((d) => d.id === action.dropId);
        if (idx !== -1) {
          const drop = this.lootDrops[idx];
          if (dist(p.x, p.z, drop.x, drop.z) <= 5.2) {
            this.collectDropAtIndex(p, idx);
          } else {
            this.emit('floater', { x: p.x, y: 2.1, z: p.z, text: 'Acércate más', kind: 'info' });
          }
        }
      } else if (action.chestId) {
        const it = INTERACTABLES.find((x) => x.id === action.chestId && x.kind === 'chest');
        if (it && !this.openedChests.includes(it.id)) {
          if (dist(p.x, p.z, it.x, it.z) <= 5.2) {
            this.openChest(it);
          } else {
            this.emit('floater', { x: p.x, y: 2.1, z: p.z, text: 'Acércate más al cofre', kind: 'info' });
          }
        }
      }
      return;
    }
    if (p.downed) return;

    if (action.kind === 'dodge') {
      if (p.dodgeCd > 0) return;
      let dx = p.inputX;
      let dz = p.inputZ;
      if (Math.hypot(dx, dz) < 0.1) {
        dx = p.cursorX - p.x;
        dz = p.cursorZ - p.z;
      }
      const len = Math.hypot(dx, dz) || 1;
      p.dodgeVx = (dx / len) * 20;
      p.dodgeVz = (dz / len) * 20;
      p.dodgeTimer = 0.22;
      p.dodgeCd = 2.6 * (1 - (p.stats.haste || 0));
      this.emit('sfx', { sfx: 'dodge', x: p.x, z: p.z });
      this.emit('burst', { x: p.x, y: 0.6, z: p.z, color: 0xffe49e, count: 8 });
      return;
    }

    if (action.kind === 'flask') {
      if (p.flasks <= 0 || p.flaskCd > 0) return;
      p.flasks -= 1;
      p.flaskCd = 4.0;
      const heal = Math.round(p.maxHp * 0.42);
      p.hp = Math.min(p.maxHp, p.hp + heal);
      p.bleed = 0;
      p.poison = 0;
      p.burn = 0;
      this.emit('sfx', { sfx: 'heal' });
      this.emit('floater', { x: p.x, y: 2.1, z: p.z, text: `+${heal} PV`, kind: 'heal' });
      this.emit('burst', { x: p.x, y: 1.0, z: p.z, color: 0x62e86a, count: 14 });
      return;
    }

    if (action.kind === 'skill') {
      const idx = Number(action.index);
      const cls = CLASSES[p.classId];
      const skill = cls?.skills?.[idx];
      if (!skill) return;
      if (p.cooldowns[idx] > 0) return;
      if (p.mana < skill.manaCost) {
        this.emit('floater', { x: p.x, y: 2.1, z: p.z, text: 'SIN MANÁ', kind: 'info' });
        return;
      }
      this.castSkill(p, idx, skill);
    }
  }

  castSkill(p, idx, skill) {
    const haste = p.stats.haste || 0;
    p.mana = clamp(p.mana - skill.manaCost + (skill.manaGain || 0), 0, p.maxMana);
    p.cooldowns[idx] = Math.max(0.25, skill.cooldown * (1 - haste));
    p.animState = 'attack';
    p.animTimer = 0.28;

    const aimAngle = Math.atan2(p.cursorX - p.x, p.cursorZ - p.z);
    p.rot = aimAngle;
    const dirX = Math.sin(aimAngle);
    const dirZ = Math.cos(aimAngle);

    const calcDmg = (power, opts = {}) => {
      const atk = p.stats.atk * (1 + (p.dmgBuffTimer > 0 ? p.dmgBuff : 0));
      let dmg = atk * power * (0.92 + Math.random() * 0.16);
      const isCrit = opts.guaranteedCrit || Math.random() < (p.stats.crit || 0.1);
      if (isCrit) dmg *= 1.65;
      return { dmg: Math.round(dmg), isCrit };
    };

    const targetPos = (maxRange) => {
      const d = dist(p.x, p.z, p.cursorX, p.cursorZ);
      if (d <= maxRange) return { x: p.cursorX, z: p.cursorZ };
      return { x: p.x + dirX * maxRange, z: p.z + dirZ * maxRange };
    };

    switch (skill.type) {
      case 'melee_cleave':
      case 'execute_bleed':
      case 'interrupt_strike': {
        this.emit('sfx', { sfx: p.classId === 'tank' ? 'clang' : 'slash' });
        const slashCol = p.classId === 'tank' ? 0x62c4ff : (skill.type === 'execute_bleed' ? 0xff4d6d : 0xffd166);
        this.emit('vfx', {
          kind: skill.type === 'execute_bleed' ? 'cross_slash' : 'rat_slash',
          x: p.x, z: p.z, angle: aimAngle, radius: skill.range, color: slashCol
        });
        this.spawnVisualHazard({
          x: p.x, z: p.z, shape: 'cone', radius: skill.range, arc: skill.arc || 1.4,
          angle: aimAngle, color: p.classId === 'tank' ? 0x62b4ff : 0xff6262, ttl: 0.22
        });
        for (const e of this.enemies) {
          if (e.dead) continue;
          const d = dist(p.x, p.z, e.x, e.z) - e.radius;
          if (d > skill.range) continue;
          const ang = Math.atan2(e.x - p.x, e.z - p.z);
          if (Math.abs(angleDiff(ang, aimAngle)) > (skill.arc || 1.6) * 0.65 && d > 1.2) continue;

          let power = skill.power;
          if (p.classId === 'melee' && e.bleedStacks > 0) power *= 1.22; // Pasiva Voto de Sangre
          if (skill.type === 'execute_bleed' && e.bleedStacks > 0) {
            power += e.bleedStacks * skill.bleedBonus;
            e.bleedStacks = 0;
          }
          const { dmg, isCrit } = calcDmg(power);
          this.damageEnemy(e, p, dmg, isCrit, (skill.threat || 1.0) * p.stats.threatMult);
          if (skill.bleed) {
            e.bleedStacks = Math.min(6, e.bleedStacks + skill.bleed);
            e.bleedTimer = 6.0;
          }
          if (skill.stun) this.stunOrInterruptEnemy(e, skill.stun, skill.interrupt);
        }
        break;
      }

      case 'taunt_aoe': {
        this.emit('sfx', { sfx: 'clang' });
        p.armorBuff = skill.armorBuff;
        p.armorBuffTimer = skill.duration;
        this.emit('vfx', { kind: 'spin_slash', x: p.x, z: p.z, radius: skill.radius, color: 0x58a6ff });
        this.spawnVisualHazard({ x: p.x, z: p.z, shape: 'circle', radius: skill.radius, color: 0x58a6ff, ttl: 0.45 });
        this.emit('floater', { x: p.x, y: 2.3, z: p.z, text: '¡TAUNT!', kind: 'info' });
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (dist(p.x, p.z, e.x, e.z) <= skill.radius + e.radius) {
            const { dmg, isCrit } = calcDmg(skill.power);
            this.damageEnemy(e, p, dmg, isCrit, skill.threat * p.stats.threatMult);
            // Fijar aggro por encima de cualquier otro aliado
            const maxThreat = Math.max(0, ...Object.values(e.threat));
            e.threat[p.id] = maxThreat + 350;
          }
        }
        break;
      }

      case 'self_shield': {
        this.emit('sfx', { sfx: 'clang' });
        const shieldAmt = Math.round(p.maxHp * skill.shieldMult);
        p.shield = Math.max(p.shield, shieldAmt);
        p.shieldTimer = skill.duration;
        p.dmgReduce = skill.dmgReduce;
        p.dmgReduceTimer = skill.duration;
        this.emit('floater', { x: p.x, y: 2.3, z: p.z, text: `ESCUDO +${shieldAmt}`, kind: 'info' });
        this.emit('burst', { x: p.x, y: 1.0, z: p.z, color: 0x58a6ff, count: 16 });
        break;
      }

      case 'dash_stun':
      case 'shadow_dash': {
        this.emit('sfx', { sfx: 'dodge' });
        const dest = targetPos(skill.distance);
        p.x = dest.x;
        p.z = dest.z;
        this.resolveCollisions(p, 0.7);
        this.spawnVisualHazard({
          x: p.x, z: p.z, shape: 'circle', radius: skill.radius,
          color: skill.type === 'dash_stun' ? 0x58a6ff : 0xff4f64, ttl: 0.35
        });
        this.emit('burst', { x: p.x, y: 0.8, z: p.z, color: 0xffd166, count: 14 });
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (dist(p.x, p.z, e.x, e.z) <= skill.radius + e.radius) {
            const { dmg, isCrit } = calcDmg(skill.power, { guaranteedCrit: skill.guaranteedCrit });
            this.damageEnemy(e, p, dmg, isCrit, 2.2 * p.stats.threatMult);
            if (skill.stun) this.stunOrInterruptEnemy(e, skill.stun, skill.interrupt);
          }
        }
        break;
      }

      case 'self_aoe':
      case 'aoe_spin': {
        this.emit('sfx', { sfx: skill.type === 'self_aoe' ? 'boss_slam' : 'slash' });
        this.emit('vfx', {
          kind: skill.type === 'self_aoe' ? 'broom_slam' : 'spin_slash',
          x: p.x, z: p.z, radius: skill.radius,
          color: skill.type === 'self_aoe' ? 0xffcc4d : 0xff5268
        });
        this.spawnVisualHazard({
          x: p.x, z: p.z, shape: 'circle', radius: skill.radius,
          color: skill.type === 'self_aoe' ? 0xffcc4d : 0xff5268, ttl: 0.38
        });
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (dist(p.x, p.z, e.x, e.z) <= skill.radius + e.radius) {
            const { dmg, isCrit } = calcDmg(skill.power);
            this.damageEnemy(e, p, dmg, isCrit, (skill.threat || 1.2) * p.stats.threatMult);
            if (skill.slow) e.slowTimer = Math.max(e.slowTimer, skill.slowDur || 3.0);
            if (skill.bleed) {
              e.bleedStacks = Math.min(6, e.bleedStacks + skill.bleed);
              e.bleedTimer = 6.0;
            }
          }
        }
        break;
      }

      case 'party_shield': {
        this.emit('sfx', { sfx: 'legendary' });
        this.spawnVisualHazard({ x: p.x, z: p.z, shape: 'circle', radius: skill.radius, color: 0xffd166, ttl: 0.7 });
        for (const ally of this.players.values()) {
          if (ally.downed) continue;
          if (dist(p.x, p.z, ally.x, ally.z) <= skill.radius) {
            const sh = Math.round(ally.maxHp * skill.shieldMult);
            ally.shield = Math.max(ally.shield, sh);
            ally.shieldTimer = skill.duration;
            this.emit('floater', { x: ally.x, y: 2.3, z: ally.z, text: `ESCUDO +${sh}`, kind: 'info' });
          }
        }
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (dist(p.x, p.z, e.x, e.z) <= skill.radius) {
            const { dmg, isCrit } = calcDmg(skill.power);
            this.damageEnemy(e, p, dmg, isCrit, 12.0);
            const maxT = Math.max(0, ...Object.values(e.threat));
            e.threat[p.id] = maxT + 500;
          }
        }
        break;
      }

      case 'ranged_bolt':
      case 'pierce_bolt':
      case 'fireball': {
        this.emit('sfx', { sfx: skill.type === 'fireball' ? 'fireball' : 'cast' });
        const boltCol = skill.type === 'fireball' ? 0xff6b24 : (skill.type === 'ranged_bolt' ? 0x8be852 : 0xc07dff);
        this.emit('vfx', { kind: 'magic_burst', x: p.x + dirX * 1.1, z: p.z + dirZ * 1.1, radius: 2.0, color: boltCol });
        const { dmg, isCrit } = calcDmg(skill.power);
        this.projectiles.push({
          id: nextId('pr'),
          ownerId: p.id,
          fromEnemy: false,
          x: p.x + dirX * 0.9,
          z: p.z + dirZ * 0.9,
          vx: dirX * skill.speed,
          vz: dirZ * skill.speed,
          dmg,
          isCrit,
          radius: skill.type === 'fireball' ? 0.55 : 0.34,
          blastRadius: skill.blastRadius || 0,
          pierce: skill.type === 'pierce_bolt',
          poison: skill.poison || 0,
          hitIds: [],
          color: skill.type === 'fireball' ? 0xff6b24 : (skill.type === 'ranged_bolt' ? 0x8be852 : 0xc07dff),
          life: skill.range / skill.speed
        });
        break;
      }

      case 'heal_aoe': {
        this.emit('sfx', { sfx: 'heal' });
        const pos = targetPos(skill.range);
        const healBase = (p.stats.healPower + p.stats.atk * 0.6) * skill.healMult * 1.25;
        this.emit('vfx', { kind: 'heal_pillar', x: pos.x, z: pos.z, radius: skill.radius, color: 0x5be36b });
        this.spawnVisualHazard({ x: pos.x, z: pos.z, shape: 'circle', radius: skill.radius, color: 0x5be36b, ttl: 0.65 });
        for (const ally of this.players.values()) {
          if (ally.downed) continue;
          if (dist(pos.x, pos.z, ally.x, ally.z) <= skill.radius) {
            this.healPlayer(ally, p, Math.round(healBase));
          }
        }
        break;
      }

      case 'cleanse_hot': {
        this.emit('sfx', { sfx: 'heal' });
        this.emit('vfx', { kind: 'heal_pillar', x: p.x, z: p.z, radius: skill.radius, color: 0x8ef29b });
        this.spawnVisualHazard({ x: p.x, z: p.z, shape: 'circle', radius: skill.radius, color: 0x8ef29b, ttl: 0.65 });
        const instantHeal = Math.round((p.stats.healPower + 18) * skill.healMult);
        for (const ally of this.players.values()) {
          if (ally.downed) continue;
          if (dist(p.x, p.z, ally.x, ally.z) <= skill.radius) {
            ally.bleed = 0;
            ally.poison = 0;
            ally.burn = 0;
            ally.slowTimer = 0;
            ally.hotTimer = skill.duration;
            ally.hotPower = Math.round((p.stats.healPower + 12) * 0.55);
            this.healPlayer(ally, p, instantHeal);
          }
        }
        break;
      }

      case 'party_buff': {
        this.emit('sfx', { sfx: 'cast' });
        this.spawnVisualHazard({ x: p.x, z: p.z, shape: 'circle', radius: skill.radius, color: 0xffc857, ttl: 0.65 });
        for (const ally of this.players.values()) {
          if (ally.downed) continue;
          if (dist(p.x, p.z, ally.x, ally.z) <= skill.radius) {
            ally.dmgBuff = skill.dmgBuff;
            ally.dmgBuffTimer = skill.duration;
            ally.speedBuff = skill.speedBuff;
            ally.speedBuffTimer = skill.duration;
            this.emit('floater', { x: ally.x, y: 2.3, z: ally.z, text: '+28% DAÑO!', kind: 'info' });
          }
        }
        break;
      }

      case 'heal_totem': {
        this.emit('sfx', { sfx: 'heal' });
        const pos = targetPos(skill.range);
        this.hazards.push({
          id: nextId('hz'),
          kind: 'heal_zone',
          ownerId: p.id,
          x: pos.x,
          z: pos.z,
          shape: 'circle',
          radius: skill.radius,
          color: 0x4ee86c,
          opacity: 0.22,
          ttl: skill.duration,
          maxTtl: skill.duration,
          tickTimer: 0.1,
          tickRate: 0.9,
          power: Math.round((p.stats.healPower + 16) * skill.healMult)
        });
        break;
      }

      case 'revive_ult': {
        this.emit('sfx', { sfx: 'legendary' });
        this.emit('vfx', { kind: 'heal_pillar', x: p.x, z: p.z, radius: skill.radius, color: 0xffdf7a });
        this.spawnVisualHazard({ x: p.x, z: p.z, shape: 'circle', radius: skill.radius, color: 0xffdf7a, ttl: 1.0 });
        const healAmt = Math.round((p.stats.healPower + 28) * skill.healMult);
        for (const ally of this.players.values()) {
          if (dist(p.x, p.z, ally.x, ally.z) <= skill.radius) {
            if (ally.downed) {
              ally.downed = false;
              ally.hp = Math.round(ally.maxHp * 0.65);
              this.emit('floater', { x: ally.x, y: 2.4, z: ally.z, text: '¡REVIVIDO!', kind: 'heal' });
            } else {
              this.healPlayer(ally, p, healAmt);
            }
          }
        }
        break;
      }

      case 'ground_dot': {
        this.emit('sfx', { sfx: 'cast' });
        const pos = targetPos(skill.range);
        const { dmg } = calcDmg(skill.power);
        this.hazards.push({
          id: nextId('hz'),
          kind: 'player_dot',
          ownerId: p.id,
          x: pos.x,
          z: pos.z,
          shape: 'circle',
          radius: skill.radius,
          color: 0x66ccff,
          opacity: 0.25,
          ttl: skill.duration,
          maxTtl: skill.duration,
          tickTimer: 0.15,
          tickRate: 0.6,
          power: dmg,
          slow: skill.slow
        });
        break;
      }

      case 'blink_poison': {
        this.emit('sfx', { sfx: 'dodge' });
        const prevX = p.x;
        const prevZ = p.z;
        const dest = targetPos(skill.distance);
        p.x = dest.x;
        p.z = dest.z;
        this.resolveCollisions(p, 0.7);
        const { dmg } = calcDmg(skill.power);
        this.hazards.push({
          id: nextId('hz'),
          kind: 'player_dot',
          ownerId: p.id,
          x: prevX,
          z: prevZ,
          shape: 'circle',
          radius: skill.radius,
          color: 0x8be852,
          opacity: 0.28,
          ttl: 3.5,
          maxTtl: 3.5,
          tickTimer: 0.1,
          tickRate: 0.7,
          power: Math.round(dmg * 0.65)
        });
        this.emit('burst', { x: p.x, y: 1.0, z: p.z, color: 0xb77bff, count: 14 });
        break;
      }

      case 'summon_kamikaze':
      case 'summon_swarm': {
        this.emit('sfx', { sfx: 'cast' });
        const origin = skill.type === 'summon_swarm' ? targetPos(12) : { x: p.x, z: p.z };
        const { dmg } = calcDmg(skill.power / (skill.type === 'summon_swarm' ? 3 : 1));
        for (let i = 0; i < skill.count; i++) {
          const a = (Math.PI * 2 * i) / skill.count;
          this.summons.push({
            id: nextId('su'),
            ownerId: p.id,
            kind: skill.type === 'summon_kamikaze' ? 'kamikaze' : 'swarm',
            x: origin.x + Math.cos(a) * 1.6,
            z: origin.z + Math.sin(a) * 1.6,
            dmg,
            blastRadius: skill.blastRadius || 2.2,
            life: skill.duration || 5.0,
            hitCd: 0
          });
        }
        break;
      }

      case 'meteor_ult': {
        this.emit('sfx', { sfx: 'boss_slam' });
        const pos = targetPos(skill.range);
        const { dmg, isCrit } = calcDmg(skill.power);
        this.hazards.push({
          id: nextId('hz'),
          kind: 'player_meteor',
          ownerId: p.id,
          x: pos.x,
          z: pos.z,
          shape: 'circle',
          radius: skill.radius,
          color: 0xff6e2b,
          opacity: 0.35,
          ttl: 0.85,
          maxTtl: 0.85,
          power: dmg,
          isCrit,
          stun: skill.stun,
          interrupt: skill.interrupt
        });
        break;
      }
      default:
        break;
    }
  }

  spawnVisualHazard(opts) {
    this.hazards.push({
      id: nextId('hz'),
      kind: 'visual',
      x: opts.x,
      z: opts.z,
      shape: opts.shape || 'circle',
      radius: opts.radius || 3,
      arc: opts.arc,
      angle: opts.angle || 0,
      color: opts.color || 0xffffff,
      opacity: 0.25,
      ttl: opts.ttl || 0.3,
      maxTtl: opts.ttl || 0.3
    });
  }

  tryInteract(p) {
    // 1. ¿Hay un aliado caído cerca para revivir?
    for (const ally of this.players.values()) {
      if (ally.id !== p.id && ally.downed && dist(p.x, p.z, ally.x, ally.z) <= 3.6) {
        ally.downed = false;
        ally.hp = Math.round(ally.maxHp * 0.55);
        ally.bleed = 0;
        ally.poison = 0;
        ally.burn = 0;
        this.emit('sfx', { sfx: 'heal' });
        this.emit('floater', { x: ally.x, y: 2.3, z: ally.z, text: `¡REVIVIDO POR ${p.name}!`, kind: 'heal' });
        return;
      }
    }

    // 2. ¿Hay loot en el piso cerca?
    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const drop = this.lootDrops[i];
      if (dist(p.x, p.z, drop.x, drop.z) <= 4.4) {
        this.collectDropAtIndex(p, i);
        return;
      }
    }

    // 3. ¿Cofre o Estación interactiva (Yunque / Banco de Guild)?
    for (const it of INTERACTABLES) {
      if (dist(p.x, p.z, it.x, it.z) <= 4.4) {
        if (it.kind === 'chest' && !this.openedChests.includes(it.id)) {
          this.openChest(it);
          return;
        }
        if (it.kind === 'anvil' || it.kind === 'guildbank') {
          this.onOpenStation(p.id, it.kind);
          return;
        }
      }
    }
  }

  collectDropAtIndex(p, idx) {
    const drop = this.lootDrops[idx];
    if (!drop) return;
    this.lootDrops.splice(idx, 1);
    if (drop.kind === 'flask') {
      p.flasks = Math.min(3, p.flasks + 1);
      this.emit('sfx', { sfx: 'loot' });
      this.emit('floater', { x: p.x, y: 2.2, z: p.z, text: '+1 FRASCO BILIAR', kind: 'heal' });
    } else if (drop.kind === 'item') {
      this.emit('sfx', { sfx: drop.rarity === 'legendary' ? 'legendary' : 'loot' });
      this.emit('floater', { x: p.x, y: 2.3, z: p.z, text: drop.item.name, kind: `loot-${drop.rarity}` });
      this.onReward(p.id, { item: drop.item });
    }
  }

  openChest(it) {
    this.openedChests.push(it.id);
    this.emit('sfx', { sfx: 'legendary' });
    this.emit('burst', { x: it.x, y: 1.2, z: it.z, color: 0xffd166, count: 24 });
    const res = rollDropsForEnemy('chest', this.config.dropRateMult, this.config.itemLevel);
    this.spawnLootItems(it.x, it.z, res);
    for (const pl of this.players.values()) {
      this.onReward(pl.id, { gold: res.gold, dust: res.dust });
    }
  }

  healPlayer(target, healer, amount) {
    if (target.downed) return;
    const prev = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + amount);
    const actual = target.hp - prev;
    if (healer) healer.healingDone += actual;
    if (actual > 0) {
      this.emit('floater', { x: target.x, y: 2.1, z: target.z, text: `+${actual}`, kind: 'heal' });
    }
  }

  damagePlayer(p, rawDmg, sourceLabel = '') {
    if (p.downed || p.dodgeTimer > 0) return;
    const defMit = p.stats.def / (p.stats.def + 65);
    const tankPassive = p.classId === 'tank' ? 0.15 : 0;
    const buffMit = (p.armorBuffTimer > 0 ? p.armorBuff : 0) + (p.dmgReduceTimer > 0 ? p.dmgReduce : 0);
    let dmg = Math.max(2, Math.round(rawDmg * (1 - defMit) * (1 - Math.min(0.75, tankPassive + buffMit))));

    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, dmg);
      p.shield -= absorbed;
      dmg -= absorbed;
    }

    if (dmg > 0) {
      p.hp = Math.max(0, p.hp - dmg);
      this.emit('floater', { x: p.x, y: 2.0, z: p.z, text: `-${dmg}`, kind: 'player-dmg' });
      this.emit('sfx', { sfx: 'hit' });
    }

    if (p.hp <= 0) {
      p.downed = true;
      p.hp = 0;
      p.shield = 0;
      this.emit('floater', { x: p.x, y: 2.3, z: p.z, text: '💀 ¡CAÍDO!', kind: 'crit' });
      this.emit('chat', { sender: 'SISTEMA', text: `💀 ${p.name} cayó derrotado${sourceLabel ? ` por ${sourceLabel}` : ''}. ¡Alguien use [E] para revivirlo!` });
      this.checkWipe();
    }
  }

  damageEnemy(e, attacker, rawDmg, isCrit = false, threatMult = 1.0) {
    if (e.dead) return;
    let dmg = rawDmg;
    if (e.vulnTimer > 0) dmg = Math.round(dmg * 1.28);
    e.hp = Math.max(0, e.hp - dmg);
    const wasEngaged = e.engaged;
    e.engaged = true;
    if (!wasEngaged && attacker) this.alertNearbyPack(e, attacker);

    if (attacker) {
      attacker.damageDealt += dmg;
      e.threat[attacker.id] = (e.threat[attacker.id] || 0) + dmg * threatMult;
      // Pasiva del Mago: Críticos reducen cooldown de Explosión de Horno (slot 2)
      if (isCrit && attacker.classId === 'mage' && attacker.cooldowns[2] > 0) {
        attacker.cooldowns[2] = Math.max(0, attacker.cooldowns[2] - 1.5);
      }
    }

    this.emit('floater', {
      x: e.x, y: e.isBoss ? 4.4 : 2.0, z: e.z,
      text: isCrit ? `${dmg}!` : `${dmg}`,
      kind: isCrit ? 'crit' : 'dmg'
    });
    if (isCrit) this.emit('sfx', { sfx: 'crit' });
    this.emit('burst', { x: e.x, y: e.isBoss ? 2.1 : 1.0, z: e.z, color: isCrit ? 0xffd166 : 0xff5a45, count: isCrit ? 10 : 5 });

    if (e.isBoss) this.checkJimmyPhaseTransition(e);
    if (e.hp <= 0) this.killEnemy(e);
  }

  stunOrInterruptEnemy(e, stunSec, canInterrupt) {
    if (e.dead) return;
    if (canInterrupt && e.casting && e.casting.interruptible) {
      e.casting = null;
      e.stunned = Math.max(e.stunned, 2.4);
      e.vulnTimer = 5.0;
      this.emit('sfx', { sfx: 'interrupt' });
      this.emit('floater', { x: e.x, y: 4.8, z: e.z, text: '⚡ ¡INTERRUMPIDO! (+28% DAÑO)', kind: 'crit' });
      this.emit('chat', { sender: 'RAID', text: '⚡ ¡Trago de Cacique INTERRUMPIDO! Fake Jimmy queda vulnerable por 5s.' });
      return;
    }
    if (!e.isBoss) {
      e.stunned = Math.max(e.stunned, stunSec);
      this.emit('floater', { x: e.x, y: 2.3, z: e.z, text: '💫 ATURDIDO', kind: 'info' });
    }
  }

  checkJimmyPhaseTransition(jimmy) {
    const ratio = jimmy.hp / jimmy.maxHp;
    if (jimmy.phase === 1 && ratio <= 0.66) {
      jimmy.phase = 2;
      jimmy.casting = null;
      jimmy.specialTimer = 2.6;
      this.emit('sfx', { sfx: 'boss_phase' });
      this.emit('shake', { amount: 1.1 });
      this.emit('announce', { title: JIMMY_PHASES[1].title, subtitle: JIMMY_PHASES[1].subtitle });
    } else if (jimmy.phase === 2 && ratio <= 0.33) {
      jimmy.phase = 3;
      jimmy.casting = null;
      jimmy.specialTimer = 2.2;
      this.emit('sfx', { sfx: 'boss_phase' });
      this.emit('shake', { amount: 1.4 });
      this.emit('announce', { title: JIMMY_PHASES[2].title, subtitle: JIMMY_PHASES[2].subtitle });
    }
  }

  killEnemy(e) {
    e.dead = true;
    e.casting = null;
    this.emit('burst', { x: e.x, y: 1.2, z: e.z, color: e.isBoss ? 0xffc83d : 0xff453a, count: e.isBoss ? 40 : 14 });

    const drops = rollDropsForEnemy(e.type, this.config.dropRateMult, this.config.itemLevel);
    this.spawnLootItems(e.x, e.z, drops);

    for (const pl of this.players.values()) {
      this.onReward(pl.id, { xp: e.xp, gold: drops.gold, dust: drops.dust });
    }

    // Revisar si se abre una compuerta de la dungeon
    this.checkGateUnlocks();

    // ¡VICTORIA AL DERROTAR A FAKE JIMMY!
    if (e.isBoss) {
      this.matchState = 'victory';
      this.emit('sfx', { sfx: 'victory' });
      this.emit('shake', { amount: 1.2 });
      this.emit('announce', {
        title: '🥖 ¡VICTORIA! ¡EL BOLLO DE PAN ES NUESTRO!',
        subtitle: `Fake Jimmy cayó en ${Math.round(this.runElapsed)}s. Cada rata recibe +1 Bollo de Pan Sagrado.`
      });
      for (const pl of this.players.values()) {
        this.onReward(pl.id, { bolloWon: 1 });
      }
      this.onGuildClear({
        clearSec: Math.round(this.runElapsed),
        difficulty: this.config.difficulty,
        party: Array.from(this.players.values()).map((pl) => ({ name: pl.name, classId: pl.classId, dmg: pl.damageDealt, heal: pl.healingDone }))
      });
    }
  }

  spawnLootItems(x, z, drops) {
    for (const item of drops.items) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.0 + Math.random() * 2.0;
      this.lootDrops.push({
        id: nextId('lt'),
        kind: 'item',
        rarity: item.rarity,
        item,
        x: clamp(x + Math.cos(a) * r, WORLD_BOUNDS.minX + 2, WORLD_BOUNDS.maxX - 2),
        z: clamp(z + Math.sin(a) * r, WORLD_BOUNDS.minZ + 2, WORLD_BOUNDS.maxZ - 2)
      });
    }
    if (drops.flaskDrop) {
      this.lootDrops.push({
        id: nextId('lt'),
        kind: 'flask',
        rarity: 'uncommon',
        x: clamp(x + (Math.random() - 0.5) * 2.2, WORLD_BOUNDS.minX + 2, WORLD_BOUNDS.maxX - 2),
        z: clamp(z + (Math.random() - 0.5) * 2.2, WORLD_BOUNDS.minZ + 2, WORLD_BOUNDS.maxZ - 2)
      });
    }
  }

  checkGateUnlocks() {
    for (const gate of DUNGEON_GATES) {
      if (this.openGates.includes(gate.id)) continue;
      const aliveInZone = this.enemies.some((e) => !e.dead && e.zone === gate.requiredZone);
      if (!aliveInZone) {
        this.openGates.push(gate.id);
        this.emit('sfx', { sfx: 'gate_open' });
        this.emit('announce', {
          title: `🔓 ${gate.label.toUpperCase()} ABIERTA`,
          subtitle: '¡Avancen hacia el corazón de la cocina!'
        });
      }
    }
  }

  // ---- HABILIDADES JUGABLES DE FAKE JIMMY (CUANDO UN JUGADOR CONTROLA AL BOSS) ----
  castJimmyPlayerSkill(p, boss, index) {
    const sk = JIMMY_PLAYER_SKILLS[index];
    if (!sk || p.cooldowns[index] > 0 || boss.stunned > 0 || boss.casting) return;
    if (p.mana < sk.manaCost) return;

    p.mana = Math.max(0, p.mana - sk.manaCost);
    p.cooldowns[index] = sk.cooldown;

    const aimAngle = Math.atan2(p.cursorX - boss.x, p.cursorZ - boss.z);
    boss.rot = aimAngle;
    boss.animState = 'attack';
    boss.animTimer = 0.42;
    const dmgScale = (1 + ((boss.phase || 1) - 1) * 0.18) * this.config.bossDmgMult;
    const ratTargets = Array.from(this.players.values()).filter((pl) => !pl.isJimmy && !pl.downed);

    if (sk.id === 'j_sweep') {
      this.emit('sfx', { sfx: 'slash' });
      this.emit('shake', { amount: 0.48 });
      this.emit('vfx', { kind: 'broom_sweep', x: boss.x, z: boss.z, angle: aimAngle, radius: 7.2, color: 0xffc84d });
      this.hazards.push({ id: nextId('hz'), kind: 'telegraph', shape: 'cone', x: boss.x, z: boss.z, radius: 6.4, arc: 1.5, angle: aimAngle, color: 0xff9234, ttl: 0.28, maxTtl: 0.28, ownerEnemy: null });
      for (const r of ratTargets) {
        const d = dist(boss.x, boss.z, r.x, r.z);
        if (d <= 6.6 && Math.abs(angleDiff(Math.atan2(r.x - boss.x, r.z - boss.z), aimAngle)) <= 0.85) {
          this.damagePlayer(r, Math.round(boss.atk * 1.15 * dmgScale), 'Barrido de Jimmy');
        }
      }
    } else if (sk.id === 'j_slam') {
      this.emit('sfx', { sfx: 'boss_slam' });
      this.emit('shake', { amount: 0.9 });
      this.emit('vfx', { kind: 'broom_slam', x: boss.x, z: boss.z, radius: 7.4, color: 0xff6b22 });
      this.emit('burst', { x: boss.x, y: 0.8, z: boss.z, color: 0xff6b22, count: 16 });
      this.hazards.push({ id: nextId('hz'), kind: 'telegraph', shape: 'circle', x: boss.x, z: boss.z, radius: 7.2, color: 0xff453a, ttl: 0.42, maxTtl: 0.42, ownerEnemy: null });
      for (const r of ratTargets) {
        const d = dist(boss.x, boss.z, r.x, r.z);
        if (d <= 7.2) {
          this.damagePlayer(r, Math.round(boss.atk * 1.55 * dmgScale), 'Aplastamiento Sísmico');
          const nx = (r.x - boss.x) / Math.max(0.1, d);
          const nz = (r.z - boss.z) / Math.max(0.1, d);
          r.x += nx * 3.8;
          r.z += nz * 3.8;
          this.resolveCollisions(r, 0.72);
        }
      }
    } else if (sk.id === 'j_dash') {
      this.emit('sfx', { sfx: 'dodge' });
      const sx = Math.sin(aimAngle) * 1.6;
      const sz = Math.cos(aimAngle) * 1.6;
      for (let i = 0; i < 6; i++) {
        boss.x += sx;
        boss.z += sz;
        this.resolveCollisions(boss, boss.radius * 0.85);
      }
      this.emit('burst', { x: boss.x, y: 1.0, z: boss.z, color: 0xffb84d, count: 14 });
      for (const r of ratTargets) {
        if (dist(boss.x, boss.z, r.x, r.z) <= 5.2) {
          this.damagePlayer(r, Math.round(boss.atk * 1.4 * dmgScale), 'Embestida Metalera');
        }
      }
    } else if (sk.id === 'j_cacique') {
      boss.casting = { id: 'cacique_heal', name: 'Trago de Cacique (Jugador)', elapsed: 0, duration: 2.0, interruptible: true };
      this.emit('sfx', { sfx: 'drink' });
      this.emit('floater', { x: boss.x, y: 5.0, z: boss.z, text: '🍾 ¡BEBIENDO CACIQUE!', kind: 'heal' });
      this.hazards.push({
        id: nextId('hz'), kind: 'cacique_pool', shape: 'circle',
        x: boss.x + (Math.random() - 0.5) * 5, z: boss.z + (Math.random() - 0.5) * 5,
        radius: 4.0, color: 0x4be36d, ttl: 6.5, maxTtl: 6.5, tickTimer: 0, dmg: Math.round(18 * dmgScale)
      });
    } else if (sk.id === 'j_axe') {
      this.emit('sfx', { sfx: 'fireball' });
      this.emit('burst', { x: boss.x + Math.sin(aimAngle) * 3, y: 1.8, z: boss.z + Math.cos(aimAngle) * 3, color: 0xff5e1a, count: 18 });
      this.hazards.push({ id: nextId('hz'), kind: 'axe_beam', shape: 'beam', x: boss.x, z: boss.z, length: 14, width: 3.0, angle: aimAngle, color: 0xff5e1a, ttl: 1.1, maxTtl: 1.1, tickTimer: 0, dmg: Math.round(28 * dmgScale) });
      for (const r of ratTargets) {
        const d = dist(boss.x, boss.z, r.x, r.z);
        if (d <= 13.5 && Math.abs(angleDiff(Math.atan2(r.x - boss.x, r.z - boss.z), aimAngle)) <= 0.42) {
          this.damagePlayer(r, Math.round(boss.atk * 1.45 * dmgScale), 'Lanzallamas AXE');
          r.burn = 4.0;
        }
      }
    } else if (sk.id === 'j_plague') {
      this.emit('sfx', { sfx: 'boss_phase' });
      this.emit('floater', { x: boss.x, y: 5.1, z: boss.z, text: '🪳 ¡PLAGA DE COCINA!', kind: 'crit' });
      ['roach', 'ant', 'ant'].forEach((t, idx) => {
        const a = aimAngle + (idx - 1) * 0.8;
        this.spawnEnemy(t, boss.x + Math.sin(a) * 4.5, boss.z + Math.cos(a) * 4.5, 6);
      });
    }
  }

  checkWipe() {
    if (this.players.size === 0 || this.matchState !== 'playing') return;
    const ratPlayers = Array.from(this.players.values()).filter((p) => !p.isJimmy);
    if (ratPlayers.length === 0) return;
    const anyAlive = ratPlayers.some((p) => !p.downed);
    if (!anyAlive) {
      this.matchState = 'wipe';
      this.emit('sfx', { sfx: 'wipe' });
      const jimmyPl = this.jimmyControllerId ? this.players.get(this.jimmyControllerId) : null;
      this.emit('announce', {
        title: jimmyPl ? `👑 ¡${jimmyPl.name} (FAKE JIMMY) DEFENDIÓ EL PAN!` : '💀 ¡WIPE EN LA COCINA!',
        subtitle: 'Las ratas acabaron en el suelo con un condón en la cola... (como el meme de la ardilla)'
      });
      for (const pl of ratPlayers) this.onReward(pl.id, { wipe: 1 });
      if (jimmyPl) this.onReward(jimmyPl.id, { bolloWon: 1, gold: 150, xp: 200 });
    }
  }

  // ---- TICK PRINCIPAL (LLAMADO A 60 HZ EN EL HOST) ----
  step(dt) {
    this.time += dt;
    if (this.matchState === 'playing') this.runElapsed += dt;

    this.updatePlayers(dt);
    if (this.matchState === 'playing') {
      this.updateEnemies(dt);
      this.updateProjectiles(dt);
      this.updateHazards(dt);
      this.updateSummons(dt);
    }
  }

  updatePlayers(dt) {
    const camp = INTERACTABLES.find((i) => i.kind === 'campfire');
    for (const p of this.players.values()) {
      for (let i = 0; i < 6; i++) if (p.cooldowns[i] > 0) p.cooldowns[i] = Math.max(0, p.cooldowns[i] - dt);
      if (p.dodgeCd > 0) p.dodgeCd = Math.max(0, p.dodgeCd - dt);
      if (p.flaskCd > 0) p.flaskCd = Math.max(0, p.flaskCd - dt);
      if (p.animTimer > 0) {
        p.animTimer -= dt;
        if (p.animTimer <= 0) p.animState = 'idle';
      }
      if (p.shieldTimer > 0) {
        p.shieldTimer -= dt;
        if (p.shieldTimer <= 0) p.shield = 0;
      }
      if (p.dmgReduceTimer > 0) p.dmgReduceTimer = Math.max(0, p.dmgReduceTimer - dt);
      if (p.armorBuffTimer > 0) p.armorBuffTimer = Math.max(0, p.armorBuffTimer - dt);
      if (p.dmgBuffTimer > 0) p.dmgBuffTimer = Math.max(0, p.dmgBuffTimer - dt);
      if (p.speedBuffTimer > 0) p.speedBuffTimer = Math.max(0, p.speedBuffTimer - dt);
      if (p.slowTimer > 0) p.slowTimer = Math.max(0, p.slowTimer - dt);

      if (p.isJimmy) {
        const boss = this.enemies.find((e) => e.isBoss && !e.dead);
        if (!boss) {
          p.downed = true;
          p.hp = 0;
          continue;
        }
        p.mana = Math.min(100, p.mana + 14 * dt);
        if (!boss.casting && boss.stunned <= 0) {
          const len = Math.hypot(p.inputX, p.inputZ);
          if (len > 0.05) {
            const spd = boss.speed * 1.18 * (boss.slowTimer > 0 ? 0.65 : 1.0);
            const vx = (p.inputX / Math.max(1, len)) * spd;
            const vz = (p.inputZ / Math.max(1, len)) * spd;
            boss.x += vx * dt;
            boss.z += vz * dt;
            this.resolveCollisions(boss, boss.radius * 0.85);
            boss.rot = Math.atan2(vx, vz);
            boss.moving = true;
          } else {
            boss.moving = false;
          }
        }
        p.x = boss.x;
        p.z = boss.z;
        p.rot = boss.rot;
        p.hp = boss.hp;
        p.maxHp = boss.maxHp;
        p.downed = false;
        continue;
      }

      if (p.downed) continue;

      // Regeneración de Maná / Fervor
      p.mana = Math.min(p.maxMana, p.mana + (p.stats.manaRegen || 10) * dt);

      // HoT curativo
      if (p.hotTimer > 0) {
        const prevTick = Math.floor(p.hotTimer);
        p.hotTimer -= dt;
        if (Math.floor(p.hotTimer) < prevTick) {
          this.healPlayer(p, null, p.hotPower);
        }
      }

      // Fogata del Hub Seguro cura rápido y rellena frascos
      if (camp && dist(p.x, p.z, camp.x, camp.z) <= 4.2) {
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25 * dt);
        if (p.flasks < 3) p.flasks = 3;
      }

      // DoTs enemigos (quemadura AXE / veneno Cacique)
      if (p.burn > 0) {
        const prev = Math.floor(p.burn);
        p.burn -= dt;
        if (Math.floor(p.burn) < prev) this.damagePlayer(p, Math.round(14 * this.config.bossDmgMult), 'Quemadura AXE');
      }

      // Movimiento
      if (p.dodgeTimer > 0) {
        p.dodgeTimer -= dt;
        p.x += p.dodgeVx * dt;
        p.z += p.dodgeVz * dt;
      } else {
        const len = Math.hypot(p.inputX, p.inputZ);
        if (len > 0.05) {
          const spd = p.stats.moveSpeed
            * (1 + (p.speedBuffTimer > 0 ? p.speedBuff : 0))
            * (p.slowTimer > 0 ? 0.62 : 1.0);
          const vx = (p.inputX / Math.max(1, len)) * spd;
          const vz = (p.inputZ / Math.max(1, len)) * spd;
          p.x += vx * dt;
          p.z += vz * dt;
          if (p.animTimer <= 0) p.rot = Math.atan2(vx, vz);
        }
      }

      this.separateEntityFromEnemies(p, 0.72);
      this.resolveCollisions(p, 0.72);

      // Auto-recoger frascos si caminas encima
      for (let i = this.lootDrops.length - 1; i >= 0; i--) {
        const drop = this.lootDrops[i];
        if (drop.kind === 'flask' && dist(p.x, p.z, drop.x, drop.z) <= 1.5 && p.flasks < 3) {
          this.lootDrops.splice(i, 1);
          p.flasks += 1;
          this.emit('sfx', { sfx: 'loot' });
          this.emit('floater', { x: p.x, y: 2.1, z: p.z, text: '+1 FRASCO', kind: 'heal' });
        }
      }
    }
  }

  pickTargetForEnemy(e) {
    let best = null;
    let bestScore = -1;
    for (const p of this.players.values()) {
      if (p.downed || p.isJimmy) continue;
      const d = dist(e.x, e.z, p.x, p.z);
      if (!e.engaged && d > e.aggroRange) continue;
      const threatVal = e.threat[p.id] || 0;
      const score = threatVal + Math.max(0, 28 - d) * 3;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    if (best) {
      if (!e.engaged) this.alertNearbyPack(e, best);
      e.engaged = true;
    }
    return best;
  }

  updateEnemies(dt) {
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.moving = false;
      if (e.steerTimer > 0) e.steerTimer = Math.max(0, e.steerTimer - dt);
      if (e.strafeTimer > 0) {
        e.strafeTimer -= dt;
        if (e.strafeTimer <= 0) {
          e.strafeSign = -e.strafeSign;
          e.strafeTimer = 1.6 + Math.random() * 2.2;
        }
      }

      if (e.animTimer > 0) {
        e.animTimer -= dt;
        if (e.animTimer <= 0) e.animState = 'idle';
      }
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.vulnTimer > 0) e.vulnTimer = Math.max(0, e.vulnTimer - dt);

      // DoTs del jugador (Sangrado / Peste)
      if (e.bleedTimer > 0 && e.bleedStacks > 0) {
        const prev = Math.floor(e.bleedTimer);
        e.bleedTimer -= dt;
        if (Math.floor(e.bleedTimer) < prev) this.damageEnemy(e, null, e.bleedStacks * 11, false, 0);
        if (e.dead) continue;
      }
      if (e.poisonTimer > 0 && e.poisonStacks > 0) {
        const prev = Math.floor(e.poisonTimer);
        e.poisonTimer -= dt;
        if (Math.floor(e.poisonTimer) < prev) this.damageEnemy(e, null, e.poisonStacks * 10, false, 0);
        if (e.dead) continue;
      }

      if (e.stunned > 0) {
        e.stunned -= dt;
        continue;
      }

      // Casteo en curso (ej. Trago de Cacique de Jimmy)
      if (e.casting) {
        e.casting.elapsed += dt;
        e.animState = 'cast';
        if (e.casting.elapsed >= e.casting.duration) {
          const cast = e.casting;
          e.casting = null;
          if (cast.id === 'cacique_heal') {
            const heal = Math.round(e.maxHp * 0.10);
            e.hp = Math.min(e.maxHp, e.hp + heal);
            this.emit('sfx', { sfx: 'heal' });
            this.emit('floater', { x: e.x, y: 4.7, z: e.z, text: `🍾 +${heal} CACIQUE!`, kind: 'heal' });
            this.emit('chat', { sender: 'FAKE JIMMY', text: '🍾 ¡Ah, qué rico Cacique! Nadie me interrumpió.' });
          }
        }
        continue;
      }

      // Si un jugador controla a Fake Jimmy, omitir la IA automática
      if (e.isBoss && e.controllerId) continue;

      const target = this.pickTargetForEnemy(e);
      if (!target) continue;

      if (e.isBoss && !this.bossStarted) {
        this.bossStarted = true;
        this.emit('sfx', { sfx: 'boss_phase' });
        this.emit('announce', { title: JIMMY_PHASES[0].title, subtitle: JIMMY_PHASES[0].subtitle });
      }

      const dx = target.x - e.x;
      const dz = target.z - e.z;
      const d = Math.hypot(dx, dz) || 0.01;
      e.rot = Math.atan2(dx, dz);

      if (e.cdTimer > 0) e.cdTimer -= dt;
      if (e.specialTimer > 0) e.specialTimer -= dt;

      // Habilidades especiales de Boss Fake Jimmy (3 Fases!)
      if (e.isBoss && e.specialTimer <= 0) {
        this.triggerJimmySpecial(e, target);
        continue;
      }

      // Habilidad especial Mini-Bosses (Licuadora y Rey Cucaracha)
      if (e.type === 'king_roach') {
        if (!e.summonedAdds && e.hp / e.maxHp <= 0.55) {
          e.summonedAdds = true;
          this.emit('floater', { x: e.x, y: 3.1, z: e.z, text: '👑 ¡A MÍ, MIS HORMIGAS!', kind: 'crit' });
          this.emit('chat', { sender: 'REY CUCARACHA', text: '👑 ¡El Rey Cucaracha llama refuerzos!' });
          this.spawnEnemy('ant', e.x + 2.2, e.z - 2.0, e.zone);
          this.spawnEnemy('ant', e.x + 2.2, e.z + 2.0, e.zone);
        }
        if (e.specialTimer <= 0) {
          e.specialTimer = 4.6;
          e.animState = 'cast';
          e.animTimer = 1.15;
          if (Math.random() < 0.55) {
            this.hazards.push({
              id: nextId('hz'),
              kind: 'enemy_slam',
              x: target.x,
              z: target.z,
              shape: 'circle',
              radius: 4.8,
              color: 0xd9a13b,
              opacity: 0.34,
              ttl: 1.2,
              maxTtl: 1.2,
              dmg: Math.round(e.atk * 1.65),
              sourceLabel: 'Pisotón Real'
            });
          } else {
            this.hazards.push({
              id: nextId('hz'),
              kind: 'enemy_cone',
              x: e.x,
              z: e.z,
              shape: 'cone',
              radius: 6.5,
              arc: 1.4,
              angle: Math.atan2(dx, dz),
              color: 0xff8c2b,
              opacity: 0.38,
              ttl: 0.95,
              maxTtl: 0.95,
              dmg: Math.round(e.atk * 1.5),
              sourceLabel: 'Embestida Real'
            });
          }
          continue;
        }
      }

      if (e.type === 'blender' && e.specialTimer <= 0) {
        e.specialTimer = 5.0;
        e.animState = 'cast';
        e.animTimer = 1.3;
        if (Math.random() < 0.55) {
          this.hazards.push({
            id: nextId('hz'),
            kind: 'enemy_slam',
            x: e.x,
            z: e.z,
            shape: 'circle',
            radius: 6.2,
            color: 0xff8c2b,
            opacity: 0.32,
            ttl: 1.25,
            maxTtl: 1.25,
            dmg: Math.round(e.atk * 1.65),
            sourceLabel: 'Licuado Mortal'
          });
        } else {
          // Ráfaga de Cuchillas 360° (6 proyectiles radiales)
          this.emit('floater', { x: e.x, y: 3.4, z: e.z, text: '🔪 ¡RÁFAGA DE CUCHILLAS!', kind: 'crit' });
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2 + e.rot;
            this.projectiles.push({
              id: nextId('pr'),
              fromEnemy: true,
              x: e.x,
              z: e.z,
              vx: Math.sin(a) * 13.5,
              vz: Math.cos(a) * 13.5,
              dmg: Math.round(e.atk * 0.95),
              radius: 0.38,
              color: 0xdce8f8,
              sourceLabel: 'Cuchilla de Licuadora',
              life: 1.5
            });
          }
        }
        continue;
      }

      // Especial Trapo Embrujado (charco tóxico en suelo)
      if (e.type === 'rag' && e.specialTimer <= 0 && d < 13) {
        e.specialTimer = 5.2;
        this.hazards.push({
          id: nextId('hz'),
          kind: 'enemy_puddle',
          x: target.x,
          z: target.z,
          shape: 'circle',
          radius: 3.1,
          color: 0x70d64d,
          opacity: 0.32,
          ttl: 5.0,
          maxTtl: 5.0,
          tickTimer: 0.7,
          tickRate: 0.85,
          dmg: Math.round(e.atk * 0.55),
          sourceLabel: 'Trapo Embrujado'
        });
      }

      // Movimiento inteligente por rol (Kiting, Flanqueo, Steering, Separación)
      const spd = e.speed * (e.slowTimer > 0 ? 0.55 : 1.0);
      const desiredDist = e.attackRange + e.radius * 0.4;
      const nx = dx / d;
      const nz = dz / d;
      const perpX = -nz * e.strafeSign;
      const perpZ = nx * e.strafeSign;

      if (e.role === 'ranged' || e.role === 'caster') {
        const minKeep = e.role === 'caster' ? 6.5 : 5.2;
        if (d < minKeep) {
          // Kitear hacia atrás y lateralmente
          this.moveEnemySmart(e, -nx * 0.85 + perpX * 0.5, -nz * 0.85 + perpZ * 0.5, spd * 0.82, dt);
        } else if (d > desiredDist) {
          this.moveEnemySmart(e, nx, nz, spd, dt);
        } else {
          // Strafe lateral mientras dispara
          this.moveEnemySmart(e, perpX * 0.7, perpZ * 0.7, spd * 0.55, dt);
        }
      } else if (e.type === 'ant' && d > desiredDist) {
        // Flanqueo rápido en diagonal
        const flankFactor = d > 4.2 ? 0.45 : 0.15;
        this.moveEnemySmart(e, nx + perpX * flankFactor, nz + perpZ * flankFactor, spd, dt);
      } else if (d > desiredDist) {
        this.moveEnemySmart(e, nx, nz, spd, dt);
      }

      // Ataque según rol (cucaracha ahora telegrafía un cono frontal!)
      if (d <= desiredDist + 0.55 && e.cdTimer <= 0) {
        e.cdTimer = e.attackCd;
        e.animState = 'attack';
        e.animTimer = 0.35;
        if (e.role === 'ranged' || e.role === 'caster') {
          this.projectiles.push({
            id: nextId('pr'),
            fromEnemy: true,
            x: e.x,
            z: e.z,
            vx: nx * 14,
            vz: nz * 14,
            dmg: e.atk,
            radius: 0.36,
            color: e.role === 'caster' ? 0x8be852 : 0xefe3c8,
            sourceLabel: e.name,
            life: 1.4
          });
        } else if (e.type === 'roach') {
          this.hazards.push({
            id: nextId('hz'),
            kind: 'enemy_cone',
            x: e.x,
            z: e.z,
            shape: 'cone',
            radius: 3.4,
            arc: 1.25,
            angle: Math.atan2(dx, dz),
            color: 0xff453a,
            opacity: 0.36,
            ttl: 0.42,
            maxTtl: 0.42,
            dmg: e.atk,
            sourceLabel: e.name
          });
        } else {
          if (e.isBoss) {
            e.animTimer = 0.48;
            this.emit('sfx', { sfx: 'slash' });
            this.emit('shake', { amount: 0.35 });
            this.emit('vfx', {
              kind: e.phase === 1 ? 'broom_sweep' : (e.phase === 2 ? 'magic_burst' : 'broom_slam'),
              x: e.x, z: e.z, angle: e.rot, radius: 5.8,
              color: e.phase === 1 ? 0xffc84d : (e.phase === 2 ? 0x5ef087 : 0xff5e1a)
            });
          }
          this.damagePlayer(target, e.atk, e.name);
        }
      }
    }
  }

  triggerJimmySpecial(jimmy, target) {
    const alivePlayers = Array.from(this.players.values()).filter((p) => !p.downed);
    const randPlayer = alivePlayers[Math.floor(Math.random() * alivePlayers.length)] || target;

    if (jimmy.phase === 1) {
      // FASE 1: PALO DE ESCOBA
      jimmy.specialTimer = 4.2;
      const roll = Math.random();
      if (roll < 0.5) {
        // Escobazo en cono gigante
        const angle = Math.atan2(target.x - jimmy.x, target.z - jimmy.z);
        jimmy.animState = 'cast';
        jimmy.animTimer = 1.15;
        this.hazards.push({
          id: nextId('hz'),
          kind: 'enemy_cone',
          ownerId: jimmy.id,
          vfxKind: 'broom_sweep',
          x: jimmy.x,
          z: jimmy.z,
          shape: 'cone',
          radius: 9.5,
          arc: 1.55,
          angle,
          color: 0xffb84d,
          opacity: 0.36,
          ttl: 1.15,
          maxTtl: 1.15,
          dmg: Math.round(jimmy.atk * 1.55),
          sourceLabel: 'Escobazo de Jimmy'
        });
      } else {
        // Garrotazo Barrendero sobre objetivo
        jimmy.animState = 'cast';
        jimmy.animTimer = 1.25;
        this.hazards.push({
          id: nextId('hz'),
          kind: 'enemy_slam',
          ownerId: jimmy.id,
          vfxKind: 'broom_slam',
          x: target.x,
          z: target.z,
          shape: 'circle',
          radius: 4.8,
          color: 0xff6b2b,
          opacity: 0.35,
          ttl: 1.25,
          maxTtl: 1.25,
          dmg: Math.round(jimmy.atk * 1.85),
          slow: true,
          sourceLabel: 'Garrotazo Barrendero'
        });
      }
    } else if (jimmy.phase === 2) {
      // FASE 2: LITRO DE CACIQUE
      jimmy.specialTimer = 4.6;
      const roll = Math.random();
      if (roll < 0.32) {
        // Trago de Cacique (INTERRUMPIBLE!)
        jimmy.casting = {
          id: 'cacique_heal',
          name: '🍾 Trago de Cacique (¡INTERRUMPIR!)',
          duration: 3.4,
          elapsed: 0,
          interruptible: true
        };
        this.hazards.push({
          id: nextId('hz'),
          kind: 'visual',
          x: jimmy.x,
          z: jimmy.z,
          shape: 'circle',
          radius: 4.5,
          color: 0xffd633,
          opacity: 0.25,
          ttl: 3.4,
          maxTtl: 3.4
        });
        this.emit('floater', { x: jimmy.x, y: 4.9, z: jimmy.z, text: '🍾 ¡TRAGO DE CACIQUE! ¡STUN!', kind: 'crit' });
      } else if (roll < 0.68) {
        // Charcos tóxicos de Cacique bajo jugadores
        const count = Math.min(3, Math.max(2, alivePlayers.length));
        for (let i = 0; i < count; i++) {
          const pl = alivePlayers[i % alivePlayers.length] || randPlayer;
          this.hazards.push({
            id: nextId('hz'),
            kind: 'enemy_puddle',
            x: pl.x + (Math.random() - 0.5) * 2.5,
            z: pl.z + (Math.random() - 0.5) * 2.5,
            shape: 'circle',
            radius: 3.6,
            color: 0x5be36b,
            opacity: 0.34,
            ttl: 7.5,
            maxTtl: 7.5,
            tickTimer: 0.85,
            tickRate: 0.75,
            dmg: Math.round(jimmy.atk * 0.55),
            sourceLabel: 'Charco de Cacique'
          });
        }
      } else {
        // Ráfaga de Vidrio en abanico (5 botellas)
        const baseA = Math.atan2(target.x - jimmy.x, target.z - jimmy.z);
        for (let i = -2; i <= 2; i++) {
          const a = baseA + i * 0.24;
          this.projectiles.push({
            id: nextId('pr'),
            fromEnemy: true,
            x: jimmy.x,
            z: jimmy.z,
            vx: Math.sin(a) * 15.5,
            vz: Math.cos(a) * 15.5,
            dmg: Math.round(jimmy.atk * 1.15),
            radius: 0.45,
            color: 0x73eb89,
            sourceLabel: 'Ráfaga de Vidrio',
            life: 1.8
          });
        }
      }
    } else {
      // FASE 3: AXE + ENCENDEDOR
      jimmy.specialTimer = 4.5;
      const roll = Math.random();
      if (roll < 0.42) {
        // Lanzallamas Giratorio de AXE!
        const startA = Math.atan2(target.x - jimmy.x, target.z - jimmy.z);
        this.hazards.push({
          id: nextId('hz'),
          kind: 'axe_beam',
          ownerId: jimmy.id,
          x: jimmy.x,
          z: jimmy.z,
          shape: 'beam',
          length: 16.5,
          width: 2.8,
          angle: startA,
          rotSpeed: 1.05,
          color: 0xff621a,
          ttl: 3.8,
          maxTtl: 3.8,
          tickTimer: 0.35,
          tickRate: 0.35,
          dmg: Math.round(jimmy.atk * 0.85),
          sourceLabel: 'Lanzallamas de AXE'
        });
        this.emit('sfx', { sfx: 'fireball' });
        this.emit('floater', { x: jimmy.x, y: 4.8, z: jimmy.z, text: '🔥 ¡LANZALLAMAS AXE!', kind: 'crit' });
      } else if (roll < 0.74) {
        // Nubes Inflamables explosivas por la arena
        for (let i = 0; i < 4; i++) {
          const pl = alivePlayers[i % alivePlayers.length] || randPlayer;
          this.hazards.push({
            id: nextId('hz'),
            kind: 'enemy_slam',
            x: clamp(pl.x + (Math.random() - 0.5) * 6, 59, 93),
            z: clamp(pl.z + (Math.random() - 0.5) * 6, -23, 23),
            shape: 'circle',
            radius: 4.3,
            color: 0xff5a1f,
            opacity: 0.35,
            ttl: 1.45,
            maxTtl: 1.45,
            dmg: Math.round(jimmy.atk * 1.7),
            burn: 4.0,
            sourceLabel: 'Nube Inflamable AXE'
          });
        }
      } else {
        // Infierno del Mullet (gran nova alrededor de Jimmy)
        this.hazards.push({
          id: nextId('hz'),
          kind: 'enemy_slam',
          x: jimmy.x,
          z: jimmy.z,
          shape: 'circle',
          radius: 10.5,
          color: 0xff2f1f,
          opacity: 0.36,
          ttl: 1.65,
          maxTtl: 1.65,
          dmg: Math.round(jimmy.atk * 2.15),
          burn: 5.0,
          sourceLabel: 'Infierno del Mullet'
        });
        this.emit('floater', { x: jimmy.x, y: 4.8, z: jimmy.z, text: '🔥 ¡INFIERNO DEL MULLET! ¡SALGAN!', kind: 'crit' });
      }
    }
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.z += pr.vz * dt;

      // Colisión con límites / obstáculos
      let hitWall = pr.life <= 0 || pr.x < WORLD_BOUNDS.minX || pr.x > WORLD_BOUNDS.maxX || pr.z < WORLD_BOUNDS.minZ || pr.z > WORLD_BOUNDS.maxZ;
      if (!hitWall) {
        for (const ob of WORLD_OBSTACLES) {
          if (Math.abs(pr.x - ob.x) < ob.hw && Math.abs(pr.z - ob.z) < ob.hd) {
            hitWall = true;
            break;
          }
        }
      }

      if (pr.fromEnemy) {
        for (const p of this.players.values()) {
          if (p.downed) continue;
          if (dist(pr.x, pr.z, p.x, p.z) <= pr.radius + 0.72) {
            this.damagePlayer(p, pr.dmg, pr.sourceLabel);
            hitWall = true;
            break;
          }
        }
      } else {
        const owner = this.players.get(pr.ownerId);
        for (const e of this.enemies) {
          if (e.dead || pr.hitIds.includes(e.id)) continue;
          if (dist(pr.x, pr.z, e.x, e.z) <= pr.radius + e.radius) {
            pr.hitIds.push(e.id);
            if (pr.blastRadius > 0) {
              this.spawnVisualHazard({ x: pr.x, z: pr.z, shape: 'circle', radius: pr.blastRadius, color: 0xff7722, ttl: 0.35 });
              this.emit('burst', { x: pr.x, y: 1.0, z: pr.z, color: 0xff7722, count: 16 });
              for (const e2 of this.enemies) {
                if (!e2.dead && dist(pr.x, pr.z, e2.x, e2.z) <= pr.blastRadius + e2.radius) {
                  this.damageEnemy(e2, owner, pr.dmg, pr.isCrit, owner?.stats?.threatMult || 1);
                }
              }
              hitWall = true;
              break;
            } else {
              this.damageEnemy(e, owner, pr.dmg, pr.isCrit, owner?.stats?.threatMult || 1);
              if (pr.poison) {
                e.poisonStacks = Math.min(5, e.poisonStacks + pr.poison);
                e.poisonTimer = 6.0;
              }
              if (!pr.pierce) {
                hitWall = true;
                break;
              }
            }
          }
        }
      }

      if (hitWall) this.projectiles.splice(i, 1);
    }
  }

  updateHazards(dt) {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      hz.ttl -= dt;

      if (hz.kind === 'axe_beam') {
        const boss = this.enemies.find((e) => e.id === hz.ownerId && !e.dead);
        if (!boss) {
          this.hazards.splice(i, 1);
          continue;
        }
        hz.x = boss.x;
        hz.z = boss.z;
        hz.angle += hz.rotSpeed * dt;
        hz.tickTimer -= dt;
        if (hz.tickTimer <= 0) {
          hz.tickTimer = hz.tickRate;
          const bx = Math.sin(hz.angle);
          const bz = Math.cos(hz.angle);
          for (const p of this.players.values()) {
            if (p.downed) continue;
            const px = p.x - hz.x;
            const pz = p.z - hz.z;
            const proj = px * bx + pz * bz;
            if (proj > 0 && proj < hz.length) {
              const perp = Math.abs(px * bz - pz * bx);
              if (perp <= hz.width * 0.55 + 0.5) {
                this.damagePlayer(p, hz.dmg, hz.sourceLabel);
                p.burn = Math.max(p.burn, 3.0);
              }
            }
          }
        }
      } else if (hz.kind === 'enemy_puddle') {
        hz.tickTimer -= dt;
        if (hz.tickTimer <= 0) {
          hz.tickTimer = hz.tickRate;
          for (const p of this.players.values()) {
            if (!p.downed && dist(hz.x, hz.z, p.x, p.z) <= hz.radius) {
              this.damagePlayer(p, hz.dmg, hz.sourceLabel);
            }
          }
        }
      } else if (hz.kind === 'heal_zone') {
        hz.tickTimer -= dt;
        if (hz.tickTimer <= 0) {
          hz.tickTimer = hz.tickRate;
          const healer = this.players.get(hz.ownerId);
          for (const p of this.players.values()) {
            if (!p.downed && dist(hz.x, hz.z, p.x, p.z) <= hz.radius) {
              this.healPlayer(p, healer, hz.power);
            }
          }
        }
      } else if (hz.kind === 'player_dot') {
        hz.tickTimer -= dt;
        if (hz.tickTimer <= 0) {
          hz.tickTimer = hz.tickRate;
          const owner = this.players.get(hz.ownerId);
          for (const e of this.enemies) {
            if (!e.dead && dist(hz.x, hz.z, e.x, e.z) <= hz.radius + e.radius) {
              this.damageEnemy(e, owner, hz.power, false, owner?.stats?.threatMult || 1);
              if (hz.slow) e.slowTimer = Math.max(e.slowTimer, 1.5);
            }
          }
        }
      }

      if (hz.ttl <= 0) {
        if (hz.kind === 'enemy_slam') {
          if (hz.ownerId) {
            const owner = this.enemies.find((en) => en.id === hz.ownerId && !en.dead);
            if (owner) { owner.animState = 'attack'; owner.animTimer = 0.55; }
          }
          this.emit('sfx', { sfx: 'boss_slam' });
          this.emit('shake', { amount: 0.75 });
          this.emit('vfx', { kind: hz.vfxKind || 'broom_slam', x: hz.x, z: hz.z, radius: hz.radius, color: hz.color });
          this.emit('burst', { x: hz.x, y: 0.8, z: hz.z, color: hz.color, count: 16 });
          for (const p of this.players.values()) {
            if (!p.downed && dist(hz.x, hz.z, p.x, p.z) <= hz.radius) {
              this.damagePlayer(p, hz.dmg, hz.sourceLabel);
              if (hz.slow) p.slowTimer = Math.max(p.slowTimer, 2.5);
              if (hz.burn) p.burn = Math.max(p.burn, hz.burn);
            }
          }
        } else if (hz.kind === 'enemy_cone') {
          if (hz.ownerId) {
            const owner = this.enemies.find((en) => en.id === hz.ownerId && !en.dead);
            if (owner) { owner.animState = 'attack'; owner.animTimer = 0.55; }
          }
          this.emit('sfx', { sfx: 'boss_slam' });
          this.emit('shake', { amount: hz.vfxKind === 'broom_sweep' ? 0.65 : 0.3 });
          this.emit('vfx', { kind: hz.vfxKind || 'rat_slash', x: hz.x, z: hz.z, angle: hz.angle, radius: hz.radius, color: hz.color });
          for (const p of this.players.values()) {
            if (p.downed) continue;
            const d = dist(hz.x, hz.z, p.x, p.z);
            if (d <= hz.radius) {
              const a = Math.atan2(p.x - hz.x, p.z - hz.z);
              if (Math.abs(angleDiff(a, hz.angle)) <= hz.arc * 0.55) {
                this.damagePlayer(p, hz.dmg, hz.sourceLabel);
              }
            }
          }
        } else if (hz.kind === 'player_meteor') {
          const owner = this.players.get(hz.ownerId);
          this.emit('sfx', { sfx: 'fireball' });
          this.emit('shake', { amount: 0.9 });
          this.emit('burst', { x: hz.x, y: 1.2, z: hz.z, color: 0xff8024, count: 28 });
          for (const e of this.enemies) {
            if (!e.dead && dist(hz.x, hz.z, e.x, e.z) <= hz.radius + e.radius) {
              this.damageEnemy(e, owner, hz.power, hz.isCrit, 1.4);
              if (hz.stun) this.stunOrInterruptEnemy(e, hz.stun, hz.interrupt);
            }
          }
        }
        this.hazards.splice(i, 1);
      }
    }
  }

  updateSummons(dt) {
    for (let i = this.summons.length - 1; i >= 0; i--) {
      const su = this.summons[i];
      su.life -= dt;
      if (su.hitCd > 0) su.hitCd -= dt;
      if (su.life <= 0) {
        this.summons.splice(i, 1);
        continue;
      }
      // Buscar enemigo más cercano
      let nearest = null;
      let bestD = 18;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = dist(su.x, su.z, e.x, e.z);
        if (d < bestD) {
          bestD = d;
          nearest = e;
        }
      }
      if (nearest) {
        const dx = nearest.x - su.x;
        const dz = nearest.z - su.z;
        const d = Math.hypot(dx, dz) || 0.01;
        su.x += (dx / d) * 11 * dt;
        su.z += (dz / d) * 11 * dt;
        if (d <= nearest.radius + 0.8) {
          const owner = this.players.get(su.ownerId);
          if (su.kind === 'kamikaze') {
            this.emit('sfx', { sfx: 'fireball' });
            this.emit('burst', { x: su.x, y: 0.8, z: su.z, color: 0xff7b24, count: 14 });
            for (const e2 of this.enemies) {
              if (!e2.dead && dist(su.x, su.z, e2.x, e2.z) <= su.blastRadius + e2.radius) {
                this.damageEnemy(e2, owner, su.dmg, false, 0.8);
              }
            }
            this.summons.splice(i, 1);
          } else if (su.hitCd <= 0) {
            su.hitCd = 0.65;
            this.damageEnemy(nearest, owner, su.dmg, false, 0.7);
          }
        }
      }
    }
  }

  // ---- SNAPSHOT COMPACTO PARA RENDER Y MULTIPLAYER WEBRTC ----
  getSnapshot() {
    const boss = this.enemies.find((e) => e.isBoss && !e.dead) || null;
    const zone2Left = this.enemies.filter((e) => !e.dead && e.zone === 2).length;
    const zone3Left = this.enemies.filter((e) => !e.dead && e.zone === 3).length;
    const zone4Left = this.enemies.filter((e) => !e.dead && e.zone === 4).length;
    const zone5Left = this.enemies.filter((e) => !e.dead && e.zone === 5).length;
    const jimmyCtrl = boss?.controllerId ? this.players.get(boss.controllerId) : null;
    let objective = 'Avanza hacia el Este (→) para invadir la cocina.';
    if (this.matchState === 'victory') objective = '🥖 ¡Fake Jimmy derrotado! Reclama el loot y el Bollo de Pan.';
    else if (this.matchState === 'wipe') objective = '💀 Wipe de la guild. El Host puede reiniciar la incursión.';
    else if (zone2Left > 0) objective = `Zona 2 · Bodega de Harina: derrota ${zone2Left} enemigos para abrir el Fregadero.`;
    else if (zone3Left > 0) objective = `Zona 3 · Fregadero Tóxico: derrota al Rey Cucaracha y ${zone3Left} enemigos.`;
    else if (zone4Left > 0) objective = `Zona 4 · Salón del Banquete: derrota ${zone4Left} enemigos para abrir la Isla.`;
    else if (zone5Left > 0) objective = `Zona 5 · Isla de Cuchillos: derrota a Chef Licuadora y ${zone5Left} enemigos.`;
    else if (boss) objective = `Zona 6 · Altar del Horno: ¡Derrota a ${jimmyCtrl ? `${jimmyCtrl.name} (FAKE JIMMY)` : JIMMY_PHASES[(boss.phase || 1) - 1].title}!`;

    const sc = this.computePartyScaling(this.players.size);
    return {
      time: Number(this.time.toFixed(2)),
      runElapsed: Math.round(this.runElapsed),
      matchState: this.matchState,
      objective,
      partyScale: sc,
      configSummary: {
        difficulty: this.config.difficulty,
        jimmyMode: this.config.jimmyMode || 'ai',
        jimmyPlayerId: this.config.jimmyPlayerId || '',
        startAtBoss: Boolean(this.config.startAtBoss),
        maxPlayers: this.config.maxPlayers || 8
      },
      openGates: [...this.openGates],
      openedChests: [...this.openedChests],
      boss: boss ? {
        id: boss.id,
        name: jimmyCtrl ? `${jimmyCtrl.name} · ${JIMMY_PHASES[(boss.phase || 1) - 1].title}` : JIMMY_PHASES[(boss.phase || 1) - 1].title,
        phase: boss.phase,
        hp: boss.hp,
        maxHp: boss.maxHp,
        engaged: boss.engaged,
        controllerId: boss.controllerId || null,
        casting: boss.casting ? {
          name: boss.casting.name,
          progress: clamp(boss.casting.elapsed / boss.casting.duration, 0, 1),
          interruptible: boss.casting.interruptible
        } : null
      } : null,
      players: Array.from(this.players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        classId: p.classId,
        isJimmy: Boolean(p.isJimmy),
        level: p.level,
        appearance: p.appearance,
        equipVis: p.equipVis || {},
        x: Number(p.x.toFixed(2)),
        z: Number(p.z.toFixed(2)),
        rot: Number(p.rot.toFixed(2)),
        hp: Math.round(p.hp),
        maxHp: p.maxHp,
        mana: Math.round(p.mana),
        maxMana: p.maxMana,
        shield: Math.round(p.shield),
        flasks: p.flasks,
        flaskCd: Number(p.flaskCd.toFixed(2)),
        dodgeCd: Number(p.dodgeCd.toFixed(2)),
        cooldowns: p.cooldowns.map((c) => Number(c.toFixed(2))),
        downed: p.downed,
        animState: p.animState,
        buffed: p.dmgBuffTimer > 0,
        burning: p.burn > 0
      })),
      enemies: this.enemies.filter((e) => !e.dead).map((e) => ({
        id: e.id,
        type: e.type,
        name: e.name,
        x: Number(e.x.toFixed(2)),
        z: Number(e.z.toFixed(2)),
        rot: Number(e.rot.toFixed(2)),
        hp: e.hp,
        maxHp: e.maxHp,
        phase: e.phase,
        elite: e.elite,
        isBoss: e.isBoss,
        stunned: Number(e.stunned.toFixed(2)),
        animState: e.animState,
        moving: Boolean(e.moving)
      })),
      projectiles: this.projectiles.map((pr) => ({
        id: pr.id,
        x: Number(pr.x.toFixed(2)),
        z: Number(pr.z.toFixed(2)),
        radius: pr.radius,
        color: pr.color
      })),
      summons: this.summons.map((su) => ({
        id: su.id,
        kind: su.kind,
        x: Number(su.x.toFixed(2)),
        z: Number(su.z.toFixed(2))
      })),
      hazards: this.hazards.map((hz) => ({
        id: hz.id,
        x: Number(hz.x.toFixed(2)),
        z: Number(hz.z.toFixed(2)),
        shape: hz.shape,
        radius: hz.radius,
        arc: hz.arc,
        length: hz.length,
        width: hz.width,
        angle: Number((hz.angle || 0).toFixed(2)),
        color: hz.color,
        opacity: hz.opacity,
        progress: hz.maxTtl ? 1 - clamp(hz.ttl / hz.maxTtl, 0, 1) : 1
      })),
      lootDrops: this.lootDrops.map((d) => ({
        id: d.id,
        kind: d.kind,
        rarity: d.rarity,
        slot: d.item?.slot || '',
        name: d.item?.name || 'Frasco Biliar',
        x: Number(d.x.toFixed(2)),
        z: Number(d.z.toFixed(2))
      }))
    };
  }
}
