// ============================================================================
// SISTEMA DE LOOT, RAREZAS, EQUIPAMIENTO, ENCANTAMIENTOS Y DROP TABLES
// ============================================================================

export const RARITIES = {
  common:    { id: 'common',    name: 'Común',      color: '#b8b2a6', beam: 0x999999, mult: 1.0,  dust: 4,  beamH: 3.2 },
  uncommon:  { id: 'uncommon',  name: 'Poco Común', color: '#58d66b', beam: 0x45d65c, mult: 1.35, dust: 9,  beamH: 4.5 },
  rare:      { id: 'rare',      name: 'Raro',       color: '#4ea8ff', beam: 0x3b9eff, mult: 1.75, dust: 18, beamH: 6.0 },
  epic:      { id: 'epic',      name: 'Épico',      color: '#c26bff', beam: 0xb652ff, mult: 2.30, dust: 35, beamH: 7.5 },
  legendary: { id: 'legendary', name: 'Legendario', color: '#ff9d2e', beam: 0xff9521, mult: 3.10, dust: 75, beamH: 10.0 }
};

export const EQUIP_SLOTS = [
  { id: 'weapon',  name: 'Arma',     icon: '⚔️' },
  { id: 'hat',     name: 'Yelmo',    icon: '🪖' },
  { id: 'armor',   name: 'Armadura', icon: '🧥' },
  { id: 'trinket', name: 'Reliquia', icon: '🏺' },
  { id: 'ring',    name: 'Anillo',   icon: '💍' }
];

const BASE_ITEMS = {
  weapon: [
    { name: 'Cuchillo Mantequillero', stats: { atk: 7, crit: 0.02 } },
    { name: 'Tenedor Tridente', stats: { atk: 9, haste: 0.03 } },
    { name: 'Cucharón de Hierro', stats: { atk: 6, hp: 35, def: 4 } },
    { name: 'Varita de Fósforo', stats: { atk: 8, healPower: 8, mana: 20 } },
    { name: 'Alfiler de Osario', stats: { atk: 10, crit: 0.04 } }
  ],
  hat: [
    { name: 'Tapa de Cacerola', stats: { hp: 42, def: 6 } },
    { name: 'Capirote de Servilleta', stats: { atk: 4, crit: 0.03, hp: 20 } },
    { name: 'Colador Bendito', stats: { mana: 28, healPower: 10, hp: 24 } },
    { name: 'Gorro de Harina', stats: { atk: 6, haste: 0.04, mana: 22 } }
  ],
  armor: [
    { name: 'Delantal Remendado', stats: { hp: 50, def: 5 } },
    { name: 'Capa de Mantel Viejo', stats: { hp: 34, moveSpeed: 0.35, crit: 0.02 } },
    { name: 'Coraza de Sartén', stats: { hp: 65, def: 8 } },
    { name: 'Túnica de Especias', stats: { hp: 35, mana: 30, healPower: 9 } }
  ],
  trinket: [
    { name: 'Cubito de Caldo Sacro', stats: { healPower: 12, mana: 25 } },
    { name: 'Diente de Ajo Maldito', stats: { atk: 7, crit: 0.03 } },
    { name: 'Queso Curado de 100 Años', stats: { hp: 55, def: 5 } },
    { name: 'Temporizador de Horno', stats: { haste: 0.06, moveSpeed: 0.4 } }
  ],
  ring: [
    { name: 'Anillo de Rosquilla', stats: { hp: 30, atk: 5 } },
    { name: 'Aro de Cebolla Frita', stats: { crit: 0.04, atk: 6 } },
    { name: 'Sello de Lata', stats: { def: 6, hp: 40 } },
    { name: 'Argolla de Llave', stats: { haste: 0.05, mana: 24, healPower: 7 } }
  ]
};

