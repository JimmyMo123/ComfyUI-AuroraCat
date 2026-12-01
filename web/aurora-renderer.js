import { auroraActions } from "./aurora-companion.js";
import { createDafeiyu } from "./aurora-dafeiyu.js";

const TAU = Math.PI * 2;
const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
const shapes = {
  body: new Path2D("M123 216 C94 215 78 191 84 168 C92 131 121 123 159 132 C193 140 212 164 209 196 C206 219 181 222 157 221 Z"),
  shoulder: new Path2D("M164 144 C186 144 206 167 205 195 C203 211 189 218 170 220 C174 203 153 201 140 204 C143 181 146 157 164 144 Z"),
  head: new Path2D("M127 100 C121 78 117 48 125 37 C132 29 157 45 174 65 C191 60 210 62 226 70 C242 56 268 45 273 55 C279 67 267 93 260 111 C273 130 270 157 255 173 C231 199 175 199 143 180 C120 168 113 141 120 119 Z"),
  earL: new Path2D("M132 51 C138 49 154 62 162 73 Q148 79 137 91 C133 81 130 61 132 51 Z"),
  earR: new Path2D("M266 64 C267 72 258 89 253 99 Q244 87 233 81 C242 73 260 62 266 64 Z"),
  mask: new Path2D("M127 132 C130 118 143 109 155 113 C169 117 179 128 193 127 C208 128 220 117 235 120 C251 122 262 133 262 147 C260 173 235 186 203 187 C167 187 126 167 127 132 Z"),
  bib: new Path2D("M147 174 C160 184 194 192 218 184 C215 196 207 212 196 219 C184 223 168 217 166 208 C159 202 153 189 147 174 Z"),
};

function gradient(ctx, x0, y0, x1, y1, stops) {
  const color = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [at, tint] of stops) color.addColorStop(at, tint);
  return color;
}

function orb(ctx, x, y, radius, tint, opacity = 1) {
  ctx.save();
  ctx.globalAlpha *= opacity;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, tint);
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

function ellipse(ctx, x, y, rx, ry, fill, stroke, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}

function strokePath(ctx, path, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path);
}

function fillPath(ctx, path, color) {
  ctx.fillStyle = color;
  ctx.fill(path);
}

function star(ctx, x, y, size, tint, opacity = 1, rotation = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha *= opacity;
  ctx.beginPath();
  for (let index = 0; index < 8; index++) {
    const a = index * Math.PI / 4;
    const r = size * (index % 2 ? .24 : 1);
    const point = [Math.cos(a) * r * .79, Math.sin(a) * r];
    if (index === 0) ctx.moveTo(...point);
    else ctx.lineTo(...point);
  }
  ctx.closePath();
  ctx.fillStyle = tint;
  ctx.fill();
  ctx.restore();
}

function drawPlatform(ctx, t, mode, progress) {
  const warm = mode === "error" ? "#ffa087" : "#ffc787";
  orb(ctx, 181, 244, 104, mode === "error" ? "#fb624137" : "#616dff38");
  ellipse(ctx, 183, 247, 118, 35, "#26285826", "#6479bd47", -.045);
  ellipse(ctx, 183, 247, 104, 27, "#101630aa", "#7699e0b0", -.045);
  ellipse(ctx, 183, 246, 91, 19, "#39366144", "#6482d264", -.045);
  ellipse(ctx, 173, 233, 64, 12, "#070a1dbb", null, -.04);
  ellipse(ctx, 183, 253, 133, 39, null, "#516dad40", -.12);
  ctx.save();
  ctx.translate(183, 248);
  ctx.rotate(-.045);
  ctx.lineCap = "round";
  for (let index = 0; index < 36; index++) {
    const a = index * TAU / 36;
    const bright = index / 36 < progress && mode === "running";
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 109, Math.sin(a) * 29);
    ctx.lineTo(Math.cos(a) * (index % 3 === 0 ? 115 : 112), Math.sin(a) * (index % 3 === 0 ? 32 : 30.5));
    ctx.strokeStyle = bright ? warm : "#869cdb77";
    ctx.lineWidth = bright ? 1.8 : .8;
    ctx.stroke();
  }
  ctx.restore();
  const phase = t * (mode === "running" ? 2.1 : .39) + 1.75;
  const x = 183 + Math.cos(phase) * 115;
  const y = 248 + Math.sin(phase) * 32;
  orb(ctx, x, y, 14, warm, .55);
  ellipse(ctx, x, y, 2, 2, warm);
}

