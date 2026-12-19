// ============================================================================
// DISEÑO DE LA DUNGEON: LA COCINA DE FAKE JIMMY (6 ZONAS · 280M x 72M · 1:1)
// ============================================================================

export const DIFFICULTY_PRESETS = {
  normal: {
    id: 'normal',
    name: 'Normal (Merienda)',
    desc: 'Ideal para recorrer las 6 salas y farmear equipo inicial.',
    bossHpMult: 1.0,
    bossDmgMult: 1.0,
    mobHpMult: 1.0,
    mobDmgMult: 1.0,
    dropRateMult: 1.0,
    itemLevel: 1
  },
  heroic: {
    id: 'heroic',
    name: 'Heroico (Cena Pesada)',
    desc: 'Más vida y daño en packs, mini-bosses y Fake Jimmy. +45% mejor loot.',
    bossHpMult: 1.65,
    bossDmgMult: 1.35,
    mobHpMult: 1.45,
    mobDmgMult: 1.25,
    dropRateMult: 1.45,
    itemLevel: 3
  },
  mythic: {
    id: 'mythic',
    name: 'Mítico (Asedio del Pan)',
    desc: 'Requiere tanqueo real, interrupciones a Cacique y curas coordinadas. +100% loot.',
    bossHpMult: 2.5,
    bossDmgMult: 1.75,
    mobHpMult: 2.1,
    mobDmgMult: 1.55,
    dropRateMult: 2.0,
    itemLevel: 5
  },
  nightmare: {
    id: 'nightmare',
    name: 'Pesadilla (Condón Seguro)',
    desc: 'Fake Jimmy en modo dios gamer. Máximo loot legendario y gloria eterna.',
    bossHpMult: 3.8,
    bossDmgMult: 2.3,
    mobHpMult: 3.0,
    mobDmgMult: 2.0,
    dropRateMult: 2.8,
    itemLevel: 8
  }
};

export const DEFAULT_HOST_CONFIG = {
  guildName: 'Hermandad del Bollo',
  difficulty: 'normal',
  bossHpMult: 1.0,
  bossDmgMult: 1.0,
  mobHpMult: 1.0,
  mobDmgMult: 1.0,
  dropRateMult: 1.0,
  itemLevel: 1,
  maxPlayers: 8,
  reviveTime: 2.5,
  startAtBoss: false,
  // Control de Fake Jimmy: 'ai' (IA clásica) | 'random' (Jugador aleatorio si 2+) | 'select' (Elegido por Host si 2+)
  jimmyMode: 'ai',
  jimmyPlayerId: ''
};

// Límites totales de la mega cocina (280m x 72m · 6 zonas completas!)
export const WORLD_BOUNDS = {
  minX: -140,
  maxX: 140,
  minZ: -36,
  maxZ: 36
};

export const HUB_SPAWN = { x: -128, z: 0 };
export const BOSS_STAGING_SPAWN = { x: 98, z: 0 };
export const JIMMY_ARENA_SPAWN = { x: 118, z: 0 };
export const BOLLO_ALTAR_POS = { x: 134, z: 0 };

// Habilidades jugables cuando un jugador controla a FAKE JIMMY (requiere 2+ jugadores)
export const JIMMY_PLAYER_SKILLS = [
  { id: 'j_sweep', key: '1', name: 'Barrido de Escoba', cooldown: 0.7, manaCost: 0, desc: 'Amplio barrido frontal hacia el cursor. Escala con tu fase actual.' },
  { id: 'j_slam',  key: '2', name: 'Aplastamiento Sísmico', cooldown: 4.0, manaCost: 18, desc: 'Golpea el suelo causando daño masivo en área y empuje a las ratas.' },
  { id: 'j_dash',  key: '3', name: 'Embestida Metalera', cooldown: 5.5, manaCost: 22, desc: 'Carga brutal hacia el cursor arrollando a todas las ratas en tu camino.' },
  { id: 'j_cacique', key: '4', name: 'Trago de Cacique', cooldown: 11.0, manaCost: 25, desc: 'Canaliza 2s (interrumpible!) para curarte 14% PV y soltar charcos tóxicos.' },
  { id: 'j_axe',   key: '5', name: 'Lanzallamas AXE', cooldown: 6.5, manaCost: 30, desc: 'Llamarada infernal hacia el cursor que quema a las ratas.' },
  { id: 'j_plague', key: '6', name: '¡Plaga de Cocina!', cooldown: 18.0, manaCost: 45, isUltimate: true, desc: 'Invoca 3 cucarachas/hormigas rabiosas para cazar a los invasores.' }
];

