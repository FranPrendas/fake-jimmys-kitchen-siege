// ============================================================================
// FAKE JIMMY'S KITCHEN SIEGE · CONTROLADOR PRINCIPAL (UI + RED + SIM + 3D)
// ============================================================================

import './styles.css';
import {
  CAPE_OPTIONS,
  CLASSES,
  CLASS_LIST,
  EYE_OPTIONS,
  FUR_OPTIONS,
  HAT_OPTIONS
} from './data/classes.js';
import {
  DIFFICULTY_PRESETS,
  INTERACTABLES,
  JIMMY_PLAYER_SKILLS
} from './data/dungeon.js';
import {
  ENCHANTMENTS,
  EQUIP_SLOTS,
  formatItemStats,
  RARITIES
} from './data/items.js';
import { sound } from './engine/audio.js';
import { SceneManager } from './engine/sceneManager.js';
import { FpsWeaponHud } from './engine/fpsWeaponHud.js';
import { DungeonSimulation } from './game/simulation.js';
import { generateRoomCode, NetworkManager } from './net/network.js';
import {
  applyDifficultyPreset,
  computeDerivedStats,
  enchantEquippedSlot,
  equipItemFromInventory,
  exportCharacterCode,
  grantCharacterXp,
  importCharacterCode,
  loadCharacter,
  loadGuild,
  salvageItem,
  saveCharacter,
  saveGuild,
  unequipSlot,
  xpForNextLevel
} from './systems/storage.js';
import { CLASS_ICONS, SKILL_ICONS, SLOT_ICONS, UI_ICONS } from './ui/icons.js';
import { MinimapRenderer } from './ui/minimap.js';

// ---- ESTADO GLOBAL DEL CLIENTE ----
let character = loadCharacter();
let guild = loadGuild();
let simulation = null; // Existe en modo 'solo' y 'host'
let latestSnapshot = null;
let sharedBank = [...(guild.bank || [])];
let activeHostConfig = { ...guild.config };
let peerToPlayerId = new Map();
let inGame = false;
let resultShownForState = null;
let localIsJimmy = false;

// ---- CONTROLES ----
const keys = {};
let lastInputSent = 0;
let lastBroadcast = 0;
let announceTimer = 0;

const $ = (id) => document.getElementById(id);

const sceneMgr = new SceneManager($('game-canvas'), $('world-overlay'));
const fpsWeaponHud = new FpsWeaponHud($('fps-weapon-canvas'));
sceneMgr.onLootTagClick = (dropId) => triggerAction({ kind: 'loot_target', dropId });
sceneMgr.onChestTagClick = (chestId) => triggerAction({ kind: 'loot_target', chestId });
const minimap = new MinimapRenderer($('minimap-canvas'));

// Montar iconos SVG forjados del HUD (cero emojis genéricos)
function mountStaticRpgIcons() {
  $('ico-bollo').innerHTML = UI_ICONS.bollo;
  $('ico-dust').innerHTML = UI_ICONS.dust;
  $('ico-gold').innerHTML = UI_ICONS.gold;
  $('ico-btn-inv').innerHTML = UI_ICONS.bag;
  $('ico-btn-ench').innerHTML = UI_ICONS.anvil;
  $('ico-btn-host').innerHTML = UI_ICONS.crown;
  $('ico-btn-mute').innerHTML = UI_ICONS.soundOn;
  $('ico-btn-lobby').innerHTML = UI_ICONS.exit;
  $('ico-flask').innerHTML = UI_ICONS.flask;
  $('ico-dodge').innerHTML = UI_ICONS.dodge;
  $('ico-interact').innerHTML = UI_ICONS.interact;
}
mountStaticRpgIcons();

// ---- RED WEBRTC (PEERJS) ----
const net = new NetworkManager({
  onPeerConnected(peerId) {
    addChatLine('RED', `Una rata se está conectando a la cocina...`);
  },
  onPeerDisconnected(peerId) {
    const pid = peerToPlayerId.get(peerId);
    if (pid && simulation) {
      const p = simulation.players.get(pid);
      simulation.removePlayer(pid);
      peerToPlayerId.delete(peerId);
      const msg = `👋 ${p?.name || 'Una rata'} salió de la cocina.`;
      addChatLine('RED', msg);
      net.broadcast({ t: 'event', ev: { type: 'chat', sender: 'RED', text: msg } });
    }
  },
  onClientMessage(peerId, msg) {
    if (!simulation || !msg) return;
    if (msg.t === 'join' && msg.profile) {
      const prof = msg.profile;
      peerToPlayerId.set(peerId, prof.id);
      simulation.addPlayer(prof);
      net.sendToPeer(peerId, {
        t: 'welcome',
        config: simulation.config,
        bank: guild.bank
      });
      const text = `🐀 ¡${prof.name} (${CLASSES[prof.classId]?.name || 'Rata'}) entró a la cocina!`;
      addChatLine('GUILD', text);
      net.broadcast({ t: 'event', ev: { type: 'chat', sender: 'GUILD', text } });
      return;
    }

    const pid = peerToPlayerId.get(peerId);
    if (!pid) return;

    if (msg.t === 'input') {
      simulation.setPlayerInput(pid, msg.input);
    } else if (msg.t === 'action') {
      simulation.handlePlayerAction(pid, msg.action);
    } else if (msg.t === 'sync_profile') {
      simulation.updatePlayerProfile(pid, msg.profile);
    } else if (msg.t === 'chat') {
      const p = simulation.players.get(pid);
      const line = String(msg.text || '').slice(0, 120);
      if (line) {
        addChatLine(p?.name || 'RATA', line);
        net.broadcast({ t: 'event', ev: { type: 'chat', sender: p?.name || 'RATA', text: line } });
      }
    } else if (msg.t === 'bank_deposit' && msg.item) {
      if (guild.bank.length < 36) {
        guild.bank.push(msg.item);
        saveGuild(guild);
        sharedBank = [...guild.bank];
        net.broadcast({ t: 'bank_update', bank: sharedBank });
        refreshEnchantAndBankModal();
      }
    } else if (msg.t === 'bank_withdraw' && msg.uid) {
      const idx = guild.bank.findIndex((i) => i.uid === msg.uid);
      if (idx !== -1) {
        const [item] = guild.bank.splice(idx, 1);
        saveGuild(guild);
        sharedBank = [...guild.bank];
        net.sendToPeer(peerId, { t: 'reward', reward: { item } });
        net.broadcast({ t: 'bank_update', bank: sharedBank });
        refreshEnchantAndBankModal();
      }
    }
  },
  onHostMessage(msg) {
    if (!msg) return;
    if (msg.t === 'welcome') {
      activeHostConfig = msg.config || activeHostConfig;
      sharedBank = Array.isArray(msg.bank) ? msg.bank : [];
      $('hud-guild-name').textContent = (activeHostConfig.guildName || 'GUILD').toUpperCase();
      addChatLine('GUILD', `Conectado a la cocina de ${activeHostConfig.guildName}!`);
    } else if (msg.t === 'snapshot') {
      latestSnapshot = msg.snap;
      if (latestSnapshot.matchState === 'playing') {
        resultShownForState = null;
        $('modal-result').classList.add('hidden');
      }
    } else if (msg.t === 'event') {
      handleWorldEvent(msg.ev);
    } else if (msg.t === 'reward') {
      applyLocalReward(msg.reward);
    } else if (msg.t === 'open_station') {
      openStationModal(msg.station);
    } else if (msg.t === 'bank_update') {
      sharedBank = Array.isArray(msg.bank) ? msg.bank : [];
      refreshEnchantAndBankModal();
    }
  },
  onDisconnected(reason) {
    setLobbyStatus(reason || 'Desconectado del servidor.');
    returnToLobby();
  },
  onStatus(txt) {
    addChatLine('RED', txt);
  }
});

// ---- PERFIL LISTO PARA RED (INCLUYE EQUIPO VISIBLE PARA EL SPRITE 128-BIT!) ----
function getEquipVis(charObj) {
  const eq = charObj?.equipped || {};
  return {
    weaponRarity: eq.weapon?.rarity || '',
    weaponEnchant: eq.weapon?.enchant?.id || '',
    armorRarity: eq.armor?.rarity || '',
    hatRarity: eq.hat?.rarity || '',
    ringRarity: eq.ring?.rarity || eq.trinket?.rarity || ''
  };
}

function buildLocalProfile() {
  return {
    id: character.id,
    name: character.name,
    classId: character.classId,
    level: character.level,
    appearance: { ...character.appearance },
    equipVis: getEquipVis(character),
    stats: computeDerivedStats(character)
  };
}

