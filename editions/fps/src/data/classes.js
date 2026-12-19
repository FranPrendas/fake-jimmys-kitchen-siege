// ============================================================================
// 4 CLASES DE RATA (ESTILO WOW / DIABLO · TEMÁTICA COCINA GÓTICA)
// ============================================================================

export const FUR_OPTIONS = [
  { id: 'ash', label: 'Ceniza', hex: '#6f6360', dark: '#393230', rim: '#a99a93' },
  { id: 'albino', label: 'Albina', hex: '#e7dac6', dark: '#9e8b76', rim: '#fff5e4' },
  { id: 'plague', label: 'Peste', hex: '#658b3c', dark: '#2d451d', rim: '#a3cc63' },
  { id: 'crimson', label: 'Carmesí', hex: '#9c2d34', dark: '#4d1318', rim: '#dd5d5d' },
  { id: 'obsidian', label: 'Obsidiana', hex: '#34303e', dark: '#17141c', rim: '#6c657e' },
  { id: 'gilded', label: 'Brioche', hex: '#cf9b3c', dark: '#6d4b16', rim: '#f7d682' }
];

export const CAPE_OPTIONS = [
  { id: 'crimson', label: 'Mantel Carmesí', hex: '#8e1f27', trim: '#dca640' },
  { id: 'obsidian', label: 'Delantal Oscuro', hex: '#262330', trim: '#8c839c' },
  { id: 'shroud', label: 'Trapo Sagrado', hex: '#3d5f73', trim: '#dfd2bc' },
  { id: 'bile', label: 'Velo de Especias', hex: '#3e6931', trim: '#b7dd6f' },
  { id: 'gold', label: 'Estandarte Panadero', hex: '#b68328', trim: '#fff0bd' }
];

export const HAT_OPTIONS = [
  { id: 'capirote', label: 'Capirote Penitente' },
  { id: 'pothelm', label: 'Yelmo de Olla' },
  { id: 'chef', label: 'Gorro de Chef Maldito' },
  { id: 'mitre', label: 'Mitra de Colador' },
  { id: 'wizard', label: 'Sombrero de Harina' }
];

export const EYE_OPTIONS = [
  { id: 'crimson', label: 'Carmesí', hex: '#ff4242' },
  { id: 'amber', label: 'Horno', hex: '#ffbf3f' },
  { id: 'bile', label: 'Bilis', hex: '#9ff04f' },
  { id: 'arcane', label: 'Arcano', hex: '#5ee2ff' }
];