// Muros divisorios, islas, pilares y obstáculos sólidos (render + colisión 1:1)
export const WORLD_OBSTACLES = [
  // ---- ZONA 1 (Hub: -140..-104) -> ZONA 2 (Bodega: -104..-56) ----
  { id: 'wall_1_top', x: -104, z: -23.5, hw: 1.5, hd: 12.5, height: 8.5, kind: 'wall' },
  { id: 'wall_1_bot', x: -104, z: 23.5,  hw: 1.5, hd: 12.5, height: 8.5, kind: 'wall' },

  // ---- ZONA 2: Bodega de Harina y Granos (-104..-56) ----
  { id: 'crate_z2a', x: -88, z: -14, hw: 3.0, hd: 2.6, height: 3.4, kind: 'crate' },
  { id: 'crate_z2b', x: -78, z: 13,  hw: 3.2, hd: 2.6, height: 3.2, kind: 'crate' },
  { id: 'crate_z2c', x: -67, z: -11, hw: 2.8, hd: 2.4, height: 3.0, kind: 'crate' },
  { id: 'pillar_z2', x: -78, z: -2,  hw: 1.8, hd: 1.8, height: 7.5, kind: 'pillar' },

  // Divisor Zona 2 -> Zona 3 (Fregadero Tóxico: -56..-8)
  { id: 'wall_2_top', x: -56, z: -23.5, hw: 1.5, hd: 12.5, height: 8.5, kind: 'wall' },
  { id: 'wall_2_bot', x: -56, z: 23.5,  hw: 1.5, hd: 12.5, height: 8.5, kind: 'wall' },

  // ---- ZONA 3: Fregadero Tóxico (-56..-8) ----
  { id: 'sink_table_a', x: -39, z: -15, hw: 4.2, hd: 2.8, height: 3.2, kind: 'crate' },
  { id: 'sink_table_b', x: -24, z: 15,  hw: 4.2, hd: 2.8, height: 3.2, kind: 'crate' },
  { id: 'pillar_z3a',   x: -40, z: 2,   hw: 1.8, hd: 1.8, height: 7.4, kind: 'pillar' },
  { id: 'pillar_z3b',   x: -22, z: -2,  hw: 1.8, hd: 1.8, height: 7.4, kind: 'pillar' },

  // Divisor Zona 3 -> Zona 4 (Salón del Banquete Maldito: -8..42)
  { id: 'wall_3_top', x: -8, z: -23.5, hw: 1.5, hd: 12.5, height: 8.6, kind: 'wall' },
  { id: 'wall_3_bot', x: -8, z: 23.5,  hw: 1.5, hd: 12.5, height: 8.6, kind: 'wall' },

  // ---- ZONA 4: Salón del Banquete Maldito (-8..42) ----
  { id: 'banquet_a',  x: 10, z: -14, hw: 5.5, hd: 2.6, height: 2.8, kind: 'crate' },
  { id: 'banquet_b',  x: 10, z: 14,  hw: 5.5, hd: 2.6, height: 2.8, kind: 'crate' },
  { id: 'banquet_c',  x: 28, z: 0,   hw: 4.2, hd: 3.2, height: 3.0, kind: 'island' },
  { id: 'pillar_z4a', x: 20, z: -22, hw: 1.7, hd: 1.7, height: 7.6, kind: 'pillar' },
  { id: 'pillar_z4b', x: 20, z: 22,  hw: 1.7, hd: 1.7, height: 7.6, kind: 'pillar' },

  // Divisor Zona 4 -> Zona 5 (Gran Isla de Cuchillos: 42..92)
  { id: 'wall_4_top', x: 42, z: -23.5, hw: 1.5, hd: 12.5, height: 8.8, kind: 'wall' },
  { id: 'wall_4_bot', x: 42, z: 23.5,  hw: 1.5, hd: 12.5, height: 8.8, kind: 'wall' },

  // ---- ZONA 5: Gran Isla de los Cuchillos (42..92) ----
  { id: 'island_5',   x: 66, z: 0,   hw: 6.2, hd: 4.5, height: 3.6, kind: 'island' },
  { id: 'crate_z5a',  x: 54, z: -16, hw: 2.8, hd: 2.4, height: 3.2, kind: 'crate' },
  { id: 'crate_z5b',  x: 78, z: 16,  hw: 2.8, hd: 2.4, height: 3.2, kind: 'crate' },

  // Divisor Zona 5 -> Zona 6 (Altar Infernal de Fake Jimmy: 92..140)
  { id: 'wall_5_top', x: 92, z: -23.5, hw: 1.6, hd: 12.5, height: 9.2, kind: 'wall' },
  { id: 'wall_5_bot', x: 92, z: 23.5,  hw: 1.6, hd: 12.5, height: 9.2, kind: 'wall' },

  // ---- ZONA 6: Arena Infernal de Fake Jimmy (92..140) ----
  { id: 'pillar_nw', x: 106, z: -15, hw: 1.8, hd: 1.8, height: 8.8, kind: 'pillar' },
  { id: 'pillar_sw', x: 106, z: 15,  hw: 1.8, hd: 1.8, height: 8.8, kind: 'pillar' },
  { id: 'pillar_ne', x: 125, z: -15, hw: 1.8, hd: 1.8, height: 8.8, kind: 'pillar' },
  { id: 'pillar_se', x: 125, z: 15,  hw: 1.8, hd: 1.8, height: 8.8, kind: 'pillar' }
];