function pushProfileUpdate() {
  const prof = buildLocalProfile();
  if (simulation) {
    simulation.updatePlayerProfile(character.id, prof);
  } else if (net.mode === 'client') {
    net.sendToHost({ t: 'sync_profile', profile: prof });
  }
  buildSkillBar();
  refreshHudCurrencies();
}

// ---- RECOMPENSAS LOCALES (LOCALSTORAGE DEL JUGADOR) ----
function applyLocalReward(reward) {
  if (!reward) return;
  if (reward.xp) {
    const leveled = grantCharacterXp(character, reward.xp);
    if (leveled) {
      sound.play('levelup');
      showAnnouncement(`⭐ ¡NIVEL ${character.level} ALCANZADO!`, 'Tus estadísticas base aumentaron.');
      pushProfileUpdate();
    }
  }
  if (reward.gold) character.gold += reward.gold;
  if (reward.dust) character.dust += reward.dust;
  if (reward.bolloWon) {
    character.bollosWon = (character.bollosWon || 0) + reward.bolloWon;
  }
  if (reward.wipe) {
    character.wipesSuffered = (character.wipesSuffered || 0) + 1;
  }
  if (reward.item) {
    if (character.inventory.length < 36) {
      character.inventory.push(reward.item);
      const rar = RARITIES[reward.item.rarity]?.name || 'Objeto';
      addChatLine('LOOT', `Recogiste [${reward.item.name}] (${rar})!`);
    } else {
      const dust = RARITIES[reward.item.rarity]?.dust || 6;
      character.dust += dust;
      addChatLine('LOOT', `Mochila llena: ${reward.item.name} convertido en +${dust} Polvo de Horno.`);
    }
  }
  saveCharacter(character);
  refreshHudCurrencies();
  if (!$('modal-inventory').classList.contains('hidden')) refreshInventoryModal();
  if (!$('modal-enchant').classList.contains('hidden')) refreshEnchantAndBankModal();
}

// ---- EVENTOS VISUALES / SONOROS / CHAT ----
function handleWorldEvent(ev) {
  if (!ev) return;
  if (ev.type === 'sfx') sound.play(ev.sfx);
  else if (ev.type === 'shake') sceneMgr.addShake(ev.amount || 0.5);
  else if (ev.type === 'burst') sceneMgr.spawnBurst(ev.x, ev.y, ev.z, ev.color, ev.count);
  else if (ev.type === 'vfx') sceneMgr.spawnAttackVfx(ev);
  else if (ev.type === 'floater') sceneMgr.spawnFloater(ev.x, ev.y, ev.z, ev.text, ev.kind);
  else if (ev.type === 'announce') showAnnouncement(ev.title, ev.subtitle);
  else if (ev.type === 'chat') addChatLine(ev.sender, ev.text);
}

function showAnnouncement(title, sub = '') {
  $('announce-title').textContent = title;
  $('announce-sub').textContent = sub;
  $('announce-banner').classList.remove('hidden');
  announceTimer = 3.8;
}

function addChatLine(sender, text) {
  const log = $('chat-log');
  const div = document.createElement('div');
  div.className = 'chat-line';
  const b = document.createElement('b');
  b.textContent = `[${sender}] `;
  div.appendChild(b);
  div.appendChild(document.createTextNode(text));
  log.appendChild(div);
  while (log.children.length > 50) log.removeChild(log.firstChild);
  log.scrollTop = log.scrollHeight;
}

function openStationModal(station) {
  if (station === 'anvil' || station === 'guildbank') {
    refreshEnchantAndBankModal();
    $('modal-enchant').classList.remove('hidden');
  }
}

// ---- CREAR SIMULACIÓN EN HOST / SOLO ----
function bootHostSimulation() {
  activeHostConfig = { ...guild.config };
  sharedBank = [...guild.bank];
  peerToPlayerId.clear();
  resultShownForState = null;

  simulation = new DungeonSimulation(activeHostConfig, {
    onEvent(ev) {
      handleWorldEvent(ev);
      if (net.mode === 'host') net.broadcast({ t: 'event', ev });
    },
    onReward(playerId, reward) {
      if (playerId === character.id) {
        applyLocalReward(reward);
      } else if (net.mode === 'host') {
        for (const [peerId, pid] of peerToPlayerId.entries()) {
          if (pid === playerId) net.sendToPeer(peerId, { t: 'reward', reward });
        }
      }
    },
    onOpenStation(playerId, station) {
      if (playerId === character.id) {
        openStationModal(station);
      } else if (net.mode === 'host') {
        for (const [peerId, pid] of peerToPlayerId.entries()) {
          if (pid === playerId) net.sendToPeer(peerId, { t: 'open_station', station });
        }
      }
    },
    onGuildClear(info) {
      guild.clears += 1;
      guild.totalBollos += info.party.length;
      if (!guild.bestClearSec || info.clearSec < guild.bestClearSec) guild.bestClearSec = info.clearSec;
      guild.history.unshift({ date: new Date().toLocaleDateString(), ...info });
      guild.history = guild.history.slice(0, 15);
      saveGuild(guild);
    }
  });

  simulation.addPlayer(buildLocalProfile());
  latestSnapshot = simulation.getSnapshot();
}

function enterGameUI(roomCode, isHostOrSolo) {
  inGame = true;
  $('lobby-overlay').classList.add('hidden');
  $('hud-root').classList.remove('hidden');
  $('hud-guild-name').textContent = (activeHostConfig.guildName || 'HERMANDAD DEL BOLLO').toUpperCase();
  $('hud-room-badge').textContent = roomCode === 'SOLO' ? 'SOLO' : `SALA ${roomCode}`;
  $('btn-host-cfg').classList.toggle('hidden', !isHostOrSolo);
  buildSkillBar();
  refreshHudCurrencies();
  sound.init();
  sound.setSceneMusic('dungeon');
}

function returnToLobby() {
  inGame = false;
  net.disconnect();
  simulation = null;
  latestSnapshot = null;
  resultShownForState = null;
  sceneMgr.clearAllDynamicVisuals();
  $('hud-root').classList.add('hidden');
  $('modal-inventory').classList.add('hidden');
  $('modal-enchant').classList.add('hidden');
  $('modal-host-live').classList.add('hidden');
  $('modal-audio').classList.add('hidden');
  $('modal-waiting-room').classList.add('hidden');
  $('modal-result').classList.add('hidden');
  $('lobby-overlay').classList.remove('hidden');
  sound.setSceneMusic('lobby');
  renderLobbyState();
}

// ============================================================================
// CONSTRUCCIÓN DEL LOBBY Y PERSONALIZACIÓN
// ============================================================================
function setLobbyStatus(msg) {
  $('lobby-status').textContent = msg;
}

