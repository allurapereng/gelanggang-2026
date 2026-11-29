// GELANGGANG fighter definitions: identity, body, palette and silhouette for the four fighters.
// Frame data lives in moves.js; this file is DOM-free data only.
export const ARENA = { width: 1280, height: 720, groundY: 560, minX: 70, maxX: 1210 };
export const FIGHTER_W = 60;
export const FIGHTER_H = 140;

export const FIGHTERS = [
  {
    id: 'sekar', name: 'SEKAR', title: 'Cyan Blade Dancer', hp: 900, speed: 4.6, jumpVel: -13.5,
    accent: '#22d3ee', accent2: '#a5f3fc', dark: '#0e3a44', skin: '#f2c9a0',
    weapon: 'twin blades', style: 'Fast pressure: 4f light, dash-slash special with dash invulnerability.',
    desc: 'Twin short blades and a flowing scarf. Fastest startup in the cast, lowest health.',
  },
  {
    id: 'bima', name: 'BIMA', title: 'Crimson Grappler', hp: 1100, speed: 3.1, jumpVel: -12,
    accent: '#f43f5e', accent2: '#fda4af', dark: '#4c0d1c', skin: '#d99a68',
    weapon: 'fists + command grab', style: 'Slow, huge: armored shoulder charge and a 22-damage command grab.',
    desc: 'Massive shoulders and arms. Slowest startup, highest health, armored charge.',
  },
  {
    id: 'laras', name: 'LARAS', title: 'Violet Wind Zoner', hp: 950, speed: 3.8, jumpVel: -13,
    accent: '#a78bfa', accent2: '#ddd6fe', dark: '#2e1065', skin: '#eec39f',
    weapon: 'wind staff', style: 'Zoner: Wind Blade projectiles (max 2) and an Updraft Spin anti-air.',
    desc: 'Staff and wind ribbons. Controls space with projectiles, fragile up close.',
  },
  {
    id: 'tara', name: 'TARA', title: 'Gold Spear', hp: 1000, speed: 3.9, jumpVel: -12.5,
    accent: '#fbbf24', accent2: '#fde68a', dark: '#451a03', skin: '#e8b184',
    weapon: 'long spear', style: 'Punisher: longest poke (88px) and a Punish Lance that hits whiffs +50%.',
    desc: 'Long golden spear. Wins by reading mistakes: counter thrust and punish lance.',
  },
];

export function fighterById(id) {
  return FIGHTERS.find((f) => f.id === id) || FIGHTERS[0];
}