const PREFIXES = [
  { name: 'del Desagüe', bonus: { hp: 14 } },
  { name: 'de la Despensa', bonus: { def: 3 } },
  { name: 'Crujiente', bonus: { crit: 0.02 } },
  { name: 'Picante', bonus: { atk: 4 } },
  { name: 'Ahumado', bonus: { haste: 0.02 } },
  { name: 'del Osario', bonus: { atk: 3, hp: 18 } },
  { name: 'Mantequilloso', bonus: { moveSpeed: 0.25 } },
  { name: 'Fermentado', bonus: { mana: 16, healPower: 5 } }
];

// Legendarios únicos inspirados en Fake Jimmy & la Cocina
export const NAMED_LEGENDARIES = [
  {
    id: 'leg_broom_splinter',
    name: 'Astillón de la Escoba Sagrada',
    slot: 'weapon',
    rarity: 'legendary',
    flavor: 'Arrancado del palo de Fake Jimmy tras su primera rabieta.',
    stats: { atk: 36, crit: 0.09, haste: 0.06, hp: 45 }
  },
  {
    id: 'leg_cacique_cork',
    name: 'Tapón del Cacique Eterno',
    slot: 'trinket',
    rarity: 'legendary',
    flavor: 'Huele a caña prohibida y otorga valor temerario.',
    stats: { atk: 24, hp: 120, healPower: 26, mana: 55 }
  },
  {
    id: 'leg_axe_nozzle',
    name: 'Boquilla Infernal de AXE',
    slot: 'weapon',
    rarity: 'legendary',
    flavor: 'Chispea fuego puro al menor contacto con un encendedor.',
    stats: { atk: 42, crit: 0.11, moveSpeed: 0.55 }
  },
  {
    id: 'leg_crust_crown',
    name: 'Corona de Corteza Dorada',
    slot: 'hat',
    rarity: 'legendary',
    flavor: 'Forjada con la corteza del mismísimo Bollo de Pan.',
    stats: { hp: 155, def: 20, atk: 16, healPower: 22 }
  },
  {
    id: 'leg_pressure_plate',
    name: 'Coraza de Olla Express',
    slot: 'armor',
    rarity: 'legendary',
    flavor: 'Resiste hasta el Garrotazo Barrendero en modo Pesadilla.',
    stats: { hp: 195, def: 26, haste: 0.05 }
  },
  {
    id: 'leg_golden_bollo_ring',
    name: 'Sortija del Bollo Supremo',
    slot: 'ring',
    rarity: 'legendary',
    flavor: 'Una migaja inmortal engarzada en oro de panadería.',
    stats: { atk: 22, hp: 105, crit: 0.08, haste: 0.08, moveSpeed: 0.45 }
  }
];

// ============================================================================
// ENCANTAMIENTOS DE COCINA (APLICABLES EN EL YUNQUE DE LA GUILD)
// ============================================================================
export const ENCHANTMENTS = [
  {
    id: 'ench_pepper',
    name: 'Pimienta Ardiente',
    icon: '🌶️',
    dustCost: 20,
    slots: ['weapon', 'ring'],
    desc: '+14 ATK y +4% Crítico.',
    stats: { atk: 14, crit: 0.04 }
  },
  {
    id: 'ench_butter',
    name: 'Glaseado de Mantequilla',
    icon: '🧈',
    dustCost: 18,
    slots: ['armor', 'ring', 'trinket'],
    desc: '+0.75 Velocidad y +6% Prisa (menos cooldowns).',
    stats: { moveSpeed: 0.75, haste: 0.06 }
  },
  {
    id: 'ench_steel',
    name: 'Templado Acero Inox',
    icon: '⚙️',
    dustCost: 22,
    slots: ['hat', 'armor'],
    desc: '+85 Vida Máxima y +10 Defensa.',
    stats: { hp: 85, def: 10 }
  },
  {
    id: 'ench_broth',
    name: 'Bendición de Consomé',
    icon: '🥣',
    dustCost: 20,
    slots: ['weapon', 'hat', 'trinket'],
    desc: '+20 Poder de Curación y +45 Maná.',
    stats: { healPower: 20, mana: 45 }
  },
  {
    id: 'ench_cacique',
    name: 'Espíritu del Cacique',
    icon: '🍾',
    dustCost: 35,
    slots: ['weapon', 'trinket'],
    desc: '+20 ATK, +50 Vida y +5% Crítico.',
    stats: { atk: 20, hp: 50, crit: 0.05 }
  },
  {
    id: 'ench_bollo',
    name: 'Sello del Bollo Sagrado',
    icon: '🥖',
    dustCost: 55,
    slots: ['weapon', 'hat', 'armor', 'trinket', 'ring'],
    desc: 'Encantamiento Maestro: +16 ATK, +80 PV, +8 DEF, +5% Crit y +5% Prisa.',
    stats: { atk: 16, hp: 80, def: 8, crit: 0.05, haste: 0.05 }
  }
];