function renderLobbyState() {
  $('inp-rat-name').value = character.name;
  $('lobby-char-meta').textContent = `Nv.${character.level} · ${character.bollosWon || 0} Pan`;

  const selectedCls = CLASSES[character.classId] || CLASSES.melee;
  $('hero-plaque-class').textContent = `${selectedCls.name.toUpperCase()} · ${selectedCls.role}`;
  $('hero-plaque-passive').textContent = selectedCls.passive;

  // 4 Clases con emblema SVG forjado
  const cGrid = $('lobby-class-grid');
  cGrid.innerHTML = '';
  for (const cls of CLASS_LIST) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `class-card ${character.classId === cls.id ? 'selected' : ''}`;
    btn.innerHTML = `
      <div class="class-emblem">${CLASS_ICONS[cls.id] || ''}</div>
      <div>
        <div class="class-card-head">
          <span class="class-card-name">${cls.name}</span>
          <span class="role-tag" style="background:${cls.roleColor}">${cls.role}</span>
        </div>
        <div class="class-card-desc">${cls.shortDesc}</div>
      </div>
    `;
    btn.onclick = () => {
      character.classId = cls.id;
      character.appearance.hat = cls.defaultHat;
      character.appearance.cape = cls.defaultCape;
      saveCharacter(character);
      sound.play('ui_click');
      renderLobbyState();
    };
    cGrid.appendChild(btn);
  }

  // Orbes de tinte circulares para Pelaje / Capa / Ojos + Carrusel ◀ Sombrero ▶
  const appEl = $('lobby-appearance');
  appEl.innerHTML = '';
  const addOrbRow = (lbl, list, key) => {
    const row = document.createElement('div');
    row.className = 'app-row';
    row.innerHTML = `<span class="app-lbl">${lbl}</span>`;
    for (const opt of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `dye-orb ${character.appearance[key] === opt.id ? 'selected' : ''}`;
      b.title = opt.label;
      b.style.background = `radial-gradient(circle at 35% 30%, ${opt.rim || opt.hex}, ${opt.hex} 58%, ${opt.dark || '#120c0e'} 100%)`;
      b.onclick = () => {
        character.appearance[key] = opt.id;
        saveCharacter(character);
        sound.play('ui_click');
        renderLobbyState();
      };
      row.appendChild(b);
    }
    appEl.appendChild(row);
  };
  addOrbRow('Pelaje:', FUR_OPTIONS, 'fur');
  addOrbRow('Capa:', CAPE_OPTIONS, 'cape');
  addOrbRow('Ojos:', EYE_OPTIONS, 'eyes');

  const hatIdx = Math.max(0, HAT_OPTIONS.findIndex((h) => h.id === character.appearance.hat));
  const curHat = HAT_OPTIONS[hatIdx] || HAT_OPTIONS[0];
  const hatRow = document.createElement('div');
  hatRow.className = 'app-row';
  hatRow.innerHTML = `
    <span class="app-lbl">Sombrero:</span>
    <div class="hat-carousel">
      <button id="btn-hat-prev" class="hat-arrow" type="button" title="Sombrero anterior">◀</button>
      <span id="hat-label" class="hat-label">${curHat.label}</span>
      <button id="btn-hat-next" class="hat-arrow" type="button" title="Siguiente sombrero">▶</button>
    </div>
  `;
  appEl.appendChild(hatRow);
  hatRow.querySelector('#btn-hat-prev').onclick = () => {
    const nextIdx = (hatIdx - 1 + HAT_OPTIONS.length) % HAT_OPTIONS.length;
    character.appearance.hat = HAT_OPTIONS[nextIdx].id;
    saveCharacter(character);
    sound.play('ui_click');
    renderLobbyState();
  };
  hatRow.querySelector('#btn-hat-next').onclick = () => {
    const nextIdx = (hatIdx + 1) % HAT_OPTIONS.length;
    character.appearance.hat = HAT_OPTIONS[nextIdx].id;
    saveCharacter(character);
    sound.play('ui_click');
    renderLobbyState();
  };

  // Config de Host
  $('inp-guild-name').value = guild.config.guildName;
  renderDifficultyPresets($('difficulty-presets'), guild.config, (cfg) => {
    guild.config = cfg;
    saveGuild(guild);
    syncLobbySliders();
  });
  syncLobbySliders();
}

function renderDifficultyPresets(container, configObj, onPick) {
  container.innerHTML = '';
  for (const preset of Object.values(DIFFICULTY_PRESETS)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `preset-btn ${configObj.difficulty === preset.id ? 'selected' : ''}`;
    b.innerHTML = `<b>${preset.name}</b><span>${preset.desc}</span>`;
    b.onclick = () => {
      const updated = applyDifficultyPreset(configObj, preset.id);
      onPick(updated);
      sound.play('ui_click');
      renderDifficultyPresets(container, updated, onPick);
    };
    container.appendChild(b);
  }
}

function syncLobbySliders() {
  const c = guild.config;
  $('rng-boss-hp').value = c.bossHpMult;
  $('val-boss-hp').textContent = `${Number(c.bossHpMult).toFixed(1)}x`;
  $('rng-boss-dmg').value = c.bossDmgMult;
  $('val-boss-dmg').textContent = `${Number(c.bossDmgMult).toFixed(1)}x`;
  $('rng-mob-hp').value = c.mobHpMult;
  $('val-mob-hp').textContent = `${Number(c.mobHpMult).toFixed(1)}x`;
  $('rng-mob-dmg').value = c.mobDmgMult;
  $('val-mob-dmg').textContent = `${Number(c.mobDmgMult).toFixed(1)}x`;
  $('rng-drop-mult').value = c.dropRateMult;
  $('val-drop-mult').textContent = `${Number(c.dropRateMult).toFixed(1)}x`;
  $('rng-max-players').value = c.maxPlayers;
  $('val-max-players').textContent = `${c.maxPlayers}`;
  $('chk-start-boss').checked = Boolean(c.startAtBoss);
  if ($('sel-jimmy-mode')) $('sel-jimmy-mode').value = c.jimmyMode || 'ai';
}

// ============================================================================
// BARRA DE HABILIDADES & HUD DINÁMICO
// ============================================================================
function buildSkillBar(asJimmy = false) {
  localIsJimmy = Boolean(asJimmy);
  const cls = CLASSES[character.classId] || CLASSES.melee;
  const skills = localIsJimmy ? JIMMY_PLAYER_SKILLS : cls.skills;
  const wrap = $('skill-slots');
  wrap.innerHTML = '';
  const tooltip = $('skill-tooltip');

  skills.forEach((sk, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `skill-slot ${sk.isUltimate ? 'ult' : ''}`;
    btn.id = `sk-btn-${idx}`;
    const fallbackIco = localIsJimmy ? (['🧹', '💥', '⚡', '🍾', '🔥', '🪳'][idx] || '👑') : '';
    btn.innerHTML = `
      <span class="sk-key">${sk.key}</span>
      <span class="sk-icon" style="display:flex;align-items:center;justify-content:center;font-size:18px;">${SKILL_ICONS[sk.id] || fallbackIco}</span>
      <span class="sk-sub">${sk.manaCost > 0 ? `${sk.manaCost}` : ''}</span>
      <div class="sk-cd" id="sk-cd-${idx}"></div>
    `;
    btn.onclick = () => triggerAction({ kind: 'skill', index: idx });
    btn.onmouseenter = () => {
      tooltip.innerHTML = `
        <b>[${sk.key}] ${sk.name}</b>
        <div class="tt-meta">REUTILIZACIÓN: ${sk.cooldown}s · ${sk.manaCost > 0 ? `COSTE: ${sk.manaCost} FERVOR` : 'GENERA FERVOR'}</div>
        <span>${sk.desc}</span>
      `;
      tooltip.classList.remove('hidden');
    };
    btn.onmouseleave = () => tooltip.classList.add('hidden');
    wrap.appendChild(btn);
  });
}

function refreshHudCurrencies() {
  $('hud-bollos').textContent = character.bollosWon || 0;
  $('hud-dust').textContent = character.dust || 0;
  $('hud-gold').textContent = character.gold || 0;
  $('hud-lvl-badge').textContent = `NV ${character.level}`;
  const need = xpForNextLevel(character.level);
  $('xp-fill').style.width = `${Math.min(100, (character.xp / need) * 100)}%`;
  $('xp-text').textContent = `XP ${character.xp} / ${need}`;
}

