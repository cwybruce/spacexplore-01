// world.js — the Driftlight sector: home station, survey sites, hazards, stars.

export const CHART = { x: 18, y: 64, w: 862, h: 638 };

export const HOME = { x: 120, y: 600, name: "Lantern Station" };

// Eight sites worth reaching. reward: what a completed scan hands back,
// so a discovery changes the next routing decision.
export const SITES = [
  { id: "vesper",  name: "Vesperine",   kind: "ocean world",    x: 255, y: 470, r: 30, hue: "#3fa7d6", band: "#bfe9ff",
    find: "Warm shallow seas, glass eels", reward: { samples: 3, fuel: 0, hull: 0 }, note: "+3 samples" },
  { id: "cinder",  name: "Cinderfall",  kind: "ash planet",     x: 420, y: 545, r: 24, hue: "#d96b43", band: "#ffd2a8",
    find: "Obsidian vents, rich in volatiles", reward: { samples: 1, fuel: 18, hull: 0 }, note: "+18 fuel skimmed" },
  { id: "halo",    name: "Halo Reef",   kind: "ringed giant",   x: 585, y: 420, r: 40, hue: "#c9a86a", band: "#f4e3bb", ring: true,
    find: "Ice ring shepherded by a moonlet", reward: { samples: 4, fuel: 0, hull: 0 }, note: "+4 samples" },
  { id: "moth",    name: "Mothwing",    kind: "forest moon",    x: 730, y: 540, r: 22, hue: "#57b06a", band: "#d8ffd2",
    find: "Canopy lights answer the scan", reward: { samples: 3, fuel: 0, hull: 12 }, note: "+3 samples, hull patched" },
  { id: "sable",   name: "Sable Deep",  kind: "dark comet",     x: 180, y: 265, r: 19, hue: "#7d8aa8", band: "#e6ecff",
    find: "A comet older than the sector", reward: { samples: 2, fuel: 14, hull: 0 }, note: "+2 samples, +14 fuel" },
  { id: "auric",   name: "Auric Veil",  kind: "aurora world",   x: 395, y: 300, r: 33, hue: "#8a6fd6", band: "#7df0c8",
    find: "Auroras hum in chord with the ship", reward: { samples: 5, fuel: 0, hull: 0 }, note: "+5 samples" },
  { id: "tess",    name: "Tessellate",  kind: "crystal planet", x: 610, y: 205, r: 27, hue: "#4fd6c0", band: "#eafffb",
    find: "Crystal plains ring like bells", reward: { samples: 4, fuel: 10, hull: 0 }, note: "+4 samples, +10 fuel" },
  { id: "far",     name: "Far Lantern", kind: "ruin world",     x: 790, y: 150, r: 31, hue: "#d6b84f", band: "#fff3c4",
    find: "A beacon still lit, no one home", reward: { samples: 6, fuel: 0, hull: 20 }, note: "+6 samples, hull restored" },
];

// Hazards make the straight line a decision, not a default.
export const HAZARDS = [
  { x: 470, y: 430, r: 74, kind: "asteroids", label: "Shard Belt" },
  { x: 300, y: 150, r: 62, kind: "storm", label: "Solar squall" },
  { x: 705, y: 335, r: 56, kind: "asteroids", label: "Glass shoal" },
];

// Deterministic starfield so every render of the chart is the same sky.
export function makeStars(count = 340) {
  let seed = 20261207;
  const next = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  return Array.from({ length: count }, () => ({
    x: CHART.x + next() * CHART.w,
    y: CHART.y + next() * CHART.h,
    r: 0.6 + next() * 1.7,
    tw: next() * Math.PI * 2,
  }));
}

export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
