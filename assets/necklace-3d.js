/* Lirunelle 3D jewelry.
   Every piece is built in millimetres from the sizes Jeweliful gave for each
   style (bar 35 x 6, birthstone bar 38 x 6, vertical bar 35 x 6.5, disc 16,
   square 15 x 15, heart 17 x 15). Pendant and keychain sizes are estimates.
   These are constructed models, not Jeweliful 3D files.

   Used two ways:
   - createStage(box, options): the live, turning piece on the home page builder.
   - any [data-necklace-viewer] element: the viewer on the product pages. */
import * as THREE from "three";

/* ---------- choices ---------- */

var METALS = {
  "gold-plated": { color: 0xf7d389, cut: "#38260c" },
  "rose-gold-plated": { color: 0xf3bfa9, cut: "#3a1b13" },
  "silver-plated": { color: 0xe3e6eb, cut: "#3b3e43" },
  "sterling-silver": { color: 0xcbcdd1, cut: "#303236" }
};

var FONT_NUMBERS = [];
for (var fi = 1; fi <= 60; fi++) if (fi < 48 || fi > 54) FONT_NUMBERS.push(fi);

/* How far from vertical each side of the chain leaves the piece. A longer
   chain hangs lower, so its two sides meet the piece at a narrower angle. */
var STRAND_ANGLE = { "14": 36, "16": 30, "18": 25, "20": 20, "22": 16, "24": 12 };

var LENGTH_FALL = {
  "14": "Sits close, like a choker",
  "16": "Rests at the base of the neck",
  "18": "Falls at the collarbone",
  "20": "Falls just below the collarbone",
  "22": "Falls above the neckline",
  "24": "Falls at the neckline"
};
var METAL_LABEL = { "gold-plated": "Gold plated", "rose-gold-plated": "Rose gold plated", "silver-plated": "Silver plated", "sterling-silver": "925 sterling silver" };
var CHAIN_LABEL = { cable: "Cable", box: "Box", figaro: "Figaro", paperclip: "Paperclip" };

/* Usual month colours, not a Jeweliful stone chart. */
var MONTH_STONE = {
  "1": 0xa3102f, "2": 0x8a4fd0, "3": 0x86d3ec, "4": 0xf4f7fa, "5": 0x0f9a55, "6": 0xe2d0f2,
  "7": 0xa60a20, "8": 0x93c83c, "9": 0x1c4fcb, "10": 0xee86b2, "11": 0xf5a51c, "12": 0x27a9dc
};

/* text: the area the name may fill, as [centre x, centre y, width, height] */
var STYLES = {
  "horizontal-bar": { kind: "bar", w: 35, h: 6, t: 1.5, text: [0, 0, 24, 4.1] },
  "birthstone-bar": { kind: "bar", w: 38, h: 6, t: 1.5, stone: [-13.6, 0], text: [2, 0, 24, 4.1] },
  "vertical-bar": { kind: "vbar", w: 6.5, h: 35, t: 1.5, text: [0, -1.6, 4.4, 25], vertical: true },
  "vertical-bar-pendant": { kind: "vbar", w: 6.5, h: 35, t: 1.5, text: [0, -1.6, 4.4, 25], vertical: true },
  "vertical-bar-keychain": { kind: "vbar", w: 6.5, h: 35, t: 1.6, text: [0, -1.6, 4.4, 25], vertical: true, keychain: true },
  "two-initial-disc": { kind: "disc", w: 18, h: 18, t: 1, text: [0, -0.1, 8.8, 6.2], initials: true },
  "disc": { kind: "disc", w: 16, h: 16, t: 1.3, text: [0, -0.5, 12, 5.6] },
  "coin-pendant": { kind: "disc", w: 20, h: 20, t: 1.7, text: [0, -0.6, 13.6, 6.2] },
  "coin-keychain": { kind: "disc", w: 20, h: 20, t: 1.8, text: [0, -0.6, 13.6, 6.2], keychain: true },
  "square": { kind: "square", w: 15, h: 15, r: 1.5, t: 1.3, text: [0, -0.8, 11.8, 5.6] },
  "rectangle-pendant": { kind: "square", w: 26, h: 16, r: 1.8, t: 1.5, text: [0, -0.9, 20, 7] },
  "rectangle-keychain": { kind: "square", w: 26, h: 16, r: 1.8, t: 1.7, text: [0, -0.9, 20, 7], keychain: true },
  "heart": { kind: "heart", w: 17, h: 15.4, t: 1.4, sideRings: true, text: [0, 0.9, 11, 4.8] },
  "heart-pendant": { kind: "heart", w: 20, h: 18.1, t: 1.6, text: [0, -0.9, 11.6, 4.4] },
  "heart-keychain": { kind: "heart", w: 20, h: 18.1, t: 1.8, text: [0, -0.9, 11.6, 4.4], keychain: true },
  /* Jeweliful's Center-Loop Hebrew Name Necklace: the name itself is cut from
     the metal and hangs from one loop at the centre. About 10 mm tall, width
     follows the name (up to about 38 mm). */
  "hebrew-name": { kind: "cutout", w: 30, h: 10, t: 1.2, maxW: 38, script: "hebrew" },
  /* Jeweliful NN2 / NN11: the name cut from metal in font 2 or 11, 9-14 mm
     tall and 18-40 mm wide, with a ring at each end */
  "name-necklace": { kind: "cutout", w: 30, h: 11, t: 1.2, maxW: 40, script: "latin", maxLetters: 11 },
  /* Jeweliful NNB-ENG-SC: a cut-out name with a ring at each end and a 6 mm
     birthstone set as a station on the left side of the chain */
  "name-birthstone": { kind: "cutout", w: 30, h: 9, t: 1.2, maxW: 38, script: "latin", maxLetters: 10, chainStone: true },
  /* Jeweliful fixed-design charms (Dec 26, 2026). Nothing is engraved.
     - FX104 moon: a 21.5 x 11.5 mm crescent with a birthstone in a bezel.
     - GW82 / GW48: the word cut from metal, a ring at each top corner, in
       one of Jeweliful's 5 letterings (sizes from its style sheet). The 3D
       letters are our closest fonts; the style pictures show the real cut.
     - FX195 Leo: a 15 x 15 mm square with the constellation engraved. */
  "moon-birthstone": { kind: "gem", design: "moon", w: 12.7, h: 21.5, t: 1.4 },
  "soulmate": { kind: "cutout", w: 36, h: 10.6, t: 1.2, maxW: 43, script: "latin", word: "Soulmate", tabsTop: true },
  "hope": { kind: "cutout", w: 27, h: 12.5, t: 1.2, maxW: 34, script: "latin", word: "Hope", tabsTop: true },
  "leo-constellation": { kind: "square", w: 15, h: 15, r: 1.5, t: 1.3, art: "leo", text: [0, 0, 12, 12] },
  /* MYNSU moissanite pieces (sizes are close, not exact; see buildGem) */
  "mynsu-truelove": { kind: "gem", design: "truelove", w: 9, h: 12, t: 1.2 },
  "mynsu-inseparabile": { kind: "gem", design: "inseparabile", w: 17, h: 15.4, t: 1.4 },
  "mynsu-endear": { kind: "gem", design: "endear", w: 17, h: 15.4, t: 1.5 },
  "mynsu-heaven": { kind: "gem", design: "heaven", w: 31, h: 12, t: 1.3 },
  "mynsu-lullaby": { kind: "gem", design: "lullaby", w: 18.5, h: 21, t: 1.6, scale: 1.16 },
  "mynsu-romantic-token": { kind: "gem", design: "romantic-token", w: 10, h: 13, t: 1.2 }
};

var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

function metalOf(key) { return METALS[key] || METALS["gold-plated"]; }
function specOf(key) { return STYLES[key] || STYLES["horizontal-bar"]; }
function fontNumber(fontKey) {
  var n = parseInt(String(fontKey || "font-1").replace("font-", ""), 10);
  return FONT_NUMBERS.indexOf(n) >= 0 ? n : 1;
}

/* ---------- outlines ---------- */

function roundedRect(w, h, r, P) {
  var s = new (P || THREE.Shape)();
  var x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r);
  s.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y);
  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r);
  s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/* A full-lobed heart. The outline is walked in even steps and eased slightly,
   which rounds the point and the cleft the way a polished piece is. */
function heartShape(w, h) {
  var path = new THREE.Path();
  path.moveTo(0, 0);
  path.bezierCurveTo(0.17, 0.17, 0.5, 0.34, 0.5, 0.63);
  path.bezierCurveTo(0.5, 0.81, 0.39, 0.92, 0.255, 0.92);
  path.bezierCurveTo(0.15, 0.92, 0.045, 0.86, 0, 0.75);
  path.bezierCurveTo(-0.045, 0.86, -0.15, 0.92, -0.255, 0.92);
  path.bezierCurveTo(-0.39, 0.92, -0.5, 0.81, -0.5, 0.63);
  path.bezierCurveTo(-0.5, 0.34, -0.17, 0.17, 0, 0);
  var n = 260, pts = path.getSpacedPoints(n).slice(0, n), pass, i;
  for (pass = 0; pass < 14; pass++) {
    pts = pts.map(function (p, k) {
      var a = pts[(k + n - 1) % n], b = pts[(k + 1) % n];
      return new THREE.Vector2((a.x + p.x * 2 + b.x) / 4, (a.y + p.y * 2 + b.y) / 4);
    });
  }
  var box = new THREE.Box2().setFromPoints(pts);
  for (i = 0; i < n; i++) pts[i].set(pts[i].x * w / (box.max.x - box.min.x), (pts[i].y - (box.max.y + box.min.y) / 2) * h / (box.max.y - box.min.y));
  return new THREE.Shape(pts);
}