function updateHudFromSnapshot(snap) {
  if (!snap) return;

  // Mostrar/ocultar Sala de Espera sincronizada
  const wrModal = $('modal-waiting-room');
  if (snap.matchState === 'waiting') {
    wrModal.classList.remove('hidden');
    refreshWaitingRoomModal(snap);
  } else {
    wrModal.classList.add('hidden');
  }

  $('objective-bar').textContent = snap.objective || '';

  // Raid Frames WoW con emblema de clase
  const rf = $('raid-frames');
  rf.innerHTML = '';
  let me = null;
  for (const p of snap.players || []) {
    if (p.id === character.id) me = p;
    const cls = CLASSES[p.classId] || CLASSES.melee;
    const pct = Math.max(0, Math.min(100, (p.hp / Math.max(1, p.maxHp)) * 100));
    const card = document.createElement('div');
    card.className = `raid-member ${p.downed ? 'downed' : ''}`;
    card.innerHTML = `
      <div class="raid-crest">${p.isJimmy ? UI_ICONS.crown : (p.downed ? UI_ICONS.skull : (CLASS_ICONS[p.classId] || ''))}</div>
      <div class="raid-info">
        <div class="raid-member-top">
          <span style="color:${p.isJimmy ? '#ff6242' : cls.roleColor}">${p.isJimmy ? `👑 ${p.name} (JIMMY)` : p.name}</span>
          <span>${p.downed ? 'CAÍDO' : `${p.hp}/${p.maxHp}`}</span>
        </div>
        <div class="raid-hp-track"><div class="raid-hp-fill" style="width:${pct}%;${p.isJimmy ? 'background:linear-gradient(90deg,#9e1414,#ff5c2e);' : ''}"></div></div>
      </div>
    `;
    rf.appendChild(card);
  }
  if (me && Boolean(me.isJimmy) !== localIsJimmy) {
    buildSkillBar(Boolean(me.isJimmy));
  }

  // Barra Alada del Boss Fake Jimmy + cambio automático de música épica
  const bf = $('boss-frame');
  const bossActive = Boolean(snap.boss && (snap.boss.engaged || (me && (me.x > 90 || me.isJimmy))));
  sound.setSceneMusic(bossActive ? 'boss' : 'dungeon');
  if (bossActive) {
    bf.classList.remove('hidden');
    $('boss-name').textContent = snap.boss.name.toUpperCase();
    $('boss-phase-tag').textContent = `FASE ${['I', 'II', 'III'][(snap.boss.phase || 1) - 1]}`;
    const bpct = Math.max(0, Math.min(100, (snap.boss.hp / Math.max(1, snap.boss.maxHp)) * 100));
    $('boss-hp-fill').style.width = `${bpct}%`;
    $('boss-hp-lag').style.width = `${bpct}%`;
    $('boss-hp-text').textContent = `${snap.boss.hp} / ${snap.boss.maxHp} (${Math.round(bpct)}%)`;

    const cw = $('boss-cast-wrap');
    if (snap.boss.casting) {
      cw.classList.remove('hidden');
      $('boss-cast-fill').style.width = `${Math.round(snap.boss.casting.progress * 100)}%`;
      $('boss-cast-text').textContent = snap.boss.casting.name.toUpperCase();
    } else {
      cw.classList.add('hidden');
    }
  } else {
    bf.classList.add('hidden');
  }

  // Orbes Diablo (altura vertical!) + Cooldowns radiales tipo WoW/Diablo
  if (me) {
    const hpPct = Math.max(0, Math.min(100, (me.hp / Math.max(1, me.maxHp)) * 100));
    $('hp-fill').style.height = `${hpPct}%`;
    $('shield-fill').classList.toggle('active', (me.shield || 0) > 0);
    $('hp-text').textContent = me.downed ? 'CAÍDO' : `${me.hp}/${me.maxHp}`;

    const manaPct = Math.max(0, Math.min(100, (me.mana / Math.max(1, me.maxMana)) * 100));
    $('mana-fill').style.height = `${manaPct}%`;
    $('mana-text').textContent = `${me.mana}/${me.maxMana}`;

    const cls = CLASSES[character.classId] || CLASSES.melee;
    (me.cooldowns || []).forEach((cd, idx) => {
      const el = $(`sk-cd-${idx}`);
      if (!el) return;
      const maxCd = Math.max(0.25, cls.skills[idx]?.cooldown || 1);
      if (cd > 0.05) {
        const deg = Math.min(360, Math.round((cd / maxCd) * 360));
        el.style.setProperty('--cd-deg', `${deg}deg`);
        el.textContent = cd >= 1 ? Math.ceil(cd) : cd.toFixed(1);
        el.classList.add('active');
      } else {
        el.style.setProperty('--cd-deg', '0deg');
        el.textContent = '';
        el.classList.remove('active');
      }
    });

    $('flask-qty').textContent = `×${me.flasks}`;
    const fcd = $('flask-cd');
    fcd.style.setProperty('--cd-deg', `${Math.min(360, Math.round((me.flaskCd / 4.0) * 360))}deg`);
    fcd.textContent = me.flaskCd > 0.05 ? Math.ceil(me.flaskCd) : '';
    fcd.classList.toggle('active', me.flaskCd > 0.05);

    const dcd = $('dodge-cd');
    dcd.style.setProperty('--cd-deg', `${Math.min(360, Math.round((me.dodgeCd / 2.6) * 360))}deg`);
    dcd.textContent = me.dodgeCd > 0.05 ? me.dodgeCd.toFixed(1) : '';
    dcd.classList.toggle('active', me.dodgeCd > 0.05);

    // Prompt contextual [E]
    let promptText = '';
    for (const p of snap.players || []) {
      if (p.id !== me.id && p.downed && Math.hypot(me.x - p.x, me.z - p.z) <= 3.6) {
        promptText = `[E] Revivir a ${p.name}`;
        break;
      }
    }
    if (!promptText) {
      for (const drop of snap.lootDrops || []) {
        if (Math.hypot(me.x - drop.x, me.z - drop.z) <= 3.6) {
          promptText = `[E] Recoger ${drop.name}`;
          break;
        }
      }
    }
    if (!promptText) {
      for (const it of INTERACTABLES) {
        if (it.kind === 'campfire') continue;
        if (it.kind === 'chest' && snap.openedChests?.includes(it.id)) continue;
        if (Math.hypot(me.x - it.x, me.z - it.z) <= 3.8) {
          promptText = it.label;
          break;
        }
      }
    }
    const promptEl = $('interact-prompt');
    if (promptText) {
      promptEl.textContent = promptText;
      promptEl.classList.remove('hidden');
    } else {
      promptEl.classList.add('hidden');
    }
  }

  // Mostrar modal de Victoria / Wipe una vez por transición
  if ((snap.matchState === 'victory' || snap.matchState === 'wipe') && resultShownForState !== snap.matchState) {
    resultShownForState = snap.matchState;
    showResultModal(snap);
  }
}

function showResultModal(snap) {
  const isWin = snap.matchState === 'victory';
  $('result-badge').innerHTML = isWin ? UI_ICONS.bollo : UI_ICONS.skull;
  $('result-title').textContent = isWin ? '¡BOLLO DE PAN CONQUISTADO!' : '¡WIPE EN LA COCINA DE FAKE JIMMY!';
  $('result-desc').innerHTML = isWin
    ? `Fake Jimmy cayó tras <b>${snap.runElapsed}s</b> de combate. Cada rata de la guild obtuvo <b>+1 Bollo de Pan Sagrado</b> guardado en su PC.`
    : `Toda la guild fue barrida por Fake Jimmy. <b>Terminaron tirados en el suelo de la cocina con un condón en la cola</b> (como el meme de la ardilla).`;

  const lines = (snap.players || []).map((p) => {
    const cls = CLASSES[p.classId]?.name || p.classId;
    return `<div>🐀 <b>${p.name}</b> (${cls}) · Nv.${p.level} · ${p.downed ? '💀 Condón en cola' : '🥖 Victorioso'}</div>`;
  }).join('');
  $('result-stats').innerHTML = lines || '';
  $('btn-result-retry').classList.toggle('hidden', !simulation);
  $('modal-result').classList.remove('hidden');
}