function drawTail(ctx, t, mode, lift, tailFlick, sleeping) {
  const sway = Math.sin(t * (mode === "running" ? 3.7 : 1.35)) * (mode === "running" ? 8 : 4) + tailFlick;
  const path = new Path2D();
  path.moveTo(112, 198);
  path.bezierCurveTo(48, 213, 29, 170, 60, 140 + sway);
  path.bezierCurveTo(75, 126 + sway, 103, 123 + sway, sleeping ? 128 : 91, (sleeping ? 171 : 98) + sway - lift * 4);
  ctx.save();
  ctx.lineCap = "round";
  strokePath(ctx, path, gradient(ctx, 112, 198, 77, 92, [[0, "#11182f"], [.45, "#26387d"], [1, "#b4b5ff"]]), 24);
  strokePath(ctx, path, gradient(ctx, 110, 190, 65, 104, [[0, "#101629"], [.53, "#283273"], [1, "#7e88e9"]]), 20);
  const highlight = new Path2D();
  highlight.moveTo(60, 178 + sway * .5);
  highlight.bezierCurveTo(46, 150 + sway, 70, 143 + sway, 83, 134 + sway);
  highlight.bezierCurveTo(96, 126 + sway, 99, 111 + sway, sleeping ? 127 : 91, (sleeping ? 171 : 100) + sway - lift * 4);
  strokePath(ctx, highlight, gradient(ctx, 66, 181, 90, 94, [[0, "#6877ea00"], [.55, "#8b9cff"], [.86, "#c3bcff"], [1, "#e8d6ff"]]), 2.6);
  if (mode === "running") orb(ctx, 91, 97 + sway - lift * 4, 26, "#8b8dff9e");
  ctx.restore();
}

function drawFur(ctx, t) {
  ctx.save();
  ctx.clip(shapes.head);
  orb(ctx, 145, 83, 63, "#a3a7fc48");
  orb(ctx, 255, 113, 69, "#6e84fa38");
  orb(ctx, 192, 169, 67, "#5a5cb32e");
  for (let index = 0; index < 137; index++) {
    const x = 118 + ((index * 71.7) % 158);
    const y = 53 + ((index * 37.59) % 139);
    if (x > 149 && x < 241 && y > 111 && y < 169) continue;
    const alpha = .05 + (index % 7) * .022;
    ellipse(ctx, x, y, index % 13 === 0 ? 1.1 : .52, .58, "rgba(183,197,255," + alpha + ")");
  }
  const small = [[155, 104, 2.1], [177, 91, 1.8], [201, 84, 3.8], [212, 100, 1.2], [231, 101, 2.2]];
  ctx.lineWidth = .65;
  strokePath(ctx, new Path2D("M155 104 L177 91 L201 84 L212 100 L231 101"), "#aebdff5e", .7);
  for (const [x, y, r] of small) star(ctx, x, y, r, "#f0d2ae", .69 + Math.sin(t + x) * .18);
  ctx.restore();
}

