// GELANGGANG frame-data tables, exactly as designed (60fps frames).
// Each move: startup, active, recovery, damage, range (px), pushback on hit / on block,
// meter gain on whiff / hit / blocked. Specials all have recovery >= 16f: always punishable.
export const MOVES = {
  sekar: {
    light:   { name: 'Twin Fang',        startup: 4,  active: 3, recovery: 6,  damage: 5,  range: 62,  pushHit: 22, pushBlock: 40,  meter: [2, 4, 2], kind: 'melee' },
    heavy:   { name: 'Cross Crescent',   startup: 8,  active: 4, recovery: 14, damage: 11, range: 78,  pushHit: 40, pushBlock: 70,  meter: [3, 7, 3], kind: 'melee' },
    special: { name: 'Dash Slash',       startup: 6,  active: 5, recovery: 16, damage: 9,  range: 150, pushHit: 55, pushBlock: 90,  meter: [0, 9, 3], kind: 'dash', invuln: [6, 10] },
  },
  bima: {
    light:   { name: 'Boulder Jab',      startup: 9,  active: 4, recovery: 18, damage: 12, range: 70,  pushHit: 30, pushBlock: 55,  meter: [2, 6, 3], kind: 'melee' },
    heavy:   { name: 'Command Grab',     startup: 16, active: 3, recovery: 30, damage: 22, range: 58,  pushHit: 80, pushBlock: 0,   meter: [4, 12, 0], kind: 'grab', knockdown: true },
    special: { name: 'Shoulder Charge',  startup: 12, active: 8, recovery: 22, damage: 16, range: 420, pushHit: 110, pushBlock: 60, meter: [3, 10, 4], kind: 'charge', armor: [12, 19], telegraph: 6 },
  },
  laras: {
    light:   { name: 'Staff Flick',      startup: 6,  active: 3, recovery: 10, damage: 6,  range: 74,  pushHit: 26, pushBlock: 48,  meter: [2, 4, 2], kind: 'melee' },
    heavy:   { name: 'Wind Blade',       startup: 12, active: 6, recovery: 20, damage: 9,  range: 420, pushHit: 34, pushBlock: 60,  meter: [3, 7, 3], kind: 'projectile', projSpeed: 9, projLife: 60 },
    special: { name: 'Updraft Spin',     startup: 8,  active: 6, recovery: 24, damage: 8,  range: 90,  pushHit: 70, pushBlock: 90,  meter: [3, 9, 3], kind: 'aoe', launch: true },
  },
  tara: {
    light:   { name: 'Spear Poke',       startup: 5,  active: 3, recovery: 8,  damage: 6,  range: 88,  pushHit: 24, pushBlock: 44,  meter: [2, 4, 2], kind: 'melee' },
    heavy:   { name: 'Counter Thrust',   startup: 10, active: 4, recovery: 20, damage: 14, range: 96,  pushHit: 44, pushBlock: 76,  meter: [3, 8, 3], kind: 'melee', counterMult: 1.5, counter: [10, 14] },
    special: { name: 'Punish Lance',     startup: 14, active: 4, recovery: 26, damage: 20, range: 110, pushHit: 60, pushBlock: 100, meter: [3, 11, 3], kind: 'melee', punishBonus: 1.5 },
  },
};

export const BURST_COST = 50;
export const BURST_MULT = 1.5;
export const CHIP_BASE = 0.25;
export const CHIP_SUDDEN_DUSK = 0.35;
export const GRAB_TECH_WINDOW = 8;
export const GRAB_TECH_DAMAGE = 0.4;
export const PROJECTILE_CAP = 2;
export const PROJECTILE_DECAY_AFTER = 300;
export const PROJECTILE_DECAY_DAMAGE = 6;