// ============================================================================
// MODALES DE INVENTARIO, ENCANTAMIENTOS & BAÚL COMPARTIDO
// ============================================================================
function refreshInventoryModal() {
  $('inv-char-name').textContent = `${character.name} (Nv.${character.level})`;
  $('inv-count').textContent = character.inventory.length;

  const eqWrap = $('equipped-slots');
  eqWrap.innerHTML = '';
  for (const slot of EQUIP_SLOTS) {
    const item = character.equipped[slot.id];
    const rar = item ? RARITIES[item.rarity] : null;
    const ench = item?.enchant ? ENCHANTMENTS.find((e) => e.id === item.enchant) : null;
    const row = document.createElement('div');
    row.className = 'equip-row';
    if (rar) row.style.borderColor = rar.color;
    row.innerHTML = `
      <div class="equip-slot-ico">${SLOT_ICONS[slot.id] || ''}</div>
      <div>
        <div style="font-size:10px;font-family:var(--font-display);color:#a89684">${slot.name.toUpperCase()}</div>
        <div style="font-weight:800;font-size:12.5px;color:${rar ? rar.color : '#6e625b'}">${item ? item.name : '— Vacío —'}</div>
        ${ench ? `<div style="font-size:11px;color:#d69eff">✦ ${ench.name}</div>` : ''}
      </div>
      <div style="font-size:11px;text-align:right;color:#d9ccb8">${item ? formatItemStats(item).join('<br/>') : ''}</div>
    `;
    row.onclick = () => {
      if (item && unequipSlot(character, slot.id)) {
        pushProfileUpdate();
        refreshInventoryModal();
      }
    };
    eqWrap.appendChild(row);
  }

  const st = computeDerivedStats(character);
  $('char-stats-box').innerHTML = `
    <div>❤️ Vida Máx: <b>${st.hp}</b></div>
    <div>💧 Maná Máx: <b>${st.mana}</b></div>
    <div>⚔️ Ataque: <b>${st.atk}</b></div>
    <div>🛡️ Defensa: <b>${st.def}</b></div>
    <div>💥 Crítico: <b>${Math.round(st.crit * 100)}%</b></div>
    <div>⏱️ Prisa: <b>${Math.round(st.haste * 100)}%</b></div>
    <div>👟 Velocidad: <b>${st.moveSpeed}</b></div>
    <div>💚 Curación: <b>${st.healPower}</b></div>
  `;

  const grid = $('inventory-grid');
  grid.innerHTML = '';
  if (character.inventory.length === 0) {
    grid.innerHTML = '<div class="small-note">Aún no tienes objetos en tu mochila. ¡Derrota enemigos o abre cofres en la cocina!</div>';
    return;
  }
  for (const item of character.inventory) {
    const rar = RARITIES[item.rarity] || RARITIES.common;
    const slotInfo = EQUIP_SLOTS.find((s) => s.id === item.slot);
    const card = document.createElement('div');
    card.className = 'item-card';
    card.style.borderColor = rar.color;
    card.innerHTML = `
      <div class="item-card-name" style="color:${rar.color}">${slotInfo?.icon || ''} ${item.name}</div>
      <div style="font-size:10px;color:#9e8e80">${rar.name} · ${slotInfo?.name || item.slot} · Nv.${item.level || 1}</div>
      <div class="item-card-stats">${formatItemStats(item).join(' · ')}</div>
      ${item.flavor ? `<div style="font-size:10px;font-style:italic;color:#c9a675">"${item.flavor}"</div>` : ''}
      <div class="item-card-actions">
        <button data-act="equip" type="button">Equipar</button>
        <button data-act="salvage" type="button">+${rar.dust}✨</button>
        <button data-act="bank" type="button">🏦 Baúl</button>
      </div>
    `;
    card.querySelector('[data-act="equip"]').onclick = () => {
      equipItemFromInventory(character, item.uid);
      sound.play('loot');
      pushProfileUpdate();
      refreshInventoryModal();
    };
    card.querySelector('[data-act="salvage"]').onclick = () => {
      const gained = salvageItem(character, item.uid);
      addChatLine('YUNQUE', `Desencantaste ${item.name} → +${gained} Polvo de Horno.`);
      refreshHudCurrencies();
      refreshInventoryModal();
    };
    card.querySelector('[data-act="bank"]').onclick = () => {
      const idx = character.inventory.findIndex((i) => i.uid === item.uid);
      if (idx === -1) return;
      const [moved] = character.inventory.splice(idx, 1);
      saveCharacter(character);
      if (simulation) {
        guild.bank.push(moved);
        saveGuild(guild);
        sharedBank = [...guild.bank];
        if (net.mode === 'host') net.broadcast({ t: 'bank_update', bank: sharedBank });
      } else if (net.mode === 'client') {
        net.sendToHost({ t: 'bank_deposit', item: moved });
      }
      addChatLine('BAÚL', `Depositaste ${moved.name} en el Baúl de la Guild.`);
      refreshInventoryModal();
    };
    grid.appendChild(card);
  }
}

function refreshEnchantAndBankModal() {
  $('ench-dust-val').textContent = character.dust || 0;
  const sel = $('sel-ench-slot');
  const prevVal = sel.value;
  sel.innerHTML = '';
  for (const slot of EQUIP_SLOTS) {
    const it = character.equipped[slot.id];
    const opt = document.createElement('option');
    opt.value = slot.id;
    opt.textContent = `${slot.icon} ${slot.name}: ${it ? it.name : '(Vacío)'}`;
    sel.appendChild(opt);
  }
  if (prevVal) sel.value = prevVal;

  const renderEnchants = () => {
    const chosenSlot = sel.value;
    const item = character.equipped[chosenSlot];
    const listEl = $('enchant-list');
    listEl.innerHTML = '';
    for (const ench of ENCHANTMENTS) {
      if (!ench.slots.includes(chosenSlot)) continue;
      const card = document.createElement('div');
      card.className = 'enchant-card';
      const active = item?.enchant === ench.id;
      card.innerHTML = `
        <div>
          <b>${ench.icon} ${ench.name} ${active ? '(ACTIVO)' : ''}</b>
          <p>${ench.desc}</p>
        </div>
        <button class="mini-btn" type="button" ${!item ? 'disabled' : ''}>✨ ${ench.dustCost}</button>
      `;
      card.querySelector('button').onclick = () => {
        const res = enchantEquippedSlot(character, chosenSlot, ench.id);
        if (!res.ok) {
          addChatLine('YUNQUE', res.reason);
          return;
        }
        sound.play('legendary');
        addChatLine('YUNQUE', `✨ ¡${item.name} encantado con ${ench.name}!`);
        pushProfileUpdate();
        refreshEnchantAndBankModal();
      };
      listEl.appendChild(card);
    }
  };
  sel.onchange = renderEnchants;
  renderEnchants();

  // Baúl de la Guild
  const bGrid = $('guild-bank-grid');
  bGrid.innerHTML = '';
  if (!sharedBank.length) {
    bGrid.innerHTML = '<div class="small-note">El baúl compartido está vacío. Cualquier amigo puede guardar equipo aquí desde su Mochila [I].</div>';
    return;
  }
  for (const item of sharedBank) {
    const rar = RARITIES[item.rarity] || RARITIES.common;
    const card = document.createElement('div');
    card.className = 'item-card';
    card.style.borderColor = rar.color;
    card.innerHTML = `
      <div class="item-card-name" style="color:${rar.color}">${item.name}</div>
      <div class="item-card-stats">${formatItemStats(item).join(' · ')}</div>
      <div class="item-card-actions"><button type="button">📥 Tomar</button></div>
    `;
    card.querySelector('button').onclick = () => {
      if (character.inventory.length >= 36) {
        addChatLine('BAÚL', 'Tu mochila está llena.');
        return;
      }
      if (simulation) {
        const idx = guild.bank.findIndex((i) => i.uid === item.uid);
        if (idx !== -1) {
          const [taken] = guild.bank.splice(idx, 1);
          saveGuild(guild);
          sharedBank = [...guild.bank];
          applyLocalReward({ item: taken });
          if (net.mode === 'host') net.broadcast({ t: 'bank_update', bank: sharedBank });
          refreshEnchantAndBankModal();
        }
      } else if (net.mode === 'client') {
        net.sendToHost({ t: 'bank_withdraw', uid: item.uid });
      }
    };
    bGrid.appendChild(card);
  }
}

// ============================================================================
// ACCIONES Y EVENTOS DE TECLADO / MOUSE
// ============================================================================
function triggerAction(action) {
  if (!inGame) return;
  if (action.kind === 'skill') fpsWeaponHud.triggerSwing(localIsJimmy ? 0.36 : 0.26);
  if (simulation) simulation.handlePlayerAction(character.id, action);
  else if (net.mode === 'client') net.sendToHost({ t: 'action', action });
}

function isTypingOrModalOpen() {
  const active = document.activeElement;
  if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) return true;
  return !inGame
    || !$('modal-inventory').classList.contains('hidden')
    || !$('modal-enchant').classList.contains('hidden')
    || !$('modal-host-live').classList.contains('hidden')
    || !$('modal-waiting-room').classList.contains('hidden')
    || !$('modal-audio').classList.contains('hidden')
    || !$('modal-result').classList.contains('hidden');
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && inGame && document.activeElement !== $('chat-input')) {
    e.preventDefault();
    $('chat-input').focus();
    return;
  }
  if (e.key === 'Escape') {
    $('modal-inventory').classList.add('hidden');
    $('modal-enchant').classList.add('hidden');
    $('modal-host-live').classList.add('hidden');
    $('modal-audio').classList.add('hidden');
    $('modal-result').classList.add('hidden');
    $('chat-input').blur();
    return;
  }

  const active = document.activeElement;
  if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) return;
  const k = e.key.toLowerCase();
  if (k === 'm') {
    const m = $('modal-audio');
    if (m.classList.contains('hidden')) openAudioModal();
    else m.classList.add('hidden');
    return;
  }
  if (!inGame) return;

  keys[k] = true;

  if (!$('modal-result').classList.contains('hidden')) return;

  if (k === 'i') {
    const m = $('modal-inventory');
    if (m.classList.contains('hidden')) { refreshInventoryModal(); m.classList.remove('hidden'); }
    else m.classList.add('hidden');
    return;
  }
  if (k === 'k') {
    const m = $('modal-enchant');
    if (m.classList.contains('hidden')) { refreshEnchantAndBankModal(); m.classList.remove('hidden'); }
    else m.classList.add('hidden');
    return;
  }
  if (k === 'h' && simulation) {
    openLiveHostConfig();
    return;
  }

  if (isTypingOrModalOpen()) return;

  if (k >= '1' && k <= '6') triggerAction({ kind: 'skill', index: Number(k) - 1 });
  else if (k === ' ') { e.preventDefault(); triggerAction({ kind: 'dodge' }); }
  else if (k === 'f') triggerAction({ kind: 'flask' });
  else if (k === 'e') triggerAction({ kind: 'interact' });
});