function drawEye(ctx, x, y, direction, openness, glance, mode) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(direction * .13);
  if (openness < .18) {
    strokePath(ctx, new Path2D("M-12 3 Q0 -5 12 3"), "#e3b5ae", 2);
  } else {
    ctx.scale(1, openness);
    ellipse(ctx, 0, 0, 17, 11, "#080b1c", "#8f91d48a");
    orb(ctx, 0, 1, 23, mode === "error" ? "#f8806456" : "#ffb96c56");
    const iris = gradient(ctx, 0, -9, 0, 11, [[0, "#fff1ba"], [.46, "#ffd88a"], [1, "#f18e5b"]]);
    ellipse(ctx, glance.x * 4, 1 + glance.y * 2, 9.1, 9.3, iris);
    ellipse(ctx, glance.x * 5 + 1, .7 + glance.y * 2, mode === "running" ? 3.75 : 3.15, 7.8, "#181028");
    ellipse(ctx, glance.x * 4 - 2, -3.9 + glance.y, 2.4, 1.8, "#fff8e1");
    ellipse(ctx, 6 + glance.x * 4, 5 + glance.y, 1.2, .9, "#ffe2a5");
  }
  ctx.restore();
}

function drawPaw(ctx, x, y, lift, t, side) {
  ctx.save();
  ctx.translate(x, y - lift);
  ctx.rotate(Math.sin(t * 2 + side) * .04 - lift * side * .013);
  const paw = new Path2D("M-16 3 C-17 -9 -11 -20 1 -20 C14 -20 18 -9 17 3 C16 9 -14 10 -16 3 Z");
  fillPath(ctx, paw, gradient(ctx, -8, -18, 7, 8, [[0, "#4d5695"], [.45, "#2c325e"], [1, "#181d3b"]]));
  strokePath(ctx, paw, "#778ace94", .85);
  strokePath(ctx, new Path2D("M-6 8 Q-6 5 -8 3 M2 9 Q2 5 0 3 M9 8 Q9 5 7 3"), "#8b98d68c", 1);
  ctx.restore();
}