// Props sólidos (render pixel-art 2.5D + colisión exacta!)
export const SOLID_PROP_PLACEMENTS = [
  // Zona 1: Hub
  { key: 'lantern_standing', height: 2.8, x: -133, z: -6,  hw: 0.7, hd: 0.7 },
  { key: 'lantern_standing', height: 2.8, x: -133, z: 6,   hw: 0.7, hd: 0.7 },
  { key: 'barrel_large',     height: 2.4, x: -135, z: -14, hw: 1.1, hd: 1.1 },
  { key: 'keg',              height: 2.5, x: -135, z: 14,  hw: 1.1, hd: 1.1 },
  { key: 'crate_buns',       height: 2.2, x: -132, z: 24,  hw: 1.3, hd: 1.3 },
  { key: 'crates_stacked',   height: 3.1, x: -132, z: -24, hw: 1.5, hd: 1.5 },
  { key: 'table_long',       height: 2.2, x: -116, z: -24, hw: 2.4, hd: 1.3 },
  { key: 'candle',           height: 1.4, x: -116, z: 24,  hw: 0.9, hd: 0.9 },

  // Zona 2: Bodega
  { key: 'crate_buns',       height: 2.3, x: -95, z: -28, hw: 1.3, hd: 1.3 },
  { key: 'barrel_large',     height: 2.5, x: -82, z: 28,  hw: 1.2, hd: 1.2 },
  { key: 'crates_stacked',   height: 3.0, x: -64, z: -27, hw: 1.5, hd: 1.5 },
  { key: 'barrel_large',     height: 2.5, x: -64, z: 26,  hw: 1.2, hd: 1.2 },

  // Zona 3: Fregadero
  { key: 'pot',              height: 2.4, x: -48, z: -27, hw: 1.2, hd: 1.2 },
  { key: 'barrel_large',     height: 2.5, x: -46, z: 27,  hw: 1.2, hd: 1.2 },
  { key: 'post_lantern',     height: 3.6, x: -30, z: -25, hw: 0.7, hd: 0.7 },
  { key: 'post_lantern',     height: 3.6, x: -16, z: 25,  hw: 0.7, hd: 0.7 },

  // Zona 4: Salón del Banquete Maldito
  { key: 'candle',           height: 1.8, x: 2,  z: -28, hw: 0.8, hd: 0.8 },
  { key: 'candle',           height: 1.8, x: 2,  z: 28,  hw: 0.8, hd: 0.8 },
  { key: 'table_long',       height: 2.4, x: 34, z: -26, hw: 2.2, hd: 1.2 },
  { key: 'table_long',       height: 2.4, x: 34, z: 26,  hw: 2.2, hd: 1.2 },
  { key: 'pot',              height: 2.4, x: 18, z: 0,   hw: 1.1, hd: 1.1 },

  // Zona 5: Isla de los Cuchillos
  { key: 'post_lantern',     height: 3.8, x: 50, z: -27, hw: 0.7, hd: 0.7 },
  { key: 'post_lantern',     height: 3.8, x: 50, z: 27,  hw: 0.7, hd: 0.7 },
  { key: 'pot',              height: 2.6, x: 66, z: -26, hw: 1.2, hd: 1.2 },
  { key: 'crate_buns',       height: 2.3, x: 84, z: 26,  hw: 1.3, hd: 1.3 },

  // Zona 6: Altar Infernal
  { key: 'post_lantern',     height: 3.8, x: 98,  z: -12, hw: 0.7, hd: 0.7 },
  { key: 'post_lantern',     height: 3.8, x: 98,  z: 12,  hw: 0.7, hd: 0.7 },
  { key: 'barrel_large',     height: 2.5, x: 131, z: -26, hw: 1.2, hd: 1.2 },
  { key: 'barrel_large',     height: 2.5, x: 131, z: 26,  hw: 1.2, hd: 1.2 },
  { key: null,               x: BOLLO_ALTAR_POS.x, z: BOLLO_ALTAR_POS.z, hw: 1.7, hd: 1.7 }
];