function discShape(r) {
  var pts = [], n = 144, i;
  for (i = 0; i < n; i++) pts.push(new THREE.Vector2(Math.cos(i / n * Math.PI * 2) * r, Math.sin(i / n * Math.PI * 2) * r));
  return new THREE.Shape(pts);
}

function addHole(shape, x, y, r) {
  var hole = new THREE.Path();
  hole.absarc(x, y, r, 0, Math.PI * 2, true);
  shape.holes.push(hole);
}

/* Smooth shading across gentle bends, crisp shading across real edges. */
function smoothNormals(geo, degrees) {
  var g = geo.index ? geo.toNonIndexed() : geo;
  var pos = g.attributes.position, n = pos.count, limit = Math.cos(degrees * Math.PI / 180);
  var faces = [], table = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), i;
  function keyOf(i) { return Math.round(pos.getX(i) * 2000) + "," + Math.round(pos.getY(i) * 2000) + "," + Math.round(pos.getZ(i) * 2000); }
  var keys = new Array(n);
  for (i = 0; i < n; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    var f = new THREE.Vector3().crossVectors(c.clone().sub(b), a.clone().sub(b));
    var unit = f.clone().normalize();
    faces.push({ area: f, unit: unit });
    for (var j = i; j < i + 3; j++) {
      keys[j] = keyOf(j);
      if (!table.has(keys[j])) table.set(keys[j], []);
      table.get(keys[j]).push(faces.length - 1);
    }
  }
  var out = new Float32Array(n * 3), sum = new THREE.Vector3();
  for (i = 0; i < n; i++) {
    var own = faces[Math.floor(i / 3)];
    sum.set(0, 0, 0);
    table.get(keys[i]).forEach(function (fi) { if (faces[fi].unit.dot(own.unit) > limit) sum.add(faces[fi].area); });
    if (sum.lengthSq() < 1e-18) sum.copy(own.unit);
    sum.normalize();
    out[i * 3] = sum.x; out[i * 3 + 1] = sum.y; out[i * 3 + 2] = sum.z;
  }
  g.setAttribute("normal", new THREE.BufferAttribute(out, 3));
  return g;
}

var BEVEL = 0.26;
function plateBody(shape, depth) {
  var geo = new THREE.ExtrudeGeometry(shape, {
    depth: depth - BEVEL * 2, bevelEnabled: true, bevelThickness: BEVEL,
    bevelSize: BEVEL, bevelOffset: -BEVEL, bevelSegments: 5, curveSegments: 40
  });
  geo.translate(0, 0, -(depth - BEVEL * 2) / 2);
  return smoothNormals(geo, 40);
}

/* The flat of the plate, mapped so one picture covers the whole face. */
function plateFace(shape, w, h) {
  var geo = new THREE.ShapeGeometry(shape, 40);
  var p = geo.attributes.position, uv = geo.attributes.uv, i;
  for (i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return geo;
}

/* ---------- surface: brushed sheen, soft dome and the cut name ---------- */

function sizeText(ctx, label, family, maxW, maxH) {
  ctx.font = "200px " + family;
  var m = ctx.measureText(label);
  var w = Math.max(m.width, m.actualBoundingBoxLeft + m.actualBoundingBoxRight, 1);
  var h = Math.max(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, 1);
  var size = 200 * Math.min(maxW / w, maxH / h);
  ctx.font = size + "px " + family;
  return ctx.measureText(label);
}

/* Leo, as engraved on Jeweliful's FX195: stars in mm from the centre */
var LEO_STARS = [[0.19, 3.96], [1.79, 4.02], [-0.06, 1.4], [1.21, 0.51], [2.55, 0.77], [4.02, -0.06], [-1.02, -4.02], [-2.23, -2.55], [-2.43, -5.68]];
var LEO_LINES = [[0, 1], [0, 2], [2, 3], [3, 4], [4, 5], [5, 6], [3, 7], [7, 8]];
function drawLeo(ctx, W, H, scale) {
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.34 * scale; ctx.lineCap = "round";
  ctx.beginPath();
  LEO_LINES.forEach(function (l) { var a = LEO_STARS[l[0]], b = LEO_STARS[l[1]]; ctx.moveTo(a[0] * scale, -a[1] * scale); ctx.lineTo(b[0] * scale, -b[1] * scale); });
  ctx.stroke();
  LEO_STARS.forEach(function (p, i) { ctx.beginPath(); ctx.arc(p[0] * scale, -p[1] * scale, (i === 5 ? 0.78 : 0.52) * scale, 0, Math.PI * 2); ctx.fill(); });
  ctx.restore();
}

function drawName(ctx, W, H, spec, state, scale) {
  if (spec.art === "leo") return drawLeo(ctx, W, H, scale);
  var label = String(state.name || "").slice(0, 10);
  if (!label.trim()) return;
  var t = spec.text, family = '"Jeweliful ' + fontNumber(state.font) + '", serif';
  ctx.save();
  ctx.translate(W / 2 + t[0] * scale, H / 2 - t[1] * scale);
  var w = t[2] * scale, h = t[3] * scale;
  if (spec.vertical) { ctx.rotate(-Math.PI / 2); var s = w; w = h; h = s; }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  if (spec.initials) {
    var letters = label.slice(0, 2).toUpperCase();
    for (var i = 0; i < letters.length; i++) {
      var im = sizeText(ctx, letters[i], family, w * 0.72, h);
      var x = (i === 0 ? -0.17 : 0.17) * w;
      ctx.fillText(letters[i], x + (im.actualBoundingBoxLeft - im.actualBoundingBoxRight) / 2, (im.actualBoundingBoxAscent - im.actualBoundingBoxDescent) / 2 + (i === 0 ? -0.06 : 0.15) * h);
    }
    ctx.restore(); return;
  }
  var m = sizeText(ctx, label, family, w, h);
  ctx.fillText(label, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  ctx.restore();
}

function canvasOf(w, h) {
  var c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}

/* The name is drawn once, then turned into slopes: the walls of each letter
   tilt the light the way a real cut does, and the floor of it goes dark. */
function faceTextures(spec, state, longest) {
  var scale = longest / Math.max(spec.w, spec.h);
  var W = Math.max(64, Math.round(spec.w * scale)), H = Math.max(64, Math.round(spec.h * scale));
  var cut = canvasOf(W, H), cx = cut.getContext("2d", { willReadFrequently: true });
  cx.fillStyle = "#000"; cx.fillRect(0, 0, W, H);
  cx.fillStyle = "#fff";
  cx.filter = "blur(" + (longest / 1400).toFixed(2) + "px)";
  drawName(cx, W, H, spec, state, scale);
  cx.filter = "none";
  var src = cx.getImageData(0, 0, W, H).data;

  var normal = canvasOf(W, H), nx = normal.getContext("2d"), nd = nx.createImageData(W, H), N = nd.data;
  var rough = canvasOf(W, H), rx = rough.getContext("2d"), rd = rx.createImageData(W, H), R = rd.data;
  var color = canvasOf(W, H), kx = color.getContext("2d"), kd = kx.createImageData(W, H), K = kd.data;
  var cc = new THREE.Color(metalOf(state.metal).cut), mc = new THREE.Color(metalOf(state.metal).color);
  var base = [mc, cc].map(function (q) { var g = q.clone().convertLinearToSRGB(); return [g.r * 255, g.g * 255, g.b * 255]; });
  var rows = new Float32Array(H), i, x, y;
  for (y = 0; y < H; y++) rows[y] = Math.random();
  for (y = 0; y < H; y++) {
    for (x = 0; x < W; x++) {
      i = (y * W + x) * 4;
      var here = src[i] / 255;
      var l = src[x ? i - 4 : i] / 255, r = src[x < W - 1 ? i + 4 : i] / 255;
      var u = src[y ? i - W * 4 : i] / 255, d = src[y < H - 1 ? i + W * 4 : i] / 255;
      var ux = x / W * 2 - 1, uy = 1 - y / H * 2;
      var sx = (r - l) * 1.5 + ux * 0.085, sy = (u - d) * 1.5 + uy * 0.085;
      var streak = (rows[y] - 0.5) * 0.006;
      sy += streak * (1 - here);
      var len = Math.sqrt(sx * sx + sy * sy + 1);
      /* a pinch of noise stops the soft dome from showing bands */
      N[i] = (sx / len * 0.5 + 0.5) * 255 + (Math.random() - 0.5) * 1.6; N[i + 1] = (sy / len * 0.5 + 0.5) * 255 + (Math.random() - 0.5) * 1.6; N[i + 2] = (1 / len * 0.5 + 0.5) * 255; N[i + 3] = 255;
      R[i] = 255; R[i + 1] = (0.24 + (rows[y] - 0.5) * 0.025 + here * 0.4) * 255; R[i + 2] = (1 - here * 0.55) * 255; R[i + 3] = 255;
      var k = here * 0.93;
      K[i] = base[0][0] * (1 - k) + base[1][0] * k;
      K[i + 1] = base[0][1] * (1 - k) + base[1][1] * k;
      K[i + 2] = base[0][2] * (1 - k) + base[1][2] * k;
      K[i + 3] = 255;
    }
  }
  nx.putImageData(nd, 0, 0); rx.putImageData(rd, 0, 0); kx.putImageData(kd, 0, 0);
  return [color, normal, rough].map(function (c, at) {
    var tx = new THREE.CanvasTexture(c);
    tx.anisotropy = 8;
    if (!at) tx.colorSpace = THREE.SRGBColorSpace;
    return tx;
  });
}

/* ---------- links ---------- */

/* A closed wire loop with straight sides: outer width w, outer length h. */
function wireLoop(w, h, wire, flat) {
  var r = w / 2 - wire, straight = Math.max(0, h / 2 - wire - r), pts = [], i, n = 12;
  for (i = 0; i <= n; i++) pts.push(new THREE.Vector3(Math.cos(Math.PI * i / n) * r, straight + Math.sin(Math.PI * i / n) * r, 0));
  for (i = 0; i <= n; i++) pts.push(new THREE.Vector3(-Math.cos(Math.PI * i / n) * r, -straight - Math.sin(Math.PI * i / n) * r, 0));
  if (straight < 0.01) { pts.splice(n, 1); pts.pop(); }
  var geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, "centripetal"), 44, wire, 10, true);
  if (flat) geo.scale(1, 1, flat);
  return geo;
}

