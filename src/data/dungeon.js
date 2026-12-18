// ============================================================================
// DISEÑO DE LA DUNGEON: LA COCINA DE FAKE JIMMY (5 ZONAS · 192M · COLISIONES 1:1)
// ============================================================================

export const DIFFICULTY_PRESETS = {
  normal: {
    id: 'normal',
    name: 'Normal (Merienda)',
    desc: 'Ideal para recorrer las 5 salas y farmear equipo inicial.',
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
  startAtBoss: false
};

// Límites totales de la cocina gigante (escala tamaño rata · 192m x 56m!)
export const WORLD_BOUNDS = {
  minX: -96,
  maxX: 96,
  minZ: -28,
  maxZ: 28
};

export const HUB_SPAWN = { x: -86, z: 0 };
export const BOSS_STAGING_SPAWN = { x: 61, z: 0 };
export const BOLLO_ALTAR_POS = { x: 91, z: 0 };

// Muros divisorios, islas, pilares y obstáculos sólidos (con render + colisión exacta!)
export const WORLD_OBSTACLES = [
  // ---- ZONA 1 (Desagüe Seguro: -96 a -68) -> ZONA 2 (Bodega de Granos: -68 a -26) ----
  { id: 'wall_1_top', x: -68, z: -18.5, hw: 1.4, hd: 9.5, height: 8.0, kind: 'cabinet' },
  { id: 'wall_1_bot', x: -68, z: 18.5,  hw: 1.4, hd: 9.5, height: 8.0, kind: 'cabinet' },

  // ---- ZONA 2: Bodega de los Granos (-68 a -26) ----
  { id: 'crate_z2a', x: -53, z: -11.5, hw: 2.6, hd: 2.4, height: 3.4, kind: 'crate' },
  { id: 'crate_z2b', x: -45, z: 10.5,  hw: 2.8, hd: 2.4, height: 3.2, kind: 'crate' },
  { id: 'crate_z2c', x: -36, z: -8.5,  hw: 2.5, hd: 2.2, height: 3.0, kind: 'crate' },

  // Divisor Zona 2 -> Zona 3 (Pasillo del Fregadero: -26 a +14)
  { id: 'wall_2_top', x: -26, z: -18.5, hw: 1.4, hd: 9.5, height: 8.2, kind: 'cabinet' },
  { id: 'wall_2_bot', x: -26, z: 18.5,  hw: 1.4, hd: 9.5, height: 8.2, kind: 'cabinet' },

  // ---- ZONA 3: Pasillo del Fregadero y la Grasa (-26 a +14) ----
  { id: 'sink_table_a', x: -12, z: -12.5, hw: 3.8, hd: 2.6, height: 3.1, kind: 'crate' },
  { id: 'sink_table_b', x: -2,  z: 12.5,  hw: 3.8, hd: 2.6, height: 3.1, kind: 'crate' },
  { id: 'pillar_z3a',   x: -14, z: 0,     hw: 1.7, hd: 1.7, height: 7.2, kind: 'pillar' },
  { id: 'pillar_z3b',   x: 2,   z: 0,     hw: 1.7, hd: 1.7, height: 7.2, kind: 'pillar' },

  // Divisor Zona 3 -> Zona 4 (Isla de los Cuchillos: +14 a +56)
  { id: 'wall_3_top', x: 14, z: -18.5, hw: 1.4, hd: 9.5, height: 8.4, kind: 'oven_wall' },
  { id: 'wall_3_bot', x: 14, z: 18.5,  hw: 1.4, hd: 9.5, height: 8.4, kind: 'oven_wall' },

  // ---- ZONA 4: Gran Isla de los Cuchillos (+14 a +56) ----
  { id: 'island_4',   x: 34, z: 0,     hw: 5.2, hd: 4.0, height: 3.5, kind: 'island' },
  { id: 'crate_z4a',  x: 24, z: -13.5, hw: 2.6, hd: 2.3, height: 3.1, kind: 'crate' },
  { id: 'crate_z4b',  x: 44, z: 13.5,  hw: 2.6, hd: 2.3, height: 3.1, kind: 'crate' },

  // Divisor Zona 4 -> Zona 5 (Altar del Horno - FAKE JIMMY: +56 a +96)
  { id: 'wall_4_top', x: 56, z: -18.5, hw: 1.5, hd: 9.5, height: 9.0, kind: 'oven_wall' },
  { id: 'wall_4_bot', x: 56, z: 18.5,  hw: 1.5, hd: 9.5, height: 9.0, kind: 'oven_wall' },

  // ---- ZONA 5: Arena de Fake Jimmy (+56 a +96) ----
  { id: 'pillar_nw', x: 67, z: -12.5, hw: 1.65, hd: 1.65, height: 8.4, kind: 'pillar' },
  { id: 'pillar_sw', x: 67, z: 12.5,  hw: 1.65, hd: 1.65, height: 8.4, kind: 'pillar' },
  { id: 'pillar_ne', x: 84, z: -12.5, hw: 1.65, hd: 1.65, height: 8.4, kind: 'pillar' },
  { id: 'pillar_se', x: 84, z: 12.5,  hw: 1.65, hd: 1.65, height: 8.4, kind: 'pillar' }
];

// Props CC0 sólidos (única fuente de verdad: se renderizan Y colisionan con exactitud!)
export const SOLID_PROP_PLACEMENTS = [
  // ---- Zona 1: Hub Seguro (despejado alrededor de -79,0 para fogata/lobby!) ----
  { key: 'lantern_standing', height: 2.8, x: -90.0, z: -5.5,  hw: 0.7, hd: 0.7 },
  { key: 'lantern_standing', height: 2.8, x: -90.0, z: 5.5,   hw: 0.7, hd: 0.7 },
  { key: 'barrel_large',     height: 2.4, x: -92.5, z: -10.5, hw: 1.1, hd: 1.1 },
  { key: 'keg',              height: 2.6, x: -92.5, z: 10.5,  hw: 1.2, hd: 1.2, rotY: 0.7 },
  { key: 'crates_stacked',   height: 3.3, x: -91.5, z: -18.5, hw: 1.7, hd: 1.6 },
  { key: 'crate_buns',       height: 2.1, x: -91.0, z: 18.0,  hw: 1.4, hd: 1.3, rotY: 0.45 },
  { key: 'table_long',       height: 2.1, x: -77.5, z: -19.5, hw: 3.2, hd: 1.4, rotY: 0 },
  { key: 'plaque_candles',   height: 1.3, x: -77.5, z: 19.5,  hw: 1.1, hd: 1.1, rotY: Math.PI },
  { key: 'torch_lit',        height: 3.6, x: -66.0, z: -9.5,  hw: 0.55, hd: 0.55 },
  { key: 'torch_lit',        height: 3.6, x: -66.0, z: 9.5,   hw: 0.55, hd: 0.55 },

  // ---- Zona 2: Bodega de los Granos ----
  { key: 'crate_cheese',     height: 2.0, x: -61, z: -22.5, hw: 1.3, hd: 1.2, rotY: 0.3 },
  { key: 'crate_tomatoes',   height: 1.9, x: -57, z: -22.5, hw: 1.3, hd: 1.2, rotY: -0.2 },
  { key: 'crate_potatoes',   height: 2.0, x: -54, z: 22.5,  hw: 1.3, hd: 1.2, rotY: 0.4 },
  { key: 'crate_buns',       height: 2.2, x: -42, z: 22.5,  hw: 1.4, hd: 1.3, rotY: -0.35 },
  { key: 'barrel_stack',     height: 3.2, x: -34, z: -22.5, hw: 1.6, hd: 1.5 },
  { key: 'rubble_large',     height: 1.8, x: -59, z: 18.0,  hw: 1.6, hd: 1.4 },
  { key: 'bottle_green',     height: 2.0, x: -47, z: -16.0, hw: 0.65, hd: 0.65 },
  { key: 'bottle_brown',     height: 1.8, x: -44.8, z: -16.2, hw: 0.6, hd: 0.6 },
  { key: 'torch_lit',        height: 3.6, x: -27.8, z: -9.5, hw: 0.55, hd: 0.55 },
  { key: 'torch_lit',        height: 3.6, x: -27.8, z: 9.5,  hw: 0.55, hd: 0.55 },

  // ---- Zona 3: Pasillo del Fregadero ----
  { key: 'barrel_large',     height: 2.5, x: -22, z: -21.5, hw: 1.2, hd: 1.2 },
  { key: 'barrel_large',     height: 2.5, x: -20, z: 21.5,  hw: 1.2, hd: 1.2 },
  { key: 'keg',              height: 2.6, x: -6,  z: -22.0, hw: 1.3, hd: 1.3, rotY: 0.5 },
  { key: 'crates_stacked',   height: 3.3, x: 8,   z: 21.5,  hw: 1.7, hd: 1.6 },
  { key: 'bottle_green',     height: 2.0, x: 6,   z: -16.5, hw: 0.65, hd: 0.65 },
  { key: 'post_lantern',     height: 4.8, x: -18, z: -19.0, hw: 0.65, hd: 0.65 },
  { key: 'post_lantern',     height: 4.8, x: 8,   z: -19.0, hw: 0.65, hd: 0.65 },
  { key: 'torch_lit',        height: 3.6, x: 12.2, z: -9.5, hw: 0.55, hd: 0.55 },
  { key: 'torch_lit',        height: 3.6, x: 12.2, z: 9.5,  hw: 0.55, hd: 0.55 },

  // ---- Zona 4: Gran Isla de los Cuchillos ----
  { key: 'post_lantern',     height: 4.8, x: 20,  z: -20.5, hw: 0.65, hd: 0.65 },
  { key: 'post_lantern',     height: 4.8, x: 20,  z: 20.5,  hw: 0.65, hd: 0.65 },
  { key: 'coin_stack',       height: 1.2, x: 38,  z: 21.0,  hw: 0.85, hd: 0.85 },
  { key: 'barrel_large',     height: 2.5, x: 48,  z: -21.5, hw: 1.2, hd: 1.2 },
  { key: 'crate_buns',       height: 2.2, x: 50,  z: 21.5,  hw: 1.4, hd: 1.3 },
  { key: 'torch_lit',        height: 3.8, x: 54.0, z: -9.5, hw: 0.55, hd: 0.55 },
  { key: 'torch_lit',        height: 3.8, x: 54.0, z: 9.5,  hw: 0.55, hd: 0.55 },

  // ---- Zona 5: Altar del Horno (Arena de Fake Jimmy) ----
  { key: 'post_skull',       height: 4.4, x: 60.5, z: -9.5,  hw: 0.7, hd: 0.7 },
  { key: 'post_skull',       height: 4.4, x: 60.5, z: 9.5,   hw: 0.7, hd: 0.7 },
  { key: 'coffin',           height: 2.2, x: 91.5, z: -20.5, hw: 1.5, hd: 2.6, rotY: -0.35 },
  { key: 'bottle_green',     height: 1.9, x: 69.0, z: 18.0,  hw: 0.65, hd: 0.65 },
  { key: 'bottle_green',     height: 1.7, x: 82.0, z: -18.5, hw: 0.65, hd: 0.65 },
  { key: 'bottle_brown',     height: 1.8, x: 78.5, z: 19.0,  hw: 0.65, hd: 0.65 },
  { key: 'table_round',      height: 2.1, x: 90.0, z: 17.5,  hw: 1.65, hd: 1.65 },
  // Pedestal del Bollo de Pan (no atravesar el altar)
  { key: null,               x: BOLLO_ALTAR_POS.x, z: BOLLO_ALTAR_POS.z, hw: 1.7, hd: 1.7 }
];

// Compuertas dinámicas que se abren al limpiar cada sala
export const DUNGEON_GATES = [
  { id: 'gate_bodega', x: -26, z: 0, hw: 0.9, hd: 9.0, requiredZone: 2, label: 'Reja del Pasillo del Fregadero' },
  { id: 'gate_sink',   x: 14,  z: 0, hw: 0.9, hd: 9.0, requiredZone: 3, label: 'Reja de la Gran Isla de Cuchillos' },
  { id: 'gate_boss',   x: 56,  z: 0, hw: 0.9, hd: 9.0, requiredZone: 4, label: 'Portón del Altar de Fake Jimmy' }
];

// Estaciones interactivas en Hub Seguro y 4 cofres a lo largo del recorrido
export const INTERACTABLES = [
  { id: 'anvil',     kind: 'anvil',     x: -83, z: -11,  hw: 1.25, hd: 0.75, label: 'Yunque de Encantamientos [E]' },
  { id: 'guildbank', kind: 'guildbank', x: -83, z: 11,   hw: 1.25, hd: 0.95, label: 'Baúl Compartido de la Guild [E]' },
  { id: 'campfire',  kind: 'campfire',  x: -79, z: 0,    hw: 0,    hd: 0,    label: 'Fogata de Grasa (Cura pasiva)' },
  { id: 'chest_z2',  kind: 'chest',     x: -36, z: -20,  hw: 0.95, hd: 0.75, zone: 2, label: 'Cofre de los Granos [E]' },
  { id: 'chest_z3',  kind: 'chest',     x: -1,  z: 20,   hw: 0.95, hd: 0.75, zone: 3, label: 'Cofre del Fregadero [E]' },
  { id: 'chest_z4a', kind: 'chest',     x: 34,  z: -20,  hw: 0.95, hd: 0.75, zone: 4, label: 'Cofre del Cuchillero [E]' },
  { id: 'chest_z4b', kind: 'chest',     x: 49,  z: 16,   hw: 0.95, hd: 0.75, zone: 4, label: 'Cofre Dorado de la Isla [E]' }
];

// Definición de tipos de enemigos (incluye 2 Mini-Bosses!)
export const ENEMY_DEFS = {
  roach: {
    type: 'roach',
    name: 'Cucaracha Blindada',
    hp: 185,
    atk: 14,
    speed: 4.5,
    attackRange: 2.6,
    aggroRange: 14,
    attackCd: 1.5,
    radius: 1.05,
    xp: 38,
    role: 'melee'
  },
  ant: {
    type: 'ant',
    name: 'Hormiga Carnicera',
    hp: 105,
    atk: 10,
    speed: 6.2,
    attackRange: 2.1,
    aggroRange: 15,
    attackCd: 1.05,
    radius: 0.78,
    xp: 25,
    role: 'swarmer'
  },
  moth: {
    type: 'moth',
    name: 'Polilla de Harina',
    hp: 135,
    atk: 15,
    speed: 4.1,
    attackRange: 11.5,
    aggroRange: 16,
    attackCd: 2.1,
    radius: 0.92,
    xp: 35,
    role: 'ranged'
  },
  rag: {
    type: 'rag',
    name: 'Trapo Embrujado',
    hp: 360,
    atk: 26,
    speed: 3.9,
    attackRange: 10.0,
    aggroRange: 16,
    attackCd: 2.35,
    radius: 1.25,
    xp: 72,
    role: 'caster',
    elite: true
  },
  king_roach: {
    type: 'king_roach',
    name: 'Rey Cucaracha (Mini-Boss)',
    hp: 980,
    atk: 34,
    speed: 4.3,
    attackRange: 3.4,
    aggroRange: 16,
    attackCd: 1.65,
    radius: 1.75,
    xp: 165,
    role: 'miniboss',
    elite: true
  },
  blender: {
    type: 'blender',
    name: 'Chef Licuadora (Mini-Boss)',
    hp: 1320,
    atk: 38,
    speed: 4.4,
    attackRange: 3.6,
    aggroRange: 16,
    attackCd: 1.7,
    radius: 1.85,
    xp: 210,
    role: 'miniboss',
    elite: true
  },
  jimmy: {
    type: 'jimmy',
    name: 'FAKE JIMMY',
    hp: 3600,
    atk: 46,
    speed: 4.7,
    attackRange: 4.4,
    aggroRange: 15,
    attackCd: 1.55,
    radius: 2.15,
    xp: 650,
    role: 'boss',
    isBoss: true
  }
};

// 3 Fases de Fake Jimmy (conservando el lore original + mecánicas de raid 3D)
export const JIMMY_PHASES = [
  {
    phase: 1,
    id: 'broom',
    threshold: 1.0,
    title: 'Fake Jimmy · Custodio del Palo de Escoba',
    subtitle: 'Fase I · "¡Fuera de mi cocina, ratas!"',
    color: '#d99a4e'
  },
  {
    phase: 2,
    id: 'cacique',
    threshold: 0.66,
    title: 'Fake Jimmy · Apóstol del Litro de Cacique',
    subtitle: 'Fase II · ¡Interrumpe su Trago de Cacique o se curará!',
    color: '#73d66b'
  },
  {
    phase: 3,
    id: 'axe',
    threshold: 0.33,
    title: 'Fake Jimmy · Inquisidor del AXE y Encendedor',
    subtitle: 'Fase III · ¡Esquiva el Lanzallamas Giratorio y el Infierno del Mullet!',
    color: '#ff5d2e'
  }
];

// 33 Enemigos + 2 Mini-Bosses + Boss Fake Jimmy = ¡36 combates por run!
export function buildDungeonSpawns() {
  return [
    // ==== ZONA 2: BODEGA DE LOS GRANOS (11 enemigos) ====
    { type: 'ant',   x: -60, z: -4,  zone: 2 },
    { type: 'ant',   x: -59, z: 3,   zone: 2 },
    { type: 'roach', x: -57, z: 0,   zone: 2 },

    { type: 'roach', x: -49, z: -5,  zone: 2 },
    { type: 'moth',  x: -46, z: -13, zone: 2 },
    { type: 'ant',   x: -48, z: 2,   zone: 2 },
    { type: 'ant',   x: -43, z: 4,   zone: 2 },

    { type: 'roach', x: -37, z: 12,  zone: 2 },
    { type: 'moth',  x: -33, z: 9,   zone: 2 },
    { type: 'roach', x: -32, z: -4,  zone: 2 },
    { type: 'moth',  x: -31, z: -14, zone: 2 },

    // ==== ZONA 3: PASILLO DEL FREGADERO (11 enemigos + Mini-Boss #1) ====
    { type: 'roach', x: -21, z: -6,  zone: 3 },
    { type: 'ant',   x: -20, z: 6,   zone: 3 },
    { type: 'ant',   x: -18, z: 10,  zone: 3 },
    { type: 'rag',   x: -15, z: -7,  zone: 3 },

    { type: 'moth',  x: -8,  z: -16, zone: 3 },
    { type: 'roach', x: -7,  z: 4,   zone: 3 },
    { type: 'moth',  x: -4,  z: 17,  zone: 3 },
    { type: 'ant',   x: -3,  z: -3,  zone: 3 },
    { type: 'rag',   x: 4,   z: 8,   zone: 3 },
    { type: 'roach', x: 6,   z: -9,  zone: 3 },
    { type: 'king_roach', x: 8, z: 0, zone: 3 },

    // ==== ZONA 4: GRAN ISLA DE LOS CUCHILLOS (11 enemigos + Mini-Boss #2) ====
    { type: 'roach', x: 20,  z: -6,  zone: 4 },
    { type: 'ant',   x: 21,  z: 5,   zone: 4 },
    { type: 'ant',   x: 23,  z: 8,   zone: 4 },
    { type: 'moth',  x: 25,  z: -5,  zone: 4 },

    { type: 'rag',   x: 31,  z: -12, zone: 4 },
    { type: 'roach', x: 35,  z: -14, zone: 4 },
    { type: 'rag',   x: 32,  z: 12,  zone: 4 },
    { type: 'moth',  x: 37,  z: 14,  zone: 4 },
    { type: 'roach', x: 42,  z: -7,  zone: 4 },
    { type: 'ant',   x: 44,  z: 4,   zone: 4 },
    { type: 'blender', x: 48, z: 0,  zone: 4 },

    // ==== ZONA 5: ALTAR DEL HORNO · BOSS FAKE JIMMY ====
    { type: 'jimmy', x: 78,  z: 0,   zone: 5 }
  ];
}