function drawCat(ctx, t, look, mode, reaction, progress, reduced, sleeping, carried) {
  const running = mode === "running";
  const { kind, amount } = reaction;
  const beat = Math.sin(Math.PI * amount);
  const petting = kind === "pet" || kind === "chin";
  const energetic = running || petting;
  const pulse = reduced ? 0 : Math.sin(t * (energetic ? 5.3 : 2.3));
  const lift = petting ? beat : 0;
  const recoil = kind === "boop" ? Math.sin(amount * 16) * (1 - amount) * 7 : 0;
  const reach = kind === "chase" ? look.x * 23 * beat : 0;
  const stretch = kind === "stretch" ? beat : 0;
  const mouth = kind === "yawn" ? beat : kind === "boop" ? Math.max(0, -recoil) * .14
    : kind === "feed" && amount > .42 ? Math.max(0, Math.sin(amount * 48)) * (1 - amount) : 0;
  const waking = kind === "wake" ? 1 - amount : 0;
  const drowse = sleeping ? 1 : waking;
  ctx.save();
  ctx.translate(reach + recoil, -lift * 6 + pulse * 1.8 - (carried ? 13 : 0));
  ctx.translate(190, 221);
  ctx.rotate(carried ? look.x * .10 : 0);
  ctx.scale(1 + stretch * .21, 1 - drowse * .37 - stretch * .22 + (kind === "land" ? -beat * .14 : 0));
  ctx.translate(-190, -221);
  drawTail(ctx, t, mode, lift, kind === "tail" ? Math.sin(amount * 32) * beat * 23 : 0, sleeping);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const body = gradient(ctx, 104, 130, 176, 224, [[0, "#5a6cb1"], [.35, "#2b386c"], [.77, "#141e3a"], [1, "#222444"]]);
  fillPath(ctx, shapes.body, body);
  strokePath(ctx, shapes.body, "#7697d99d", 1.25);
  fillPath(ctx, shapes.shoulder, gradient(ctx, 144, 153, 190, 217, [[0, "#8795eb53"], [.56, "#6b69b53a"], [1, "#151b38a0"]]));
  strokePath(ctx, new Path2D("M99 172 C108 147 130 144 144 147 M99 181 C102 167 109 160 116 156"), "#9caff061", 1);
  for (const [x, y, r] of [[100, 181, 1], [106, 170, 1.3], [116, 161, 1], [123, 175, .7], [136, 169, 2], [120, 194, 1.7], [112, 190, .6], [138, 191, .8]]) {
    star(ctx, x, y, r, "#bac6f4", .52);
  }
  fillPath(ctx, shapes.bib, gradient(ctx, 168, 166, 193, 222, [[0, "#a697d6"], [.41, "#656fa3"], [1, "#313556"]]));
  const headOffsetX = reduced ? 0 : look.x * 2.8;
  const headOffsetY = reduced ? 0 : look.y * 2 + (running ? pulse * 1.4 : 0);
  ctx.save();
  ctx.translate(headOffsetX - (sleeping ? 19 : 0), headOffsetY + recoil + (kind === "chin" ? -lift * 11 : 0));
  ctx.translate(195, 153);
  ctx.rotate((reduced ? 0 : look.x * .042) + (mode === "error" ? -.09 : 0) + drowse * -.26 + (kind === "chin" ? lift * -.11 : 0));
  ctx.translate(-195, -153);
  const face = gradient(ctx, 136, 42, 230, 192, [[0, "#7b93d5"], [.27, "#465b9d"], [.49, "#263970"], [.75, "#22294f"], [1, "#111a35"]]);
  fillPath(ctx, shapes.head, face);
  strokePath(ctx, shapes.head, gradient(ctx, 120, 48, 265, 180, [[0, "#a1b8f9"], [.47, "#738bd3"], [1, "#6266ad"]]), 1.5);
  drawFur(ctx, t);
  fillPath(ctx, shapes.earL, gradient(ctx, 132, 52, 152, 91, [[0, "#e9a6bb"], [.48, "#9377a5"], [1, "#493f7c"]]));
  fillPath(ctx, shapes.earR, gradient(ctx, 261, 62, 244, 99, [[0, "#f1b2b6"], [.49, "#886b9e"], [1, "#403a72"]]));
  strokePath(ctx, new Path2D("M134 54 Q141 57 150 66 M263 66 Q252 69 245 76"), "#ffc4bb92", 1.15);
  fillPath(ctx, shapes.mask, gradient(ctx, 154, 109, 205, 187, [[0, "#18234839"], [.64, "#13192f8e"], [1, "#6566a383"]]));
  const blink = ((t + .72) % 4.3);
  const blinkOpen = blink > .12 || reduced ? 1 : clamp(Math.abs(blink - .06) / .06, .04, 1);
  const open = sleeping || (petting && lift > .26) || mouth > .53 ? .08 : Math.min(blinkOpen, 1 - waking * .75);
  drawEye(ctx, 158, 139, -1, open, look, mode);
  drawEye(ctx, 231, 143, 1, open, look, mode);
  orb(ctx, 140, 156, 16, "#f799a652", .63 + lift * .22);
  orb(ctx, 251, 160, 18, "#f799a665", .66 + lift * .22);
  fillPath(ctx, new Path2D("M190 150 Q197 147 204 152 Q203 156 197 160 Q193 158 190 150"), "#f6aaad");
  if (mouth > .13) {
    ellipse(ctx, 197, 168, 5 + 8 * mouth, 3 + 9 * mouth, "#291126", "#d38eaa");
    ellipse(ctx, 198, 169 + mouth * 4, 2 + 4 * mouth, 1.5 + 3 * mouth, "#f594ac");
  } else {
    strokePath(ctx, new Path2D("M197 159 L197 163 Q191 168 187 163 M197 163 Q202 170 208 164"), "#d38eaa", 1.25);
  }
  const whiskers = new Path2D("M145 154 Q125 149 110 153 M143 159 Q126 159 113 166 M147 163 Q135 165 129 171 M248 157 Q268 154 283 160 M247 162 Q269 162 282 171 M245 165 Q261 168 267 175");
  strokePath(ctx, whiskers, "#abb7f6a8", 1.05);
  ctx.restore();

  strokePath(ctx, new Path2D("M168 184 Q198 199 227 185"), "#1c2044", 5);
  strokePath(ctx, new Path2D("M170 184 Q198 198 225 185"), "#ba9bcd", 1.65);
  orb(ctx, 201, 194, 17, "#ffb57571", .66);
  star(ctx, 201, 195, 7, "#ffc88f", .96, .06);
  ellipse(ctx, 201, 195, 2, 2, "#fff0c6");

  const pawHeight = running && !reduced ? 13 : 0;
  const leftLift = kind === "groom" ? beat * (51 + Math.sin(amount * 39) * 5) : kind === "keys" ? beat * 20 : 0;
  const rightLift = kind === "success" ? beat * 25 : kind === "chase" ? beat * (17 + Math.abs(look.x) * 24)
    : kind === "mouse" ? beat * 17 : 0;
  const carryLift = carried ? 7 : 0;
  drawPaw(ctx, 181 - stretch * 19, 218, (pulse + 1) * pawHeight * .37 + leftLift + carryLift, t, -1);
  drawPaw(ctx, 222 + stretch * 24, 219, (1 - pulse) * pawHeight * .49 + rightLift + carryLift, t, 1);
  ctx.restore();

  if (running) {
    const orbit = t * 2.25;
    for (let index = 0; index < 12; index++) {
      const phase = orbit + index * TAU / 12;
      const x = 181 + Math.cos(phase) * (119 + index % 2 * 10);
      const y = 148 + Math.sin(phase) * (55 + progress * 19) + 9 * Math.cos(index);
      if (Math.sin(phase) > -.18 && x > 109 && x < 266) continue;
      const tint = index % 3 === 0 ? "#ffc789" : "#9bbbff";
      orb(ctx, x, y, 11, tint, .34);
      star(ctx, x, y, index % 3 === 0 ? 4.6 : 2.7, tint, .8, phase);
    }
  }
}

