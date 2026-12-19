// ============================================================================
// ICONOGRAFÍA VECTORIAL DARK-FANTASY (ESTILO DIABLO / WOW · CERO EMOJIS EN HUD)
// ============================================================================

const SVG_WRAP = (inner, cls = '') =>
  `<svg class="rpg-svg ${cls}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;

export const CLASS_ICONS = {
  tank: SVG_WRAP(`
    <path d="M16 3L5 7.5V15.5C5 22.2 9.8 27.6 16 29.5C22.2 27.6 27 22.2 27 15.5V7.5L16 3Z" fill="url(#gTank)" stroke="#ffd685" stroke-width="1.6"/>
    <path d="M16 7V25M10 13H22" stroke="#1b141a" stroke-width="2.4" stroke-linecap="round"/>
    <defs><linearGradient id="gTank" x1="5" y1="3" x2="27" y2="29"><stop stop-color="#7ec4ff"/><stop offset="1" stop-color="#234d8a"/></linearGradient></defs>
  `),
  melee: SVG_WRAP(`
    <path d="M7 25L24 5L27 8L10 25L7 25Z" fill="#e5edf7" stroke="#ff6670" stroke-width="1.3"/>
    <path d="M25 25L8 5L5 8L22 25L25 25Z" fill="#cfd9e6" stroke="#ff6670" stroke-width="1.3"/>
    <path d="M6 22L10 26M26 22L22 26" stroke="#f0b956" stroke-width="2.2" stroke-linecap="round"/>
  `),
  healer: SVG_WRAP(`
    <path d="M16 4V27" stroke="#d8a84e" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="16" cy="11" r="6" fill="#6ae85c" fill-opacity="0.35" stroke="#8ff573" stroke-width="1.8"/>
    <path d="M16 7.5V14.5M12.5 11H19.5" stroke="#eaffdf" stroke-width="2.1" stroke-linecap="round"/>
  `),
  mage: SVG_WRAP(`
    <path d="M16 4L20 13L28 16L20 19L16 28L12 19L4 16L12 13L16 4Z" fill="#b46eff" fill-opacity="0.4" stroke="#e2baff" stroke-width="1.6"/>
    <circle cx="16" cy="16" r="3.6" fill="#fff0ff"/>
  `)
};

export const SKILL_ICONS = {
  // TANQUE
  pan_cleave: SVG_WRAP(`
    <circle cx="17" cy="14" r="9" fill="#4f637a" stroke="#d8e3f2" stroke-width="1.8"/>
    <path d="M10 22L5 27" stroke="#c78a44" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M12 9C16 7 21 9 23 13" stroke="#9ad0ff" stroke-width="1.8" stroke-linecap="round"/>
  `),
  sink_taunt: SVG_WRAP(`
    <path d="M6 19L22 8V24L6 19Z" fill="#d99a3b" stroke="#ffe5a3" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M25 11C27.5 13.5 27.5 18.5 25 21M27.5 8C30.8 12 30.8 20 27.5 24" stroke="#6ec5ff" stroke-width="1.8" stroke-linecap="round"/>
  `),
  lid_wall: SVG_WRAP(`
    <path d="M16 4L6 8V16C6 22.5 10.5 27 16 29C21.5 27 26 22.5 26 16V8L16 4Z" fill="#2c558f" stroke="#9bd3ff" stroke-width="1.8"/>
    <circle cx="16" cy="15.5" r="4.5" stroke="#ffd87a" stroke-width="2"/>
  `),
  skillet_charge: SVG_WRAP(`
    <path d="M19 3L7 17H15L13 29L25 14H17L19 3Z" fill="#ffcf54" stroke="#fff3c4" stroke-width="1.4" stroke-linejoin="round"/>
  `),
  cheese_slam: SVG_WRAP(`
    <path d="M5 18L16 7L27 18L22 25H10L5 18Z" fill="#e8b038" stroke="#fff0b5" stroke-width="1.5"/>
    <circle cx="13" cy="17" r="2" fill="#7a4c11"/><circle cx="19.5" cy="19" r="1.6" fill="#7a4c11"/>
  `),
  baker_fortress: SVG_WRAP(`
    <path d="M5 23L8 9L13 15L16 6L19 15L24 9L27 23H5Z" fill="#f0b642" stroke="#fff3c4" stroke-width="1.6" stroke-linejoin="round"/>
    <rect x="6" y="24" width="20" height="3.2" rx="1" fill="#8f5916"/>
  `),

  // DPS MELEE
  pin_strike: SVG_WRAP(`
    <path d="M6 26L25 5L27 7L8 26H6Z" fill="#e2ebf5" stroke="#ff7a84" stroke-width="1.4"/>
    <path d="M8 19L13 24" stroke="#e6b04c" stroke-width="2.4" stroke-linecap="round"/>
  `),
  blood_rend: SVG_WRAP(`
    <path d="M16 4C16 4 7 14.5 7 20C7 25 11 28.5 16 28.5C21 28.5 25 25 25 20C25 14.5 16 4 16 4Z" fill="#b81924" stroke="#ff757c" stroke-width="1.7"/>
    <path d="M12.5 21C12.5 23 14 24.5 16 24.5" stroke="#ffbec2" stroke-width="1.8" stroke-linecap="round"/>
  `),
  pantry_step: SVG_WRAP(`
    <path d="M4 16H17M8 10H22M6 22H19" stroke="#ff7d8d" stroke-width="2" stroke-linecap="round"/>
    <path d="M20 9L28 16L20 23" stroke="#ffe1a8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  `),
  cross_slash: SVG_WRAP(`
    <path d="M6 16C6 9.5 11 5 17 5C22.5 5 26 9 26 14C26 19.5 21 23 15.5 23C11.5 23 9 20.5 9 17.5" stroke="#ff5c6c" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M23 23L27 27M5 5L9 9" stroke="#ffd27d" stroke-width="2" stroke-linecap="round"/>
  `),
  nape_kick: SVG_WRAP(`
    <circle cx="16" cy="16" r="10" stroke="#ffba42" stroke-width="1.8" stroke-dasharray="4 3"/>
    <path d="M11 11L21 21M21 11L11 21" stroke="#ff5454" stroke-width="2.6" stroke-linecap="round"/>
  `),
  abyss_swarm: SVG_WRAP(`
    <ellipse cx="16" cy="18" rx="9" ry="7" fill="#592234" stroke="#ff667d" stroke-width="1.6"/>
    <circle cx="10" cy="10" r="3.5" fill="#752c44" stroke="#ff8fa0" stroke-width="1.4"/>
    <circle cx="22" cy="10" r="3.5" fill="#752c44" stroke="#ff8fa0" stroke-width="1.4"/>
    <circle cx="13" cy="17" r="1.5" fill="#ff3b47"/><circle cx="19" cy="17" r="1.5" fill="#ff3b47"/>
  `),

  // HEALER
  miasma_spark: SVG_WRAP(`
    <circle cx="16" cy="16" r="8" fill="#3a7d28" stroke="#a6f76d" stroke-width="1.8"/>
    <circle cx="13" cy="14" r="2" fill="#d9ff9e"/><circle cx="19" cy="18" r="1.5" fill="#d9ff9e"/>
  `),
  healing_broth: SVG_WRAP(`
    <path d="M7 14H25L22 24H10L7 14Z" fill="#2e8c45" stroke="#99f7a7" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M16 6V11M13.5 8.5H18.5" stroke="#d8ffdd" stroke-width="2.2" stroke-linecap="round"/>
  `),
  vinegar_purge: SVG_WRAP(`
    <path d="M16 4L19 13L28 16L19 19L16 28L13 19L4 16L13 13L16 4Z" fill="#63e887" fill-opacity="0.35" stroke="#c7ffd5" stroke-width="1.6"/>
  `),
  pantry_aura: SVG_WRAP(`
    <circle cx="16" cy="16" r="10.5" stroke="#ffca57" stroke-width="2" stroke-dasharray="5 3"/>
    <path d="M16 8L21 20H11L16 8Z" fill="#ff9d3b" stroke="#fff0bf" stroke-width="1.4"/>
  `),
  baking_totem: SVG_WRAP(`
    <rect x="12" y="9" width="8" height="17" rx="2" fill="#3a6e43" stroke="#9df5a5" stroke-width="1.6"/>
    <path d="M8 14H24" stroke="#ffd878" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="16" cy="6.5" r="2.5" fill="#a8ff9e"/>
  `),
  bollo_blessing: SVG_WRAP(`
    <ellipse cx="16" cy="17" rx="11" ry="7" fill="#d98e32" stroke="#ffe599" stroke-width="1.8"/>
    <path d="M11 12L13 18M16 11L18 18M21 12L23 17" stroke="#fff3c4" stroke-width="1.6" stroke-linecap="round"/>
  `),

  // MAGE
  grease_bolt: SVG_WRAP(`
    <circle cx="16" cy="16" r="7.5" fill="#7c3ec9" stroke="#e2baff" stroke-width="1.8"/>
    <path d="M6 16H10M22 16H26M16 6V10M16 22V26" stroke="#d39eff" stroke-width="1.8" stroke-linecap="round"/>
  `),
  crumb_storm: SVG_WRAP(`
    <path d="M16 4V28M6 10L26 22M26 10L6 22" stroke="#82d9ff" stroke-width="2" stroke-linecap="round"/>
    <circle cx="16" cy="16" r="3.5" fill="#dcf4ff"/>
  `),
  oven_blast: SVG_WRAP(`
    <path d="M17 4C21 9 25 13 24 20C23.5 25 19.5 28 15 28C10.5 28 7 24.5 7 19.5C7 14 11 10 13 7C13.5 10 15 11 15 11C15 11 15.5 7 17 4Z" fill="#e65319" stroke="#ffd269" stroke-width="1.6"/>
  `),
  kamikaze_rats: SVG_WRAP(`
    <circle cx="15" cy="19" r="8" fill="#2c242e" stroke="#ff823a" stroke-width="1.8"/>
    <path d="M19 12L24 7" stroke="#ffd166" stroke-width="2" stroke-linecap="round"/>
    <circle cx="25.5" cy="5.5" r="2.5" fill="#ff5e1a"/>
  `),
  drain_blink: SVG_WRAP(`
    <path d="M18 4L8 16H16L13 28L24 14H16L18 4Z" fill="#b77bff" stroke="#f0d9ff" stroke-width="1.5" stroke-linejoin="round"/>
  `),
  kitchen_cataclysm: SVG_WRAP(`
    <circle cx="16" cy="19" r="9" fill="#c93616" stroke="#ffcf5c" stroke-width="1.8"/>
    <path d="M9 9L14 14M23 9L18 14M16 4V11" stroke="#ffe184" stroke-width="2.2" stroke-linecap="round"/>
  `)
};

