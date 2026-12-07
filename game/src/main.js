// main.js — Driftlight Survey: fly, scan, log, and get home on your fuel.
import { CHART, HOME, SITES, HAZARDS, makeStars, dist, clamp } from "./world.js";
import { drawGame } from "./render.js";
import { wakeAudio, cueScan, cueFound, cueAlarm, cueDock, cueWin } from "./audio.js";

const canvas = document.getElementById("chart");
const ctx = canvas.getContext("2d");
const stars = makeStars();
const keys = new Set();

function freshState() {
  return {
    ship: { x: HOME.x + 70, y: HOME.y - 46, vx: 0, vy: 0, angle: -0.6 },
    fuel: 100, hull: 100, samples: 0,
    surveyed: new Set(), selected: null, target: null,
    log: [{ text: "Departed Lantern Station. Eight worlds await charting.", hot: false }],
    objective: "Survey all 8 sites, then dock at Lantern Station.",
    trail: [], thrusting: false, scanPulse: 0, scanning: null, scanTime: 0,
    paused: false, banner: null, over: false, hazardTick: 0,
  };
}
let state = freshState();

function log(text, hot = false) {
  state.log.push({ text, hot });
  if (state.log.length > 30) state.log.shift();
}

function nearestSite() {
  let best = null, bestD = Infinity;
  for (const site of SITES) {
    const d = dist(state.ship.x, state.ship.y, site.x, site.y);
    if (d < bestD) { bestD = d; best = site; }
  }
  return { site: best, d: bestD };
}

function startScan() {
  if (state.over || state.scanning) return;
  const { site, d } = nearestSite();
  if (!site || d > site.r + 52) { log("No site in scan range — fly closer to a planet."); return; }
  if (state.surveyed.has(site.id)) { log(`${site.name} is already in the log.`); return; }
  if (state.fuel < 3) { log("Not enough fuel to run the scanner."); return; }
  state.fuel -= 3;
  state.scanning = site; state.scanTime = 0; state.scanPulse = 1;
  state.selected = site;
  cueScan();
}

function finishScan(site) {
  state.surveyed.add(site.id);
  state.samples += site.reward.samples;
  state.fuel = clamp(state.fuel + site.reward.fuel, 0, 100);
  state.hull = clamp(state.hull + site.reward.hull, 0, 100);
  log(`✦ ${site.name}: ${site.find}. (${site.note})`, true);
  cueFound();
  if (state.surveyed.size === SITES.length) {
    state.objective = "All 8 sites charted! Return and dock at Lantern Station (F).";
    state.target = { x: HOME.x, y: HOME.y, name: HOME.name };
    log("Survey complete. Bring the log home, Captain.", true);
  } else {
    state.objective = `${SITES.length - state.surveyed.size} sites left. Fuel ${Math.round(state.fuel)} — plan the route.`;
  }
}

function dock() {
  if (state.over) return;
  if (dist(state.ship.x, state.ship.y, HOME.x, HOME.y) > 62) {
    log("Too far from Lantern Station to dock.");
    return;
  }
  state.ship.vx = 0; state.ship.vy = 0;
  if (state.surveyed.size === SITES.length) {
    state.over = true;
    state.banner = {
      title: "SURVEY COMPLETE",
      sub: `All 8 worlds charted, ${state.samples} samples aboard, ${Math.round(state.fuel)} fuel to spare. The Driftlight log joins the Lantern archive.`,
      color: "#5eead4",
    };
    cueWin();
    return;
  }
  const before = Math.round(state.fuel);
  state.fuel = 100; state.hull = 100;
  log(`Docked at Lantern Station. Refuelled ${before}→100, hull restored.`);
  cueDock();
}

function lose(reason) {
  state.over = true;
  state.banner = {
    title: "ADRIFT",
    sub: `${reason} ${state.surveyed.size} of 8 sites charted, ${state.samples} samples lost with the log. Route shorter hops next time — Cinderfall and Sable Deep repay fuel.`,
    color: "#ff7b72",
  };
  cueAlarm();
}

