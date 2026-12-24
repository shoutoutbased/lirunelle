/* Turnable 3D pieces for the customizer.
   Built in millimetres from the sizes Jeweliful gave for each style (bar 35 x 6,
   birthstone bar 38 x 6, vertical bar 35 x 6.5, disc 16, square 15 x 15,
   heart 17 x 15). Pendant and keychain sizes are estimates from the covers.
   This is a constructed model, not a Jeweliful 3D file. */
import * as THREE from "three";
import { OrbitControls } from "./vendor/OrbitControls.js";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";

var METALS = {
  "gold-plated": { color: 0xe9c57f, roughness: 0.14, cut: 0x8a6a34 },
  "rose-gold-plated": { color: 0xe2a48f, roughness: 0.16, cut: 0x8c5444 },
  "silver-plated": { color: 0xf1f3f5, roughness: 0.1, cut: 0x7b8086 },
  "sterling-silver": { color: 0xd9dcdf, roughness: 0.2, cut: 0x6f7378 }
};

var FONT_NUMBERS = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,55,56,57,58,59,60];

/* How far from vertical each side of the chain leaves the piece. A longer
   chain hangs lower, so its two sides meet the piece at a narrower angle. */
var STRAND_ANGLE = { "14": 34, "16": 29, "18": 24, "20": 20, "22": 17, "24": 14 };

/* Common necklace length guide, shown under the piece. */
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

/* Birthstone crystal colours follow the usual month colours, not a
   Jeweliful stone chart. */
var MONTH_STONE = {
  "1": 0x8b1e3f, "2": 0x7b4bb7, "3": 0x7ec8e3, "4": 0xf2f2f2, "5": 0x1f9e5b, "6": 0xe6d6f0,
  "7": 0xc0182f, "8": 0x8fbf3a, "9": 0x1f4fbf, "10": 0xe58fb0, "11": 0xf0a920, "12": 0x2fa8d8
};

var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

function metalOf(key) { return METALS[key] || METALS["gold-plated"]; }

function makeMetal(metal) {
  return new THREE.MeshPhysicalMaterial({
    color: metal.color,
    metalness: 1,
    roughness: metal.roughness,
    clearcoat: 0.6,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.15
  });
}

function fontNumber(fontKey) {
  var n = parseInt(String(fontKey || "font-1").replace("font-", ""), 10);
  return FONT_NUMBERS.indexOf(n) >= 0 ? n : 1;
}

/* ---------- outlines ---------- */

function roundedRect(w, h, r) {
  var s = new THREE.Shape();
  var x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function circleShape(r) {
  var s = new THREE.Shape();
  s.absarc(0, 0, r, 0, Math.PI * 2, false);
  return s;
}

/* Heart about w wide and h tall, centred on its bounding box. */
function heartShape(w, h) {
  var sx = w / 22, sy = h / 19.6;
  function p(x, y) { return new THREE.Vector2(x * sx, (y - 2.2) * sy); }
  var s = new THREE.Shape();
  var a = p(0, -7.6);
  s.moveTo(a.x, a.y);
  function bez(c1, c2, e) { s.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, e.x, e.y); }
  bez(p(-3.5, -4.4), p(-11, 0.4), p(-11, 5.4));
  bez(p(-11, 9.6), p(-6.4, 12), p(-3.4, 12));
  bez(p(-1.6, 12), p(-0.4, 10.9), p(0, 9.6));
  bez(p(0.4, 10.9), p(1.6, 12), p(3.4, 12));
  bez(p(6.4, 12), p(11, 9.6), p(11, 5.4));
  bez(p(11, 0.4), p(3.5, -4.4), p(0, -7.6));
  return s;
}

function addHole(shape, x, y, r) {
  var hole = new THREE.Path();
  hole.absarc(x, y, r, 0, Math.PI * 2, true);
  shape.holes.push(hole);
}

function extrude(shape, depth) {
  var bevel = Math.min(0.22, depth * 0.2);
  var geo = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 48
  });
  geo.translate(0, 0, -(depth - bevel * 2) / 2);
  geo.computeVertexNormals();
  return geo;
}

/* ---------- engraving ---------- */

/* Paints the name as a mask: white letters on black. The same picture gives
   the cut its shape and its depth, so the letters read as cut into the metal
   and catch the light as the piece turns. */