function boxLink(size, wall, depth) {
  var s = roundedRect(size, size, 0.28);
  s.holes.push(roundedRect(size - wall * 2, size - wall * 2, 0.1, THREE.Path));
  var g = new THREE.ExtrudeGeometry(s, { depth: depth - 0.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelOffset: -0.08, bevelSegments: 2, curveSegments: 5 });
  g.translate(0, 0, -(depth - 0.16) / 2);
  return smoothNormals(g, 40);
}

var linkCache = {};
/* Each entry is one link: its shape and how far the chain moves on after it. */
function linkSet(type) {
  if (linkCache[type]) return linkCache[type];
  var set;
  if (type === "box") set = [{ geo: boxLink(1.75, 0.34, 0.85), step: 1.2 }];
  else if (type === "paperclip") set = [{ geo: wireLoop(2.5, 7.4, 0.3), step: 6.75 }];
  else if (type === "figaro") {
    var s = { geo: wireLoop(2.1, 2.6, 0.34, 0.8), step: 1.9 }, l = { geo: wireLoop(2.2, 5.2, 0.36, 0.8), step: 4.45 };
    set = [s, s, s, l];
  } else set = [{ geo: wireLoop(1.95, 2.55, 0.3), step: 1.93 }];
  set.forEach(function (k) { k.geo.userData.shared = true; });
  return (linkCache[type] = set);
}

/* Lays links along a curve, every other one turned a quarter turn. The chain
   also rolls gently as it leaves the piece, as a real one does. */
function layChain(group, curve, type, material, startOdd) {
  var set = linkSet(type), total = curve.getLength(), at = 0, i = 0, spots = new Map();
  curve.arcLengthDivisions = 400; curve.updateArcLengths();
  var Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(), N = new THREE.Vector3(), m = new THREE.Matrix4();
  while (i < 400) {
    var link = set[i % set.length], next = set[(i + 1) % set.length];
    if (at > total) break;
    var u = at / total, p = curve.getPointAt(u), t = curve.getTangentAt(u);
    X.crossVectors(t, Z).normalize(); N.crossVectors(X, t).normalize();
    var roll = ((i + (startOdd ? 1 : 0)) % 2 ? Math.PI / 2 : 0) + (type === "paperclip" ? 0.5 : 0.62) * Math.min(1, i / 6);
    X.applyAxisAngle(t, roll); N.applyAxisAngle(t, roll);
    m.makeBasis(X, t, N); m.setPosition(p);
    if (!spots.has(link.geo)) spots.set(link.geo, []);
    spots.get(link.geo).push(m.clone());
    at += (link.step + next.step) / 2;
    i++;
  }
  spots.forEach(function (list, geo) {
    var mesh = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach(function (mm, k) { mesh.setMatrixAt(k, mm); });
    mesh.frustumCulled = false;
    group.add(mesh);
  });
}

function ring(group, material, r, wire, x, y, z, turnY, turnZ) {
  var mesh = new THREE.Mesh(new THREE.TorusGeometry(r, wire, 18, 56), material);
  mesh.rotation.order = "ZYX";
  mesh.rotation.y = turnY || 0;
  mesh.rotation.z = turnZ || 0;
  mesh.position.set(x, y, z || 0);
  group.add(mesh);
}

/* A ring at each side of the piece, each holding one side of the chain. */
function sideHang(group, state, material, holes) {
  var angle = (STRAND_ANGLE[String(state.chainLength)] || 25) * Math.PI / 180;
  holes.forEach(function (h) {
    var dir = new THREE.Vector3(h.side * Math.sin(angle), Math.cos(angle), 0);
    var r = 1.45, wire = 0.33;
    var c = new THREE.Vector3(h.x, h.y, 0).add(dir.clone().multiplyScalar(r));
    /* the ring passes through the plate, so it stands edge-on to it */
    ring(group, material, r, wire, c.x, c.y, 0, Math.PI / 2 - h.side * 0.28, -h.side * angle);
    var first = linkSet(state.chainStyle)[0];
    var start = c.clone().add(dir.clone().multiplyScalar(r - 0.34 + first.step / 2));
    var pts = [], k;
    for (k = 0; k <= 12; k++) {
      var s = k * 11, bend = angle * (1 - 0.0016 * s);
      pts.push(new THREE.Vector3(start.x + h.side * Math.sin(bend) * s, start.y + Math.cos(bend) * s, -s * s * 0.0022));
    }
    layChain(group, new THREE.CatmullRomCurve3(pts), state.chainStyle, material, false);
  });
}

/* One ring through the top of the piece with the chain running through it. */
function centreHang(group, state, material, holeY, topY, keychain) {
  var r = Math.max(1.7, (topY - holeY + 2.9) / 2), wire = 0.36;
  var cy = holeY + r;
  ring(group, material, r, wire, 0, cy, 0, Math.PI / 2 - 0.12, 0);
  if (keychain) { keyRing(group, material, cy + r); return; }
  var angle = (STRAND_ANGLE[String(state.chainLength)] || 25) * Math.PI / 180;
  if (state.chainStyle === "paperclip") {
    /* long links cannot bend round a ring, so both sides meet on a small one */
    var jr = 1.35, jy = cy + r - wire - 0.3 + jr;
    ring(group, material, jr, 0.3, 0, jy, 0, 0.25, 0);
    [-1, 1].forEach(function (side) {
      var lean = Math.max(angle, 0.32), dir = new THREE.Vector3(side * Math.sin(lean), Math.cos(lean), 0);
      var from = new THREE.Vector3(0, jy, 0).add(dir.clone().multiplyScalar(jr - 0.3 + linkSet("paperclip")[0].step / 2)), pts = [], k;
      for (k = 0; k <= 12; k++) { var s = k * 11; pts.push(new THREE.Vector3(from.x + dir.x * s * (1 - s * 0.0012), from.y + dir.y * s, -s * s * 0.0022)); }
      layChain(group, new THREE.CatmullRomCurve3(pts), "paperclip", material, true);
    });
    return;
  }
  var half = 0.95;
  var a = 1.3, base = cy + r - wire - half, pts = [], k;
  for (k = -26; k <= 26; k++) {
    var far = Math.sign(k) * Math.pow(Math.abs(k) / 26, 1.8) * 130;
    var x = far * Math.sin(angle), run = x / Math.tan(angle);
    pts.push(new THREE.Vector3(x * (1 - Math.abs(far) * 0.0007), base + Math.sqrt(a * a + run * run) - a, -far * far * 0.0022));
  }
  /* two halves that share the lowest link, so the pattern matches on both sides */
  var right = pts.slice(26), left = pts.slice(0, 27).reverse();
  var gap = linkSet(state.chainStyle)[0].step;
  layChain(group, new THREE.CatmullRomCurve3(right), state.chainStyle, material, false);
  var lc = new THREE.CatmullRomCurve3(left), L = lc.getLength(), cutPts = [];
  for (k = 0; k <= 50; k++) cutPts.push(lc.getPointAt(Math.min(1, (gap + (L - gap) * k / 50) / L)));
  layChain(group, new THREE.CatmullRomCurve3(cutPts), state.chainStyle, material, true);
}

function keyRing(group, material, y) {
  var i, at = y - 0.3;
  for (i = 0; i < 3; i++) {
    var g = new THREE.Mesh(wireLoop(3.6, 5, 0.42), material);
    g.position.set(0, at + 2.1, 0);
    g.rotation.y = i % 2 ? Math.PI / 2 - 0.35 : 0.3;
    group.add(g);
    at += 4.1;
  }
  var R = 12;
  [-0.62, 0.62].forEach(function (off) {
    var big = new THREE.Mesh(new THREE.TorusGeometry(R, 0.66, 20, 120), material);
    big.rotation.y = 0.45;
    big.position.set(off * Math.sin(0.45), at + R - 0.2, off * Math.cos(0.45));
    group.add(big);
  });
}

/* ---------- birthstone ---------- */

function gemGeometry(r) {
  /* a round brilliant: flat table, eight kites, a ring of girdle facets */
  var v = [], n = 8, i;
  function P(rad, a, z) { return [Math.cos(a) * rad, Math.sin(a) * rad, z]; }
  function tri(a, b, c) { v.push.apply(v, a.concat(b, c)); }
  var step = Math.PI * 2 / n;
  for (i = 0; i < n; i++) {
    var a = i * step, b = a + step, m = a + step / 2;
    var t0 = P(r * 0.52, a, r * 0.42), t1 = P(r * 0.52, b, r * 0.42), mid = P(r * 0.8, m, r * 0.24);
    var g0 = P(r, a, 0), gm = P(r, m, 0), g1 = P(r, b, 0);
    tri([0, 0, r * 0.42], t0, t1); tri(t0, mid, t1); tri(t0, g0, mid); tri(t1, mid, g1); tri(g0, gm, mid); tri(gm, g1, mid);
  }
  var geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  return geo;
}

/* ---------- whole pieces ---------- */

/* How finely the face is drawn. Long bars need more; phones make do with less. */
function sharpness(spec, asked) {
  var coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
  return asked || (spec.kind === "bar" || spec.kind === "vbar" ? 2048 : coarse ? 1000 : 1400);
}

function structureKey(s) { var k = [s.style, s.chainStyle, s.chainLength, s.birthMonth, s.carat]; if (specOf(s.style).kind === "cutout") k.push(s.name, s.font); return k.join("|"); }
function surfaceKey(s) { return [s.name, s.font, s.metal].join("|"); }


/* ---------- cut-out names ---------- */