// 4 Compuertas dinámicas a lo largo de las 6 zonas
export const DUNGEON_GATES = [
  { id: 'gate_bodega',  x: -56, z: 0, hw: 1.0, hd: 11.0, requiredZone: 2, label: 'Reja del Fregadero Tóxico' },
  { id: 'gate_sink',    x: -8,  z: 0, hw: 1.0, hd: 11.0, requiredZone: 3, label: 'Puerta del Salón del Banquete' },
  { id: 'gate_banquet', x: 42,  z: 0, hw: 1.0, hd: 11.0, requiredZone: 4, label: 'Reja de la Isla de Cuchillos' },
  { id: 'gate_boss',    x: 92,  z: 0, hw: 1.0, hd: 11.0, requiredZone: 5, label: 'Portón del Altar de Fake Jimmy' }
];

// Estaciones interactivas + 8 Cofres repartidos por las 6 salas
export const INTERACTABLES = [
  { id: 'anvil',     kind: 'anvil',     x: -124, z: -12, hw: 1.25, hd: 0.75, label: 'Yunque de Encantamientos [E]' },
  { id: 'guildbank', kind: 'guildbank', x: -124, z: 12,  hw: 1.25, hd: 0.95, label: 'Baúl Compartido de la Guild [E]' },
  { id: 'campfire',  kind: 'campfire',  x: -120, z: 0,   hw: 0,    hd: 0,    label: 'Fogata de Grasa (Cura pasiva)' },
  { id: 'chest_z2a', kind: 'chest',     x: -86,  z: -26, hw: 0.95, hd: 0.75, zone: 2, label: 'Cofre de Harina [E]' },
  { id: 'chest_z2b', kind: 'chest',     x: -66,  z: 24,  hw: 0.95, hd: 0.75, zone: 2, label: 'Cofre de los Granos [E]' },
  { id: 'chest_z3a', kind: 'chest',     x: -36,  z: 26,  hw: 0.95, hd: 0.75, zone: 3, label: 'Cofre del Fregadero [E]' },
  { id: 'chest_z4a', kind: 'chest',     x: 10,   z: -27, hw: 0.95, hd: 0.75, zone: 4, label: 'Cofre del Banquete [E]' },
  { id: 'chest_z4b', kind: 'chest',     x: 32,   z: 24,  hw: 0.95, hd: 0.75, zone: 4, label: 'Cofre del Candelabro [E]' },
  { id: 'chest_z5a', kind: 'chest',     x: 66,   z: -26, hw: 0.95, hd: 0.75, zone: 5, label: 'Cofre del Cuchillero [E]' },
  { id: 'chest_z5b', kind: 'chest',     x: 84,   z: -22, hw: 0.95, hd: 0.75, zone: 5, label: 'Cofre Dorado de la Isla [E]' }
];