export const UI_ICONS = {
  flask: SVG_WRAP(`
    <path d="M13 5H19V10L24 21C24.8 23.5 23 27 20 27H12C9 27 7.2 23.5 8 21L13 10V5Z" fill="#2b8c3b" stroke="#b6f7a8" stroke-width="1.7"/>
    <path d="M11 5H21" stroke="#e3b659" stroke-width="2.4" stroke-linecap="round"/>
  `),
  dodge: SVG_WRAP(`
    <path d="M5 17C8 11 15 9 22 12L26 14M20 8L27 14L20 20" stroke="#ffe08a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M5 23H16" stroke="#9ec4ff" stroke-width="2" stroke-linecap="round"/>
  `),
  interact: SVG_WRAP(`
    <path d="M16 5L25 14L16 27L7 14L16 5Z" fill="#cf9532" fill-opacity="0.35" stroke="#ffe399" stroke-width="1.8"/>
    <circle cx="16" cy="15" r="3" fill="#fff2c2"/>
  `),
  bag: SVG_WRAP(`
    <path d="M11 9C11 6.5 13 5 16 5C19 5 21 6.5 21 9M7 11H25L27 26H5L7 11Z" fill="#5c3821" stroke="#e6b65c" stroke-width="1.7" stroke-linejoin="round"/>
    <rect x="14" y="15" width="4" height="5" rx="1" fill="#ffd97d"/>
  `),
  anvil: SVG_WRAP(`
    <path d="M5 12H27L23 18H19V23H24V27H8V23H13V18H9L5 12Z" fill="#6b778a" stroke="#dbe5f5" stroke-width="1.5" stroke-linejoin="round"/>
  `),
  crown: SVG_WRAP(`
    <path d="M5 23L8 10L13 16L16 7L19 16L24 10L27 23H5Z" fill="#e6aa35" stroke="#fff0b3" stroke-width="1.5" stroke-linejoin="round"/>
  `),
  soundOn: SVG_WRAP(`
    <path d="M6 12H11L18 7V25L11 20H6V12Z" fill="#d9b779" stroke="#fff0cc" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M22 11C24.5 13.5 24.5 18.5 22 21M25 8C28.5 12 28.5 20 25 24" stroke="#ffd878" stroke-width="1.8" stroke-linecap="round"/>
  `),
  soundOff: SVG_WRAP(`
    <path d="M6 12H11L18 7V25L11 20H6V12Z" fill="#70625c" stroke="#b5a399" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M21 12L28 20M28 12L21 20" stroke="#ff5e66" stroke-width="2.2" stroke-linecap="round"/>
  `),
  exit: SVG_WRAP(`
    <path d="M18 5H7V27H18M14 16H27M22 11L27 16L22 21" stroke="#f0927a" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
  `),
  bollo: SVG_WRAP(`
    <ellipse cx="16" cy="17" rx="11" ry="7" fill="#d98e32" stroke="#ffe599" stroke-width="1.8"/>
    <path d="M11 12L13 18M16 11L18 18M21 12L23 17" stroke="#fff3c4" stroke-width="1.5" stroke-linecap="round"/>
  `),
  dust: SVG_WRAP(`
    <path d="M16 4L19 13L28 16L19 19L16 28L13 19L4 16L13 13L16 4Z" fill="#c77dff" stroke="#f3d9ff" stroke-width="1.4"/>
  `),
  gold: SVG_WRAP(`
    <circle cx="16" cy="16" r="10" fill="#d99a26" stroke="#ffeb99" stroke-width="1.8"/>
    <circle cx="16" cy="16" r="6" stroke="#7a4c0a" stroke-width="1.4"/>
  `),
  skull: SVG_WRAP(`
    <path d="M8 15C8 9.5 11.5 6 16 6C20.5 6 24 9.5 24 15C24 18.2 22.4 20.5 20.5 21.8V26H11.5V21.8C9.6 20.5 8 18.2 8 15Z" fill="#e6d7c3" stroke="#3b2626" stroke-width="1.5"/>
    <circle cx="13" cy="15" r="2.2" fill="#1a0d10"/><circle cx="19" cy="15" r="2.2" fill="#1a0d10"/>
  `)
};

export const SLOT_ICONS = {
  weapon: SKILL_ICONS.pin_strike,
  hat: SKILL_ICONS.baker_fortress,
  armor: SKILL_ICONS.lid_wall,
  trinket: UI_ICONS.flask,
  ring: UI_ICONS.gold
};
