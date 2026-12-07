// render.js — draws the whole chart: nebula, planets, ship, route, panel, log.
import { CHART, HOME, SITES, HAZARDS, dist } from "./world.js";

const INK = "#d9ecff", DIM = "#84a9cf", GOLD = "#ffd166", TEAL = "#5eead4";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawSky(ctx, stars, t) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, "#08102a"); g.addColorStop(0.55, "#060a1c"); g.addColorStop(1, "#0a0f26");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  // nebula washes
  for (const [x, y, r, c] of [[300, 220, 300, "rgba(90,70,180,0.20)"], [720, 520, 280, "rgba(20,120,150,0.16)"], [620, 140, 220, "rgba(200,90,140,0.12)"]]) {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, c); rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (const s of stars) {
    ctx.globalAlpha = 0.45 + 0.4 * Math.sin(t * 1.6 + s.tw);
    ctx.fillStyle = "#eaf4ff";
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // chart frame + grid
  ctx.strokeStyle = "rgba(90,150,220,0.35)"; ctx.lineWidth = 1.5;
  roundRect(ctx, CHART.x, CHART.y, CHART.w, CHART.h, 12); ctx.stroke();
  ctx.strokeStyle = "rgba(90,150,220,0.10)"; ctx.lineWidth = 1;
  for (let x = CHART.x + 86; x < CHART.x + CHART.w; x += 86) { ctx.beginPath(); ctx.moveTo(x, CHART.y); ctx.lineTo(x, CHART.y + CHART.h); ctx.stroke(); }
  for (let y = CHART.y + 80; y < CHART.y + CHART.h; y += 80) { ctx.beginPath(); ctx.moveTo(CHART.x, y); ctx.lineTo(CHART.x + CHART.w, y); ctx.stroke(); }
}

function drawHazards(ctx, t) {
  for (const h of HAZARDS) {
    ctx.save();
    ctx.strokeStyle = h.kind === "storm" ? "rgba(255,190,90,0.55)" : "rgba(255,120,120,0.5)";
    ctx.setLineDash([6, 7]); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    if (h.kind === "storm") {
      ctx.strokeStyle = "rgba(255,205,110,0.8)"; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const a = t * 0.7 + i * 2.1;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.r * (0.35 + i * 0.2), a, a + 1.9);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = "#9aa7bd";
      for (let i = 0; i < 14; i++) {
        const a = i * 2.399 + h.x; // golden-angle scatter, stable per hazard
        const rr = h.r * (0.25 + ((i * 37) % 60) / 85);
        const x = h.x + Math.cos(a) * rr, y = h.y + Math.sin(a) * rr;
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        ctx.fillRect(-4, -3, 8, 6); ctx.restore();
      }
    }
    ctx.fillStyle = "rgba(255,205,170,0.95)";
    ctx.font = "600 13px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(h.label, h.x, h.y + h.r + 17);
    ctx.restore();
  }
}

