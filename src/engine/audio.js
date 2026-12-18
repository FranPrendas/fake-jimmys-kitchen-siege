// ============================================================================
// MOTOR DE AUDIO MMORPG: MÚSICA ÉPICA MP3 + SFX OGG (CC0 KENNEY / CC-BY 4.0)
// Persistencia en localStorage: fjks_audio_v1
// ============================================================================

const STORAGE_KEY = 'fjks_audio_v1';

const DEFAULT_SETTINGS = {
  muted: false,
  masterVolume: 0.78,
  musicVolume: 0.44,
  sfxVolume: 0.85,
  musicEnabled: true,
  sfxEnabled: true,
  musicMode: 'auto' // 'auto' | 'lobby' | 'dungeon' | 'boss'
};

export const MUSIC_TRACKS = {
  lobby: {
    url: './audio/music/lobby.mp3',
    title: 'Start Menu Screen · 0xabad1dea'
  },
  dungeon: {
    url: './audio/music/dungeon.mp3',
    title: 'Dark Backstory March · 0xabad1dea'
  },
  boss: {
    url: './audio/music/boss.mp3',
    title: 'Rhythm Battle (Fake Jimmy) · 0xabad1dea'
  }
};

const SFX_FILES = {
  slash: './audio/sfx/slash.ogg',
  clang: './audio/sfx/clang.ogg',
  hit: './audio/sfx/hit.ogg',
  crit: './audio/sfx/crit.ogg',
  cast: './audio/sfx/cast.ogg',
  fireball: './audio/sfx/fireball.ogg',
  heal: './audio/sfx/heal.ogg',
  dodge: './audio/sfx/dodge.ogg',
  loot: './audio/sfx/loot.ogg',
  legendary: './audio/sfx/legendary.ogg',
  chest: './audio/sfx/chest.ogg',
  boss_slam: './audio/sfx/boss_slam.ogg',
  boss_phase: './audio/sfx/boss_phase.ogg',
  gate_open: './audio/sfx/gate_open.ogg',
  ui_click: './audio/sfx/ui_click.ogg',
  ui_open: './audio/sfx/ui_open.ogg',
  victory: './audio/sfx/victory.ogg',
  wipe: './audio/sfx/wipe.ogg',
  drink: './audio/sfx/drink.ogg',
  taunt: './audio/sfx/taunt.ogg'
};

const SFX_ALIASES = {
  interrupt: { file: 'crit', pitch: 1.22, gain: 0.95 },
  levelup: { file: 'victory', pitch: 1.12, gain: 0.95 },
  error: { file: 'wipe', pitch: 1.25, gain: 0.55 }
};