function plotCourse(x, y) {
  let picked = null;
  for (const site of SITES) if (dist(x, y, site.x, site.y) < site.r + 16) picked = site;
  if (dist(x, y, HOME.x, HOME.y) < 52) picked = { x: HOME.x, y: HOME.y, name: HOME.name, home: true };
  if (picked) {
    state.selected = picked.home ? state.selected : picked;
    state.target = picked;
    log(`Course plotted to ${picked.name}.`);
  } else if (x > CHART.x && x < CHART.x + CHART.w && y > CHART.y && y < CHART.y + CHART.h) {
    state.target = { x, y, name: "Waypoint" };
  }
}

function update(dt) {
  if (state.paused || state.over) return;
  const s = state.ship;
  let ax = 0, ay = 0;
  if (keys.has("a") || keys.has("arrowleft")) ax -= 1;
  if (keys.has("d") || keys.has("arrowright")) ax += 1;
  if (keys.has("w") || keys.has("arrowup")) ay -= 1;
  if (keys.has("s") || keys.has("arrowdown")) ay += 1;
  // autopilot: steer toward the plotted course, brake on arrival
  if (ax === 0 && ay === 0 && state.target) {
    const dx = state.target.x - s.x, dy = state.target.y - s.y;
    const d = Math.hypot(dx, dy);
    const stopAt = state.target.r ? state.target.r + 34 : 30;
    if (d > stopAt) { ax = dx / d; ay = dy / d; }
    else if (Math.hypot(s.vx, s.vy) > 26) { ax = -s.vx / 90; ay = -s.vy / 90; }
    else state.target = null;
  }
  const mag = Math.hypot(ax, ay);
  state.thrusting = mag > 0.1 && state.fuel > 0;
  if (state.thrusting) {
    s.vx += (ax / Math.max(1, mag)) * 150 * dt;
    s.vy += (ay / Math.max(1, mag)) * 150 * dt;
    state.fuel = Math.max(0, state.fuel - 3.4 * dt * Math.min(1, mag + 0.4));
    s.angle = Math.atan2(ay, ax);
  }
  s.vx *= Math.pow(0.42, dt); s.vy *= Math.pow(0.42, dt); // gentle drift damping
  const speed = Math.hypot(s.vx, s.vy);
  if (speed > 185) { s.vx *= 185 / speed; s.vy *= 185 / speed; }
  if (speed > 14 && !state.thrusting) s.angle = Math.atan2(s.vy, s.vx);
  s.x = clamp(s.x + s.vx * dt, CHART.x + 16, CHART.x + CHART.w - 16);
  s.y = clamp(s.y + s.vy * dt, CHART.y + 16, CHART.y + CHART.h - 16);
  state.trail.push({ x: s.x - Math.cos(s.angle) * 14, y: s.y - Math.sin(s.angle) * 14 });
  if (state.trail.length > 26) state.trail.shift();
  if (state.scanPulse > 0) state.scanPulse = Math.max(0, state.scanPulse - dt * 0.8);
  if (state.scanning) {
    state.scanTime += dt;
    if (state.scanTime > 0.45 && state.scanPulse === 0) state.scanPulse = 1;
    if (state.scanTime >= 1.15) { const site = state.scanning; state.scanning = null; finishScan(site); }
  }
  // hazards bite on a slow tick so crossing one is a priced decision
  state.hazardTick += dt;
  if (state.hazardTick > 0.5) {
    state.hazardTick = 0;
    for (const h of HAZARDS) {
      if (dist(s.x, s.y, h.x, h.y) < h.r) {
        if (h.kind === "storm") { state.fuel = Math.max(0, state.fuel - 2.5); log(`Solar squall drains fuel. (${Math.round(state.fuel)} left)`); }
        else { state.hull -= 4; log(`Shard strike! Hull ${Math.round(state.hull)}.`); cueAlarm(); }
      }
    }
  }
  if (state.hull <= 0) lose("The hull gave out among the shards.");
  else if (state.fuel <= 0 && speed < 22 && dist(s.x, s.y, HOME.x, HOME.y) > 62) {
    lose("Out of fuel, drifting between worlds.");
  }
}