function engravingMask(name, fontKey, areaW, areaH, vertical) {
  var pxPerMm = 64;
  var canvas = document.createElement("canvas");
  canvas.width = Math.min(2048, Math.round(areaW * pxPerMm));
  canvas.height = Math.min(2048, Math.round(areaH * pxPerMm));
  var ctx = canvas.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  var label = String(name || "").slice(0, 10);
  if (label) {
    var family = "\"Jeweliful " + fontNumber(fontKey) + "\", serif";
    var longSide = vertical ? canvas.height : canvas.width;
    var shortSide = vertical ? canvas.width : canvas.height;
    var size = shortSide * 0.8;
    ctx.font = "400 " + size + "px " + family;
    while (size > 10 && ctx.measureText(label).width > longSide * 0.9) {
      size -= 2;
      ctx.font = "400 " + size + "px " + family;
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    ctx.translate(canvas.width / 2, canvas.height / 2);
    if (vertical) ctx.rotate(-Math.PI / 2);
    ctx.fillText(label, 0, shortSide * 0.04);
  }
  var tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/* A customer's picture, already turned into a black and white engraving mask. */
var DESIGN = null;

function designMask(areaW, areaH) {
  var pxPerMm = 48;
  var canvas = document.createElement("canvas");
  canvas.width = Math.round(areaW * pxPerMm);
  canvas.height = Math.round(areaH * pxPerMm);
  var ctx = canvas.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  var scale = Math.min(canvas.width / DESIGN.width, canvas.height / DESIGN.height) * 0.92;
  var w = DESIGN.width * scale, h = DESIGN.height * scale;
  ctx.drawImage(DESIGN, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  var tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function addEngraving(group, state, metal, areaW, areaH, faceZ, cx, cy, vertical) {
  var mask = (DESIGN && state.picture) ? designMask(areaW, areaH) : engravingMask(state.name, state.font, areaW, areaH, vertical);
  var mat = new THREE.MeshPhysicalMaterial({
    color: metal.cut,
    metalness: 1,
    roughness: 0.42,
    alphaMap: mask,
    bumpMap: mask,
    bumpScale: -1.4,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2
  });
  var plate = new THREE.Mesh(new THREE.PlaneGeometry(areaW, areaH), mat);
  plate.position.set(cx || 0, cy || 0, faceZ + 0.004);
  group.add(plate);
  group.userData.textures.push(mask);
}

/* ---------- rings and chain ---------- */

function jumpRing(material, radius, wire) {
  return new THREE.Mesh(new THREE.TorusGeometry(radius, wire, 16, 40), material);
}

/* Link shapes: each lies in its own plane with its long side along Y. */
function linkSet(type) {
  if (type === "box") {
    var box = new THREE.TorusGeometry(0.62, 0.2, 6, 4);
    box.rotateZ(Math.PI / 4);
    box.scale(1, 1.08, 1.25);
    return [{ geo: box, len: 1.86, wire: 0.2 }];
  }
  if (type === "paperclip") {
    var clip = new THREE.TorusGeometry(0.62, 0.15, 10, 32);
    clip.scale(0.85, 2.7, 1);
    return [{ geo: clip, len: 3.75, wire: 0.15 }];
  }
  if (type === "figaro") {
    var shortGeo = new THREE.TorusGeometry(0.62, 0.19, 10, 28);
    shortGeo.scale(0.92, 1.25, 0.8);
    var longGeo = new THREE.TorusGeometry(0.62, 0.19, 10, 28);
    longGeo.scale(0.92, 2.35, 0.8);
    var s = { geo: shortGeo, len: 2.03, wire: 0.19 };
    var l = { geo: longGeo, len: 3.81, wire: 0.19 };
    return [s, s, s, l];
  }
  var cable = new THREE.TorusGeometry(0.6, 0.17, 10, 28);
  cable.scale(0.82, 1.42, 0.82);
  return [{ geo: cable, len: 2.19, wire: 0.17 }];
}

var UP = new THREE.Vector3(0, 1, 0);

/* Lays interlocking links along a curve. Every other link turns a quarter
   turn about the chain, the way real links sit. */
function layChain(group, curve, pattern, material) {
  var total = curve.getLength();
  var d = 0, i = 0;
  var q = new THREE.Quaternion(), twist = new THREE.Quaternion();
  while (d < total && i < 400) {
    var link = pattern[i % pattern.length];
    var mid = Math.min(total, d + link.len / 2);
    var u = curve.getUtoTmapping(mid / total);
    var pos = curve.getPoint(u);
    var tan = curve.getTangent(u).normalize();
    var mesh = new THREE.Mesh(link.geo, material);
    mesh.position.copy(pos);
    q.setFromUnitVectors(UP, tan);
    if (i % 2) {
      twist.setFromAxisAngle(tan, Math.PI / 2);
      q.premultiply(twist);
    }
    mesh.quaternion.copy(q);
    group.add(mesh);
    d += link.len - link.wire * 2.6;
    i++;
  }
}

/* One side of the chain, from where it meets the piece up out of view. */
function strand(group, state, material, pattern, start, side, leave) {
  var angle = (STRAND_ANGLE[String(state.chainLength)] || 24) * Math.PI / 180;
  var dir = new THREE.Vector3(side * Math.sin(angle), Math.cos(angle), 0);
  var out = (leave || new THREE.Vector3(side * 0.35, 1, 0)).clone().normalize();
  var c1 = start.clone().add(out.multiplyScalar(5));
  var c2 = c1.clone().add(dir.clone().multiplyScalar(22));
  var end = start.clone().add(dir.clone().multiplyScalar(85));
  c2.z = -1.5;
  end.z = -6;
  layChain(group, new THREE.CubicBezierCurve3(start.clone(), c1, c2, end), pattern, material);
}

/* Split key ring on a short link, for keychains. */
function keyRing(group, material, top) {
  var link = jumpRing(material, 1.6, 0.32);
  link.position.set(top.x, top.y + 1.2, 0);
  group.add(link);
  var big = new THREE.TorusGeometry(12.5, 0.75, 16, 96);
  [0, 1.45].forEach(function (dx) {
    var ring = new THREE.Mesh(big, material);
    ring.rotation.y = 1.05;
    ring.position.set(top.x + dx * 0.5, top.y + 14.6, dx * 0.87);
    group.add(ring);
  });
}

/* A centred bail: one jump ring through the hole, both sides of the chain
   (or the key ring) through it. */
function centreHang(group, state, material, holeY, keychain) {
  var r = 1.35;
  var ring = jumpRing(material, r, 0.3);
  ring.rotation.y = Math.PI / 2 - 0.55;
  ring.position.set(0, holeY + r - 0.15, 0);
  group.add(ring);
  var top = new THREE.Vector3(0, holeY + r * 2 - 0.35, 0);
  if (keychain) { keyRing(group, material, top); return; }
  var pattern = linkSet(state.chainStyle);
  strand(group, state, material, pattern, top.clone().setX(-0.35), -1);
  strand(group, state, material, pattern, top.clone().setX(0.35), 1);
}

/* Two end rings, each holding one side of the chain. */
function sideHang(group, state, material, holes) {
  var pattern = linkSet(state.chainStyle);
  holes.forEach(function (h) {
    var r = 1.25;
    var ring = jumpRing(material, r, 0.28);
    ring.rotation.y = Math.PI / 2 - h.side * 0.5;
    ring.rotation.x = h.side * -0.35;
    ring.position.set(h.x + h.side * 0.35, h.y + r - 0.2, 0);
    group.add(ring);
    var top = new THREE.Vector3(h.x + h.side * 0.75, h.y + r * 2 - 0.3, 0);
    strand(group, state, material, pattern, top, h.side, new THREE.Vector3(h.side * 1.4, 1, 0));
  });
}

/* ---------- nameplates ---------- */

var HEBREW = /[\u0590-\u05FF]/;

/* Draws the name as a cutout mask and finds where the metal actually is,
   so the rings and the framing sit on the real letters. */
function plateMask(name, fontKey, hebrew, heightMm) {
  var pxPerMm = 48;
  var canvas = document.createElement("canvas");
  canvas.width = Math.round(46 * pxPerMm);
  canvas.height = Math.round(heightMm * pxPerMm);
  var ctx = canvas.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  var label = String(name || "").slice(0, 10);
  var family = hebrew ? "\"Noto Sans Hebrew\", \"Arial Hebrew\", \"David\", \"Arial\", sans-serif" : "\"Jeweliful " + fontNumber(fontKey) + "\", serif";
  var weight = hebrew ? "700" : "400";
  var size = canvas.height * (hebrew ? 0.66 : 0.78);
  ctx.font = weight + " " + size + "px " + family;
  while (size > 10 && ctx.measureText(label).width > 38 * pxPerMm) {
    size -= 2;
    ctx.font = weight + " " + size + "px " + family;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.direction = hebrew ? "rtl" : "ltr";
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#fff";
  ctx.lineJoin = "round";
  ctx.lineWidth = pxPerMm * (hebrew ? 0.25 : 0.32);
  var cx = canvas.width / 2, cy = canvas.height * (hebrew ? 0.44 : 0.5);
  ctx.fillText(label, cx, cy);
  ctx.strokeText(label, cx, cy);
  if (hebrew) {
    /* Hebrew letters do not join, so a thin bar under them holds the piece together. */
    var w = ctx.measureText(label).width;
    var barH = pxPerMm * 0.9;
    ctx.fillRect(cx - w / 2 - pxPerMm * 0.3, cy + size * 0.36, w + pxPerMm * 0.6, barH);
  }
  /* find the metal's extent */
  var data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  var minX = canvas.width, maxX = -1, minY = canvas.height, maxY = -1;
  for (var y = 0; y < canvas.height; y += 2) {
    for (var x = 0; x < canvas.width; x += 2) {
      if (data[(y * canvas.width + x) * 4 + 1] > 127) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) { minX = cx - 10; maxX = cx + 10; minY = cy - 10; maxY = cy + 10; }
  var tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  var toMmX = function (px) { return (px - canvas.width / 2) / pxPerMm; };
  var toMmY = function (py) { return (canvas.height / 2 - py) / pxPerMm; };
  return {
    texture: tex,
    widthMm: canvas.width / pxPerMm,
    heightMm: canvas.height / pxPerMm,
    left: toMmX(minX), right: toMmX(maxX), top: toMmY(minY), bottom: toMmY(maxY),
    data: data, canvasW: canvas.width, canvasH: canvas.height, pxPerMm: pxPerMm
  };
}

/* First metal pixel along a row, from one side, so an end ring lands on a letter. */
function edgeAt(mask, yMm, fromLeft) {
  var py = Math.round(mask.canvasH / 2 - yMm * mask.pxPerMm);
  py = Math.max(0, Math.min(mask.canvasH - 1, py));
  for (var i = 0; i < mask.canvasW; i++) {
    var x = fromLeft ? i : mask.canvasW - 1 - i;
    if (mask.data[(py * mask.canvasW + x) * 4 + 1] > 127) return (x - mask.canvasW / 2) / mask.pxPerMm;
  }
  return null;
}

/* The cutout is drawn as thin stacked layers, which reads as solid metal
   with a cut edge as the piece turns. */
function addPlate(group, mask, material, metal, t) {
  var layers = 9;
  var edge = new THREE.MeshPhysicalMaterial({ color: metal.color, metalness: 1, roughness: metal.roughness + 0.12, alphaMap: mask.texture, alphaTest: 0.5, side: THREE.DoubleSide });
  var face = material.clone();
  face.alphaMap = mask.texture;
  face.alphaTest = 0.5;
  face.side = THREE.DoubleSide;
  var geo = new THREE.PlaneGeometry(mask.widthMm, mask.heightMm);
  for (var i = 0; i < layers; i++) {
    var z = -t / 2 + (t * i) / (layers - 1);
    var m = new THREE.Mesh(geo, (i === 0 || i === layers - 1) ? face : edge);
    m.position.z = z;
    group.add(m);
  }
  group.userData.textures.push(mask.texture);
}

/* ---------- pieces ---------- */

var STYLES = {
  "horizontal-bar": { kind: "bar", w: 35, h: 6, t: 1.2 },
  "birthstone-bar": { kind: "bar", w: 38, h: 6, t: 1.2, stone: true },
  "vertical-bar": { kind: "vbar", w: 6.5, h: 35, t: 1.3 },
  "vertical-bar-pendant": { kind: "vbar", w: 6.5, h: 35, t: 1.3 },
  "vertical-bar-keychain": { kind: "vbar", w: 6.5, h: 35, t: 1.3, keychain: true },
  "disc": { kind: "disc", d: 16, t: 1.2 },
  "coin-pendant": { kind: "disc", d: 20, t: 1.4 },
  "coin-keychain": { kind: "disc", d: 20, t: 1.4, keychain: true },
  "square": { kind: "square", w: 15, h: 15, t: 1.2 },
  "rectangle-pendant": { kind: "square", w: 26, h: 16, t: 1.4 },
  "rectangle-keychain": { kind: "square", w: 26, h: 16, t: 1.4, keychain: true },
  "heart": { kind: "heart", w: 17, h: 15, t: 1.3, sideRings: true },
  "heart-pendant": { kind: "heart", w: 20, h: 17.5, t: 1.4 },
  "heart-keychain": { kind: "heart", w: 20, h: 17.5, t: 1.4, keychain: true },
  "hebrew-name": { kind: "plate", h: 14, t: 1.1, hebrew: true, centreLoop: true },
  "name-necklace": { kind: "plate", h: 13, t: 1.1 },
  "name-birthstone": { kind: "plate", h: 13, t: 1.1, stone: true }
};

function buildPiece(state) {
  var spec = STYLES[state.style] || STYLES["horizontal-bar"];
  var metal = metalOf(state.metal);
  var material = makeMetal(metal);
  var group = new THREE.Group();
  group.userData.textures = [];
  group.userData.material = material;
  var t = spec.t, face = t / 2, shape, frame;

  if (spec.kind === "plate") {
    var mask = plateMask(state.name, state.font, !!spec.hebrew, spec.h);
    addPlate(group, mask, material, metal, t);
    if (spec.centreLoop) {
      centreHang(group, state, material, mask.top + 0.4, false);
    } else {
      var ry = (mask.top + mask.bottom) / 2 + (mask.top - mask.bottom) * 0.12;
      var lx = edgeAt(mask, ry, true), rx = edgeAt(mask, ry, false);
      if (lx === null) lx = mask.left;
      if (rx === null) rx = mask.right;
      sideHang(group, state, material, [{ x: lx - 0.3, y: ry - 1.2, side: -1 }, { x: rx + 0.3, y: ry - 1.2, side: 1 }]);
      if (spec.stone) {
        var gemP = new THREE.Mesh(
          new THREE.OctahedronGeometry(1.35, 1),
          new THREE.MeshPhysicalMaterial({ color: MONTH_STONE[state.birthMonth] || MONTH_STONE["7"], roughness: 0.02, metalness: 0, transmission: 0.55, ior: 1.7, thickness: 1.2, flatShading: true })
        );
        gemP.scale.set(1, 1, 0.5);
        gemP.position.set(rx + 1.6, mask.bottom + 1.2, 0.3);
        group.add(gemP);
        var bez = jumpRing(material, 1.45, 0.34);
        bez.position.set(rx + 1.6, mask.bottom + 1.2, 0.1);
        group.add(bez);
      }
    }
    var pw = Math.max(20, mask.right - mask.left);
    frame = { w: pw + 22, h: (mask.top - mask.bottom) + 16, cy: (mask.top + mask.bottom) / 2 + 3 };
  } else if (spec.kind === "bar") {
    shape = roundedRect(spec.w, spec.h, 0.9);
    var hx = spec.w / 2 - 1.5, hy = 0.9;
    addHole(shape, -hx, hy, 0.55);
    addHole(shape, hx, hy, 0.55);
    group.add(new THREE.Mesh(extrude(shape, t), material));
    var left = -hx + 1.8, right = hx - 1.8;
    if (spec.stone) {
      var sx = -spec.w / 2 + 5.2;
      var bezel = jumpRing(material, 1.55, 0.38);
      bezel.position.set(sx, -0.4, face + 0.05);
      group.add(bezel);
      var gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.45, 1),
        new THREE.MeshPhysicalMaterial({ color: MONTH_STONE[state.birthMonth] || MONTH_STONE["7"], roughness: 0.02, metalness: 0, transmission: 0.55, ior: 1.7, thickness: 1.2, flatShading: true, envMapIntensity: 1.6 })
      );
      gem.scale.set(1, 1, 0.5);
      gem.position.set(sx, -0.4, face + 0.25);
      group.add(gem);
      left = sx + 2.6;
    }
    addEngraving(group, state, metal, right - left, spec.h * 0.74, face, (left + right) / 2, -0.35, false);
    sideHang(group, state, material, [{ x: -hx, y: hy, side: -1 }, { x: hx, y: hy, side: 1 }]);
    frame = { w: spec.w + 20, h: spec.h + 12, cy: 4 };
  } else if (spec.kind === "vbar") {
    shape = roundedRect(spec.w, spec.h, 0.9);
    var vy = spec.h / 2 - 1.7;
    addHole(shape, 0, vy, 0.6);
    group.add(new THREE.Mesh(extrude(shape, t), material));
    addEngraving(group, state, metal, spec.w * 0.72, spec.h - 7.5, face, 0, -1.6, true);
    centreHang(group, state, material, vy, spec.keychain);
    frame = spec.keychain ? { w: 34, h: spec.h + 40, cy: 13 } : { w: 24, h: spec.h + 18, cy: 5 };
  } else if (spec.kind === "disc") {
    var r = spec.d / 2;
    shape = circleShape(r);
    addHole(shape, 0, r - 1.6, 0.6);
    group.add(new THREE.Mesh(extrude(shape, t), material));
    addEngraving(group, state, metal, spec.d * 0.74, spec.d * 0.38, face, 0, -0.6, false);
    centreHang(group, state, material, r - 1.6, spec.keychain);
    frame = spec.keychain ? { w: 34, h: spec.d + 40, cy: 13 } : { w: spec.d + 14, h: spec.d + 16, cy: 4 };
  } else if (spec.kind === "square") {
    shape = roundedRect(spec.w, spec.h, 1.4);
    var qy = spec.h / 2 - 1.6;
    addHole(shape, 0, qy, 0.6);
    group.add(new THREE.Mesh(extrude(shape, t), material));
    addEngraving(group, state, metal, spec.w * 0.8, Math.min(spec.h * 0.44, 7.5), face, 0, -0.8, false);
    centreHang(group, state, material, qy, spec.keychain);
    frame = spec.keychain ? { w: Math.max(34, spec.w + 8), h: spec.h + 40, cy: 13 } : { w: spec.w + 14, h: spec.h + 16, cy: 4 };
  } else {
    shape = heartShape(spec.w, spec.h);
    var top = spec.h / 2;
    if (spec.sideRings) {
      var ex = spec.w * 0.36, ey = top - spec.h * 0.2;
      addHole(shape, -ex, ey, 0.55);
      addHole(shape, ex, ey, 0.55);
      group.add(new THREE.Mesh(extrude(shape, t), material));
      addEngraving(group, state, metal, spec.w * 0.62, spec.h * 0.32, face, 0, -0.6, false);
      sideHang(group, state, material, [{ x: -ex, y: ey, side: -1 }, { x: ex, y: ey, side: 1 }]);
      frame = { w: spec.w + 18, h: spec.h + 14, cy: 4 };
    } else {
      var holeY = top - spec.h * 0.22;
      addHole(shape, 0, holeY, 0.6);
      group.add(new THREE.Mesh(extrude(shape, t), material));
      addEngraving(group, state, metal, spec.w * 0.62, spec.h * 0.32, face, 0, -1.2, false);
      centreHang(group, state, material, holeY, spec.keychain);
      frame = spec.keychain ? { w: 34, h: spec.h + 40, cy: 13 } : { w: spec.w + 14, h: spec.h + 16, cy: 4 };
    }
  }
  group.userData.frame = frame;
  return group;
}

function disposePiece(piece) {
  var geos = new Set();
  piece.userData.textures.forEach(function (tx) { tx.dispose(); });
  piece.traverse(function (obj) {
    if (obj.geometry) geos.add(obj.geometry);
    if (obj.material && obj.material !== piece.userData.material) obj.material.dispose();
  });
  geos.forEach(function (g) { g.dispose(); });
  piece.userData.material.dispose();
}

function readState(viewer) {
  var typed = (viewer.getAttribute("data-typed-name") || "").trim();
  var demo = viewer.getAttribute("data-demo-name") || "Claire";
  return {
    style: viewer.getAttribute("data-style") || "horizontal-bar",
    metal: viewer.getAttribute("data-metal") || "gold-plated",
    chainStyle: viewer.getAttribute("data-chain") || "cable",
    chainLength: viewer.getAttribute("data-length") || "18",
    font: viewer.getAttribute("data-font") || "font-1",
    birthMonth: viewer.getAttribute("data-month") || "7",
    picture: viewer.getAttribute("data-picture") === "1",
    name: typed || ((STYLES[viewer.getAttribute("data-style")] || {}).hebrew ? "\u05e9\u05dd" : demo)
  };
}

/* A short line under the piece naming what it shows. */
function caption(viewer, state) {
  var box = viewer.querySelector("[data-viewer-caption]");
  if (!box) {
    box = document.createElement("p");
    box.className = "viewer-caption";
    box.setAttribute("data-viewer-caption", "");
    viewer.appendChild(box);
  }
  var spec = STYLES[state.style] || STYLES["horizontal-bar"];
  var parts = [METAL_LABEL[state.metal] || METAL_LABEL["gold-plated"]];
  if (!spec.keychain) parts.push((CHAIN_LABEL[state.chainStyle] || "Cable") + " chain, " + state.chainLength + " in");
  if (!spec.hebrew) parts.push("Font " + fontNumber(state.font));
  box.textContent = "";
  var main = document.createElement("span");
  main.textContent = parts.join(" · ");
  box.appendChild(main);
  var fall = spec.keychain ? "" : (LENGTH_FALL[String(state.chainLength)] || "");
  if (fall) {
    var small = document.createElement("small");
    small.textContent = fall;
    box.appendChild(small);
  }
}

/* ---------- viewer ---------- */

/* Pictures shown when the browser cannot draw 3D. */
function coverFor(style) {
  if (style === "horizontal-bar") return "assets/horizontal-bar-gold.jpg";
  if (style === "birthstone-bar") return "assets/horizontal-bar-birthstone-gold.jpg";
  if (style === "rectangle-keychain") return "assets/covers/rectangle-pendant.png";
  if (style === "name-necklace" || style === "name-birthstone" || style === "hebrew-name") return "";
  return STYLES[style] ? "assets/covers/" + style + ".png" : "assets/horizontal-bar-gold.jpg";
}

function showFallback(viewer) {
  viewer.classList.add("viewer-failed");
  if (viewer.querySelector(".viewer-fallback")) return;
  var src = coverFor(viewer.getAttribute("data-style") || "horizontal-bar");
  if (src) {
    var img = document.createElement("img");
    img.className = "viewer-fallback";
    img.alt = "Picture of the chosen style";
    img.src = src;
    img.onerror = function () { img.remove(); };
    viewer.appendChild(img);
  }
  var hint = viewer.querySelector(".viewer-hint");
  if (hint) hint.textContent = "This browser cannot show the 3D preview, so this is a picture of the style.";
}

function startViewer(viewer) {
  var canvas = viewer.querySelector("canvas");
  if (!canvas) return;
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  } catch (err) {
    showFallback(viewer);
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  var scene = new THREE.Scene();
  var pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.03).texture;

  var camera = new THREE.PerspectiveCamera(28, 1, 0.5, 600);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xf1e9dc, 0.55));
  var key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(30, 40, 60);
  scene.add(key);
  var rim = new THREE.DirectionalLight(0xfff1dc, 0.8);
  rim.position.set(-40, 10, -30);
  scene.add(rim);

  var holder = new THREE.Group();
  scene.add(holder);
  var state = readState(viewer);
  var piece = buildPiece(state);
  holder.add(piece);
  caption(viewer, state);

  var controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.rotateSpeed = 0.7;
  controls.autoRotate = !reduceMotion;
  controls.autoRotateSpeed = 0.8;
  controls.minPolarAngle = Math.PI * 0.2;
  controls.maxPolarAngle = Math.PI * 0.8;
  /* Turning stops once the shopper drags the piece themselves. */
  controls.addEventListener("start", function () { controls.autoRotate = false; framing = 0; });

  var aim = { target: new THREE.Vector3(), dist: 80 };
  var framing = 0;
  function frameFor(p) {
    var f = p.userData.frame;
    var halfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    var halfH = halfV * (camera.aspect || 1);
    aim.dist = Math.max(f.h / 2 / halfV, f.w / 2 / halfH);
    aim.target.set(0, f.cy, 0);
    controls.minDistance = aim.dist * 0.5;
    controls.maxDistance = aim.dist * 1.8;
  }

  function resize() {
    var w = viewer.clientWidth || 320;
    var h = viewer.clientHeight || 320;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    frameFor(piece);
    framing = 1;
  }

  var swing = 0;
  function rebuild() {
    var before = state.style;
    state = readState(viewer);
    var next = buildPiece(state);
    holder.remove(piece);
    disposePiece(piece);
    piece = next;
    holder.add(piece);
    caption(viewer, state);
    frameFor(piece);
    if (state.style !== before) framing = 1;
    if (!reduceMotion) swing = 1;
  }

  viewer.addEventListener("necklace:update", rebuild);
  window.addEventListener("resize", resize);
  resize();
  controls.target.copy(aim.target);
  camera.position.set(0, aim.target.y + aim.dist * 0.1, aim.dist);
  controls.update();

  var clock = new THREE.Clock();
  var offset = new THREE.Vector3();
  function tick() {
    var dt = Math.min(0.05, clock.getDelta());
    if (framing > 0) {
      /* ease toward the framing for the current piece, then let go */
      var k = 1 - Math.pow(0.004, dt);
      controls.target.lerp(aim.target, k);
      offset.copy(camera.position).sub(controls.target);
      offset.setLength(THREE.MathUtils.lerp(offset.length(), aim.dist, k));
      camera.position.copy(controls.target).add(offset);
      framing = Math.max(0, framing - dt / 1.4);
    }
    /* a short settle after a change, like a piece swinging on its chain */
    if (swing > 0.002) {
      swing *= Math.pow(0.1, dt);
      holder.rotation.z = Math.sin(clock.elapsedTime * 7) * 0.045 * swing;
    } else if (holder.rotation.z) {
      holder.rotation.z = 0;
    }
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  tick();
  viewer.setAttribute("data-viewer-ready", "true");
}

/* Only the fonts in use are loaded before drawing, so the piece does not
   wait for all 53 fonts. */
function ensureFont(fontKey) {
  if (!document.fonts) return Promise.resolve();
  return document.fonts.load('64px "Jeweliful ' + fontNumber(fontKey) + '"').catch(function () {});
}

function boot() {
  var viewers = Array.prototype.slice.call(document.querySelectorAll("[data-necklace-viewer]"));
  if (!viewers.length) return;
  Promise.all(viewers.map(function (v) { return ensureFont(v.getAttribute("data-font")); }))
    .then(function () { viewers.forEach(startViewer); });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();

window.LirunelleNecklace = {
  fonts: FONT_NUMBERS,
  styles: Object.keys(STYLES),
  build: buildPiece,
  /* Takes a picture, turns it into an engraving mask and returns that mask
     as a canvas so the page can show it too. Pass null to clear it. */
  setDesign: function (img) {
    if (!img) { DESIGN = null; }
    else {
      var max = 900;
      var s = Math.min(1, max / Math.max(img.width, img.height));
      var c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * s));
      c.height = Math.max(1, Math.round(img.height * s));
      var ctx = c.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      var d = ctx.getImageData(0, 0, c.width, c.height);
      var px = d.data, sum = 0, n = px.length / 4, i;
      for (i = 0; i < px.length; i += 4) sum += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      var cut = Math.min(200, Math.max(60, (sum / n) * 0.82));
      for (i = 0; i < px.length; i += 4) {
        var lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        var v = lum < cut ? 255 : 0;
        px[i] = px[i + 1] = px[i + 2] = v;
        px[i + 3] = 255;
      }
      ctx.putImageData(d, 0, 0);
      DESIGN = c;
    }
    document.querySelectorAll("[data-necklace-viewer]").forEach(function (v) {
      v.setAttribute("data-picture", DESIGN ? "1" : "0");
      v.dispatchEvent(new Event("necklace:update"));
    });
    return DESIGN;
  },
  update: function (detail) {
    if (!detail) return;
    ensureFont(detail.font).then(function () {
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
    });
  }
};