// Tablas de probabilidad de drop por tipo de enemigo
export const DROP_TABLES = {
  roach:   { dropChance: 0.42, weights: { common: 52, uncommon: 33, rare: 12, epic: 2.7, legendary: 0.3 }, dust: [3, 7],   gold: [6, 14] },
  ant:     { dropChance: 0.32, weights: { common: 60, uncommon: 28, rare: 10, epic: 1.8, legendary: 0.2 }, dust: [2, 5],   gold: [4, 10] },
  moth:    { dropChance: 0.45, weights: { common: 45, uncommon: 36, rare: 15, epic: 3.5, legendary: 0.5 }, dust: [4, 8],   gold: [7, 15] },
  rag:     { dropChance: 0.65, weights: { common: 22, uncommon: 42, rare: 25, epic: 9.5, legendary: 1.5 }, dust: [8, 15],  gold: [15, 28] },
  chest:      { dropChance: 1.00, weights: { common: 0,  uncommon: 35, rare: 42, epic: 18,  legendary: 5.0 }, dust: [15, 28], gold: [28, 52] },
  king_roach: { dropChance: 1.00, weights: { common: 0,  uncommon: 20, rare: 48, epic: 26,  legendary: 6.0 }, dust: [20, 34], gold: [42, 75] },
  blender:    { dropChance: 1.00, weights: { common: 0,  uncommon: 10, rare: 48, epic: 32,  legendary: 10  }, dust: [24, 42], gold: [55, 95] },
  jimmy:      { dropChance: 1.00, weights: { common: 0,  uncommon: 0,  rare: 15, epic: 45,  legendary: 40  }, dust: [55, 90], gold: [140, 240] }
};