function drawCompanionEffects(ctx, t, reaction, look, sleeping, reduced, fish = false) {
  const { kind, amount } = reaction;
  const beat = Math.sin(Math.PI * amount);
  if (kind === "think") {
    for (let index = 0; index < 3; index++) {
      const lift = reduced ? 0 : Math.sin(t * 5 + index * 1.2) * 6;
      star(ctx, 267 + index * 17, 57 + lift, 4, "#f9cfa4", .45 + .55 * beat);
    }
  }
  if (sleeping) {
    ctx.save();
    ctx.font = "600 16px Georgia";
    for (let index = 0; index < 3; index++) {
      const rise = ((t * .31 + index / 3) % 1);
      ctx.globalAlpha = .72 * Math.sin(Math.PI * rise);
      ctx.fillStyle = "#c9b9ff";
      ctx.fillText("z", 228 + rise * 45 + index * 7, 151 - rise * 73);
    }
    ctx.restore();
  }
  if (kind === "feed") {
    const reach = clamp(amount * 1.9, 0, 1);
    const mouthX = fish ? 186 : 197;
    const mouthY = fish ? 137 : 164;
    const x = 301 + (mouthX - 301) * reach;
    const y = 118 + (mouthY - 118) * reach - Math.sin(Math.PI * reach) * 22;
    if (reach < 1) {
      orb(ctx, x, y, 33, "#ffb573ba", .8);
      star(ctx, x, y, 13 - 6 * reach, "#ffe2a3", 1, reach * 2);
      star(ctx, x, y, 4, "#fff8df");
    } else {
      for (let index = 0; index < 10; index++) {
        const phase = index * TAU / 10;
        const radius = 8 + (amount - .52) * (76 + index * 8);
        star(ctx, mouthX + Math.cos(phase) * radius, mouthY + Math.sin(phase) * radius, 2.5, "#ffd39d", beat, phase);
      }
    }
  }
  if (kind === "chase") {
    const drift = reduced ? 0 : Math.sin(amount * 24) * 19;
    const x = 185 + look.x * 121 + drift;
    const y = 120 + look.y * 52 + Math.cos(amount * 26) * (reduced ? 0 : 15);
    orb(ctx, x, y, 44, "#a6f7eb", .59 * beat);
    for (let index = 4; index > 0; index--) {
      star(ctx, x - index * (drift * .21 + 6), y + index * 3, 6 - index, "#92eddf", beat / 2);
    }
    star(ctx, x, y, 8, "#d4fff1", Math.min(1, beat * 4), .12);
  }
  if (kind === "tail" || kind === "boop") {
    const tail = kind === "tail";
    for (let index = 0; index < 8; index++) {
      const phase = (tail ? 3 : -.8) + index * .25;
      const radius = 7 + amount * (34 + index * 6);
      star(ctx, (tail ? 89 : 198) + Math.cos(phase) * radius, (tail ? 110 : 153) + Math.sin(phase) * radius, 2.6, tail ? "#a6b9ff" : "#ffe0ae", beat, phase);
    }
  }
  if (kind === "keys" || kind === "mouse") {
    const keys = kind === "keys";
    const x = keys ? 157 : 232;
    ctx.save();
    ctx.globalAlpha = beat;
    ctx.fillStyle = "#182842";
    ctx.strokeStyle = "#809de0";
    ctx.beginPath();
    ctx.roundRect(x, 224, keys ? 64 : 19, 16, 5);
    ctx.fill();
    ctx.stroke();
    if (keys) {
      for (let index = 0; index < 7; index++) {
        ctx.fillStyle = index === 3 ? "#ffc081" : "#8294bd";
        ctx.fillRect(x + 5 + index * 8, 228, 5, 5);
      }
    } else {
      ctx.fillStyle = "#ffc081";
      ctx.fillRect(x + 4, 227, 6, 5);
    }
    ctx.restore();
  }
}

