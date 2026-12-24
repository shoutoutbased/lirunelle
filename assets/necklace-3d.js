/* Turnable 3D pieces built from Jeweliful catalog photos and stated sizes.
   Not a Jeweliful 3D file. */
import * as THREE from "three";
import { OrbitControls } from "./vendor/OrbitControls.js";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";

var METALS = {
  "gold-plated": { color: 0xe6c98a, roughness: 0.16, metalness: 1, engrave: "#3a2c16", cut: "#fff6de" },
  "rose-gold-plated": { color: 0xd7a090, roughness: 0.18, metalness: 1, engrave: "#3d241e", cut: "#ffe8e0" },
  "silver-plated": { color: 0xf2f4f6, roughness: 0.12, metalness: 1, engrave: "#2a2e33", cut: "#ffffff" },
  "sterling-silver": { color: 0xd5d8dc, roughness: 0.22, metalness: 0.96, engrave: "#26292d", cut: "#f7f8f9" }
};

var FONT_NUMBERS = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,55,56,57,58,59,60];

var LENGTH_LINKS = { "14": 11, "16": 13, "18": 15, "20": 17, "22": 19, "24": 21 };

var MONTH_STONE = {
  "1": 0x8b1e3f, "2": 0x7b4bb7, "3": 0x7ec8e3, "4": 0xe8e4dc, "5": 0x2f9e6b, "6": 0xe8dcc8,
  "7": 0xc23b4a, "8": 0x7d9a4a, "9": 0x2f5fbf, "10": 0xd4789a, "11": 0xd4a017, "12": 0x3aa0c8
};

function metalOf(key) {
  return METALS[key] || METALS["gold-plated"];
}

function makeMaterial(metal) {
  return new THREE.MeshPhysicalMaterial({
    color: metal.color,
    metalness: metal.metalness,
    roughness: metal.roughness,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
    reflectivity: 1
  });
}

function fontNumber(fontKey) {
  var n = parseInt(String(fontKey || "font-1").replace("font-", ""), 10);
  return FONT_NUMBERS.indexOf(n) >= 0 ? n : 1;
}