window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});

$('game-canvas').addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === $('game-canvas') && inGame && !isTypingOrModalOpen()) {
    sceneMgr.rotateFpsCamera(e.movementX || 0, e.movementY || 0);
  }
});

$('game-canvas').addEventListener('mousedown', (e) => {
  if (isTypingOrModalOpen()) return;
  if (document.pointerLockElement !== $('game-canvas')) {
    try { $('game-canvas').requestPointerLock?.(); } catch {}
  }
  if (e.button === 0) triggerAction({ kind: 'skill', index: 0 });
  if (e.button === 2) triggerAction({ kind: 'skill', index: 1 });
});

$('game-canvas').addEventListener('contextmenu', (e) => e.preventDefault());
$('game-canvas').addEventListener('wheel', (e) => {
  if (inGame) sceneMgr.adjustZoom(e.deltaY);
}, { passive: true });

// ---- BINDINGS DE BOTONES UI ----
$('inp-rat-name').addEventListener('input', (e) => {
  character.name = e.target.value.trim().toUpperCase().slice(0, 16) || 'RATA';
  saveCharacter(character);
});

$('inp-guild-name').addEventListener('input', (e) => {
  guild.config.guildName = e.target.value.trim().slice(0, 24) || 'Hermandad del Bollo';
  saveGuild(guild);
});

const bindSlider = (id, valId, key, isInt = false) => {
  $(id).addEventListener('input', (e) => {
    const v = isInt ? parseInt(e.target.value, 10) : parseFloat(e.target.value);
    guild.config[key] = v;
    $(valId).textContent = isInt ? `${v}` : `${v.toFixed(1)}x`;
    saveGuild(guild);
  });
};
bindSlider('rng-boss-hp', 'val-boss-hp', 'bossHpMult');
bindSlider('rng-boss-dmg', 'val-boss-dmg', 'bossDmgMult');
bindSlider('rng-mob-hp', 'val-mob-hp', 'mobHpMult');
bindSlider('rng-mob-dmg', 'val-mob-dmg', 'mobDmgMult');
bindSlider('rng-drop-mult', 'val-drop-mult', 'dropRateMult');
bindSlider('rng-max-players', 'val-max-players', 'maxPlayers', true);

$('chk-start-boss').addEventListener('change', (e) => {
  guild.config.startAtBoss = e.target.checked;
  saveGuild(guild);
});
$('sel-jimmy-mode').addEventListener('change', (e) => {
  guild.config.jimmyMode = e.target.value;
  saveGuild(guild);
});

$('tab-host').onclick = () => {
  $('tab-host').classList.add('active');
  $('tab-join').classList.remove('active');
  $('pane-host').classList.remove('hidden');
  $('pane-join').classList.add('hidden');
  sound.play('ui_click');
};
$('tab-join').onclick = () => {
  $('tab-join').classList.add('active');
  $('tab-host').classList.remove('active');
  $('pane-join').classList.remove('hidden');
  $('pane-host').classList.add('hidden');
  sound.play('ui_click');
};

$('btn-start-solo').onclick = () => {
  net.startSolo();
  bootHostSimulation();
  enterGameUI('SOLO', true);
  addChatLine('SISTEMA', '¡Bienvenido a la Cocina de Fake Jimmy! Muévete con WASD y ataca con 1–6 o Clic Izq/Der.');
};

$('btn-start-host').onclick = async () => {
  setLobbyStatus('Abriendo sala para tu guild...');
  try {
    const res = await net.startHost(generateRoomCode(), guild.config.maxPlayers);
    setLobbyStatus('');
    bootHostSimulation();
    // Entrar primero en la Sala de Espera para reunir amigos y calcular dificultad
    simulation.enterWaitingRoom();
    latestSnapshot = simulation.getSnapshot();
    enterGameUI(res.roomCode, true);
    refreshWaitingRoomModal(latestSnapshot);
    addChatLine('HOST', `🌐 Sala abierta: ${res.roomCode}. Comparte el link y cuando estén listos pulsa INICIAR DUNGEON.`);
  } catch (err) {
    setLobbyStatus(`Error Host: ${err.message}. Puedes jugar en modo Solo Offline mientras tanto.`);
  }
};

$('btn-join-room').onclick = async () => {
  const raw = $('inp-join-code').value.trim();
  if (!raw) {
    setLobbyStatus('Ingresa el código de sala o pega el link de invitación del Host.');
    return;
  }
  setLobbyStatus('Conectando...');
  try {
    const res = await net.joinRoom(raw, buildLocalProfile(), (msg) => setLobbyStatus(msg));
    setLobbyStatus('');
    enterGameUI(res.roomCode, false);
  } catch (err) {
    setLobbyStatus(`No se pudo conectar: ${err.message}`);
  }
};

$('hud-room-badge').onclick = () => {
  if (net.roomCode === 'SOLO') return;
  const url = `${window.location.origin}${window.location.pathname}?room=${net.roomCode}`;
  navigator.clipboard?.writeText(url).then(() => {
    addChatLine('GUILD', `📋 Enlace de invitación copiado: ${url}`);
  }).catch(() => {
    addChatLine('GUILD', `Código de sala para compartir: ${net.roomCode}`);
  });
};

$('btn-inv').onclick = () => { refreshInventoryModal(); $('modal-inventory').classList.remove('hidden'); sound.play('ui_open'); };
$('btn-ench').onclick = () => { refreshEnchantAndBankModal(); $('modal-enchant').classList.remove('hidden'); sound.play('ui_open'); };
$('btn-lobby').onclick = () => { sound.play('ui_click'); returnToLobby(); };
$('btn-mute').onclick = () => {
  const muted = sound.toggleMute();
  $('ico-btn-mute').innerHTML = muted ? UI_ICONS.soundOff : UI_ICONS.soundOn;
  syncAudioModalUI();
};

// ---- MODAL DE CONFIGURACIÓN DE AUDIO Y MÚSICA [M] ----
function syncAudioModalUI() {
  const s = sound.getSettings();
  $('rng-aud-master').value = Math.round(s.masterVolume * 100);
  $('val-aud-master').textContent = `${Math.round(s.masterVolume * 100)}%`;
  $('rng-aud-music').value = Math.round(s.musicVolume * 100);
  $('val-aud-music').textContent = `${Math.round(s.musicVolume * 100)}%`;
  $('rng-aud-sfx').value = Math.round(s.sfxVolume * 100);
  $('val-aud-sfx').textContent = `${Math.round(s.sfxVolume * 100)}%`;
  $('chk-aud-music').checked = s.musicEnabled;
  $('chk-aud-sfx').checked = s.sfxEnabled;
  $('sel-aud-mode').value = s.musicMode;
  $('btn-aud-mute-all').textContent = s.muted ? 'ACTIVAR AUDIO' : 'SILENCIAR TODO';
  $('aud-now-playing').textContent = sound.getActiveTrackLabel();
  $('ico-btn-mute').innerHTML = s.muted ? UI_ICONS.soundOff : UI_ICONS.soundOn;
}

function openAudioModal() {
  sound.unlock();
  syncAudioModalUI();
  $('modal-audio').classList.remove('hidden');
  sound.play('ui_open');
}

$('btn-lobby-audio').onclick = () => openAudioModal();
$('btn-audio-hud').onclick = () => openAudioModal();
$('hud-fps-pill').onclick = () => openAudioModal();
$('rng-aud-master').addEventListener('input', (e) => {
  sound.updateSettings({ masterVolume: parseInt(e.target.value, 10) / 100 });
  syncAudioModalUI();
});
$('rng-aud-music').addEventListener('input', (e) => {
  sound.updateSettings({ musicVolume: parseInt(e.target.value, 10) / 100 });
  syncAudioModalUI();
});
$('rng-aud-sfx').addEventListener('input', (e) => {
  sound.updateSettings({ sfxVolume: parseInt(e.target.value, 10) / 100 });
  syncAudioModalUI();
});
$('chk-aud-music').addEventListener('change', (e) => {
  sound.updateSettings({ musicEnabled: e.target.checked });
  syncAudioModalUI();
});
$('chk-aud-sfx').addEventListener('change', (e) => {
  sound.updateSettings({ sfxEnabled: e.target.checked });
  syncAudioModalUI();
});
$('sel-aud-mode').addEventListener('change', (e) => {
  sound.updateSettings({ musicMode: e.target.value });
  syncAudioModalUI();
});
$('btn-aud-test').onclick = () => {
  sound.unlock();
  sound.play('legendary');
};
$('btn-aud-mute-all').onclick = () => {
  sound.toggleMute();
  syncAudioModalUI();
};
sound.onChange(() => syncAudioModalUI());
syncAudioModalUI();