export const CLASSES = {
  tank: {
    id: 'tank',
    name: 'Baluarte de la Olla',
    role: 'TANQUE',
    roleColor: '#58a6ff',
    shortDesc: 'Tapa de olla + cucharón de hierro. Atrae el aggro de Fake Jimmy, mitiga golpes brutales y aturde.',
    passive: 'Cacerola Eterna: +250% generación de Aggro y +15% mitigación pasiva.',
    defaultHat: 'pothelm',
    defaultCape: 'gold',
    weaponStyle: 'shield_mace',
    baseStats: {
      hp: 340,
      mana: 110,
      manaRegen: 10,
      atk: 24,
      def: 26,
      crit: 0.10,
      haste: 0,
      moveSpeed: 7.4,
      healPower: 0,
      threatMult: 3.5
    },
    perLevel: { hp: 36, mana: 8, atk: 3.2, def: 3.5 },
    skills: [
      {
        key: '1', id: 'pan_cleave', name: 'Cucharazo Blindado', icon: '🛡️',
        type: 'melee_cleave', range: 3.8, arc: 1.9, power: 1.15, threat: 2.8,
        manaCost: 0, manaGain: 14, cooldown: 0.65,
        desc: 'Golpe frontal en cono con alta generación de Aggro. Recupera +14 Fervor.'
      },
      {
        key: '2', id: 'sink_taunt', name: 'Grito del Fregadero', icon: '📢',
        type: 'taunt_aoe', radius: 9.5, power: 0.5, threat: 8.0, armorBuff: 0.35, duration: 5,
        manaCost: 18, cooldown: 7.0,
        desc: 'Provoca (Taunt) a todos los enemigos y a Fake Jimmy cercanos para que te ataquen. +35% defensa 5s.'
      },
      {
        key: '3', id: 'lid_wall', name: 'Tapa Inquebrantable', icon: '🥘',
        type: 'self_shield', shieldMult: 0.55, dmgReduce: 0.45, duration: 5.5,
        manaCost: 22, cooldown: 11.0,
        desc: 'Gana un escudo del 55% de tu Vida Máxima y reduce 45% el daño recibido por 5.5s.'
      },
      {
        key: '4', id: 'skillet_charge', name: 'Embate de Sartén', icon: '⚡',
        type: 'dash_stun', distance: 8.5, radius: 2.8, power: 1.5, stun: 2.2, interrupt: true,
        manaCost: 20, cooldown: 8.5,
        desc: 'Embiste hacia el cursor, aturde 2.2s e INTERRUMPE el Trago de Cacique de Jimmy.'
      },
      {
        key: '5', id: 'cheese_slam', name: 'Martillo de Queso', icon: '🧀',
        type: 'self_aoe', radius: 5.8, power: 1.75, slow: 0.4, slowDur: 3.5, threat: 4.5,
        manaCost: 26, cooldown: 9.0,
        desc: 'Aplasta el piso de cocina en área, ralentizando 40% y fijando el aggro de packs.'
      },
      {
        key: '6', id: 'baker_fortress', name: 'Fortaleza del Panadero', icon: '👑',
        type: 'party_shield', radius: 14, shieldMult: 0.45, power: 1.4, taunt: true, duration: 7,
        manaCost: 40, cooldown: 24.0, isUltimate: true,
        desc: 'ULTIMATE: Otorga escudo masivo a toda la guild cercana, provoca a Jimmy y empuja enemigos.'
      }
    ]
  },

  melee: {
    id: 'melee',
    name: 'Penitente de la Hoja',
    role: 'DPS MELEE',
    roleColor: '#ff5d68',
    shortDesc: 'Asesino del osario con cuchillo mantequillero. Velocidad letal, críticos masivos y sangrado.',
    passive: 'Voto de Sangre: +22% daño contra enemigos que sufren Sangrado.',
    defaultHat: 'capirote',
    defaultCape: 'crimson',
    weaponStyle: 'dual_blade',
    baseStats: {
      hp: 215,
      mana: 100,
      manaRegen: 13,
      atk: 38,
      def: 12,
      crit: 0.28,
      haste: 0.08,
      moveSpeed: 8.7,
      healPower: 0,
      threatMult: 0.9
    },
    perLevel: { hp: 22, mana: 7, atk: 4.8, def: 1.6 },
    skills: [
      {
        key: '1', id: 'pin_strike', name: 'Estocada de Alfiler', icon: '🗡️',
        type: 'melee_cleave', range: 3.5, arc: 1.6, power: 1.15, bleed: 1,
        manaCost: 0, manaGain: 15, cooldown: 0.45,
        desc: 'Corte rapidísimo que acumula Sangrado y genera +15 Fervor.'
      },
      {
        key: '2', id: 'blood_rend', name: 'Desgarro Sangriento', icon: '🩸',
        type: 'execute_bleed', range: 4.0, arc: 1.5, power: 2.1, bleedBonus: 0.55,
        manaCost: 22, cooldown: 4.5,
        desc: 'Ejecución brutal que detona cargas de Sangrado para daño explosivo.'
      },
      {
        key: '3', id: 'pantry_step', name: 'Paso de Alacena', icon: '💨',
        type: 'shadow_dash', distance: 9.5, radius: 2.6, power: 1.35, guaranteedCrit: true,
        manaCost: 16, cooldown: 5.5,
        desc: 'Salto sombrío hacia el cursor atravesando enemigos con golpe crítico garantizado.'
      },
      {
        key: '4', id: 'cross_slash', name: 'Torbellino de Cuchillas', icon: '🌀',
        type: 'aoe_spin', radius: 4.8, power: 1.9, bleed: 2,
        manaCost: 26, cooldown: 7.0,
        desc: 'Giro cortante en 360° que inflige 2 cargas de Sangrado a toda la sala cercana.'
      },
      {
        key: '5', id: 'nape_kick', name: 'Patada a la Nuca', icon: '🦶',
        type: 'interrupt_strike', range: 3.8, power: 1.4, stun: 1.8, interrupt: true,
        manaCost: 18, cooldown: 8.0,
        desc: 'Golpe preciso que aturde 1.8s e INTERRUMPE los casteos de Fake Jimmy.'
      },
      {
        key: '6', id: 'abyss_swarm', name: 'Jauría del Abismo', icon: '🐀',
        type: 'summon_swarm', radius: 6.5, count: 6, power: 3.8, duration: 5.5,
        manaCost: 42, cooldown: 22.0, isUltimate: true,
        desc: 'ULTIMATE: Invoca una jauría de 6 ratas espectrales que devoran a los enemigos en la zona.'
      }
    ]
  },

  healer: {
    id: 'healer',
    name: 'Plagador del Incensario',
    role: 'HEALER',
    roleColor: '#7be362',
    shortDesc: 'Místico de alcantarilla y especias. Cura en área, purifica maldiciones de Cacique/AXE y revive caídos.',
    passive: 'Caldo Bendito: +25% potencia de curación y regenera maná al dañar con miasma.',
    defaultHat: 'mitre',
    defaultCape: 'bile',
    weaponStyle: 'censer_staff',
    baseStats: {
      hp: 235,
      mana: 165,
      manaRegen: 16,
      atk: 24,
      def: 15,
      crit: 0.14,
      haste: 0.05,
      moveSpeed: 7.9,
      healPower: 38,
      threatMult: 0.65
    },
    perLevel: { hp: 24, mana: 14, atk: 2.6, def: 2.0 },
    skills: [
      {
        key: '1', id: 'miasma_spark', name: 'Chispa de Miasma', icon: '☣️',
        type: 'ranged_bolt', range: 15, speed: 24, power: 1.05, poison: 1,
        manaCost: 0, manaGain: 18, cooldown: 0.55,
        desc: 'Proyectil tóxico a distancia que aplica Peste y recupera +18 Maná.'
      },
      {
        key: '2', id: 'healing_broth', name: 'Caldo Sanador', icon: '💚',
        type: 'heal_aoe', range: 14, radius: 5.8, healMult: 2.2,
        manaCost: 24, cooldown: 3.2,
        desc: 'Lanza un charco de caldo sagrado en el cursor que cura a todas las ratas aliadas en área.'
      },
      {
        key: '3', id: 'vinegar_purge', name: 'Purga de Vinagre', icon: '✨',
        type: 'cleanse_hot', radius: 11, healMult: 1.15, hotTicks: 5, duration: 5.0,
        manaCost: 28, cooldown: 8.0,
        desc: 'Purifica venenos, sangrados y quemaduras de AXE de la guild + curación continua por 5s.'
      },
      {
        key: '4', id: 'pantry_aura', name: 'Aura de Especias', icon: '🔥',
        type: 'party_buff', radius: 14, dmgBuff: 0.28, speedBuff: 0.22, duration: 8.0,
        manaCost: 30, cooldown: 14.0,
        desc: 'Potencia a toda la guild cercana: +28% daño y +22% velocidad de movimiento durante 8s.'
      },
      {
        key: '5', id: 'baking_totem', name: 'Sello de Bicarbonato', icon: '🌿',
        type: 'heal_totem', range: 12, radius: 5.5, healMult: 0.85, duration: 6.5,
        manaCost: 34, cooldown: 13.0,
        desc: 'Coloca un círculo sagrado en el suelo que pulsa curación constante cada segundo por 6.5s.'
      },
      {
        key: '6', id: 'bollo_blessing', name: 'Bendición del Bollo', icon: '🥖',
        type: 'revive_ult', radius: 16, healMult: 4.5, revive: true,
        manaCost: 55, cooldown: 28.0, isUltimate: true,
        desc: 'ULTIMATE: Cura masivamente a toda la guild y REVIVE al instante a las ratas caídas cercanas.'
      }
    ]
  },

  mage: {
    id: 'mage',
    name: 'Brujo de la Alcantarilla',
    role: 'DPS RANGO',
    roleColor: '#b77bff',
    shortDesc: 'Mago piromántico del horno. Hechizos destructivos a distancia, AoE para limpiar packs e invocaciones.',
    passive: 'Llama del Horno: Tus críticos reducen 1.5s el cooldown de Explosión de Horno.',
    defaultHat: 'wizard',
    defaultCape: 'shroud',
    weaponStyle: 'arcane_fork',
    baseStats: {
      hp: 195,
      mana: 175,
      manaRegen: 15,
      atk: 40,
      def: 10,
      crit: 0.22,
      haste: 0.06,
      moveSpeed: 8.0,
      healPower: 0,
      threatMult: 1.0
    },
    perLevel: { hp: 19, mana: 15, atk: 5.2, def: 1.3 },
    skills: [
      {
        key: '1', id: 'grease_bolt', name: 'Orbe de Grasa Arcana', icon: '🔮',
        type: 'pierce_bolt', range: 16, speed: 26, power: 1.1,
        manaCost: 0, manaGain: 15, cooldown: 0.52,
        desc: 'Orbe arcano perforante que atraviesa varios enemigos y recupera +15 Maná.'
      },
      {
        key: '2', id: 'crumb_storm', name: 'Ventisca de Migajas', icon: '❄️',
        type: 'ground_dot', range: 14, radius: 5.2, power: 0.72, duration: 5.0, slow: 0.35,
        manaCost: 28, cooldown: 7.5,
        desc: 'Tormenta estilo Diablo en el suelo: daña cada 0.6s y ralentiza a los enemigos dentro.'
      },
      {
        key: '3', id: 'oven_blast', name: 'Explosión de Horno', icon: '☄️',
        type: 'fireball', range: 16, speed: 21, blastRadius: 4.0, power: 2.35,
        manaCost: 26, cooldown: 5.0,
        desc: 'Bola de fuego de horno que explota al impactar infligiendo gran daño en área.'
      },
      {
        key: '4', id: 'kamikaze_rats', name: 'Ratitas Kamikaze', icon: '💣',
        type: 'summon_kamikaze', count: 3, power: 1.55, blastRadius: 3.2,
        manaCost: 30, cooldown: 10.0,
        desc: 'Invoca 3 ratitas explosivas que persiguen enemigos y detonan en peste ardiente.'
      },
      {
        key: '5', id: 'drain_blink', name: 'Parpadeo de Desagüe', icon: '⚡',
        type: 'blink_poison', distance: 10.5, radius: 3.5, power: 1.1,
        manaCost: 18, cooldown: 6.5,
        desc: 'Teletransporte instantáneo hacia el cursor dejando una nube tóxica donde estabas.'
      },
      {
        key: '6', id: 'kitchen_cataclysm', name: 'Olla Meteórica', icon: '🌋',
        type: 'meteor_ult', range: 16, radius: 6.8, power: 5.2, stun: 2.0, interrupt: true,
        manaCost: 55, cooldown: 25.0, isUltimate: true,
        desc: 'ULTIMATE: Invoca una olla hirviendo gigante del cielo que aplasta, aturde e interrumpe.'
      }
    ]
  }
};

export const CLASS_LIST = [CLASSES.tank, CLASSES.melee, CLASSES.healer, CLASSES.mage];