// Definición de enemigos
export const ENEMY_DEFS = {
  roach: {
    type: 'roach',
    name: 'Cucaracha Blindada',
    hp: 185, atk: 14, speed: 4.5, attackRange: 2.6, aggroRange: 14, attackCd: 1.5, radius: 1.05, xp: 38, role: 'melee'
  },
  ant: {
    type: 'ant',
    name: 'Hormiga Carnicera',
    hp: 105, atk: 10, speed: 6.2, attackRange: 2.1, aggroRange: 15, attackCd: 1.05, radius: 0.78, xp: 25, role: 'swarmer'
  },
  moth: {
    type: 'moth',
    name: 'Polilla de Harina',
    hp: 135, atk: 15, speed: 4.1, attackRange: 11.5, aggroRange: 16, attackCd: 2.1, radius: 0.92, xp: 35, role: 'ranged'
  },
  rag: {
    type: 'rag',
    name: 'Trapo Embrujado',
    hp: 360, atk: 26, speed: 3.9, attackRange: 10.0, aggroRange: 16, attackCd: 2.35, radius: 1.25, xp: 72, role: 'caster', elite: true
  },
  king_roach: {
    type: 'king_roach',
    name: 'Rey Cucaracha (Mini-Boss)',
    hp: 980, atk: 34, speed: 4.3, attackRange: 3.4, aggroRange: 16, attackCd: 1.65, radius: 1.75, xp: 165, role: 'miniboss', elite: true
  },
  blender: {
    type: 'blender',
    name: 'Chef Licuadora (Mini-Boss)',
    hp: 1320, atk: 38, speed: 4.4, attackRange: 3.6, aggroRange: 16, attackCd: 1.7, radius: 1.85, xp: 210, role: 'miniboss', elite: true
  },
  jimmy: {
    type: 'jimmy',
    name: 'FAKE JIMMY',
    hp: 3800, atk: 46, speed: 4.9, attackRange: 4.5, aggroRange: 16, attackCd: 1.5, radius: 2.15, xp: 700, role: 'boss', isBoss: true
  }
};

export const JIMMY_PHASES = [
  { phase: 1, id: 'broom', threshold: 1.0, title: 'Fake Jimmy · Custodio del Palo de Escoba', subtitle: 'Fase I · "¡Fuera de mi cocina, ratas!"', color: '#d99a4e' },
  { phase: 2, id: 'cacique', threshold: 0.66, title: 'Fake Jimmy · Apóstol del Litro de Cacique', subtitle: 'Fase II · ¡Interrumpe su Trago de Cacique o se curará!', color: '#73d66b' },
  { phase: 3, id: 'axe', threshold: 0.33, title: 'Fake Jimmy · Inquisidor del AXE y Encendedor', subtitle: 'Fase III · ¡Esquiva el Lanzallamas Giratorio y el Infierno del Mullet!', color: '#ff5d2e' }
];