/* The family the browser draws a cut-out name in. Hebrew uses the best
   Hebrew serif the device has; it is a close preview, not Jeweliful's font. */
/* Our own Hebrew font, bundled, so the name shows the same on every device
   instead of depending on the fonts the shopper happens to have. */
var HEBREW_FAMILY = "Lirunelle Hebrew", hebrewReady = null;
function ensureHebrew() {
  if (hebrewReady) return hebrewReady;
  if (typeof FontFace === "undefined" || typeof document === "undefined" || !document.fonts || !document.fonts.add) return (hebrewReady = Promise.resolve());
  try {
    var face = new FontFace(HEBREW_FAMILY, 'url("' + new URL("fonts/hebrew/frank-ruhl-libre-700.woff2", import.meta.url).href + '") format("woff2")', { weight: "700", style: "normal" });
    document.fonts.add(face);
    hebrewReady = face.load().catch(function () {});
  } catch (err) { hebrewReady = Promise.resolve(); }
  return hebrewReady;
}
export function hebrewOnly(text) { return String(text || "").replace(/['\u05F3\u2019]/g, "\u05F3").replace(/[^\u05D0-\u05EA\u05F3 ]/g, "").replace(/ +/g, " ").trim(); }

function cutoutFamily(spec, state) {
  if (spec.script === "hebrew") return '"' + HEBREW_FAMILY + '", "Frank Ruhl Libre", "David Libre", "Noto Serif Hebrew", "David", "Times New Roman", serif';
  return '"Jeweliful ' + fontNumber(state.font) + '", serif';
}

/* Draw the name, add a thin bar along the top of the letters so they hold
   together as one piece (as the real cut-out does), and return the mask. */
function nameMask(spec, state) {
  var label = String(state.name || "").trim();
  /* the Hebrew piece is cut only in Hebrew letters, so it shows only those */
  if (spec.script === "hebrew") label = hebrewOnly(label);
  label = spec.word || label.slice(0, spec.maxLetters || 10) || (spec.script === "hebrew" ? "שירה" : "Claire");
  var H = 220, pad = 30, c = canvasOf(8, 8), cx = c.getContext("2d", { willReadFrequently: true });
  var family = cutoutFamily(spec, state);
  cx.font = "700 " + H + "px " + family;
  var m = cx.measureText(label);
  var asc = m.actualBoundingBoxAscent || H * 0.72, desc = m.actualBoundingBoxDescent || H * 0.05;
  var textW = Math.ceil(Math.max(m.width, (m.actualBoundingBoxLeft || 0) + (m.actualBoundingBoxRight || m.width)));
  c.width = textW + pad * 2; c.height = Math.ceil(asc + desc) + pad * 2;
  cx = c.getContext("2d", { willReadFrequently: true });
  cx.fillStyle = "#000"; cx.fillRect(0, 0, c.width, c.height);
  cx.fillStyle = "#fff";
  cx.font = "700 " + H + "px " + family;
  cx.textBaseline = "alphabetic";
  cx.direction = spec.script === "hebrew" ? "rtl" : "ltr";
  cx.textAlign = "center";
  var base = pad + asc;
  cx.fillText(label, c.width / 2, base);
  /* the joining bar: just inside the tops of the letters, where they meet */
  var px = cx.getImageData(0, 0, c.width, c.height).data, top = 0, y, x, found = false;
  for (y = 0; y < c.height && !found; y++) for (x = 0; x < c.width; x += 2) if (px[(y * c.width + x) * 4] > 127) { top = y; found = true; break; }
  var barH = Math.max(6, Math.round(H * 0.06));
  /* Hebrew letters join along their tops; English names along the baseline.
     Only the gaps between letters are bridged, so no line crosses a letter
     (the real piece has none): in each run of empty columns, and from there
     to the nearest letter on each side. */
  var y0 = spec.script === "hebrew" ? top + Math.round(barH * 0.35) : base - Math.round(barH * 1.35);
  var y1 = y0 + (spec.script === "hebrew" ? barH : Math.round(barH * 0.75));
  var W = c.width, ink = [], first = -1, last = -1;
  function lit(xx, yy) { return px[(yy * W + xx) * 4] > 127; }
  for (x = 0; x < W; x++) {
    ink[x] = false;
    for (y = 0; y < c.height; y++) if (lit(x, y)) { ink[x] = true; break; }
    if (ink[x]) { if (first < 0) first = x; last = x; }
  }
  for (x = first + 1; x < last; x++) {
    if (ink[x]) continue;
    var x2 = x; while (x2 < last && !ink[x2]) x2++;
    for (y = y0; y < y1; y++) {
      var a = x, b = x2, k = 0;
      while (a > first && !lit(a - 1, y) && k++ < 60) a--;
      k = 0;
      while (b < last && !lit(b, y) && k++ < 60) b++;
      cx.fillRect(a, y, b - a, 1);
    }
    x = x2;
  }
  return { canvas: c, ctx: cx, w: c.width, h: c.height, top: top, textH: base - top };
}

/* Marching squares: closed outlines of the white areas, in pixels. */
function traceMask(mask) {
  var W = mask.w, H = mask.h, data = mask.ctx.getImageData(0, 0, W, H).data;
  function on(x, y) { return x >= 0 && y >= 0 && x < W && y < H && data[(y * W + x) * 4] > 127 ? 1 : 0; }
  var segs = new Map(), x, y;
  function key(px, py) { return px + "," + py; }
  function add(a, b) { segs.set(key(a[0], a[1]), b); }
  for (y = -1; y < H; y++) {
    for (x = -1; x < W; x++) {
      var tl = on(x, y), tr = on(x + 1, y), br = on(x + 1, y + 1), bl = on(x, y + 1);
      var code = tl * 8 + tr * 4 + br * 2 + bl;
      if (code === 0 || code === 15) continue;
      /* edge midpoints, doubled so they stay integers */
      var T = [2 * x + 2, 2 * y + 1], R = [2 * x + 3, 2 * y + 2], B = [2 * x + 2, 2 * y + 3], L = [2 * x + 1, 2 * y + 2];
      switch (code) {
        case 1: add(B, L); break; case 2: add(R, B); break; case 3: add(R, L); break;
        case 4: add(T, R); break; case 5: add(T, L); add(B, R); break; case 6: add(T, B); break;
        case 7: add(T, L); break; case 8: add(L, T); break; case 9: add(B, T); break;
        case 10: add(L, B); add(R, T); break; case 11: add(R, T); break; case 12: add(L, R); break;
        case 13: add(B, R); break; case 14: add(L, B); break;
      }
    }
  }
  var loops = [];
  segs.forEach(function (next, start) {
    if (!segs.has(start)) return;
    var pts = [], k = start, guard = 0;
    while (segs.has(k) && guard++ < 400000) {
      var p = k.split(","); pts.push([+p[0] / 2, +p[1] / 2]);
      var n = segs.get(k); segs.delete(k); k = key(n[0], n[1]);
    }
    if (pts.length > 6) loops.push(pts);
  });
  return loops;
}

function simplify(pts, tol) {
  if (pts.length < 4) return pts;
  var keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  var stack = [[0, pts.length - 1]];
  while (stack.length) {
    var r = stack.pop(), a = pts[r[0]], b = pts[r[1]], best = 0, at = -1, i;
    var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    for (i = r[0] + 1; i < r[1]; i++) {
      var d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + b[0] * a[1] - b[1] * a[0]) / len;
      if (d > best) { best = d; at = i; }
    }
    if (best > tol && at > 0) { keep[at] = 1; stack.push([r[0], at], [at, r[1]]); }
  }
  return pts.filter(function (p, i) { return keep[i]; });
}
function areaOf(p) { var s = 0, i; for (i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
function inside(pt, poly) {
  var c = false, i, j;
  for (i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    var a = poly[i], b = poly[j];
    if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/* The name as THREE shapes in millimetres, centred, with the loop's tab. */
function cutoutShapes(spec, state) {
  var mask = nameMask(spec, state);
  var scale = spec.h / mask.textH;
  var loops = traceMask(mask).map(function (l) { return simplify(l, 1.1); }).filter(function (l) { return l.length > 3 && Math.abs(areaOf(l)) > 12; });
  var minX = Infinity, maxX = -Infinity;
  loops.forEach(function (l) { l.forEach(function (p) { if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]; }); });
  var wPx = maxX - minX;
  if (wPx * scale > spec.maxW) scale = spec.maxW / wPx;
  var cxPx = (minX + maxX) / 2, topPx = mask.top;
  /* image y runs down; flip so the top of the letters sits at y = 0 */
  function mm(p) { return new THREE.Vector2((p[0] - cxPx) * scale, -(p[1] - topPx) * scale); }
  var outers = [], holes = [];
  loops.forEach(function (l) { (areaOf(l) > 0 ? outers : holes).push(l); });
  /* marching squares above winds outlines one way and holes the other; if the
     biggest loop came out as a "hole", the sense is flipped */
  var big = loops.reduce(function (a, b) { return Math.abs(areaOf(b)) > Math.abs(areaOf(a)) ? b : a; }, loops[0]);
  if (big && areaOf(big) < 0) { var t = outers; outers = holes; holes = t; }
  var shapes = outers.map(function (o) {
    var sh = new THREE.Shape(o.map(mm));
    holes.forEach(function (h) { if (inside(h[0], o)) sh.holes.push(new THREE.Path(h.map(mm))); });
    return sh;
  });
  return { shapes: shapes, width: wPx * scale };
}

function buildPiece(state, quality) {
  var spec = specOf(state.style), w = spec.w, h = spec.h, t = spec.t;
  var group = new THREE.Group(), body = new THREE.Group();
  group.add(body);
  var metal = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.17, clearcoat: 0.35, clearcoatRoughness: 0.2 });
  if (spec.kind === "cutout") return buildCutout(state, spec, group, body, metal);
  if (spec.kind === "gem") return buildGem(state, spec, group, body, metal);
  var face = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 1, clearcoat: 0.25, clearcoatRoughness: 0.28, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  var shape, holes = [], holeY = 0;
  if (spec.kind === "bar") {
    shape = roundedRect(w, h, 0.55);
    holes = [{ x: -w / 2 + 1.55, y: h / 2 - 1.5, side: -1 }, { x: w / 2 - 1.55, y: h / 2 - 1.5, side: 1 }];
  } else if (spec.kind === "heart") {
    shape = heartShape(w, h);
    if (spec.sideRings) holes = [{ x: -w * 0.345, y: h * 0.335, side: -1 }, { x: w * 0.345, y: h * 0.335, side: 1 }];
    else holeY = h * 0.17;
  } else {
    if (spec.initials) {
      var radius = w / 2, join = 2.8, theta = Math.acos(join / radius), joinY = Math.sqrt(radius * radius - join * join);
      shape = new THREE.Shape(); shape.moveTo(join, joinY); shape.absarc(0, 0, radius, theta, Math.PI - theta, true);
      shape.quadraticCurveTo(-2.7, 11.65, 0, 11.65); shape.quadraticCurveTo(2.7, 11.65, join, joinY); shape.closePath();
    } else if (spec.kind === "disc") shape = discShape(w / 2);
    else shape = roundedRect(w, h, spec.r || 0.7);
    holeY = spec.initials ? 10.15 : h / 2 - (spec.kind === "disc" ? 1.75 : 1.7);
  }
  (holes.length ? holes : [{ x: 0, y: holeY }]).forEach(function (o) { addHole(shape, o.x, o.y, spec.initials ? 0.95 : 0.72); });

  body.add(new THREE.Mesh(plateBody(shape, t), metal));
  var front = new THREE.Mesh(flatFace(shape, w, h), face);
  front.position.z = t / 2 + 0.003;
  body.add(front);

  if (spec.stone) {
    var sx = spec.stone[0], sy = spec.stone[1];
    var setting = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.24, 14, 40), metal);
    setting.position.set(sx, sy, t / 2 + 0.05);
    body.add(setting);
    var tint = new THREE.Color(MONTH_STONE[state.birthMonth] || MONTH_STONE["7"]);
    var gem = new THREE.Mesh(gemGeometry(1.25), new THREE.MeshPhysicalMaterial({
      color: tint, emissive: tint, emissiveIntensity: 0.05, metalness: 0.5, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 1.1, flatShading: true
    }));
    gem.position.set(sx, sy, t / 2 + 0.04);
    body.add(gem);
  }

  if (holes.length) sideHang(group, state, metal, holes);
  else centreHang(group, state, metal, holeY, spec.initials ? 11.65 : spec.kind === "heart" ? h * 0.36 : h / 2, spec.keychain);

  group.userData = { metal: metal, face: face, spec: spec, key: structureKey(state), surface: "", quality: sharpness(spec, quality), frame: frameOf(spec) };
  dressPiece(group, state);
  return group;
}


function buildCutout(state, spec, group, body, metal) {
  var t = spec.t, made = cutoutShapes(spec, state);
  made.shapes.forEach(function (sh) {
    var geo = new THREE.ExtrudeGeometry(sh, { depth: t - 0.24, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelOffset: -0.1, bevelSegments: 3, curveSegments: 6 });
    geo.translate(0, 0, -(t - 0.24) / 2);
    geo.computeVertexNormals();
    body.add(new THREE.Mesh(geo, metal));
  });
  if (spec.script !== "hebrew") return finishSideCutout(state, spec, group, body, metal, made);
  /* the centre loop: a small tab rising from the top bar with a hole */
  var tab = roundedRect(2.6, 3.2, 1.2);
  addHole(tab, 0, 0.4, 0.62);
  var tg = plateBody(tab, t);
  var tm = new THREE.Mesh(tg, metal);
  tm.position.set(0, 1.0, 0);
  body.add(tm);
  /* centre the piece on its middle so it turns well */
  body.position.y = spec.h / 2 - 0.5;
  centreHang(group, state, metal, 1.4 + body.position.y, 2.6 + body.position.y, false);
  var face = new THREE.MeshPhysicalMaterial({ metalness: 1 });
  var w = Math.max(16, made.width);
  group.userData = { metal: metal, face: face, spec: Object.assign({}, spec, { w: w }), key: structureKey(state), surface: "", quality: 0, frame: { w: w + 13, h: spec.h + 18, cy: 3.5 }, cutout: true };
  dressPiece(group, state);
  return group;
}

/* English cut-out names: a small round tab at each end of the baseline,
   each holding one side of the chain through a ring. */
function finishSideCutout(state, spec, group, body, metal, made) {
  var t = spec.t, w = Math.max(16, made.width);
  var tabY = spec.tabsTop ? -spec.h * 0.16 : -spec.h * 0.78, tabX = w / 2 + 0.55;
  [-1, 1].forEach(function (side) {
    var tab = roundedRect(2.6, 2.6, 1.3);
    addHole(tab, 0, 0, 0.62);
    var m = new THREE.Mesh(plateBody(tab, t), metal);
    m.position.set(side * tabX, tabY, 0);
    body.add(m);
  });
  body.position.y = spec.h / 2;
  var y = body.position.y + tabY;
  sideHang(group, state, metal, [{ x: -tabX, y: y, side: -1 }, { x: tabX, y: y, side: 1 }]);
  if (spec.chainStone) {
    /* the birthstone sits in a bezel on the left strand, about 18 mm up */
    var angle = (STRAND_ANGLE[String(state.chainLength)] || 25) * Math.PI / 180;
    var along = 1.45 * 2 + 18;
    var sx = -tabX - Math.sin(angle) * along, sy = y + Math.cos(angle) * along;
    var bezel = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.42, 14, 44), metal);
    bezel.position.set(sx, sy, 0.1);
    group.add(bezel);
    var cup = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 2.6, 1.6, 40), metal);
    cup.rotation.x = Math.PI / 2; cup.position.set(sx, sy, -0.6);
    group.add(cup);
    var tint = new THREE.Color(MONTH_STONE[state.birthMonth] || MONTH_STONE["7"]);
    var gem = new THREE.Mesh(gemGeometry(2.7), new THREE.MeshPhysicalMaterial({
      color: tint, emissive: tint, emissiveIntensity: 0.05, metalness: 0.5, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 1.1, flatShading: true
    }));
    gem.position.set(sx, sy, 0.2);
    group.add(gem);
  }
  var face = new THREE.MeshPhysicalMaterial({ metalness: 1 });
  group.userData = { metal: metal, face: face, spec: Object.assign({}, spec, { w: w }), key: structureKey(state), surface: "", quality: 0, frame: spec.chainStone ? { w: w + 30, h: spec.h + 36, cy: 7 } : { w: w + 14, h: spec.h + 18, cy: 1.5 }, cutout: true };
  dressPiece(group, state);
  return group;
}