// ---- input ----
canvas.addEventListener("pointerdown", (e) => {
  wakeAudio();
  const rect = canvas.getBoundingClientRect();
  plotCourse((e.clientX - rect.left) * 1280 / rect.width, (e.clientY - rect.top) * 720 / rect.height);
});
window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  wakeAudio();
  keys.add(k);
  if (k === "e" || k === " ") startScan();
  if (k === "f") dock();
  if (k === "p") state.paused = !state.paused;
  if (k === "r") state = freshState();
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
document.getElementById("scanBtn").addEventListener("click", () => { wakeAudio(); startScan(); });
document.getElementById("dockBtn").addEventListener("click", () => { wakeAudio(); dock(); });
document.getElementById("pauseBtn").addEventListener("click", () => { state.paused = !state.paused; });
document.getElementById("restartBtn").addEventListener("click", () => { state = freshState(); });

// ---- staged scenes for screenshots (?state=cover|scan|log|win) ----
function stage(name) {
  const byId = (id) => SITES.find((s) => s.id === id);
  const mark = (id) => { const s = byId(id); state.surveyed.add(id); state.samples += s.reward.samples; };
  if (name === "cover") {
    mark("vesper"); mark("cinder");
    state.fuel = 74; state.hull = 96;
    state.ship = { x: 505, y: 478, vx: 60, vy: -30, angle: -0.46 };
    state.selected = byId("halo");
    state.target = byId("halo");
    state.objective = "6 sites left. Halo Reef next — its ring pays 4 samples.";
    log("✦ Vesperine: Warm shallow seas, glass eels. (+3 samples)", true);
    log("✦ Cinderfall: Obsidian vents, rich in volatiles. (+18 fuel skimmed)", true);
    log("Course plotted to Halo Reef.");
  } else if (name === "scan") {
    mark("vesper"); mark("cinder"); mark("halo");
    state.fuel = 58; state.hull = 88;
    const auric = byId("auric");
    state.ship = { x: auric.x - 58, y: auric.y + 30, vx: 20, vy: -8, angle: -0.5 };
    state.selected = auric; state.scanPulse = 0.55; state.thrusting = true;
    state.objective = "Scanning Auric Veil… auroras answering.";
    log("✦ Halo Reef: Ice ring shepherded by a moonlet. (+4 samples)", true);
    log("Scanner sweeping Auric Veil — hold position.");
  } else if (name === "log") {
    ["vesper", "cinder", "halo", "moth", "sable", "auric"].forEach(mark);
    state.fuel = 41; state.hull = 79;
    state.ship = { x: 540, y: 262, vx: 55, vy: -25, angle: -0.42 };
    state.selected = byId("tess"); state.target = byId("tess");
    state.objective = "2 sites left. Tessellate repays fuel — Far Lantern is the long haul.";
    log("✦ Mothwing: Canopy lights answer the scan. (+3 samples, hull patched)", true);
    log("✦ Sable Deep: A comet older than the sector. (+2 samples, +14 fuel)", true);
    log("✦ Auric Veil: Auroras hum in chord with the ship. (+5 samples)", true);
    log("Course plotted to Tessellate.");
  } else if (name === "win") {
    SITES.forEach((s) => mark(s.id));
    state.fuel = 23; state.hull = 84;
    state.ship = { x: HOME.x + 34, y: HOME.y - 20, vx: 0, vy: 0, angle: 2.6 };
    state.selected = byId("far");
    state.objective = "All 8 sites charted! Docked at Lantern Station.";
    log("✦ Far Lantern: A beacon still lit, no one home. (+6 samples, hull restored)", true);
    log("Survey complete. Bring the log home, Captain.", true);
    state.over = true;
    state.banner = {
      title: "SURVEY COMPLETE",
      sub: `All 8 worlds charted, ${state.samples} samples aboard, 23 fuel to spare. The Driftlight log joins the Lantern archive.`,
      color: "#5eead4",
    };
  } else return;
  for (let i = 0; i < 22; i++) {
    state.trail.push({ x: state.ship.x - Math.cos(state.ship.angle) * (14 + i * 5), y: state.ship.y - Math.sin(state.ship.angle) * (14 + i * 5) });
  }
  state.paused = true; // hold the staged frame steady
  state.staged = true;
}
stage(new URLSearchParams(location.search).get("state") || "");

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawGame(ctx, state, stars, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