function clamp01(v, fallback = 0.5) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    const mode = ['auto', 'lobby', 'dungeon', 'boss'].includes(parsed.musicMode) ? parsed.musicMode : 'auto';
    return {
      muted: Boolean(parsed.muted),
      masterVolume: clamp01(parsed.masterVolume, DEFAULT_SETTINGS.masterVolume),
      musicVolume: clamp01(parsed.musicVolume, DEFAULT_SETTINGS.musicVolume),
      sfxVolume: clamp01(parsed.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
      musicEnabled: parsed.musicEnabled !== undefined ? Boolean(parsed.musicEnabled) : true,
      sfxEnabled: parsed.sfxEnabled !== undefined ? Boolean(parsed.sfxEnabled) : true,
      musicMode: mode
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

class SoundEngine {
  constructor() {
    this.settings = loadSettings();
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.buffers = new Map();
    this.loadingBuffers = new Map();
    this.listeners = new Set();

    // Reproductor de música con crossfade suave de ~0.8s
    this.musicEls = {};
    this.sceneKey = 'lobby';
    this.activeMusicKey = null;
    this.fadeHandle = null;
    this.unlocked = false;

    this.bindGestureUnlock();
  }

  get muted() {
    return this.settings.muted;
  }

  bindGestureUnlock() {
    const onGesture = () => {
      this.unlock();
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
  }

  saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Silenciar errores de cuota/privado
    }
  }

  onChange(cb) {
    if (typeof cb === 'function') this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  emitChange() {
    for (const cb of this.listeners) {
      try { cb(this.getSettings(), this.getActiveTrackLabel()); } catch {}
    }
  }

  getSettings() {
    return { ...this.settings };
  }

  getDesiredMusicKey() {
    return this.settings.musicMode === 'auto' ? this.sceneKey : this.settings.musicMode;
  }

  getActiveTrackLabel() {
    const key = this.getDesiredMusicKey();
    if (this.settings.muted || !this.settings.musicEnabled) {
      return `${MUSIC_TRACKS[key]?.title || 'Música'} (en pausa)`;
    }
    return MUSIC_TRACKS[key]?.title || 'Sin pista';
  }

  getTargetMusicGain() {
    if (this.settings.muted || !this.settings.musicEnabled) return 0;
    return clamp01(this.settings.masterVolume * this.settings.musicVolume, 0);
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.syncGainNodes();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.ensureMusicEls();
    // Precargar SFX principales sin bloquear el hilo principal
    if (this.buffers.size === 0) {
      this.preloadSfx(['ui_click', 'ui_open', 'slash', 'hit', 'crit', 'cast', 'heal', 'dodge', 'loot']);
    }
  }

  unlock() {
    this.unlocked = true;
    this.init();
    this.applyMusicTarget(false);
  }

  ensureMusicEls() {
    for (const [key, track] of Object.entries(MUSIC_TRACKS)) {
      if (this.musicEls[key]) continue;
      const el = new Audio(track.url);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      el.crossOrigin = 'anonymous';
      this.musicEls[key] = el;
    }
  }

  syncGainNodes() {
    if (!this.masterGain || !this.sfxGain) return;
    const m = this.settings.muted ? 0 : this.settings.masterVolume;
    const s = this.settings.sfxEnabled ? this.settings.sfxVolume : 0;
    this.masterGain.gain.value = m;
    this.sfxGain.gain.value = s;
  }

  updateSettings(partial = {}) {
    if (partial.muted !== undefined) this.settings.muted = Boolean(partial.muted);
    if (partial.masterVolume !== undefined) this.settings.masterVolume = clamp01(partial.masterVolume, this.settings.masterVolume);
    if (partial.musicVolume !== undefined) this.settings.musicVolume = clamp01(partial.musicVolume, this.settings.musicVolume);
    if (partial.sfxVolume !== undefined) this.settings.sfxVolume = clamp01(partial.sfxVolume, this.settings.sfxVolume);
    if (partial.musicEnabled !== undefined) this.settings.musicEnabled = Boolean(partial.musicEnabled);
    if (partial.sfxEnabled !== undefined) this.settings.sfxEnabled = Boolean(partial.sfxEnabled);
    if (partial.musicMode && ['auto', 'lobby', 'dungeon', 'boss'].includes(partial.musicMode)) {
      this.settings.musicMode = partial.musicMode;
    }
    this.saveSettings();
    this.syncGainNodes();
    this.applyMusicTarget(true);
    this.emitChange();
    return this.getSettings();
  }

  toggleMute() {
    this.updateSettings({ muted: !this.settings.muted });
    return this.settings.muted;
  }

  setSceneMusic(sceneKey) {
    if (!MUSIC_TRACKS[sceneKey]) return;
    if (this.sceneKey === sceneKey && this.activeMusicKey === this.getDesiredMusicKey()) return;
    this.sceneKey = sceneKey;
    this.applyMusicTarget(true);
    this.emitChange();
  }

  applyMusicTarget(crossfade = true) {
    this.ensureMusicEls();
    const desired = this.getDesiredMusicKey();
    const targetVol = this.getTargetMusicGain();

    if (this.fadeHandle) {
      clearInterval(this.fadeHandle);
      this.fadeHandle = null;
    }

    const nextEl = this.musicEls[desired];
    if (!nextEl) return;

    if (targetVol > 0.001 && this.unlocked) {
      const p = nextEl.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }

    const startVols = {};
    for (const [k, el] of Object.entries(this.musicEls)) {
      startVols[k] = el.volume;
    }
    this.activeMusicKey = desired;

    if (!crossfade) {
      for (const [k, el] of Object.entries(this.musicEls)) {
        el.volume = k === desired ? targetVol : 0;
        if ((k !== desired || targetVol <= 0.001) && !el.paused) el.pause();
      }
      return;
    }

    const durationMs = 780;
    const stepMs = 40;
    const totalSteps = Math.max(1, Math.round(durationMs / stepMs));
    let step = 0;

    this.fadeHandle = setInterval(() => {
      step += 1;
      const t = Math.min(1, step / totalSteps);
      for (const [k, el] of Object.entries(this.musicEls)) {
        const goal = k === desired ? targetVol : 0;
        const from = startVols[k] ?? 0;
        el.volume = Math.max(0, Math.min(1, from + (goal - from) * t));
      }
      if (t >= 1) {
        clearInterval(this.fadeHandle);
        this.fadeHandle = null;
        for (const [k, el] of Object.entries(this.musicEls)) {
          if ((k !== desired || targetVol <= 0.001) && !el.paused) el.pause();
        }
      }
    }, stepMs);
  }

  preloadSfx(names) {
    for (const n of names) this.loadSfxBuffer(n);
  }

  loadSfxBuffer(name) {
    const url = SFX_FILES[name];
    if (!url || !this.ctx) return Promise.resolve(null);
    if (this.buffers.has(name)) return Promise.resolve(this.buffers.get(name));
    if (this.loadingBuffers.has(name)) return this.loadingBuffers.get(name);

    const p = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => this.ctx.decodeAudioData(arr))
      .then((buf) => {
        this.buffers.set(name, buf);
        return buf;
      })
      .catch(() => null)
      .finally(() => {
        this.loadingBuffers.delete(name);
      });

    this.loadingBuffers.set(name, p);
    return p;
  }

  play(sfx) {
    if (this.settings.muted || !this.settings.sfxEnabled) return;
    if (this.settings.masterVolume <= 0.001 || this.settings.sfxVolume <= 0.001) return;

    this.init();
    if (!this.ctx || !this.sfxGain) return;

    const alias = SFX_ALIASES[sfx];
    const key = alias ? alias.file : sfx;
    if (!SFX_FILES[key]) return;

    const basePitch = alias?.pitch ?? 1.0;
    const gainScale = alias?.gain ?? 1.0;
    const pitchJitter = 0.94 + Math.random() * 0.12;

    const playBuf = (buf) => {
      if (!buf || !this.ctx || !this.sfxGain) return;
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = basePitch * pitchJitter;

        const g = this.ctx.createGain();
        g.gain.value = key === 'ui_click' ? 0.55 * gainScale : 0.9 * gainScale;

        src.connect(g);
        g.connect(this.sfxGain);
        src.start(0);
      } catch {
        // Ignorar errores transitorios de audio
      }
    };

    const cached = this.buffers.get(key);
    if (cached) {
      playBuf(cached);
    } else {
      this.loadSfxBuffer(key).then((buf) => {
        if (buf) playBuf(buf);
      });
    }
  }
}

export const sound = new SoundEngine();