/* ---------- moissanite pieces (MYNSU) ----------
   Six sterling silver pendants set with moissanite, made by MYNSU. MYNSU's
   pages give the stone sizes and weights but no drawings, so these shapes
   are built to look close to MYNSU's photos, not to exact measurements.
   Stone sizes are from Aden at MYNSU (Dec 25, 2026); metal sizes are set so
   each piece weighs about what MYNSU lists (2.2 to 3.6 g). MYNSU's workshop
   is confirming pendant dimensions.
   - Truelove: an 8 mm heart-cut stone in six prongs (2 ct DEW).
   - Inseparabile: an 8 mm heart-cut stone in three prongs over an open
     heart lined with small stones; the chain meets both sides.
   - Endear: an open heart lined with small stones, hung from one ring.
   - Heaven: a 1 ct round stone in an open pave heart with a wing on each
     side, gold-tone; the chain meets both upper curves.
   - Lullaby: a crescent moon lined with small stones, holding a small heart.
   - Romantic Token: one round stone in four prongs: 1 ct (6.5 mm),
     2 ct (8 mm) or 3 ct (9 mm). */
var CARAT_MM = { "1": 6.5, "2": 8, "3": 9 };

function stoneMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0.12, roughness: 0, clearcoat: 1, clearcoatRoughness: 0,
    envMapIntensity: 1.9, flatShading: true, side: THREE.DoubleSide,
    iridescence: 0.55, iridescenceIOR: 1.9, iridescenceThicknessRange: [180, 620]
  });
}

/* A faceted stone cut to any outline, like a brilliant: an eight-sided
   table, eight star facets, eight kite-shaped main facets and sixteen upper
   girdle facets above, with eight main pavilion facets below. outline holds
   16 points round the girdle (in mm), starting at a main point; even points
   are the main points, odd points sit between them. Few, broad facets read
   as sparkle; many thin ones read as lines across the stone. */
function cutStone(outline, size) {
  var v = [], n = outline.length / 2, i, crown = size * 0.16, deep = -size * 0.43;
  var mid = new THREE.Vector2();
  outline.forEach(function (p) { mid.add(p); });
  mid.multiplyScalar(1 / outline.length);
  function tri(a, b, c) { v.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); }
  function at(p, k, z) { return [mid.x + (p.x - mid.x) * k, mid.y + (p.y - mid.y) * k, z]; }
  var top = [mid.x, mid.y, crown], cul = [mid.x, mid.y, deep];
  for (i = 0; i < n; i++) {
    var g0 = outline[2 * i], gm = outline[2 * i + 1], g1 = outline[(2 * i + 2) % outline.length];
    var t0 = at(g0, 0.56, crown), t1 = at(g1, 0.56, crown);
    var star = at(gm, 0.72, crown * 0.62);
    var G0 = at(g0, 1, 0), GM = at(gm, 1, 0), G1 = at(g1, 1, 0);
    tri(top, t0, t1);                 /* table */
    tri(t0, star, t1);                /* star facet */
    tri(t0, G0, star);                /* half of a kite (main facet) */
    tri(star, G1, t1);                /* other half of the next kite */
    tri(G0, GM, star); tri(GM, G1, star); /* upper girdle facets */
    tri(G0, cul, GM); tri(GM, cul, G1);   /* pavilion */
  }
  var geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  return geo;
}
function roundOutline(d, n) {
  var pts = [], k;
  for (k = 0; k < (n || 16); k++) { var a = k / (n || 16) * Math.PI * 2 + Math.PI / 2 + Math.PI / (n || 16); pts.push(new THREE.Vector2(Math.cos(a) * d / 2, Math.sin(a) * d / 2)); }
  return pts;
}
function heartOutline(w, h) { return heartShape(w, h).getSpacedPoints(16).slice(0, 16); }