function drawPlanet(ctx, site, surveyed, selected, t) {
  const { x, y, r } = site;
  // glow
  const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2.1);
  glow.addColorStop(0, site.hue + "55"); glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 2.1, 0, Math.PI * 2); ctx.fill();
  if (site.ring) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.32);
    ctx.strokeStyle = "rgba(244,227,187,0.85)"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.75, r * 0.42, 0, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
    ctx.restore();
  }
  // body with terminator shading
  const body = ctx.createRadialGradient(x - r * 0.45, y - r * 0.45, r * 0.15, x, y, r * 1.05);
  body.addColorStop(0, site.band); body.addColorStop(0.45, site.hue); body.addColorStop(1, "#10182e");
  ctx.fillStyle = body; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  // surface bands / patches clipped to the disc
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.globalAlpha = 0.35; ctx.fillStyle = site.band;
  for (let i = -2; i <= 2; i++) ctx.fillRect(x - r, y + i * r * 0.34 - 3, r * 2, 6);
  ctx.globalAlpha = 0.5; ctx.fillStyle = "#0b1226";
  ctx.beginPath(); ctx.ellipse(x + r * 0.35, y + r * 0.2, r * 0.34, r * 0.2, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (site.ring) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.32);
    ctx.strokeStyle = "rgba(244,227,187,0.95)"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.75, r * 0.42, 0, Math.PI * 0.02, Math.PI * 0.98); ctx.stroke();
    ctx.restore();
  }
  if (selected) {
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(x, y, r + 9 + Math.sin(t * 4) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  // name plate
  ctx.textAlign = "center";
  ctx.font = "700 16px system-ui, sans-serif";
  ctx.fillStyle = surveyed ? TEAL : INK;
  ctx.fillText((surveyed ? "✓ " : "") + site.name, x, y + r + 22);
  ctx.font = "12px system-ui, sans-serif"; ctx.fillStyle = DIM;
  ctx.fillText(surveyed ? "surveyed" : site.kind, x, y + r + 38);
}

function drawHome(ctx, t) {
  const { x, y } = HOME;
  ctx.strokeStyle = "rgba(255,209,102,0.6)"; ctx.setLineDash([4, 6]); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x, y, 46, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = "#f4e3bb";
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(26, 0); ctx.moveTo(0, -20); ctx.lineTo(0, 20); ctx.stroke();
  ctx.fillStyle = "#ffd166";
  for (const [px, py] of [[-30, 0], [30, 0], [0, -24], [0, 24]]) { ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill(); }
  const blink = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.4));
  ctx.globalAlpha = blink; ctx.fillStyle = "#fff7dd";
  ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  ctx.restore();
  ctx.textAlign = "center"; ctx.font = "700 15px system-ui, sans-serif"; ctx.fillStyle = GOLD;
  ctx.fillText(HOME.name, x, y + 62);
  ctx.font = "12px system-ui, sans-serif"; ctx.fillStyle = DIM;
  ctx.fillText("dock to refuel + repair", x, y + 78);
}

function drawRoute(ctx, state) {
  const target = state.target;
  if (!target) return;
  ctx.save();
  ctx.strokeStyle = "rgba(255,209,102,0.85)"; ctx.lineWidth = 2; ctx.setLineDash([8, 7]);
  ctx.beginPath(); ctx.moveTo(state.ship.x, state.ship.y); ctx.lineTo(target.x, target.y); ctx.stroke();
  ctx.setLineDash([]);
  const d = dist(state.ship.x, state.ship.y, target.x, target.y);
  const mx = (state.ship.x + target.x) / 2, my = (state.ship.y + target.y) / 2;
  const label = `${target.name} · ~${Math.ceil(d / 14)} fuel`;
  ctx.font = "700 14px system-ui, sans-serif";
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = "rgba(8,18,40,0.88)";
  roundRect(ctx, mx - w / 2, my - 44, w, 28, 8); ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,0.6)"; ctx.stroke();
  ctx.fillStyle = GOLD; ctx.textAlign = "center"; ctx.fillText(label, mx, my - 25);
  ctx.restore();
}

