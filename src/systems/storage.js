// ============================================================================
// PERSISTENCIA EN LOCALSTORAGE (PERSONAJE LOCAL + GUILD DEL HOST)
// ============================================================================

import { CLASSES } from '../data/classes.js';
import { DEFAULT_HOST_CONFIG, DIFFICULTY_PRESETS } from '../data/dungeon.js';
import { ENCHANTMENTS, RARITIES } from '../data/items.js';

const CHAR_KEY = 'fjks_character_v1';
const GUILD_KEY = 'fjks_guild_v1';

export function createDefaultCharacter() {
  const cls = CLASSES.melee;
  return {
    id: `rat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    name: 'SOR ROEDOR',
    classId: 'melee',
    appearance: {
      fur: 'ash',
      cape: cls.defaultCape,
      hat: cls.defaultHat,
      eyes: 'crimson',
      modelStyle: 'armored'
    },
    level: 1,
    xp: 0,
    gold: 25,
    dust: 30,
    bollosWon: 0,
    wipesSuffered: 0,
    equipped: {
      weapon: null,
      hat: null,
      armor: null,
      trinket: null,
      ring: null
    },
    inventory: []
  };
}

export function loadCharacter() {
  try {
    const raw = localStorage.getItem(CHAR_KEY);
    if (!raw) return createDefaultCharacter();
    const parsed = JSON.parse(raw);
    const base = createDefaultCharacter();
    const merged = {
      ...base,
      ...parsed,
      appearance: { ...base.appearance, ...(parsed.appearance || {}) },
      equipped: { ...base.equipped, ...(parsed.equipped || {}) },
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory : []
    };
    if (!CLASSES[merged.classId]) merged.classId = 'melee';
    return merged;
  } catch {
    return createDefaultCharacter();
  }
}

export function saveCharacter(char) {
  try {
    localStorage.setItem(CHAR_KEY, JSON.stringify(char));
  } catch (err) {
    console.warn('No se pudo guardar el personaje en localStorage:', err);
  }
}

export function createDefaultGuild() {
  return {
    config: { ...DEFAULT_HOST_CONFIG },
    bank: [],
    clears: 0,
    totalBollos: 0,
    bestClearSec: null,
    history: []
  };
}

export function loadGuild() {
  try {
    const raw = localStorage.getItem(GUILD_KEY);
    if (!raw) return createDefaultGuild();
    const parsed = JSON.parse(raw);
    const base = createDefaultGuild();
    return {
      ...base,
      ...parsed,
      config: { ...base.config, ...(parsed.config || {}), startAtBoss: false },
      bank: Array.isArray(parsed.bank) ? parsed.bank : [],
      history: Array.isArray(parsed.history) ? parsed.history : []
    };
  } catch {
    return createDefaultGuild();
  }
}

export function saveGuild(guild) {
  try {
    localStorage.setItem(GUILD_KEY, JSON.stringify(guild));
  } catch (err) {
    console.warn('No se pudo guardar la guild en localStorage:', err);
  }
}

export function xpForNextLevel(level) {
  return Math.round(120 * Math.pow(1.38, level - 1));
}

export function grantCharacterXp(char, amount) {
  let leveledUp = false;
  char.xp += Math.round(amount);
  while (char.xp >= xpForNextLevel(char.level) && char.level < 30) {
    char.xp -= xpForNextLevel(char.level);
    char.level += 1;
    leveledUp = true;
  }
  saveCharacter(char);
  return leveledUp;
}

export function computeDerivedStats(char) {
  const cls = CLASSES[char.classId] || CLASSES.melee;
  const lvl = Math.max(1, char.level || 1);
  const stats = {
    hp: cls.baseStats.hp + cls.perLevel.hp * (lvl - 1),
    mana: cls.baseStats.mana + cls.perLevel.mana * (lvl - 1),
    manaRegen: cls.baseStats.manaRegen,
    atk: cls.baseStats.atk + cls.perLevel.atk * (lvl - 1),
    def: cls.baseStats.def + cls.perLevel.def * (lvl - 1),
    crit: cls.baseStats.crit,
    haste: cls.baseStats.haste,
    moveSpeed: cls.baseStats.moveSpeed,
    healPower: cls.baseStats.healPower + (char.classId === 'healer' ? (lvl - 1) * 4.5 : 0),
    threatMult: cls.baseStats.threatMult
  };

  for (const item of Object.values(char.equipped || {})) {
    if (!item) continue;
    for (const [k, v] of Object.entries(item.stats || {})) {
      if (stats[k] !== undefined) stats[k] += v;
    }
    if (item.enchant) {
      const ench = ENCHANTMENTS.find((e) => e.id === item.enchant);
      if (ench) {
        for (const [k, v] of Object.entries(ench.stats)) {
          if (stats[k] !== undefined) stats[k] += v;
        }
      }
    }
  }

  stats.hp = Math.round(stats.hp);
  stats.mana = Math.round(stats.mana);
  stats.atk = Math.round(stats.atk);
  stats.def = Math.round(stats.def);
  stats.healPower = Math.round(stats.healPower);
  stats.crit = Math.min(0.85, Number(stats.crit.toFixed(3)));
  stats.haste = Math.min(0.45, Number(stats.haste.toFixed(3)));
  stats.moveSpeed = Math.min(13.5, Number(stats.moveSpeed.toFixed(2)));
  return stats;
}

export function equipItemFromInventory(char, uid) {
  const idx = char.inventory.findIndex((i) => i.uid === uid);
  if (idx === -1) return false;
  const item = char.inventory[idx];
  const prev = char.equipped[item.slot];
  char.equipped[item.slot] = item;
  char.inventory.splice(idx, 1);
  if (prev) char.inventory.push(prev);
  saveCharacter(char);
  return true;
}

export function unequipSlot(char, slot) {
  const item = char.equipped[slot];
  if (!item || char.inventory.length >= 36) return false;
  char.inventory.push(item);
  char.equipped[slot] = null;
  saveCharacter(char);
  return true;
}

export function salvageItem(char, uid) {
  const idx = char.inventory.findIndex((i) => i.uid === uid);
  if (idx === -1) return 0;
  const item = char.inventory[idx];
  const dust = (RARITIES[item.rarity]?.dust || 4) + (item.enchant ? 8 : 0);
  char.inventory.splice(idx, 1);
  char.dust += dust;
  saveCharacter(char);
  return dust;
}

export function enchantEquippedSlot(char, slot, enchantId) {
  const item = char.equipped[slot];
  const ench = ENCHANTMENTS.find((e) => e.id === enchantId);
  if (!item || !ench) return { ok: false, reason: 'Objeto o encantamiento inválido.' };
  if (!ench.slots.includes(slot)) return { ok: false, reason: 'Este encantamiento no aplica a esa ranura.' };
  if (char.dust < ench.dustCost) return { ok: false, reason: `Necesitas ${ench.dustCost} Polvo de Horno.` };
  char.dust -= ench.dustCost;
  item.enchant = ench.id;
  saveCharacter(char);
  return { ok: true };
}

export function exportCharacterCode(char) {
  const json = JSON.stringify(char);
  return btoa(unescape(encodeURIComponent(json)));
}

export function importCharacterCode(code) {
  try {
    const json = decodeURIComponent(escape(atob(code.trim())));
    const parsed = JSON.parse(json);
    if (!parsed || !parsed.name || !CLASSES[parsed.classId]) return null;
    const base = createDefaultCharacter();
    const merged = {
      ...base,
      ...parsed,
      appearance: { ...base.appearance, ...(parsed.appearance || {}) },
      equipped: { ...base.equipped, ...(parsed.equipped || {}) },
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory.slice(0, 36) : []
    };
    saveCharacter(merged);
    return merged;
  } catch {
    return null;
  }
}

export function applyDifficultyPreset(config, presetId) {
  const preset = DIFFICULTY_PRESETS[presetId];
  if (!preset) return config;
  return {
    ...config,
    difficulty: preset.id,
    bossHpMult: preset.bossHpMult,
    bossDmgMult: preset.bossDmgMult,
    mobHpMult: preset.mobHpMult,
    mobDmgMult: preset.mobDmgMult,
    dropRateMult: preset.dropRateMult,
    itemLevel: preset.itemLevel
  };
}