// 46 Enemigos + 2 Mini-Bosses + Boss Fake Jimmy = ¡49 combates épicos en 6 salas!
export function buildDungeonSpawns() {
  return [
    // ==== ZONA 2: BODEGA DE HARINA Y GRANOS (12 enemigos) ====
    { type: 'ant',   x: -96, z: -6,  zone: 2 },
    { type: 'ant',   x: -95, z: 5,   zone: 2 },
    { type: 'roach', x: -93, z: 0,   zone: 2 },
    { type: 'roach', x: -84, z: -7,  zone: 2 },
    { type: 'moth',  x: -82, z: -18, zone: 2 },
    { type: 'ant',   x: -82, z: 4,   zone: 2 },
    { type: 'ant',   x: -74, z: 6,   zone: 2 },
    { type: 'roach', x: -72, z: -16, zone: 2 },
    { type: 'roach', x: -67, z: 14,  zone: 2 },
    { type: 'moth',  x: -63, z: 10,  zone: 2 },
    { type: 'roach', x: -62, z: -4,  zone: 2 },
    { type: 'moth',  x: -61, z: -17, zone: 2 },

    // ==== ZONA 3: FREGADERO TÓXICO (11 enemigos + Mini-Boss Rey Cucaracha) ====
    { type: 'roach', x: -50, z: -8,  zone: 3 },
    { type: 'ant',   x: -48, z: 8,   zone: 3 },
    { type: 'ant',   x: -45, z: 14,  zone: 3 },
    { type: 'rag',   x: -42, z: -9,  zone: 3 },
    { type: 'moth',  x: -34, z: -20, zone: 3 },
    { type: 'roach', x: -32, z: 6,   zone: 3 },
    { type: 'moth',  x: -28, z: 20,  zone: 3 },
    { type: 'ant',   x: -26, z: -4,  zone: 3 },
    { type: 'rag',   x: -18, z: 10,  zone: 3 },
    { type: 'roach', x: -16, z: -11, zone: 3 },
    { type: 'king_roach', x: -14, z: 0, zone: 3 },

    // ==== ZONA 4: SALÓN DEL BANQUETE MALDITO (12 enemigos) ====
    { type: 'roach', x: 0,  z: -8,  zone: 4 },
    { type: 'ant',   x: 1,  z: 8,   zone: 4 },
    { type: 'moth',  x: 4,  z: -20, zone: 4 },
    { type: 'rag',   x: 10, z: -6,  zone: 4 },
    { type: 'rag',   x: 10, z: 6,   zone: 4 },
    { type: 'ant',   x: 16, z: -16, zone: 4 },
    { type: 'ant',   x: 16, z: 16,  zone: 4 },
    { type: 'roach', x: 22, z: -10, zone: 4 },
    { type: 'roach', x: 22, z: 10,  zone: 4 },
    { type: 'moth',  x: 32, z: -15, zone: 4 },
    { type: 'moth',  x: 32, z: 15,  zone: 4 },
    { type: 'rag',   x: 36, z: 0,   zone: 4 },

    // ==== ZONA 5: GRAN ISLA DE LOS CUCHILLOS (11 enemigos + Mini-Boss Licuadora) ====
    { type: 'roach', x: 48, z: -8,  zone: 5 },
    { type: 'ant',   x: 50, z: 6,   zone: 5 },
    { type: 'ant',   x: 52, z: 11,  zone: 5 },
    { type: 'moth',  x: 55, z: -6,  zone: 5 },
    { type: 'rag',   x: 62, z: -15, zone: 5 },
    { type: 'roach', x: 66, z: -18, zone: 5 },
    { type: 'rag',   x: 62, z: 15,  zone: 5 },
    { type: 'moth',  x: 68, z: 18,  zone: 5 },
    { type: 'roach', x: 76, z: -9,  zone: 5 },
    { type: 'ant',   x: 78, z: 5,   zone: 5 },
    { type: 'blender', x: 84, z: 0, zone: 5 },

    // ==== ZONA 6: ALTAR INFERNAL DEL HORNO · BOSS FAKE JIMMY ====
    { type: 'jimmy', x: JIMMY_ARENA_SPAWN.x, z: JIMMY_ARENA_SPAWN.z, zone: 6 }
  ];
}