function drawReaction(ctx, t, reaction) {
  const { kind, amount } = reaction;
  if (!kind) return;
  if (kind === "success") {
    const collapse = clamp(amount * 2.4, 0, 1);
    const endX = 274;
    const endY = 104 - Math.sin(amount * Math.PI) * 24;
    for (let index = 0; index < 17; index++) {
      const phase = index * TAU / 17 + (1 - collapse) * 2.2;
      const radius = (1 - collapse) * (65 + index % 3 * 14);
      star(ctx, endX + Math.cos(phase) * radius, endY + Math.sin(phase) * radius * .71, 2 + (index % 3), "#ffce95", (1 - collapse) * .92, phase);
    }
    const alpha = Math.min(1, amount * 8) * Math.min(1, (1 - amount) * 5);
    orb(ctx, endX, endY, 51, "#ffae72", alpha * .66);
    star(ctx, endX, endY, 9 + collapse * 9, "#ffe2ad", alpha, Math.sin(t) * .11);
    star(ctx, endX, endY, 6, "#fff9e8", alpha);
  }
  if (kind === "pet" || kind === "chin") {
    for (let index = 0; index < 8; index++) {
      const phase = 3.55 + index * .34;
      const x = 193 + Math.cos(phase) * (40 + amount * 70);
      const y = (kind === "chin" ? 151 : 122) + Math.sin(phase) * (53 + amount * 38);
      star(ctx, x, y, 2 + (index % 3), index % 2 ? "#f9b5c1" : "#ffdeb3", Math.sin(Math.PI * amount), phase);
    }
  }
  if (kind === "error") {
    const alpha = Math.min(1, amount * 12) * (1 - amount);
    orb(ctx, 283, 84, 33, "#ff623d9e", alpha);
    strokePath(ctx, new Path2D("M275 64 L288 66 L280 81 L292 83 L273 107 L278 86 L269 83 Z"), "rgba(255,170,133," + alpha + ")", 1.5);
    star(ctx, 289, 102, 7, "#ffba96", alpha);
  }
}