$('slot-flask').onclick = () => triggerAction({ kind: 'flask' });
$('slot-dodge').onclick = () => triggerAction({ kind: 'dodge' });
$('slot-interact').onclick = () => triggerAction({ kind: 'interact' });

document.querySelectorAll('.close-modal-btn').forEach((btn) => {
  btn.onclick = () => $(btn.dataset.close).classList.add('hidden');
});

$('chat-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('chat-input').value.trim();
  $('chat-input').value = '';
  $('chat-input').blur();
  if (!text) return;
  if (simulation) {
    addChatLine(character.name, text);
    if (net.mode === 'host') net.broadcast({ t: 'event', ev: { type: 'chat', sender: character.name, text } });
  } else if (net.mode === 'client') {
    net.sendToHost({ t: 'chat', text });
  }
});

// Exportar / Importar Save de personaje
$('btn-export-char').onclick = () => {
  const code = exportCharacterCode(character);
  navigator.clipboard?.writeText(code).then(() => {
    setLobbyStatus('📤 Código de tu rata copiado al portapapeles.');
  }).catch(() => {
    prompt('Copia el código de respaldo de tu rata:', code);
  });
};
$('btn-import-char').onclick = () => {
  const code = prompt('Pega aquí el código exportado de tu rata:');
  if (!code) return;
  const imported = importCharacterCode(code);
  if (!imported) {
    setLobbyStatus('❌ Código inválido.');
    return;
  }
  character = imported;
  renderLobbyState();
  setLobbyStatus(`✅ ¡Rata ${character.name} (Nv.${character.level}) importada!`);
};

// ---- SALA DE ESPERA PRE-DUNGEON (ESCALADO POR CANTIDAD DE JUGADORES) ----
let wrLastRosterSig = '';
function refreshWaitingRoomModal(snap) {
  if (!snap) return;
  const isHost = Boolean(simulation && net.mode === 'host');
  $('wr-room-code').textContent = `SALA ${net.roomCode || '----'}`;
  $('wr-host-controls').classList.toggle('hidden', !isHost);
  $('wr-client-wait').classList.toggle('hidden', isHost);

  const players = snap.players || [];
  const sc = snap.partyScale || { count: players.length || 1, bossHpBonusPct: 0, mobHpBonusPct: 0, dmgBonusPct: 0, dropBonusPct: 0, bossHpMultTotal: 1, mobHpMultTotal: 1, dropMultTotal: 1 };
  $('wr-count').textContent = `${players.length}`;
  $('wr-max').textContent = `${snap.configSummary?.maxPlayers || guild.config.maxPlayers || 8}`;

  const rosterEl = $('wr-roster');
  rosterEl.innerHTML = '';
  for (const pl of players) {
    const cls = CLASSES[pl.classId] || CLASSES.melee;
    const row = document.createElement('div');
    row.className = 'wr-player-row';
    row.innerHTML = `<span style="color:${cls.roleColor}">${pl.name} · ${cls.name}</span><span>Nv.${pl.level || 1}</span>`;
    rosterEl.appendChild(row);
  }

  const diffName = DIFFICULTY_PRESETS[snap.configSummary?.difficulty || guild.config.difficulty]?.name || 'Personalizada';
  $('wr-scaling-box').innerHTML = `
    <div>Dificultad Base: <b>${diffName}</b></div>
    <div>Jugadores: <b>${sc.count}</b></div>
    <div>Vida Boss Total: <b>${sc.bossHpMultTotal}x (+${sc.bossHpBonusPct}%)</b></div>
    <div>Vida Mobs Total: <b>${sc.mobHpMultTotal}x (+${sc.mobHpBonusPct}%)</b></div>
    <div>Daño Enemigos: <b>+${sc.dmgBonusPct}% por grupo</b></div>
    <div>Loot Drop Total: <b>${sc.dropMultTotal}x (+${sc.dropBonusPct}%)</b></div>
  `;

  if (isHost) {
    $('btn-wr-start').textContent = `⚔ INICIAR DUNGEON (${players.length} ${players.length === 1 ? 'JUGADOR' : 'JUGADORES'})`;
    const sig = `${players.map((p) => p.id).join(',')}_${guild.config.difficulty}_${guild.config.jimmyMode}_${guild.config.jimmyPlayerId}`;
    if (sig !== wrLastRosterSig) {
      wrLastRosterSig = sig;
      renderDifficultyPresets($('wr-presets'), guild.config, (updated) => {
        guild.config = updated;
        saveGuild(guild);
        if (simulation) simulation.config = { ...guild.config };
        wrLastRosterSig = '';
      });
      $('wr-jimmy-mode').value = guild.config.jimmyMode || 'ai';
      $('wr-chk-boss').checked = Boolean(guild.config.startAtBoss);
      const wrapPl = $('wr-jimmy-player-wrap');
      const selPl = $('wr-jimmy-player');
      wrapPl.classList.toggle('hidden', (guild.config.jimmyMode || 'ai') !== 'select');
      selPl.innerHTML = '';
      for (const pl of players) {
        const opt = document.createElement('option');
        opt.value = pl.id;
        opt.textContent = `${pl.name} (${CLASSES[pl.classId]?.name || 'Rata'})`;
        if (pl.id === guild.config.jimmyPlayerId) opt.selected = true;
        selPl.appendChild(opt);
      }
      if (!guild.config.jimmyPlayerId && players.length > 0) guild.config.jimmyPlayerId = players[0].id;
    }
  }
}

$('btn-wr-copy-link').onclick = () => {
  const url = `${window.location.origin}${window.location.pathname}?room=${net.roomCode}`;
  navigator.clipboard?.writeText(url).then(() => {
    $('btn-wr-copy-link').textContent = '✅ ¡Link Copiado!';
    setTimeout(() => { $('btn-wr-copy-link').textContent = '📋 Copiar Link de Invitación'; }, 2000);
  }).catch(() => { prompt('Copia y comparte este link con tus amigos:', url); });
};
$('wr-jimmy-mode').onchange = (e) => {
  guild.config.jimmyMode = e.target.value;
  saveGuild(guild);
  if (simulation) simulation.config = { ...guild.config };
  wrLastRosterSig = '';
};
$('wr-jimmy-player').onchange = (e) => {
  guild.config.jimmyPlayerId = e.target.value;
  saveGuild(guild);
  if (simulation) simulation.config = { ...guild.config };
};
$('wr-chk-boss').onchange = (e) => {
  guild.config.startAtBoss = e.target.checked;
  saveGuild(guild);
  if (simulation) simulation.config = { ...guild.config };
};
$('btn-wr-start').onclick = () => {
  if (!simulation) return;
  simulation.config = { ...guild.config };
  activeHostConfig = { ...guild.config };
  simulation.startDungeonRun();
  latestSnapshot = simulation.getSnapshot();
  if (net.mode === 'host') net.broadcast({ t: 'snapshot', snap: latestSnapshot });
  $('modal-waiting-room').classList.add('hidden');
  sound.play('boss_phase');
};
$('btn-wr-leave').onclick = () => returnToLobby();
$('btn-wr-leave-client').onclick = () => returnToLobby();

// Panel Host en vivo [H]
function openLiveHostConfig() {
  const cfg = guild.config;
  renderDifficultyPresets($('live-presets'), cfg, (updated) => {
    guild.config = updated;
    saveGuild(guild);
    syncLiveSliders();
  });
  syncLiveSliders();
  $('modal-host-live').classList.remove('hidden');
}