let uidCounter = 1;
export function makeItemUid() {
  return `itm_${Date.now().toString(36)}_${(uidCounter++).toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function pickWeightedRarity(weights, dropRateMult = 1.0) {
  // Mayor multiplicador de drop mejora las chances de Rare/Epic/Legendary
  const luckBoost = Math.max(0.6, Math.min(3.0, dropRateMult));
  const adjusted = {
    common: weights.common,
    uncommon: weights.uncommon,
    rare: weights.rare * Math.pow(luckBoost, 0.55),
    epic: weights.epic * Math.pow(luckBoost, 0.85),
    legendary: weights.legendary * Math.pow(luckBoost, 1.15)
  };
  const total = Object.values(adjusted).reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (const key of ['common', 'uncommon', 'rare', 'epic', 'legendary']) {
    r -= adjusted[key];
    if (r <= 0) return key;
  }
  return 'common';
}

export function generateItem(rarityId, itemLevel = 1) {
  if (rarityId === 'legendary' && Math.random() < 0.72) {
    const pick = NAMED_LEGENDARIES[Math.floor(Math.random() * NAMED_LEGENDARIES.length)];
    const lvlScale = 1 + (itemLevel - 1) * 0.14;
    const stats = {};
    for (const [k, v] of Object.entries(pick.stats)) {
      stats[k] = k === 'crit' || k === 'haste' || k === 'moveSpeed'
        ? Number((v * (1 + (itemLevel - 1) * 0.04)).toFixed(3))
        : Math.round(v * lvlScale);
    }
    return {
      uid: makeItemUid(),
      name: pick.name,
      slot: pick.slot,
      rarity: 'legendary',
      level: itemLevel,
      flavor: pick.flavor,
      stats,
      enchant: null
    };
  }

  const rarity = RARITIES[rarityId] || RARITIES.common;
  const slotObj = EQUIP_SLOTS[Math.floor(Math.random() * EQUIP_SLOTS.length)];
  const pool = BASE_ITEMS[slotObj.id];
  const base = pool[Math.floor(Math.random() * pool.length)];
  const prefix = PREFIXES[Math.floor(Math.random() * PREFIXES.length)];

  const lvlScale = 1 + (itemLevel - 1) * 0.15;
  const mult = rarity.mult * lvlScale;
  const stats = {};

  const mergeStat = (k, val) => {
    const scaled = (k === 'crit' || k === 'haste' || k === 'moveSpeed')
      ? Number((val * (0.85 + rarity.mult * 0.35)).toFixed(3))
      : Math.max(1, Math.round(val * mult * (0.9 + Math.random() * 0.22)));
    stats[k] = Number(((stats[k] || 0) + scaled).toFixed(3));
  };

  for (const [k, v] of Object.entries(base.stats)) mergeStat(k, v);
  if (rarityId !== 'common') {
    for (const [k, v] of Object.entries(prefix.bonus)) mergeStat(k, v);
  }
  if (rarityId === 'epic' || rarityId === 'legendary') {
    const extraPrefix = PREFIXES[Math.floor(Math.random() * PREFIXES.length)];
    for (const [k, v] of Object.entries(extraPrefix.bonus)) mergeStat(k, v * 0.8);
  }

  const fullName = rarityId === 'common' ? base.name : `${base.name} ${prefix.name}`;
  return {
    uid: makeItemUid(),
    name: fullName,
    slot: slotObj.id,
    rarity: rarityId,
    level: itemLevel,
    flavor: '',
    stats,
    enchant: null
  };
}

export function rollDropsForEnemy(enemyType, dropRateMult = 1.0, itemLevel = 1) {
  const tbl = DROP_TABLES[enemyType] || DROP_TABLES.roach;
  const drops = [];

  const dustAmt = Math.round((tbl.dust[0] + Math.random() * (tbl.dust[1] - tbl.dust[0])) * Math.max(0.5, dropRateMult));
  const goldAmt = Math.round((tbl.gold[0] + Math.random() * (tbl.gold[1] - tbl.gold[0])) * Math.max(0.5, dropRateMult));

  const rolls = enemyType === 'jimmy' ? 3 : (enemyType === 'blender' || enemyType === 'chest' ? 2 : 1);
  for (let i = 0; i < rolls; i++) {
    const effectiveChance = Math.min(1, tbl.dropChance * dropRateMult);
    if (Math.random() <= effectiveChance) {
      const rarity = pickWeightedRarity(tbl.weights, dropRateMult);
      drops.push(generateItem(rarity, itemLevel));
    }
  }

  // Chance de soltar un Frasco Biliar extra en el piso
  const flaskDrop = Math.random() < (enemyType === 'rag' || enemyType === 'blender' ? 0.5 : 0.14);

  return { items: drops, dust: dustAmt, gold: goldAmt, flaskDrop };
}

export function formatItemStats(item) {
  const labels = {
    hp: 'PV',
    mana: 'Maná',
    atk: 'ATK',
    def: 'DEF',
    crit: 'Crítico',
    haste: 'Prisa',
    moveSpeed: 'Vel.',
    healPower: 'Curación'
  };
  const lines = [];
  for (const [k, v] of Object.entries(item.stats || {})) {
    if (!v) continue;
    if (k === 'crit' || k === 'haste') lines.push(`+${Math.round(v * 100)}% ${labels[k]}`);
    else if (k === 'moveSpeed') lines.push(`+${v.toFixed(2)} ${labels[k]}`);
    else lines.push(`+${Math.round(v)} ${labels[k]}`);
  }
  return lines;
}