export function createAuroraRenderer(canvas, { fps = 30, fishSources } = {}) {
  const ctx = canvas.getContext("2d");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let state = { mode: "idle", progress: 0 };
  let gaze = { x: 0, y: 0 };
  const look = { x: 0, y: 0 };
  let reaction = { kind: "", at: 0, duration: 0 };
  let sleeping = false;
  let carried = false;
  let hopping = false;
  let previous = 0;
  let frame = 0;
  let visible = true;
  let disposed = false;
  let transform = null;
  let character = "cat";
  let fish;
  let strength = 1;
  let effects = true;
  let activity;

  function draw(ms) {
    if (!ctx || disposed || !visible || document.hidden) return;
    frame = 0;
    const activeFps = character === "fish" && !sleeping ? 60
      : sleeping ? Math.min(12, fps) : (state.mode === "idle" && !reaction.kind && !carried ? Math.min(18, fps) : fps);
    if (motion.matches || ms - previous >= 1000 / activeFps - 2 || previous === 0) {
      previous = ms;
      if (transform) {
        const { scale, left, top } = transform;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(scale, 0, 0, scale, left, top);
        look.x += (gaze.x - look.x) * .18;
        look.y += (gaze.y - look.y) * .18;
        const t = motion.matches ? 1.8 : ms / 1000;
        let amount = reaction.duration ? (ms - reaction.at) / reaction.duration : 1;
        if (amount >= 1) reaction.kind = "";
        amount = clamp(amount, 0, 1);
        const mode = state.mode;
        drawPlatform(ctx, t, mode, state.progress);
        const pose = { kind: reaction.kind, amount: motion.matches ? .45 : amount, at: reaction.at };
        if (character === "fish" && fish) {
          fish.draw(ctx, { now: ms, look, mode, pose, reduced: motion.matches, sleeping, carried, hopping, activity, strength, effects });
        } else {
          drawCat(ctx, t, look, mode, pose, state.progress, motion.matches, sleeping, carried);
        }
        drawReaction(ctx, t, pose);
        if (character !== "fish" || !["keys", "mouse", "pet", "chin", "tail"].includes(pose.kind)) {
          drawCompanionEffects(ctx, t, pose, look, sleeping, motion.matches, character === "fish");
        }
      }
    }
    if (!motion.matches || reaction.kind) frame = requestAnimationFrame(draw);
  }

  function redraw() {
    if (!frame && visible && !disposed && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const scale = Math.min(canvas.width / 360, canvas.height / 306);
    transform = { scale, left: (canvas.width - 360 * scale) / 2, top: (canvas.height - 306 * scale) / 2 };
    redraw();
  }

  function handleVisibility() {
    if (!visible || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    redraw();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    handleVisibility();
  });
  intersection.observe(canvas);
  document.addEventListener("visibilitychange", handleVisibility);
  motion.addEventListener("change", redraw);
  resize();

  return {
    setCharacter(next) {
      character = next;
      if (character === "fish" && fishSources) fish ??= createDafeiyu(fishSources, redraw);
      if (character !== "fish" && fish) {
        fish.dispose();
        fish = null;
        activity = null;
      }
      redraw();
    },
    setFishMotion(value) { strength = clamp(Number(value) || 100, 40, 145) / 100; redraw(); },
    setFishEffects(value) { effects = value; redraw(); },
    input(kind, key) { activity = { kind, key, at: performance.now() }; redraw(); },
    setState(next) { state = next; redraw(); },
    setSleeping(next) { sleeping = next; redraw(); },
    setCarried(next) { carried = next; redraw(); },
    setHopping(next) {
      if (hopping === next) return;
      hopping = next;
      if (character === "fish") redraw();
    },
    lookAt(x, y) {
      if (motion.matches) return;
      gaze = { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
    },
    react(kind) {
      const duration = auroraActions[kind]?.duration;
      reaction = { kind: duration ? kind : "", at: performance.now(), duration: duration ?? 0 };
      redraw();
    },
    destroy() {
      disposed = true;
      fish?.dispose();
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
      motion.removeEventListener("change", redraw);
    },
  };
}