/* Claws: thin posts from behind the stone, each ending in a round tip over
   its edge. at: points on the girdle. */
function claws(group, metal, at, size, x, y, z) {
  at.forEach(function (p) {
    var dir = new THREE.Vector2(p.x, p.y).normalize();
    var post = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.05, size * 0.06, size * 0.36, 10), metal);
    post.rotation.x = Math.PI / 2;
    post.position.set(x + p.x * 0.99, y + p.y * 0.99, z - size * 0.06);
    group.add(post);
    var tip = new THREE.Mesh(new THREE.SphereGeometry(size * 0.075, 12, 8), metal);
    tip.position.set(x + p.x * 0.95, y + p.y * 0.95, z + size * 0.1);
    group.add(tip);
  });
}
/* The stone, its open basket behind and its claws. */
function setStone(group, metal, stone, outline, size, x, y, z, clawAt, turn) {
  var holder = new THREE.Group();
  holder.position.set(x, y, z);
  holder.rotation.z = turn || 0;
  var gem = new THREE.Mesh(cutStone(outline, size), stone);
  holder.add(gem);
  var cup = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.36, size * 0.16, size * 0.42, 24, 1, true), metal);
  cup.rotation.x = Math.PI / 2;
  cup.position.z = -size * 0.36;
  holder.add(cup);
  var rim = new THREE.Mesh(new THREE.TorusGeometry(size * 0.36, size * 0.035, 8, 32), metal);
  rim.position.z = -size * 0.2;
  holder.add(rim);
  claws(holder, metal, clawAt, size, 0, 0, 0);
  group.add(holder);
  return holder;
}
function pick(list, idx) { return idx.map(function (i) { return list[i % list.length]; }); }

/* An open outline lined with small stones: a polished band with a row of
   tiny round stones along its middle. */
function paveBand(group, metal, stone, outer, inner, line, t, gemR) {
  var shape = outer;
  shape.holes.push(new THREE.Path(inner.getPoints(60).reverse()));
  group.add(new THREE.Mesh(plateBody(shape, t), metal));
  var pts = line, geo = cutStone(roundOutline(gemR * 2, 8), gemR * 2);
  var mesh = new THREE.InstancedMesh(geo, stone, pts.length), m = new THREE.Matrix4();
  pts.forEach(function (p, k) { m.makeTranslation(p.x, p.y, t / 2 + 0.02); mesh.setMatrixAt(k, m); });
  mesh.instanceMatrix.needsUpdate = true;
  group.add(mesh);
  /* a fine bead of metal between the stones, as on a pave setting */
  pts.forEach(function (p, k) {
    if (k % 2) return;
    var bead = new THREE.Mesh(new THREE.SphereGeometry(gemR * 0.28, 8, 6), metal);
    bead.position.set(p.x, p.y + gemR * 0.95, t / 2 + 0.05);
    group.add(bead);
  });
}
function openHeart(group, metal, stone, w, h, band, t, gemR) {
  var count = Math.max(18, Math.round((w + h) * 1.9 / (gemR * 2.3)));
  var line = heartShape(w - band, h - band * 1.05).getSpacedPoints(count).slice(0, count);
  paveBand(group, metal, stone, heartShape(w, h), heartShape(w - band * 2, h - band * 2.1), line, t, gemR);
}

/* A small loop on top of a stone piece for the chain ring. */
function bailTab(body, metal, y, t) {
  var tab = roundedRect(2.3, 3.2, 1.15);
  addHole(tab, 0, 0.45, 0.6);
  var m = new THREE.Mesh(plateBody(tab, t), metal);
  m.position.set(0, y, -0.4);
  body.add(m);
  return y + 0.45;
}

/* An angel wing: a long top edge and three soft feathers underneath. */
function wingShape(side) {
  var s = new THREE.Shape(), k = side;
  s.moveTo(0, 0.6);
  s.bezierCurveTo(2.5 * k, 3.6, 6.5 * k, 5.4, 10.5 * k, 5.2);
  s.bezierCurveTo(9.8 * k, 3.9, 9.4 * k, 3.4, 8.6 * k, 2.9);
  s.bezierCurveTo(8.9 * k, 2.1, 8.4 * k, 1.3, 7.2 * k, 1.1);
  s.bezierCurveTo(7.2 * k, 0.1, 6.2 * k, -0.7, 4.9 * k, -0.6);
  s.bezierCurveTo(4.6 * k, -1.6, 3.2 * k, -2.2, 1.9 * k, -1.6);
  s.bezierCurveTo(1.0 * k, -1.2, 0.3 * k, -0.6, 0, 0.6);
  return s;
}
function crescentShape(R, r, off) {
  var x = (R * R - r * r + off * off) / (2 * off), y = Math.sqrt(R * R - x * x);
  var a0 = Math.atan2(y, x), b0 = Math.atan2(y, x - off), s = new THREE.Shape(), k, n = 60;
  for (k = 0; k <= n; k++) { var a = a0 + (Math.PI * 2 - 2 * a0) * k / n; var px = Math.cos(a) * R, py = Math.sin(a) * R; if (k) s.lineTo(px, py); else s.moveTo(px, py); }
  for (k = 0; k <= n; k++) { var b = -b0 - (Math.PI * 2 - 2 * b0) * k / n; s.lineTo(off + Math.cos(b) * r, Math.sin(b) * r); }
  return s;
}

function buildGem(state, spec, group, body, metal) {
  var stone = stoneMaterial(), t = spec.t, d = spec.design, holes = [], top = 0;
  if (d === "truelove") {
    var hw = 8, ho = heartOutline(hw, hw);
    setStone(body, metal, stone, ho, hw, 0, 0, 0.5, pick(ho, [0, 3, 5, 8, 11, 13]));
    top = bailTab(body, metal, hw / 2 + 0.9, 1);
  } else if (d === "romantic-token") {
    var size = CARAT_MM[state.carat] || 8, ro = roundOutline(size, 16);
    setStone(body, metal, stone, ro, size, 0, 0, 0.5, pick(ro, [2, 6, 10, 14]));
    top = bailTab(body, metal, size / 2 + 0.9, 1);
  } else if (d === "endear") {
    openHeart(body, metal, stone, spec.w, spec.h, 2.0, t, 0.6);
    top = spec.h * 0.32;
    centreHang(group, state, metal, top - 0.4, top + 1.2, false);
  } else if (d === "inseparabile") {
    openHeart(body, metal, stone, spec.w, spec.h, 1.8, t, 0.55);
    var so = heartOutline(8, 8);
    setStone(body, metal, stone, so, 8, 2.9, -2.7, t / 2 + 1.1, pick(so, [0, 5, 11]), -0.28);
    holes = [{ x: -spec.w * 0.36, y: spec.h * 0.3, side: -1 }, { x: spec.w * 0.36, y: spec.h * 0.3, side: 1 }];
  } else if (d === "heaven") {
    openHeart(body, metal, stone, 12, 11, 1.5, t, 0.48);
    [-1, 1].forEach(function (side) {
      var wing = new THREE.Mesh(plateBody(wingShape(side), 1.1), metal);
      wing.position.set(side * 5.4, 0.6, -0.15);
      body.add(wing);
    });
    var co = roundOutline(6.5, 16);
    setStone(body, metal, stone, co, 6.5, 0, -0.6, t / 2 + 0.6, pick(co, [2, 6, 10, 14]));
    holes = [{ x: -15.3, y: 5.6, side: -1 }, { x: 15.3, y: 5.6, side: 1 }];
  } else if (d === "moon") {
    /* a thin crescent, open to the left, hung from its top tip, with the
       birthstone in a bezel just below the ring */
    var cres = new THREE.Group();
    cres.add(new THREE.Mesh(plateBody(crescentShape(11.5, 11, 3.5), t), metal));
    cres.rotation.z = Math.PI; cres.scale.x = 0.85;
    body.add(cres);
    var tipX = -3.36 * 0.85, tipY = 11.0;
    var tint = new THREE.Color(MONTH_STONE[state.birthMonth] || MONTH_STONE["7"]);
    var sx = 6.2 * 0.85 - 0.6, sy = 7.2;
    var bezel = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.34, 14, 40), metal);
    bezel.position.set(sx, sy, t / 2 + 0.15); body.add(bezel);
    var cup = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.6, t + 0.6, 32), metal);
    cup.rotation.x = Math.PI / 2; cup.position.set(sx, sy, 0.1); body.add(cup);
    var gemStone = new THREE.Mesh(gemGeometry(1.6), new THREE.MeshPhysicalMaterial({
      color: tint, emissive: tint, emissiveIntensity: 0.05, metalness: 0.5, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 1.1, flatShading: true
    }));
    gemStone.position.set(sx, sy, t / 2 + 0.2); body.add(gemStone);
    var tab = roundedRect(2.3, 3.2, 1.15);
    addHole(tab, 0, 0.45, 0.6);
    var tabMesh = new THREE.Mesh(plateBody(tab, 1), metal);
    tabMesh.position.set(tipX, tipY + 0.6, -0.3); body.add(tabMesh);
    body.position.x = -tipX; body.position.y = -2;
    top = tipY + 0.6 + 0.45 - 2;
  } else if (d === "lullaby") {
    var moonG = new THREE.Group(), outer = body;
    moonG.scale.setScalar(spec.scale || 1);
    body.add(moonG);
    body = moonG;
    var moon = crescentShape(8, 6.4, 3.2);
    body.add(new THREE.Mesh(plateBody(moon, t), metal));
    var mid = [], k;
    for (k = 0; k < 21; k++) { var a = 1.3 + (Math.PI * 2 - 2.6) * k / 20; mid.push(new THREE.Vector2(Math.cos(a) * 7.15, Math.sin(a) * 7.15)); }
    var g = cutStone(roundOutline(1.2, 8), 1.2), inst = new THREE.InstancedMesh(g, stone, mid.length), mm = new THREE.Matrix4();
    mid.forEach(function (p, i) { mm.makeTranslation(p.x, p.y, t / 2 + 0.02); inst.setMatrixAt(i, mm); });
    inst.instanceMatrix.needsUpdate = true;
    body.add(inst);
    var little = new THREE.Group();
    openHeart(little, metal, stone, 6, 5.5, 1.3, t, 0.42);
    little.position.set(2.3, -2.6, 0.25);
    little.rotation.z = 0.32;
    body.add(little);
    body = outer;
    top = bailTab(body, metal, 8.6 * (spec.scale || 1), 1);
  }
  if (holes.length) sideHang(group, state, metal, holes);
  else if (d !== "endear") centreHang(group, state, metal, top, top + 1.0, false);
  var face = new THREE.MeshPhysicalMaterial({ metalness: 1 });
  group.userData = { metal: metal, face: face, spec: spec, key: structureKey(state), surface: "", quality: 0, frame: { w: spec.w + 14, h: spec.h + 18, cy: 3.6 }, cutout: true };
  dressPiece(group, state);
  return group;
}