function drawShip(ctx, state, t) {
  const s = state.ship;
  // engine trail
  for (let i = 0; i < state.trail.length; i++) {
    const p = state.trail[i];
    ctx.globalAlpha = (i / state.trail.length) * 0.5;
    ctx.fillStyle = "#7dd3fc";
    ctx.beginPath(); ctx.arc(p.x, p.y, 2 + i * 0.12, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // scan pulse
  if (state.scanPulse > 0) {
    const p = 1 - state.scanPulse;
    ctx.strokeStyle = `rgba(94,234,212,${state.scanPulse * 0.9})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(s.x, s.y, 18 + p * 95, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(s.x, s.y, 10 + p * 60, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  if (state.thrusting) {
    const flame = 16 + Math.sin(t * 40) * 6;
    const fg = ctx.createLinearGradient(-12, 0, -12 - flame, 0);
    fg.addColorStop(0, "#fff3c4"); fg.addColorStop(0.5, "#ffb347"); fg.addColorStop(1, "rgba(255,90,60,0)");
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.moveTo(-11, -5); ctx.lineTo(-12 - flame, 0); ctx.lineTo(-11, 5); ctx.closePath(); ctx.fill();
  }
  // hull: a lantern-prowed survey ship
  ctx.fillStyle = "#e8f2ff";
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(4, -7); ctx.lineTo(-13, -11); ctx.lineTo(-8, 0); ctx.lineTo(-13, 11); ctx.lineTo(4, 7);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#2b5b8f";
  ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(4, -7); ctx.lineTo(2, 0); ctx.lineTo(4, 7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(13, 0, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#5eead4"; ctx.beginPath(); ctx.arc(-2, 0, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.textAlign = "center"; ctx.font = "700 13px system-ui, sans-serif"; ctx.fillStyle = INK;
  ctx.fillText("SS Driftlight", s.x, s.y - 24);
}

function bar(ctx, x, y, w, label, value, max, color) {
  ctx.textAlign = "left"; ctx.font = "700 14px system-ui, sans-serif"; ctx.fillStyle = DIM;
  ctx.fillText(label, x, y);
  ctx.textAlign = "right"; ctx.fillStyle = INK;
  ctx.fillText(`${Math.round(value)} / ${max}`, x + w, y);
  ctx.fillStyle = "rgba(120,170,230,0.18)";
  roundRect(ctx, x, y + 7, w, 13, 6); ctx.fill();
  ctx.fillStyle = value / max < 0.22 ? "#ff7b72" : color;
  roundRect(ctx, x, y + 7, Math.max(10, w * Math.max(0, value / max)), 13, 6); ctx.fill();
}

function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
  const words = text.split(" ");
  let line = "", lines = 0;
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lineH); lines++; line = word;
      if (lines >= maxLines) return lines;
    } else line = trial;
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y + lines * lineH); lines++; }
  return lines;
}

function drawPanel(ctx, state) {
  const x = 898, w = 364;
  ctx.fillStyle = "rgba(10,20,44,0.92)";
  roundRect(ctx, x, 64, w, 638, 12); ctx.fill();
  ctx.strokeStyle = "rgba(90,150,220,0.4)"; ctx.lineWidth = 1.5; ctx.stroke();
  const px = x + 20, pw = w - 40;
  ctx.textAlign = "left";
  ctx.font = "800 21px system-ui, sans-serif"; ctx.fillStyle = INK;
  ctx.fillText("SURVEY LEDGER", px, 100);
  ctx.font = "13px system-ui, sans-serif"; ctx.fillStyle = DIM;
  ctx.fillText(`Sites surveyed  ${state.surveyed.size} / ${SITES.length}    Samples  ${state.samples}`, px, 124);
  bar(ctx, px, 152, pw, "FUEL", state.fuel, 100, "#ffb347");
  bar(ctx, px, 196, pw, "HULL", state.hull, 100, TEAL);
  ctx.textAlign = "left";
  // objective / status line
  ctx.font = "600 15px system-ui, sans-serif"; ctx.fillStyle = GOLD;
  wrapText(ctx, state.objective, px, 244, pw, 20, 2);
  // selected site card
  const sel = state.selected;
  ctx.fillStyle = "rgba(20,40,80,0.85)";
  roundRect(ctx, px, 292, pw, 92, 10); ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,0.35)"; ctx.stroke();
  if (sel) {
    ctx.font = "800 19px system-ui, sans-serif"; ctx.fillStyle = INK;
    ctx.fillText(sel.name, px + 14, 322);
    ctx.font = "13px system-ui, sans-serif"; ctx.fillStyle = DIM;
    const d = Math.round(dist(state.ship.x, state.ship.y, sel.x, sel.y));
    ctx.fillText(`${sel.kind} · range ${d} · course ~${Math.ceil(d / 14)} fuel`, px + 14, 344);
    ctx.fillStyle = state.surveyed.has(sel.id) ? TEAL : GOLD;
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.fillText(state.surveyed.has(sel.id) ? "✓ Surveyed — " + sel.note
      : d < sel.r + 52 ? "In scan range — press E to scan" : "Click again / fly closer to scan", px + 14, 368);
  } else {
    ctx.font = "600 15px system-ui, sans-serif"; ctx.fillStyle = DIM;
    wrapText(ctx, "Click any planet to inspect it and plot a course. The gold tag prices the trip in fuel.", px + 14, 322, pw - 28, 20, 3);
  }
  // discovery log
  ctx.font = "800 16px system-ui, sans-serif"; ctx.fillStyle = INK;
  ctx.fillText("DISCOVERY LOG", px, 418);
  ctx.strokeStyle = "rgba(90,150,220,0.35)";
  ctx.beginPath(); ctx.moveTo(px, 428); ctx.lineTo(px + pw, 428); ctx.stroke();
  let ly = 452;
  ctx.font = "13.5px system-ui, sans-serif";
  for (const entry of state.log.slice(-6)) {
    ctx.fillStyle = entry.hot ? TEAL : "#b9d4f2";
    const used = wrapText(ctx, entry.text, px, ly, pw, 18, 2);
    ly += used * 18 + 7;
    if (ly > 690) break;
  }
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const { title, sub, color } = state.banner;
  ctx.fillStyle = "rgba(4,8,22,0.72)"; ctx.fillRect(CHART.x, CHART.y, CHART.w, CHART.h);
  ctx.textAlign = "center";
  ctx.font = "900 54px system-ui, sans-serif"; ctx.fillStyle = color;
  ctx.fillText(title, CHART.x + CHART.w / 2, 330);
  ctx.font = "600 20px system-ui, sans-serif"; ctx.fillStyle = INK; ctx.textAlign = "left";
  wrapText(ctx, sub, CHART.x + CHART.w / 2 - 320, 372, 640, 28, 3);
  ctx.textAlign = "center";
  ctx.font = "700 17px system-ui, sans-serif"; ctx.fillStyle = GOLD;
  ctx.fillText("Press R for a new survey", CHART.x + CHART.w / 2, 470);
}

export function drawGame(ctx, state, stars, t) {
  drawSky(ctx, stars, t);
  // title strip
  ctx.textAlign = "left";
  ctx.font = "900 30px system-ui, sans-serif"; ctx.fillStyle = INK;
  ctx.fillText("DRIFTLIGHT SURVEY", 20, 42);
  ctx.font = "600 15px system-ui, sans-serif"; ctx.fillStyle = DIM;
  ctx.fillText("Chart 8 worlds · mind your fuel · bring the log home", 330, 42);
  ctx.textAlign = "right"; ctx.fillStyle = GOLD; ctx.font = "800 17px system-ui, sans-serif";
  ctx.fillText(`FUEL ${Math.round(state.fuel)}   SAMPLES ${state.samples}   SITES ${state.surveyed.size}/8`, 1262, 42);
  drawHazards(ctx, t);
  drawRoute(ctx, state);
  for (const site of SITES) drawPlanet(ctx, site, state.surveyed.has(site.id), state.selected === site, t);
  drawHome(ctx, t);
  drawShip(ctx, state, t);
  drawPanel(ctx, state);
  if (state.paused && !state.banner && !state.staged) {
    ctx.textAlign = "center"; ctx.font = "900 40px system-ui, sans-serif"; ctx.fillStyle = GOLD;
    ctx.fillText("PAUSED", CHART.x + CHART.w / 2, 380);
  }
  drawBanner(ctx, state);
}