function syncLiveSliders() {
  const c = guild.config;
  $('lr-boss-hp').value = c.bossHpMult; $('lv-boss-hp').textContent = `${c.bossHpMult.toFixed(1)}x`;
  $('lr-boss-dmg').value = c.bossDmgMult; $('lv-boss-dmg').textContent = `${c.bossDmgMult.toFixed(1)}x`;
  $('lr-mob-hp').value = c.mobHpMult; $('lv-mob-hp').textContent = `${c.mobHpMult.toFixed(1)}x`;
  $('lr-drop').value = c.dropRateMult; $('lv-drop').textContent = `${c.dropRateMult.toFixed(1)}x`;
  $('lchk-boss').checked = Boolean(c.startAtBoss);

  const mode = c.jimmyMode || 'ai';
  $('sel-live-jimmy-mode').value = mode;
  const wrapPl = $('wrap-live-jimmy-player');
  const selPl = $('sel-live-jimmy-player');
  wrapPl.classList.toggle('hidden', mode !== 'select');
  selPl.innerHTML = '';
  const players = simulation ? Array.from(simulation.players.values()) : [];
  for (const pl of players) {
    const opt = document.createElement('option');
    opt.value = pl.id;
    opt.textContent = `${pl.name} (${CLASSES[pl.classId]?.name || 'Rata'})`;
    if (pl.id === c.jimmyPlayerId) opt.selected = true;
    selPl.appendChild(opt);
  }
  if (!c.jimmyPlayerId && players.length > 0) c.jimmyPlayerId = players[0].id;
}
$('btn-host-cfg').onclick = () => openLiveHostConfig();
$('lr-boss-hp').oninput = (e) => { guild.config.bossHpMult = parseFloat(e.target.value); syncLiveSliders(); };
$('lr-boss-dmg').oninput = (e) => { guild.config.bossDmgMult = parseFloat(e.target.value); syncLiveSliders(); };
$('lr-mob-hp').oninput = (e) => { guild.config.mobHpMult = parseFloat(e.target.value); syncLiveSliders(); };
$('lr-drop').oninput = (e) => { guild.config.dropRateMult = parseFloat(e.target.value); syncLiveSliders(); };
$('lchk-boss').onchange = (e) => { guild.config.startAtBoss = e.target.checked; };
$('sel-live-jimmy-mode').onchange = (e) => { guild.config.jimmyMode = e.target.value; syncLiveSliders(); };
$('sel-live-jimmy-player').onchange = (e) => { guild.config.jimmyPlayerId = e.target.value; };

$('btn-apply-restart').onclick = () => {
  if (!simulation) return;
  saveGuild(guild);
  simulation.config = { ...guild.config };
  activeHostConfig = { ...guild.config };
  resultShownForState = null;
  simulation.resetDungeon(true);
  $('modal-host-live').classList.add('hidden');
  $('modal-result').classList.add('hidden');
};

$('btn-result-retry').onclick = () => {
  if (!simulation) return;
  resultShownForState = null;
  simulation.resetDungeon(true);
  $('modal-result').classList.add('hidden');
};
$('btn-result-close').onclick = () => $('modal-result').classList.add('hidden');

// ============================================================================
// BUCLE PRINCIPAL (60 FPS RENDER + SIM HOST + SINCRONIZACIÓN WEBRTC 20 HZ)
// ============================================================================
let lastTime = performance.now();

function gameLoop(now) {
  requestAnimationFrame(gameLoop);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (announceTimer > 0) {
    announceTimer -= dt;
    if (announceTimer <= 0) $('announce-banner').classList.add('hidden');
  }

  if (inGame) {
    const blocked = isTypingOrModalOpen();
    if (blocked && document.pointerLockElement === $('game-canvas')) {
      try { document.exitPointerLock?.(); } catch {}
    }

    if (!blocked) {
      if (keys['arrowleft']) sceneMgr.rotateFpsCamera(-14, 0);
      if (keys['arrowright']) sceneMgr.rotateFpsCamera(14, 0);
    }

    // Movimiento WASD relativo a la cámara en Primera Persona!
    const fwdIn = blocked ? 0 : ((keys['w'] || keys['arrowup'] ? 1 : 0) - (keys['s'] || keys['arrowdown'] ? 1 : 0));
    const strafeIn = blocked ? 0 : ((keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0));
    const { fwdX, fwdZ, rightX, rightZ } = sceneMgr.getFpsForwardAndRight();
    const moveX = fwdX * fwdIn + rightX * strafeIn;
    const moveZ = fwdZ * fwdIn + rightZ * strafeIn;

    const input = {
      moveX,
      moveZ,
      cursorX: Number(sceneMgr.cursorWorld.x.toFixed(2)),
      cursorZ: Number(sceneMgr.cursorWorld.z.toFixed(2))
    };

    const locked = document.pointerLockElement === $('game-canvas');
    $('fps-crosshair').classList.toggle('hidden', blocked);
    $('fps-lock-hint').classList.toggle('hidden', blocked || locked);
    fpsWeaponHud.render(dt, {
      visible: !blocked,
      classId: character.classId,
      equipVis: getEquipVis(character),
      isJimmy: localIsJimmy,
      jimmyPhase: latestSnapshot?.boss?.phase || 1,
      moving: Math.hypot(fwdIn, strafeIn) > 0.1
    });

    if (simulation) {
      simulation.setPlayerInput(character.id, input);
      simulation.step(dt);
      latestSnapshot = simulation.getSnapshot();
      if (net.mode === 'host' && now - lastBroadcast >= 50) {
        lastBroadcast = now;
        net.broadcast({ t: 'snapshot', snap: latestSnapshot });
      }
    } else if (net.mode === 'client' && now - lastInputSent >= 45) {
      lastInputSent = now;
      net.sendToHost({ t: 'input', input });
    }

    if (latestSnapshot) {
      sceneMgr.syncState(latestSnapshot, character.id, dt);
      // HUD y minimapa a ~12 Hz (reconstruir DOM cada frame causaba lag)
      if (now - lastHudUpdate >= 80) {
        lastHudUpdate = now;
        minimap.render(latestSnapshot, character.id);
        updateHudFromSnapshot(latestSnapshot);
      }
    }
  } else {
    $('fps-crosshair').classList.add('hidden');
    $('fps-lock-hint').classList.add('hidden');
    fpsWeaponHud.render(dt, { visible: false });
    // Selección de personaje 3D en vivo (con equipo equipado visible!)
    sceneMgr.renderLobbyPreview({ ...character, equipVis: getEquipVis(character) }, dt);
  }

  trackFpsAndAutoQuality(now);
}

// ---- CALIDAD GRÁFICA + DETECCIÓN AUTOMÁTICA DE LAG ----
let lastHudUpdate = 0;
const GFX_KEY = 'fjks_gfx_v1';
let gfxMode = 'auto';
try { gfxMode = JSON.parse(localStorage.getItem(GFX_KEY) || '{}').mode || 'auto'; } catch {}
let autoLevel = (navigator.hardwareConcurrency || 8) <= 4 ? 'medium' : 'high';
let fpsFrames = 0;
let fpsWindowStart = performance.now();
let lowFpsStrikes = 0;

function applyGfxMode() {
  sceneMgr.setQuality(gfxMode === 'auto' ? autoLevel : gfxMode);
  const sel = $('sel-gfx-quality');
  if (sel) sel.value = gfxMode;
}

function trackFpsAndAutoQuality(now) {
  fpsFrames += 1;
  const elapsed = now - fpsWindowStart;
  if (elapsed < 2000) return;
  const fps = (fpsFrames * 1000) / elapsed;
  fpsFrames = 0;
  fpsWindowStart = now;
  const label = `${Math.round(fps)} FPS · ${sceneMgr.quality.toUpperCase()}`;
  const fpsEl = $('gfx-fps');
  if (fpsEl) fpsEl.textContent = label;
  const hudFps = $('hud-fps-pill');
  if (hudFps) hudFps.textContent = label;
  if (gfxMode !== 'auto' || document.hidden) return;
  if (fps < 40) {
    lowFpsStrikes += 1;
    if (lowFpsStrikes >= 2 && autoLevel !== 'low') {
      autoLevel = autoLevel === 'high' ? 'medium' : 'low';
      lowFpsStrikes = 0;
      applyGfxMode();
      addChatLine('SISTEMA', `Calidad gráfica bajada a ${autoLevel.toUpperCase()} por rendimiento (cámbiala en [M]).`);
    }
  } else {
    lowFpsStrikes = 0;
  }
}

$('sel-gfx-quality').addEventListener('change', (e) => {
  gfxMode = e.target.value;
  try { localStorage.setItem(GFX_KEY, JSON.stringify({ mode: gfxMode })); } catch {}
  lowFpsStrikes = 0;
  applyGfxMode();
});
applyGfxMode();

// ---- ARRANQUE ----
renderLobbyState();
sound.setSceneMusic('lobby');
// Auto-detectar enlace compartido ?room=XXXXX
const urlRoom = new URLSearchParams(window.location.search).get('room');
if (urlRoom) {
  $('inp-join-code').value = urlRoom.toUpperCase();
  $('tab-join').click();
  setLobbyStatus(`Enlace de sala detectado: ${urlRoom.toUpperCase()}. Personaliza tu rata y pulsa Entrar.`);
}

requestAnimationFrame(gameLoop);