/* Clip the face to the flat by scaling the outline in, holes left in place. */
function flatFace(shape, w, h) {
  var k = [(w - BEVEL * 2) / w, (h - BEVEL * 2) / h];
  var pts = shape.getPoints(40).map(function (p) { return new THREE.Vector2(p.x * k[0], p.y * k[1]); });
  var s = new THREE.Shape(pts);
  shape.holes.forEach(function (hole) {
    var c = hole.curves[0];
    addHole(s, c.aX, c.aY, c.xRadius + BEVEL);
  });
  return plateFace(s, w, h);
}

function dressPiece(piece, state) {
  var d = piece.userData, key = surfaceKey(state);
  if (d.surface === key) return;
  d.surface = key;
  d.metal.color.setHex(metalOf(state.metal).color);
  if (d.cutout) return;
  var maps = faceTextures(d.spec, state, d.quality);
  [d.face.map, d.face.normalMap, d.face.roughnessMap].forEach(function (m) { if (m) m.dispose(); });
  var first = !d.face.map;
  d.face.map = maps[0]; d.face.normalMap = maps[1]; d.face.roughnessMap = maps[2]; d.face.metalnessMap = maps[2];
  if (first) d.face.needsUpdate = true;
}

function frameOf(spec) {
  if (spec.keychain) return { w: 36, h: spec.h + 48, cy: 18 };
  if (spec.kind === "bar") return { w: spec.w + 14, h: 34, cy: 7 };
  if (spec.kind === "vbar") return { w: 34, h: spec.h + 19, cy: 5.5 };
  return { w: spec.w + 13, h: spec.h + 15, cy: 4.2 };
}

function disposePiece(piece) {
  var d = piece.userData;
  piece.traverse(function (o) {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    if (o.material && o.material !== d.metal && o.material !== d.face) o.material.dispose();
  });
  [d.face.map, d.face.normalMap, d.face.roughnessMap].forEach(function (m) { if (m) m.dispose(); });
  d.metal.dispose(); d.face.dispose();
}

/* ---------- light ---------- */

/* A jeweller's light tent: pale walls, long soft boxes, and dark cards that
   give polished metal its contrast. */
function studio(renderer) {
  var scene = new THREE.Scene();
  var wall = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: "varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "varying vec3 p; void main(){ float up = p.y*0.5+0.5; vec3 c = mix(vec3(0.34,0.30,0.27), vec3(1.0,0.98,0.95), smoothstep(0.15,0.9,up)); c *= 0.75 + 0.25*sin(p.x*3.4+0.8); float f = smoothstep(0.55,1.0,p.z); c += f*vec3(1.0,0.97,0.93)*(0.78 + 0.85*p.y + 0.42*sin(p.x*5.0+1.9)); gl_FragColor = vec4(c,1.0); }"
  }));
  scene.add(wall);
  function card(x, y, z, w, h, power, tint) {
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint || 0xffffff).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); scene.add(m);
  }
  card(-18, 24, 26, 26, 14, 5.5);
  card(30, 10, 16, 7, 34, 6);
  card(-34, 2, 6, 6, 34, 4, 0xfff0dc);
  card(4, 36, -6, 34, 12, 3.5);
  card(0, 4, -36, 26, 20, 1.6);
  card(27, -2, 30, 5, 26, 0.05);
  card(-29, -8, 27, 6, 20, 0.08);
  card(20, -26, 12, 26, 10, 0.06);
  var pm = new THREE.PMREMGenerator(renderer), tex = pm.fromScene(scene, 0.012, 0.1, 100).texture;
  scene.traverse(function (o) { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } });
  pm.dispose();
  return tex;
}

/* Only the font in use is loaded before drawing. */
function ensureFont(fontKey) {
  if (!document.fonts) return Promise.resolve();
  return Promise.all([document.fonts.load('64px "Jeweliful ' + fontNumber(fontKey) + '"', "Claire").catch(function () {}), ensureHebrew()]);
}

/* ---------- the stage ---------- */

/* options.state: first look. options.mode: "show" turns all the way round,
   "pose" faces the shopper and sways. Returns null when 3D is unavailable. */
