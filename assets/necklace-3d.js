/* Turnable preview of the horizontal bar necklace.
   Built from the catalog photos and the stated size: bar about 35 x 6 mm,
   a small ring at each end, fine chain, name on the front.
   This is a constructed model, not a Jeweliful 3D file. */
import * as THREE from "three";
import { OrbitControls } from "./vendor/OrbitControls.js";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";

var METALS = {
  "gold-plated": { color: 0xe0c48a, roughness: 0.24, metalness: 1, engrave: "#2c2112" },
  "rose-gold-plated": { color: 0xd4a094, roughness: 0.26, metalness: 1, engrave: "#3a221c" },
  "silver-plated": { color: 0xeef0f3, roughness: 0.18, metalness: 1, engrave: "#24282e" },
  "sterling-silver": { color: 0xcfd3d6, roughness: 0.34, metalness: 0.94, engrave: "#24272b" }
};

var FONTS = {
  pinyon: '"Pinyon Script", cursive',
  bodoni: '"Bodoni Moda", Georgia, serif',
  jost: '"Jost", "Helvetica Neue", sans-serif'
};

var LENGTH_LINKS = { "14": 10, "16": 12, "18": 14, "20": 16, "22": 18, "24": 20 };

function metalOf(key) {
  return METALS[key] || METALS["gold-plated"];
}

function makeMaterial(metal) {
  return new THREE.MeshStandardMaterial({
    color: metal.color,
    metalness: metal.metalness,
    roughness: metal.roughness
  });
}

function roundedBarGeometry() {
  var w = 35, h = 6, r = 0.7, d = 1.35;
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
  var geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 2,
    curveSegments: 8
  });
  geo.translate(0, 0, -d / 2);
  return geo;
}

function paintEngraving(name, fontKey, metal) {
  var canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 220;
  var ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  var label = String(name || "").slice(0, 10);
  if (label) {
    var family = FONTS[fontKey] || FONTS.pinyon;
    var size = fontKey === "pinyon" ? 124 : 82;
    ctx.font = (fontKey === "pinyon" ? "400 " : "500 ") + size + "px " + family;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillText(label, 514, 124);
    ctx.fillStyle = metal.engrave;
    ctx.fillText(label, 512, 116);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = metal.engrave;
    ctx.strokeText(label, 512, 116);
  }
  var texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function linkGeometry(style, longFigaro) {
  if (style === "box") {
    var geo = new THREE.TorusGeometry(0.78, 0.16, 6, 4);
    geo.rotateZ(Math.PI / 4);
    return geo;
  }
  if (style === "paperclip") {
    var paper = new THREE.TorusGeometry(0.68, 0.13, 10, 22);
    paper.scale(0.7, 2.05, 0.7);
    return paper;
  }
  if (style === "figaro" && longFigaro) {
    var fig = new THREE.TorusGeometry(0.74, 0.14, 10, 20);
    fig.scale(0.78, 1.85, 0.78);
    return fig;
  }
  var cable = new THREE.TorusGeometry(0.7, 0.14, 10, 20);
  cable.scale(0.72, 1.38, 0.72);
  return cable;
}

function addChainSide(group, style, count, material, side) {
  var spacing = style === "paperclip" ? 1.85 : style === "box" ? 1.28 : 1.22;
  for (var i = 0; i < count; i++) {
    var figaroLong = style === "figaro" && i % 4 === 3;
    var link = new THREE.Mesh(linkGeometry(style, figaroLong), material);
    var rise = spacing * (i + 0.35);
    link.position.set(side * (15.1 + rise * 0.38), 3.55 + rise * 0.95, 0);
    link.rotation.z = side * -0.42;
    if (i % 2) link.rotation.y = Math.PI / 2;
    group.add(link);
  }
}

function buildNecklace(state) {
  var metal = metalOf(state.metal);
  var material = makeMaterial(metal);
  var root = new THREE.Group();

  var bar = new THREE.Mesh(roundedBarGeometry(), material);
  root.add(bar);

  var texture = paintEngraving(state.name, state.font, metal);
  var face = new THREE.Mesh(
    new THREE.PlaneGeometry(28.5, 4.8),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
  );
  face.position.z = 0.82;
  root.add(face);

  [-1, 1].forEach(function (side) {
    var ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.26, 12, 28), material);
    ring.position.set(side * 14.6, 2.35, 0);
    root.add(ring);
  });

  var links = LENGTH_LINKS[String(state.chainLength)] || LENGTH_LINKS["18"];
  addChainSide(root, state.chainStyle || "cable", links, material, -1);
  addChainSide(root, state.chainStyle || "cable", links, material, 1);
  root.userData.texture = texture;
  return root;
}

function readState(viewer) {
  var typed = (viewer.getAttribute("data-typed-name") || "").trim();
  var demo = viewer.getAttribute("data-demo-name") || "Claire";
  return {
    metal: viewer.getAttribute("data-metal") || "gold-plated",
    chainStyle: viewer.getAttribute("data-chain") || "cable",
    chainLength: viewer.getAttribute("data-length") || "18",
    font: viewer.getAttribute("data-font") || "pinyon",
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
  renderer.toneMappingExposure = 1.28;

  var scene = new THREE.Scene();
  var pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  var camera = new THREE.PerspectiveCamera(32, 1, 0.1, 400);
  camera.position.set(0, 16, 86);

  scene.add(new THREE.HemisphereLight(0xfff6ea, 0xb7b1a8, 0.55));
  var key = new THREE.DirectionalLight(0xffffff, 1.35);
  key.position.set(16, 22, 36);
  scene.add(key);
  var fill = new THREE.DirectionalLight(0xf0e6d8, 0.45);
  fill.position.set(-20, 6, 16);
  scene.add(fill);

  var necklace = buildNecklace(readState(viewer));
  scene.add(necklace);

  var controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 70;
  controls.maxDistance = 160;
  controls.target.set(0, 14, 0);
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
    necklace = buildNecklace(readState(viewer));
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
    document.querySelectorAll("[data-necklace-viewer]").forEach(startViewer);
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start);
  else start();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();

window.LirunelleNecklace = {
  update: function (detail) {
    document.querySelectorAll("[data-necklace-viewer]").forEach(function (viewer) {
      if (!detail) return;
      if (detail.metal) viewer.setAttribute("data-metal", detail.metal);
      if (detail.chainStyle) viewer.setAttribute("data-chain", detail.chainStyle);
      if (detail.chainLength) viewer.setAttribute("data-length", detail.chainLength);
      if (detail.font) viewer.setAttribute("data-font", detail.font);
      if (typeof detail.name === "string") viewer.setAttribute("data-typed-name", detail.name);
      viewer.dispatchEvent(new Event("necklace:update"));
    });
  }
};