function roundedRect(w, h, r) {
  var shape = new THREE.Shape();
  var x = -w / 2, y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function extrude(shape, depth) {
  var geo = new THREE.ExtrudeGeometry(shape, {
    depth: depth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 12
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function barShape(vertical) {
  var w = vertical ? 6 : 35;
  var h = vertical ? 35 : 6;
  var shape = roundedRect(w, h, 0.55);
  var holeR = 0.62;
  var inset = 2.3;
  [-1, 1].forEach(function (side) {
    var hole = new THREE.Path();
    if (vertical) hole.absarc(0, side * (h / 2 - inset), holeR, 0, Math.PI * 2, true);
    else hole.absarc(side * (w / 2 - inset), h / 2 - 1.55, holeR, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  });
  return shape;
}

function heartShape(scale) {
  var s = scale || 1;
  var shape = new THREE.Shape();
  shape.moveTo(0, -7.2 * s);
  shape.bezierCurveTo(0, -7.2 * s, -11 * s, -1.2 * s, -11 * s, 3.4 * s);
  shape.bezierCurveTo(-11 * s, 7.4 * s, -6.2 * s, 9.2 * s, 0, 4.6 * s);
  shape.bezierCurveTo(6.2 * s, 9.2 * s, 11 * s, 7.4 * s, 11 * s, 3.4 * s);
  shape.bezierCurveTo(11 * s, -1.2 * s, 0, -7.2 * s, 0, -7.2 * s);
  var hole = new THREE.Path();
  hole.absarc(0, 7.4 * s, 0.7, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return shape;
}

function paintEngraving(name, fontKey, metal, wide, vertical) {
  var canvas = document.createElement("canvas");
  canvas.width = wide ? 1400 : 900;
  canvas.height = wide ? 280 : 900;
  var ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  var label = String(name || "").slice(0, 10);
  if (label) {
    var family = "Jeweliful " + fontNumber(fontKey);
    var size = wide ? 150 : 120;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "400 " + size + "px \"" + family + "\"";
    var maxW = canvas.width * 0.86;
    while (size > 36 && ctx.measureText(label).width > maxW) {
      size -= 4;
      ctx.font = "400 " + size + "px \"" + family + "\"";
    }
    var cx = canvas.width / 2;
    var cy = canvas.height / 2;
    if (vertical) {
      ctx.translate(cx, cy);
      ctx.rotate(-Math.PI / 2);
      cx = 0;
      cy = 0;
    }
    ctx.fillStyle = metal.cut;
    ctx.fillText(label, cx + 1.2, cy + 2.2);
    ctx.fillStyle = metal.engrave;
    ctx.fillText(label, cx, cy);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = metal.engrave;
    ctx.strokeText(label, cx, cy);
  }
  var texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function addEngraving(root, state, metal, width, height, z, vertical) {
  var texture = paintEngraving(state.name, state.font, metal, !vertical, vertical);
  var face = new THREE.Mesh(
    new THREE.PlaneGeometry(vertical ? height : width, vertical ? width : height),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
  );
  face.position.z = z;
  root.add(face);
  root.userData.texture = texture;
}

function linkGeometry(style, longFigaro) {
  if (style === "box") {
    var box = new THREE.TorusGeometry(0.92, 0.2, 8, 4);
    box.rotateZ(Math.PI / 4);
    return box;
  }
  if (style === "paperclip") {
    var paper = new THREE.TorusGeometry(0.7, 0.15, 12, 24);
    paper.scale(0.62, 2.35, 0.62);
    return paper;
  }
  if (style === "figaro" && longFigaro) {
    var fig = new THREE.TorusGeometry(0.78, 0.16, 12, 22);
    fig.scale(0.7, 1.9, 0.7);
    return fig;
  }
  var cable = new THREE.TorusGeometry(0.78, 0.17, 12, 22);
  cable.scale(0.68, 1.42, 0.68);
  return cable;
}

function addChainSide(group, style, count, material, side, anchorX, anchorY) {
  var spacing = style === "paperclip" ? 2.15 : style === "box" ? 1.55 : 1.48;
  for (var i = 0; i < count; i++) {
    var figaroLong = style === "figaro" && i % 4 === 3;
    var link = new THREE.Mesh(linkGeometry(style, figaroLong), material);
    var rise = spacing * (i + 0.15);
    var sway = Math.sin(i * 0.35) * 0.15;
    link.position.set(anchorX + side * (rise * 0.46 + sway), anchorY + rise * 0.9, (i % 2) ? 0.12 : -0.12);
    link.rotation.z = side * -0.5;
    link.rotation.x = (i % 2) ? 0.15 : -0.08;
    if (i % 2) link.rotation.y = Math.PI / 2;
    group.add(link);
  }
}

function addRing(group, material, x, y) {
  var ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.32, 16, 32), material);
  ring.position.set(x, y, 0.15);
  group.add(ring);
}

function buildPiece(state) {
  var metal = metalOf(state.metal);
  var material = makeMaterial(metal);
  var root = new THREE.Group();
  var style = state.style || "horizontal-bar";
  var links = LENGTH_LINKS[String(state.chainLength)] || LENGTH_LINKS["18"];
  var keychain = style.indexOf("keychain") >= 0;

  if (style === "horizontal-bar" || style === "birthstone-bar" || style === "rectangle-pendant") {
    var barW = style === "rectangle-pendant" ? 28 : 35;
    var barH = style === "rectangle-pendant" ? 16 : 6;
    var shape = style === "rectangle-pendant" ? roundedRect(barW, barH, 1.2) : barShape(false);
    if (style === "rectangle-pendant") {
      var hole = new THREE.Path();
      hole.absarc(0, barH / 2 - 1.8, 0.7, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }
    root.add(new THREE.Mesh(extrude(shape, style === "rectangle-pendant" ? 1.6 : 1.15), material));
    addEngraving(root, state, metal, barW * 0.72, Math.min(barH * 0.72, 4.6), 0.72, false);
    if (style === "birthstone-bar") {
      var stone = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 18, 14),
        new THREE.MeshPhysicalMaterial({ color: MONTH_STONE[state.birthMonth] || 0xc23b6a, roughness: 0.08, metalness: 0.05, transmission: 0.35, thickness: 0.6 })
      );
      stone.position.set(-12.2, 0, 0.7);
      stone.scale.set(1, 1, 0.55);
      root.add(stone);
    }
    if (style === "rectangle-pendant") {
      addRing(root, material, 0, barH / 2 + 0.4);
      if (!keychain) {
        addChainSide(root, state.chainStyle || "cable", links, material, -1, -1.2, barH / 2 + 1.6);
        addChainSide(root, state.chainStyle || "cable", links, material, 1, 1.2, barH / 2 + 1.6);
      }
    } else {
      addRing(root, material, -15.2, 1.7);
      addRing(root, material, 15.2, 1.7);
      addChainSide(root, state.chainStyle || "cable", links, material, -1, -15.2, 4.1);
      addChainSide(root, state.chainStyle || "cable", links, material, 1, 15.2, 4.1);
    }
  } else if (style === "vertical-bar" || style === "vertical-bar-pendant" || style === "vertical-bar-keychain") {
    root.add(new THREE.Mesh(extrude(barShape(true), 1.15), material));
    addEngraving(root, state, metal, 26, 4.4, 0.72, true);
    addRing(root, material, 0, 18.2);
    if (!keychain) {
      addChainSide(root, state.chainStyle || "cable", Math.max(8, links - 4), material, -1, -1.1, 19.4);
      addChainSide(root, state.chainStyle || "cable", Math.max(8, links - 4), material, 1, 1.1, 19.4);
    } else {
      addRing(root, material, 0, 21.2);
    }
  } else if (style === "disc" || style === "coin-pendant" || style === "coin-keychain") {
    var disc = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 1.3, 48), material);
    disc.rotation.x = Math.PI / 2;
    root.add(disc);
    addEngraving(root, state, metal, 14, 8, 0.78, false);
    addRing(root, material, 0, 12.2);
    if (style !== "coin-keychain") {
      addChainSide(root, state.chainStyle || "cable", Math.max(8, links - 3), material, -1, -1.1, 13.4);
      addChainSide(root, state.chainStyle || "cable", Math.max(8, links - 3), material, 1, 1.1, 13.4);
    }
  } else if (style === "square") {
    root.add(new THREE.Mesh(extrude(roundedRect(16, 16, 1.1), 1.3), material));
    addEngraving(root, state, metal, 12, 7, 0.78, false);
    addRing(root, material, 0, 9.4);
    addChainSide(root, state.chainStyle || "cable", Math.max(8, links - 3), material, -1, -1.1, 10.6);
    addChainSide(root, state.chainStyle || "cable", Math.max(8, links - 3), material, 1, 1.1, 10.6);
  } else {
    var heartScale = style.indexOf("pendant") >= 0 || style.indexOf("keychain") >= 0 ? 0.92 : 1;
    root.add(new THREE.Mesh(extrude(heartShape(heartScale), 1.4), material));
    addEngraving(root, state, metal, 12, 7, 0.85, false);
    addRing(root, material, 0, 9.2 * heartScale);
    if (style.indexOf("keychain") < 0) {
      addChainSide(root, state.chainStyle || "cable", Math.max(8, links - 3), material, -1, -1.1, 10.4);
      addChainSide(root, state.chainStyle || "cable", Math.max(8, links - 3), material, 1, 1.1, 10.4);
    }
  }
  return root;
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
    name: typed || demo
  };
}

function startViewer(viewer) {
  var canvas = viewer.querySelector("canvas");
  if (!canvas) return;
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  } catch (err) {
    viewer.classList.add("viewer-failed");
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  var scene = new THREE.Scene();
  var pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  var camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
  camera.position.set(0, 11, 68);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xf3efe8, 0.7));
  var key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(14, 20, 34);
  scene.add(key);
  var fill = new THREE.DirectionalLight(0xfff4e4, 0.55);
  fill.position.set(-18, 8, 16);
  scene.add(fill);

  var necklace = buildPiece(readState(viewer));
  scene.add(necklace);

  var controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 52;
  controls.maxDistance = 140;
  controls.target.set(0, 10, 0);
  controls.update();

  function resize() {
    var w = viewer.clientWidth || 320;
    var h = viewer.clientHeight || 320;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function rebuild() {
    scene.remove(necklace);
    if (necklace.userData.texture) necklace.userData.texture.dispose();
    necklace.traverse(function (obj) {
      if (obj.geometry) obj.geometry.dispose();
    });
    necklace = buildPiece(readState(viewer));
    scene.add(necklace);
  }

  viewer.addEventListener("necklace:update", rebuild);
  window.addEventListener("resize", resize);
  resize();

  function tick() {
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  tick();
  viewer.setAttribute("data-viewer-ready", "true");
}

function boot() {
  var start = function () {
    var loads = FONT_NUMBERS.map(function (n) {
      return document.fonts.load('48px "Jeweliful ' + n + '"');
    });
    Promise.all(loads).catch(function () {}).then(function () {
      document.querySelectorAll("[data-necklace-viewer]").forEach(startViewer);
    });
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start);
  else start();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();

window.LirunelleNecklace = {
  fonts: FONT_NUMBERS,
  update: function (detail) {
    document.querySelectorAll("[data-necklace-viewer]").forEach(function (viewer) {
      if (!detail) return;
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