export function createStage(box, options) {
  var canvas = box.querySelector("canvas"), renderer;
  if (!canvas) return null;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!options.still }); }
  catch (err) { return null; }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.setClearColor(0x000000, 0);

  var scene = new THREE.Scene();
  scene.environment = studio(renderer);
  var spark = new THREE.DirectionalLight(0xffffff, 1.1);
  spark.position.set(-20, 40, 60);
  scene.add(spark);
  var camera = new THREE.PerspectiveCamera(24, 1, 1, 900);
  var holder = new THREE.Group();
  scene.add(holder);

  var state = Object.assign({}, options.state), mode = options.mode || "pose", zoom = 1, zoomNow = 1;
  var piece = buildPiece(state, options.quality), pending = null, spare = null;
  holder.add(piece);
  var frame = Object.assign({}, piece.userData.frame);

  var TURN = Math.PI * 2, yaw = options.yaw === undefined ? (mode === "show" ? -0.5 : 0.25) : options.yaw;
  var drag = { on: false, yaw: 0, pitch: 0, x: 0, y: 0, at: -9 };
  var spin = null, onLap = null, time = 0, visible = true, running = false, last = 0, dead = false;
  var raf = null, width = 0, height = 0, pixelRatio = 0, slowFrames = 0, fastFrames = 0;
  var maker = box.closest && box.closest('[data-maker]');
  var maxDpr = options.still ? 1 : Math.min(window.devicePixelRatio || 1, 2), renderDpr = maxDpr;
  function covered() { return !!(maker && maker.classList.contains('winter-sale-active') && !maker.classList.contains('is-building')); }
  function canAnimate() { return visible && !document.hidden && !dead && !options.still && !covered(); }
  function schedule() { if (running && raf === null) raf = requestAnimationFrame(step); }

  function resize() {
    var w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    if (w === width && h === height && pixelRatio === renderDpr) return;
    if (pixelRatio !== renderDpr) { renderer.setPixelRatio(renderDpr); pixelRatio = renderDpr; }
    renderer.setSize(w, h, false);
    width = w; height = h;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // A running frame will paint the resized stage. Never draw behind the cover.
    if (!running && !covered()) draw();
  }
  function draw() {
    var half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    var dist = Math.max(frame.h / 2 / half, frame.w / 2 / (half * camera.aspect)) * zoomNow;
    var cy = frame.cy + (zoomNow - 1) * 16;
    camera.position.set(0, cy + dist * 0.035, dist);
    camera.lookAt(0, cy, 0);
    renderer.render(scene, camera);
  }
  function mount(next) {
    if (next === piece) return;
    holder.remove(piece);
    disposePiece(piece);
    piece = next;
    holder.add(piece);
  }
  function pieceFor(s) {
    if (spare && spare.userData.key === structureKey(s)) { var p = spare; spare = null; dressPiece(p, s); return p; }
    return buildPiece(s, options.quality);
  }
  function apply(s) {
    if (structureKey(s) === piece.userData.key) dressPiece(piece, s);
    else mount(pieceFor(s));
  }
  function ease(k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }

  function step(now) {
    raf = null;
    if (dead || !running || !canAnimate()) { wake(); return; }
    var elapsed = now - last;
    var dt = Math.min(0.1, elapsed / 1000 || 0.016);
    last = now; time += dt;
    // Keep full geometry and textures. Adapt only the drawing-buffer density
    // after sustained slow frames, and recover the original DPR when fast.
    // Ignore one-off model rebuilds/resumes instead of chasing every spike.
    if (elapsed > 24 && elapsed < 250) { slowFrames++; fastFrames = 0; }
    else if (elapsed <= 19 && elapsed > 0) { fastFrames++; slowFrames = Math.max(0, slowFrames - 1); }
    else { slowFrames = Math.max(0, slowFrames - 1); fastFrames = 0; }
    if (slowFrames >= 40 && renderDpr > 1) {
      renderDpr = Math.max(1, renderDpr - 0.25); slowFrames = fastFrames = 0; resize();
    } else if (fastFrames >= 180 && renderDpr < maxDpr) {
      renderDpr = Math.min(maxDpr, renderDpr + 0.25); slowFrames = fastFrames = 0; resize();
    }
    var turn = 0;
    if (spin) {
      spin.t += dt / spin.secs;
      turn = ease(Math.min(1, spin.t)) * TURN;
      /* the change happens while the piece is edge-on, so it turns into the next one */
      if (turn + yaw + drag.yaw >= Math.PI * 1.5 || spin.t >= 1) spin.changed = true;
      if (spin.changed && pending) { var s = pending; pending = null; apply(s); }
      if (spin.t >= 1) { spin = null; turn = 0; }
    } else if (pending) { var q = pending; pending = null; apply(q); }

    if (mode === "show") {
      if (!drag.on && !reduceMotion) {
        /* linger while the name faces the shopper, hurry round the back */
        var before = yaw;
        yaw += dt * (0.62 + 0.62 * (1 - Math.cos(yaw)));
        var side = Math.PI * 1.5;
        if (before < side && yaw >= side && onLap) onLap();
        if (yaw > TURN) yaw -= TURN;
      }
    } else {
      var home = Math.sin(time * 0.55) * 0.36 * (reduceMotion ? 0 : 1);
      var gap = Math.atan2(Math.sin(home - yaw), Math.cos(home - yaw));
      yaw += gap * (1 - Math.pow(0.04, dt));
    }
    if (!drag.on && time - drag.at > 1.2) {
      drag.yaw *= Math.pow(0.12, dt); drag.pitch *= Math.pow(0.12, dt);
    }
    holder.rotation.set(drag.pitch + (reduceMotion ? 0 : Math.sin(time * 0.8) * 0.02), yaw + drag.yaw + turn, reduceMotion ? 0 : Math.sin(time * 0.62) * 0.012);
    holder.position.y = reduceMotion ? 0 : Math.sin(time * 0.95) * 0.55;
    var k = 1 - Math.pow(0.015, dt), f = piece.userData.frame;
    frame.w += (f.w - frame.w) * k; frame.h += (f.h - frame.h) * k; frame.cy += (f.cy - frame.cy) * k;
    zoomNow += (zoom - zoomNow) * k;
    draw();
    schedule();
  }
  function wake() {
    var want = canAnimate();
    if (want && !running) { running = true; last = performance.now(); slowFrames = fastFrames = 0; resize(); schedule(); }
    if (!want) {
      running = false;
      if (raf !== null) { cancelAnimationFrame(raf); raf = null; }
    }
  }

  if (window.ResizeObserver) new ResizeObserver(resize).observe(box);
  else window.addEventListener("resize", resize);
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; wake(); }).observe(box);
  document.addEventListener("visibilitychange", wake);
  if (maker && window.MutationObserver) new MutationObserver(wake).observe(maker, { attributes: true, attributeFilter: ["class"] });

  /* Sideways drags turn the piece; up and down still scrolls the page. */
  var moved = 0;
  canvas.style.touchAction = "pan-y";
  canvas.addEventListener("pointerdown", function (e) { drag.on = true; drag.x = e.clientX; drag.y = e.clientY; moved = 0; try { canvas.setPointerCapture(e.pointerId); } catch (err) {} });
  canvas.addEventListener("pointermove", function (e) {
    if (!drag.on) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    moved += Math.abs(dx) + Math.abs(dy);
    drag.yaw += dx * 0.011;
    if (e.pointerType === "mouse") drag.pitch = Math.max(-0.7, Math.min(0.7, drag.pitch + dy * 0.006));
    drag.x = e.clientX; drag.y = e.clientY;
  });
  function release() {
    if (!drag.on) return;
    drag.on = false; drag.at = time;
    drag.yaw = Math.atan2(Math.sin(drag.yaw), Math.cos(drag.yaw));
  }
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);

  resize();
  holder.rotation.y = yaw;
  if (!covered() && options.still) draw();
  wake();
  box.setAttribute("data-viewer-ready", "true");

  var ticket = 0;
  return {
    /* flourish: turn the piece once and change it on the way round */
    set: function (next, flourish) {
      var want = Object.assign({}, state, next);
      if (structureKey(state) === structureKey(want) && surfaceKey(state) === surfaceKey(want)) return Promise.resolve();
      var mine = ++ticket;
      state = want;
      return ensureFont(want.font).then(function () {
        if (mine !== ticket || dead) return;
        pending = want;
        if (flourish && !reduceMotion) { if (!spin) spin = { t: 0, secs: 1.25, changed: false }; }
        else spin = null;
        if (options.still) { pending = null; apply(want); Object.assign(frame, piece.userData.frame); draw(); }
      });
    },
    /* build the next look early so the change itself is instant */
    prepare: function (next) {
      if (covered()) return;
      var s = Object.assign({}, state, next);
      ensureFont(s.font).then(function () {
        if (dead || covered() || mode !== "show") return;
        if (spare) disposePiece(spare);
        spare = buildPiece(s, options.quality);
        try { scene.add(spare); renderer.compile(scene, camera); scene.remove(spare); } catch (err) {}
      });
    },
    mode: function (m) { mode = m; if (m === "pose") onLap = null; },
    zoom: function (z) { zoom = z; },
    onLap: function (fn) { onLap = fn; },
    wasDragged: function () { return moved > 6; },
    pose: function (y, p) { holder.rotation.set(p || 0, y, 0); draw(); },
    reducedMotion: reduceMotion
  };
}

/* ---------- product page viewer ---------- */

function readState(viewer) {
  var typed = (viewer.getAttribute("data-typed-name") || "").trim();
  return {
    style: viewer.getAttribute("data-style") || "horizontal-bar",
    metal: viewer.getAttribute("data-metal") || "gold-plated",
    chainStyle: viewer.getAttribute("data-chain") || "cable",
    chainLength: viewer.getAttribute("data-length") || "18",
    font: viewer.getAttribute("data-font") || "font-1",
    birthMonth: viewer.getAttribute("data-month") || "7",
    name: typed || viewer.getAttribute("data-demo-name") || "Claire"
  };
}

function caption(viewer, state) {
  var box = viewer.querySelector("[data-viewer-caption]");
  if (!box) {
    box = document.createElement("p");
    box.className = "viewer-caption";
    box.setAttribute("data-viewer-caption", "");
    viewer.appendChild(box);
  }
  var spec = specOf(state.style), parts = [METAL_LABEL[state.metal] || METAL_LABEL["gold-plated"]];
  if (!spec.keychain) parts.push((CHAIN_LABEL[state.chainStyle] || "Cable") + " chain, " + state.chainLength + " in");
  parts.push("Font " + fontNumber(state.font));
  box.textContent = "";
  var main = document.createElement("span");
  main.textContent = parts.join(" · ");
  box.appendChild(main);
  if (!spec.keychain && LENGTH_FALL[String(state.chainLength)]) {
    var small = document.createElement("small");
    small.textContent = LENGTH_FALL[String(state.chainLength)];
    box.appendChild(small);
  }
}

export function coverFor(style) { return "assets/covers/" + (STYLES[style] ? style : "horizontal-bar") + ".webp"; }

export function showFallback(box, style) {
  box.classList.add("viewer-failed");
  var img = box.querySelector(".viewer-fallback");
  if (!img) {
    img = document.createElement("img");
    img.className = "viewer-fallback";
    box.appendChild(img);
  }
  img.alt = "Picture of the chosen style";
  /* Without 3D, show the real product photo; fall back to the flat cover. */
  var cover = coverFor(style), photo = /^[a-z0-9-]+$/.test(style || "") && !/^mynsu-/.test(style) ? "assets/styled/" + style + ".jpg" : cover;
  img.onerror = function () { img.onerror = null; img.src = cover; };
  img.src = photo;
}

function startViewer(viewer) {
  var state = readState(viewer);
  var stage = createStage(viewer, { state: state, mode: "pose" });
  if (!stage) {
    showFallback(viewer, state.style);
    var hint = viewer.querySelector(".viewer-hint");
    if (hint) hint.textContent = "This browser cannot show the 3D preview, so this is a picture of the style.";
    return;
  }
  caption(viewer, state);
  viewer.addEventListener("necklace:update", function () {
    var next = readState(viewer);
    var typing = next.name !== state.name;
    var same = structureKey(next) + surfaceKey(next) === structureKey(state) + surfaceKey(state);
    state = next;
    caption(viewer, state);
    if (!same) stage.set(state, !typing);
  });
}

function boot() {
  var viewers = Array.prototype.slice.call(document.querySelectorAll("[data-necklace-viewer]"));
  viewers.forEach(function (v) { ensureFont(v.getAttribute("data-font")).then(function () { startViewer(v); }); });
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();

export { STYLES, FONT_NUMBERS, LENGTH_FALL, METAL_LABEL, CHAIN_LABEL, ensureFont };

window.LirunelleNecklace = {
  fonts: FONT_NUMBERS,
  styles: Object.keys(STYLES),
  update: function (detail) {
    if (!detail) return;
    document.querySelectorAll("[data-necklace-viewer]").forEach(function (viewer) {
      if (detail.style) viewer.setAttribute("data-style", detail.style);
      if (detail.metal) viewer.setAttribute("data-metal", detail.metal);
      if (detail.chainStyle) viewer.setAttribute("data-chain", detail.chainStyle);
      if (detail.chainLength) viewer.setAttribute("data-length", detail.chainLength);
      if (detail.font) viewer.setAttribute("data-font", detail.font);
      if (detail.birthMonth) viewer.setAttribute("data-month", detail.birthMonth);
      if (typeof detail.name === "string") viewer.setAttribute("data-typed-name", detail.name);
      viewer.dispatchEvent(new Event("necklace:update"));
    });
  }
};
