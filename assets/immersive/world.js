// Immersive homepage world. Three.js r170, imported via the page import map.
import * as THREE from "three";

const SHOTS = {
  pfA: "/images/screens/pf-iphone-basic.jpg",
  pfB: "/images/screens/pf-iphone-fee.jpg",
  pfPad: "/images/screens/pf-ipad-basic.jpg",
  rubyA: "/images/screens/ruby-iphone-today.jpg",
  rubyB: "/images/screens/ruby-iphone-wellness.jpg",
  rubyPad: "/images/screens/ruby-ipad-today.jpg",
  watch: "/images/screens/ruby-watch-home.jpg",
  portrait: "/images/ansel_portrait.jpg",
  icon: "/images/AIOS_icon.png",
};

const ORDER = ["hero", "profitfairy", "rubydays", "aios", "stickers", "about", "contact"];
const RANGE = {
  hero: [0, 0.18],
  profitfairy: [0.22, 0.42],
  rubydays: [0.46, 0.62],
  aios: [0.66, 0.8],
  stickers: [0.8, 0.84],
  about: [0.84, 0.96],
  contact: [0.96, 1],
};

const KEYS = [
  { t: 0.0, p: [0, 1.62, 6.6], l: [0, 1.38, -1.2] },
  { t: 0.16, p: [0.18, 1.5, 2.2], l: [0.05, 1.4, -3.2] },
  { t: 0.26, p: [0.35, 1.32, -13.6], l: [0.85, 1.16, -18.2] },
  { t: 0.4, p: [0.15, 1.28, -14.8], l: [0.95, 1.14, -18.4] },
  { t: 0.5, p: [0.2, 1.3, -29.4], l: [0.7, 1.12, -34.6] },
  { t: 0.6, p: [0.05, 1.26, -30.8], l: [0.75, 1.1, -35] },
  { t: 0.7, p: [0.2, 2.05, -44], l: [0.9, 0.7, -50] },
  { t: 0.78, p: [-0.1, 1.85, -46.5], l: [0.7, 0.55, -50.5] },
  { t: 0.9, p: [-0.2, 1.55, -64.5], l: [1.15, 1.6, -70] },
  { t: 1, p: [-0.15, 1.52, -66.4], l: [1.2, 1.58, -70.2] },
];

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}
function smooth(t) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function samplePath(t, outP, outL) {
  const tt = clamp(t, 0, 1);
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].t < tt) i++;
  const a = KEYS[i];
  const b = KEYS[Math.min(i + 1, KEYS.length - 1)];
  const span = Math.max(0.0001, b.t - a.t);
  const k = smooth((tt - a.t) / span);
  for (let n = 0; n < 3; n++) {
    outP[n] = lerp(a.p[n], b.p[n], k);
    outL[n] = lerp(a.l[n], b.l[n], k);
  }
}

function roundedShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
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

function slab(w, h, depth, r) {
  const geo = new THREE.ExtrudeGeometry(roundedShape(w, h, r), {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.18,
    bevelSize: r * 0.35,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function aces(x) {
  return `clamp((${x}*(2.51*${x}+0.03))/(${x}*(2.43*${x}+0.59)+0.14), 0.0, 1.0)`;
}

export function start(canvas, opts) {
  const world = createWorld(canvas, opts || {});
  return world.ready;
}

function createWorld(canvas, opts) {
  const capture = opts.capture === true;
  const coarse = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 900;
  let quality = coarse ? 1 : 2;
  const params = new URLSearchParams(location.search);
  if (params.get("q") === "0") quality = 0;
  if (params.get("q") === "1") quality = 1;
  if (params.get("q") === "2") quality = 2;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !coarse && quality >= 2,
    alpha: false,
    powerPreference: "high-performance",
    preserveDrawingBuffer: capture,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setClearColor(0x070605, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x070605, 0.03);
  scene.background = new THREE.Color(0x070605);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.08, 90);
  const clock = new THREE.Clock();
  const loader = new THREE.TextureLoader();

  const env = buildEnv(renderer);
  scene.environment = env;

  const gold = new THREE.MeshPhysicalMaterial({
    color: 0xc9aa7b,
    metalness: 1,
    roughness: 0.26,
    envMapIntensity: 1.15,
  });
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x161616,
    metalness: 0.82,
    roughness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.05,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.04,
    transparent: true,
    opacity: 0.14,
    envMapIntensity: 1.6,
    depthWrite: false,
  });

  scene.add(new THREE.AmbientLight(0xfff1dc, 0.34));
  scene.add(new THREE.HemisphereLight(0x3c3428, 0x070605, 0.55));
  const sun = new THREE.DirectionalLight(0xffe2b8, 1.15);
  sun.position.set(4, 8, 6);
  scene.add(sun);

  const hallSpot = new THREE.SpotLight(0xc9aa7b, 18, 22, 0.55, 0.45, 1);
  hallSpot.position.set(0.2, 3.8, 2.2);
  hallSpot.target.position.set(0, 1.2, -2);
  scene.add(hallSpot, hallSpot.target);

  const pfLight = new THREE.PointLight(0xe07a72, 0, 14, 2);
  pfLight.position.set(0, 2.2, -17.5);
  scene.add(pfLight);
  const rubyLight = new THREE.PointLight(0xffb4c8, 0, 14, 2);
  rubyLight.position.set(0, 2.3, -33.5);
  scene.add(rubyLight);
  const seaLight = new THREE.PointLight(0x5cefff, 0, 16, 2);
  seaLight.position.set(0, 2.4, -49);
  scene.add(seaLight);
  const portraitSpot = new THREE.SpotLight(0xffe7c2, 0, 16, 0.42, 0.35, 1);
  portraitSpot.position.set(0.4, 3.4, -66.2);
  portraitSpot.target.position.set(0, 1.65, -70);
  scene.add(portraitSpot, portraitSpot.target);

  buildArchitecture(scene, gold);

  const dust = buildDust(quality >= 2 ? 520 : quality === 1 ? 180 : 70);
  scene.add(dust.points);

  const screens = {};
  function tex(url) {
    const t = loader.load(url, (img) => {
      img.colorSpace = THREE.SRGBColorSpace;
      img.anisotropy = renderer.capabilities.getMaxAnisotropy();
      img.needsUpdate = true;
    });
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  screens.pfA = tex(SHOTS.pfA);
  screens.pfB = tex(SHOTS.pfB);
  screens.pfPad = tex(SHOTS.pfPad);
  screens.rubyA = tex(SHOTS.rubyA);
  screens.rubyB = tex(SHOTS.rubyB);
  screens.rubyPad = tex(SHOTS.rubyPad);
  screens.watch = tex(SHOTS.watch);
  screens.portrait = tex(SHOTS.portrait);
  screens.icon = tex(SHOTS.icon);

  const geos = {
    phone: slab(0.74, 1.56, 0.075, 0.11),
    padP: slab(1.12, 1.5, 0.06, 0.1),
    padL: slab(1.55, 1.16, 0.06, 0.1),
    watch: slab(0.46, 0.56, 0.08, 0.1),
  };

  function device(kind, map, screenW, screenH) {
    const root = new THREE.Group();
    const mesh = new THREE.Mesh(geos[kind], bodyMat);
    root.add(mesh);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(screenW, screenH),
      new THREE.MeshBasicMaterial({ map, color: 0xffffff })
    );
    screen.position.z = 0.072;
    screen.name = "screen";
    root.add(screen);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(screenW + 0.02, screenH + 0.02), glassMat);
    glass.position.z = 0.078;
    root.add(glass);
    if (kind === "watch") {
      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8),
        gold
      );
      crown.rotation.z = Math.PI / 2;
      crown.position.set(0.26, 0.08, 0);
      root.add(crown);
    }
    return root;
  }

  function rig(kind, map, sw, sh, hall, home) {
    const g = new THREE.Group();
    g.add(device(kind, map, sw, sh));
    g.userData.hall = hall;
    g.userData.home = home;
    scene.add(g);
    return g;
  }

  const pfPhoneA = rig("phone", screens.pfA, 0.64, 1.36,
    { p: [-1.65, 1.48, -0.4], r: [0, 0.7, 0], s: 0.86 },
    { p: [0.15, 1.16, -17.8], r: [0.04, 0.38, 0], s: 1 }
  );
  const pfPhoneB = rig("phone", screens.pfB, 0.64, 1.36,
    { p: [1.7, 1.42, -2.2], r: [0, -0.65, 0], s: 0.86 },
    { p: [1.05, 1.02, -18.6], r: [-0.02, -0.22, 0.04], s: 1 }
  );
  const pfPad = rig("padP", screens.pfPad, 0.96, 1.28,
    { p: [0.05, 1.55, -4.4], r: [0, 0, 0], s: 0.8 },
    { p: [2.15, 1.2, -19.1], r: [0.02, -0.5, 0], s: 1 }
  );

  const rubyPhone = rig("phone", screens.rubyA, 0.64, 1.36, null,
    { p: [0.25, 1.14, -34.3], r: [0.02, 0.28, 0], s: 1 });
  const rubyPhoneB = rig("phone", screens.rubyB, 0.64, 1.36, null,
    { p: [1.2, 1.06, -35.2], r: [0, -0.22, 0.03], s: 0.96 });
  const rubyPad = rig("padL", screens.rubyPad, 1.34, 1.0, null,
    { p: [0.85, 2.15, -36.5], r: [0.12, -0.05, 0], s: 0.9 });
  const watch = rig("watch", screens.watch, 0.34, 0.42, null,
    { p: [2.05, 1.02, -33.6], r: [0.12, -0.55, 0.15], s: 1.4 });

  const coins = buildCoins(quality >= 2 ? 48 : 16);
  coins.position.set(1.05, 0, -17.8);
  scene.add(coins);

  const margin = buildMargin();
  margin.group.position.set(1.15, 2.15, -16.4);
  scene.add(margin.group);

  const moons = buildMoons();
  moons.position.set(0.9, 1.7, -37.1);
  scene.add(moons);

  const sea = buildSea();
  scene.add(sea.group);

  const portrait = buildPortrait(screens.portrait, gold);
  sea.screen.material.map = screens.icon;
  scene.add(portrait);

  const preview = setupPreview();
  let previewRoom = "";

  const bloom = quality >= 2 ? buildBloom(renderer) : null;

  const camP = [0, 1.6, 6];
  const camL = [0, 1.3, 0];
  const look = new THREE.Vector3();
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let fpsEma = 60;
  let last = performance.now();
  let droppedAt = performance.now() + 4500;
  const floorQ = coarse ? 0 : 1;
  let first = true;
  let running = true;

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  });

  const sections = ORDER.map((id) => document.getElementById(id)).filter(Boolean);
  const rail = document.getElementById("rail");
  if (rail) {
    sections.forEach((el) => {
      const a = document.createElement("a");
      a.href = "#" + el.id;
      a.innerHTML = "<span></span>";
      rail.appendChild(a);
    });
  }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, quality >= 2 ? 1.75 : quality === 1 ? 1.5 : 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    if (bloom) bloom.resize(Math.floor(w * dpr), Math.floor(h * dpr));
    window.__gl = { fps: Math.round(fpsEma), quality, dpr };
  }
  resize();
  window.addEventListener("resize", resize);

  function applyPose(obj, pose) {
    obj.position.set(pose.p[0], pose.p[1], pose.p[2]);
    obj.rotation.set(pose.r[0], pose.r[1], pose.r[2]);
    obj.scale.setScalar(pose.s);
  }
  function mixPose(obj, a, b, t) {
    const k = smooth(t);
    obj.position.set(
      lerp(a.p[0], b.p[0], k),
      lerp(a.p[1], b.p[1], k),
      lerp(a.p[2], b.p[2], k)
    );
    obj.rotation.set(
      lerp(a.r[0], b.r[0], k),
      lerp(a.r[1], b.r[1], k),
      lerp(a.r[2], b.r[2], k)
    );
    obj.scale.setScalar(lerp(a.s, b.s, k));
  }

  function cameraT() {
    const y = window.scrollY + window.innerHeight * 0.42;
    let id = sections[0] ? sections[0].id : "hero";
    let local = 0;
    for (const el of sections) {
      const top = el.getBoundingClientRect().top + window.scrollY;
      const h = el.offsetHeight || 1;
      if (y < top) break;
      id = el.id;
      local = clamp((y - top) / h, 0, 1);
      if (y < top + h) break;
    }
    const range = RANGE[id] || [0, 1];
    sections.forEach((el) => {
      const on = el.id === id;
      el.classList.toggle("is-live", on);
      if (on) el.style.setProperty("--k", local.toFixed(3));
    });
    if (rail) {
      [...rail.children].forEach((a, i) => {
        a.classList.toggle("is-on", sections[i] && sections[i].id === id);
      });
    }
    document.body.dataset.scene = id;
    return lerp(range[0], range[1], local);
  }

  function near(t, a, b) {
    return smooth((t - a) / (b - a));
  }

  let resolveReady;
  const ready = new Promise((res) => {
    resolveReady = res;
  });

  window.__scrub = (t) => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo(0, max * clamp(t, 0, 1));
  };
  window.__go = (id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY + window.innerHeight * 0.18;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: Math.max(0, Math.min(max, top)), behavior: "instant" });
  };
  window.__gl = { fps: 0, quality, dpr: renderer.getPixelRatio() };

  function frame() {
    if (!running) return;
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const inst = 1000 / Math.max(8, (dt * 1000));
    fpsEma = fpsEma * 0.92 + inst * 0.08;
    if (now > droppedAt && fpsEma < 28 && quality > floorQ) {
      quality -= 1;
      droppedAt = now + 2500;
      resize();
      window.__gl.quality = quality;
    }
    window.__gl.fps = Math.round(fpsEma);

    const time = clock.getElapsedTime();
    const t = cameraT();
    samplePath(t, camP, camL);
    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;
    const parallax = quality > 0 && !coarse ? 1 : 0;
    camera.position.set(
      camP[0] + pointer.x * 0.28 * parallax,
      camP[1] - pointer.y * 0.1 * parallax,
      camP[2]
    );
    const lift = window.innerWidth < 800 ? 0.32 : 0;
    look.set(camL[0] + pointer.x * 0.15 * parallax, camL[1] - lift, camL[2]);
    camera.lookAt(look);

    const morph = near(t, 0.14, 0.3);
    mixPose(pfPhoneA, pfPhoneA.userData.hall, pfPhoneA.userData.home, morph);
    mixPose(pfPhoneB, pfPhoneB.userData.hall, pfPhoneB.userData.home, morph);
    mixPose(pfPad, pfPad.userData.hall, pfPad.userData.home, morph);

    const rubyIn = near(t, 0.4, 0.5);
    [rubyPhone, rubyPhoneB, rubyPad, watch].forEach((obj) => {
      applyPose(obj, obj.userData.home);
      obj.scale.multiplyScalar(rubyIn);
      obj.visible = rubyIn > 0.04;
    });

    const seaIn = near(t, 0.58, 0.68);
    sea.group.visible = seaIn > 0.02;
    sea.group.scale.setScalar(0.85 + seaIn * 0.15);
    sea.update(time);

    const aboutIn = near(t, 0.78, 0.88);
    portrait.visible = aboutIn > 0.02;
    portrait.scale.setScalar(0.9 + aboutIn * 0.1);

    pfLight.intensity = near(t, 0.2, 0.32) * 7;
    rubyLight.intensity = near(t, 0.42, 0.54) * 6.5;
    seaLight.intensity = near(t, 0.6, 0.7) * 6;
    portraitSpot.intensity = near(t, 0.8, 0.9) * 22;
    hallSpot.intensity = 16 * (1 - near(t, 0.2, 0.4));

    dust.update(dt, quality);
    const pfLocal = clamp((t - 0.16) / 0.2, 0, 1);
    coins.visible = pfLocal > 0.05 && pfLocal < 0.98;
    if (coins.visible) spinCoins(coins, time, pfLocal);
    margin.group.visible = coins.visible;
    if (margin.group.visible) margin.draw(lerp(55.56, 47.56, smooth(pfLocal)));
    moons.visible = rubyIn > 0.2;
    if (moons.visible) moons.rotation.y = time * 0.25;

    maybePreview(t);

    if (bloom && quality >= 2) bloom.render(scene, camera);
    else {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }

    if (first) {
      first = false;
      resolveReady();
    }
  }

  function maybePreview(t) {
    if (quality < 2) return;
    let room = "";
    if (t > 0.2 && t < 0.4) room = "pf";
    else if (t > 0.42 && t < 0.6) room = "ruby";
    else if (t > 0.62 && t < 0.78) room = "sea";
    if (document.body.classList.contains("player-open")) room = "";
    if (room === previewRoom) return;
    previewRoom = room;
    const screenOf = (obj) => obj.children[0].children.find((c) => c.name === "screen");
    [pfPhoneA, rubyPhone].forEach((obj) => {
      const s = screenOf(obj);
      if (s) s.material.map = obj === pfPhoneA ? screens.pfA : screens.rubyA;
    });
    sea.screen.material.map = screens.icon;
    if (!room) {
      preview.pause();
      return;
    }
    const src = room === "pf" ? "/assets/video/profitfairy-zh-1.mp4"
      : room === "ruby" ? "/assets/video/rubydays-zh-1.mp4"
      : "/assets/video/aiossea-en-merge.mp4";
    if (preview.getAttribute("src") !== src) {
      preview.src = src;
      preview.load();
    }
    const target = room === "pf" ? screenOf(pfPhoneA) : room === "ruby" ? screenOf(rubyPhone) : sea.screen;
    preview.play().then(() => {
      if (previewRoom === room) target.material.map = preview.texture;
    }).catch(() => {});
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) preview.pause();
  });

  resize();
  requestAnimationFrame(frame);

  return {
    ready,
    stop() {
      running = false;
      preview.pause();
    },
  };
}

function buildEnv(renderer) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d");
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, "#2a2116");
  grd.addColorStop(0.42, "#100e0c");
  grd.addColorStop(0.52, "#6a5433");
  grd.addColorStop(1, "#070605");
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = "rgba(201,170,123,0.95)";
  g.beginPath();
  g.arc(360, 78, 22, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(255,244,220,0.35)";
  g.beginPath();
  g.arc(120, 60, 40, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  pmrem.dispose();
  tex.dispose();
  return env;
}

function buildArchitecture(scene, gold) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 96),
    new THREE.MeshStandardMaterial({ color: 0x12100e, metalness: 0.72, roughness: 0.34, envMapIntensity: 0.85 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -38);
  scene.add(floor);

  const runner = new THREE.Mesh(
    new THREE.BoxGeometry(0.045, 0.01, 78),
    gold
  );
  runner.position.set(0, 0.01, -32);
  scene.add(runner);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x100e0c, roughness: 0.86, metalness: 0.08 });
  function wall(x, z, len) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.4, len), wallMat);
    m.position.set(x, 2.2, z);
    scene.add(m);
  }
  wall(-4.3, -16, 48);
  wall(4.3, -16, 48);
  wall(-3.4, -68, 16);
  wall(3.4, -68, 16);

  const ceil = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 22),
    new THREE.MeshStandardMaterial({ color: 0x0c0b0a, roughness: 1 })
  );
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, 4.15, -4);
  scene.add(ceil);

  const shaftTex = shaftTexture();
  for (let i = 0; i < 3; i++) {
    const shaft = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 4.2),
      new THREE.MeshBasicMaterial({
        map: shaftTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    shaft.position.set(-1.4 + i * 1.4, 2.1, -0.6 - i * 1.8);
    shaft.rotation.y = 0.15;
    scene.add(shaft);
  }

  for (let i = 0; i < 4; i++) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.04), gold);
    const side = i % 2 === 0 ? -1 : 1;
    frame.position.set(side * 3.95, 1.7, -8 - i * 3.2);
    frame.rotation.y = side * Math.PI / 2;
    scene.add(frame);
  }
}

function dustSprite() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,244,220,1)");
  grd.addColorStop(0.45, "rgba(201,170,123,0.7)");
  grd.addColorStop(1, "rgba(201,170,123,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function shaftTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const g = c.getContext("2d");
  const grd = g.createLinearGradient(32, 0, 32, 256);
  grd.addColorStop(0, "rgba(201,170,123,0.22)");
  grd.addColorStop(1, "rgba(201,170,123,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildDust(count) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const sp = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 5.2;
    pos[i * 3 + 1] = Math.random() * 3.3;
    pos[i * 3 + 2] = 5 - Math.random() * 14;
    sp[i] = 0.05 + Math.random() * 0.18;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      map: dustSprite(),
      color: 0xffe7c2,
      size: 0.045,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    })
  );
  return {
    points,
    update(dt) {
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        arr[i * 3 + 1] += sp[i] * dt;
        arr[i * 3] += Math.sin(arr[i * 3 + 1] * 2 + i) * 0.002;
        if (arr[i * 3 + 1] > 3.5) arr[i * 3 + 1] = 0.15;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

function buildCoins(count) {
  const geo = new THREE.CylinderGeometry(1, 1, 0.22, 10);
  const mat = new THREE.MeshBasicMaterial({ color: 0xf2d7a2 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.count = count;
  mesh.userData.count = count;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    dummy.position.set(0, -10, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  return mesh;
}

function spinCoins(mesh, time, drop) {
  const dummy = spinCoins.dummy || (spinCoins.dummy = new THREE.Object3D());
  const n = mesh.userData.count;
  for (let i = 0; i < n; i++) {
    const a = time * 0.45 + i * 0.55;
    const rad = 1.45;
    dummy.position.set(
      Math.cos(a) * rad,
      1.05 + (i % 5) * 0.16 + Math.sin(time * 1.3 + i) * 0.05 - drop * 0.25,
      Math.sin(a) * 0.55
    );
    dummy.rotation.set(time + i, time * 0.6, Math.PI / 2);
    dummy.scale.setScalar(0.042 + (i % 3) * 0.01);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

function buildMargin() {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 280;
  const ctx = canvas.getContext("2d");
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const group = new THREE.Group();
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 0.74),
    new THREE.MeshBasicMaterial({ map, transparent: true })
  );
  group.add(plate);
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.035, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xc9aa7b, emissive: 0x3a2a14, emissiveIntensity: 0.4 })
  );
  bar.position.set(0, -0.48, 0);
  group.add(bar);
  let last = "";
  function draw(value) {
    const label = value.toFixed(2) + "%";
    if (label === last) return;
    last = label;
    ctx.clearRect(0, 0, 640, 280);
    ctx.fillStyle = "#c9aa7b";
    ctx.font = "600 132px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 320, 130);
    map.needsUpdate = true;
    const k = (55.56 - value) / (55.56 - 47.56);
    bar.scale.x = 1 - k * 0.28;
  }
  return { group, draw };
}

function buildMoons() {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.13, 18, 14);
  for (let i = 0; i < 8; i++) {
    const phase = i / 8;
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: 0xfff7fb,
        emissive: new THREE.Color().setHSL(0.96, 0.35, 0.25 + phase * 0.35),
        roughness: 0.45,
        metalness: 0.05,
      })
    );
    const a = (i / 8) * Math.PI * 2;
    m.position.set(Math.cos(a) * 1.15, Math.sin(a * 2) * 0.12, Math.sin(a) * 0.7);
    m.scale.setScalar(0.32 + phase * 0.38);
    g.add(m);
  }
  return g;
}

function buildSea() {
  const group = new THREE.Group();
  const uniforms = {
    uTime: { value: 0 },
    uA: { value: new THREE.Color("#031820") },
    uB: { value: new THREE.Color("#1aa8b5") },
    uG: { value: new THREE.Color("#c9aa7b") },
  };
  const geo = new THREE.PlaneGeometry(24, 22, 36, 28);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorld;
      varying vec3 vNormal;
      float wave(vec2 p, float t){
        return sin(p.x*1.5+t)*0.11 + cos(p.y*1.25-t*0.85)*0.08 + sin((p.x+p.y)*2.1+t*1.3)*0.035;
      }
      void main(){
        vec3 p = position;
        float w = wave(p.xz, uTime);
        float dx = wave(p.xz+vec2(0.15,0.0), uTime) - w;
        float dz = wave(p.xz+vec2(0.0,0.15), uTime) - w;
        p.y += w;
        vec3 n = normalize(vec3(-dx, 0.15, -dz));
        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorld = world.xyz;
        vNormal = mat3(modelMatrix) * n;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uA;
      uniform vec3 uB;
      uniform vec3 uG;
      varying vec3 vWorld;
      varying vec3 vNormal;
      void main(){
        vec3 n = normalize(vNormal);
        vec3 v = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.6);
        vec3 col = mix(uA, uB, fres);
        float sp = pow(max(0.0, sin(vWorld.x*6.0+uTime*1.4)*sin(vWorld.z*5.0-uTime)), 10.0);
        col += uG * sp * 0.85;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const water = new THREE.Mesh(geo, mat);
  water.position.set(0, 0.02, -50);
  group.add(water);

  const wood = new THREE.MeshStandardMaterial({ color: 0x8a6840, roughness: 0.62, metalness: 0.15 });
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.SphereGeometry(0.72, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), wood);
  hull.scale.set(1.55, 0.42, 0.72);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 1.25, 6), wood);
  mast.position.y = 0.75;
  const sail = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.78),
    new THREE.MeshStandardMaterial({ color: 0xf4efe6, side: THREE.DoubleSide, roughness: 0.8 })
  );
  sail.position.set(0.18, 0.82, 0);
  boat.add(hull, mast, sail);
  boat.position.set(0.55, 0.05, -49.5);
  group.add(boat);

  const marks = [];
  const markGeo = new THREE.SphereGeometry(0.11, 14, 12);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(
      markGeo,
      new THREE.MeshBasicMaterial({ color: i === 6 ? 0xfff4d2 : 0x9af7ff })
    );
    group.add(m);
    marks.push(m);
  }

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.7),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  screen.position.set(-1.2, 1.35, -48.6);
  group.add(screen);

  group.visible = false;
  return {
    group,
    screen,
    update(time) {
      uniforms.uTime.value = time;
      const wave = Math.sin(time * 1.1) * 0.08;
      boat.position.y = 0.08 + wave;
      boat.rotation.z = Math.sin(time * 0.7) * 0.06;
      boat.rotation.x = Math.cos(time * 0.5) * 0.04;
      const merge = (Math.sin(time * 0.8) + 1) / 2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + time * 0.15;
        const rad = 1.6 - merge * (i < 2 ? 1.35 : 0.2);
        marks[i].position.set(Math.cos(a) * rad, 0.35 + Math.sin(time + i) * 0.08, -50 + Math.sin(a) * rad * 0.45);
      }
      marks[6].position.set(0, 0.4 + merge * 0.25, -50);
      marks[6].scale.setScalar(0.4 + merge * 1.4);
      screen.rotation.set(0, 0, 0);
    },
  };
}

function buildPortrait(map, gold) {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.05, 0.08), gold);
  const photo = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({ map })
  );
  photo.position.z = 0.05;
  g.add(frame, photo);
  g.position.set(1.35, 1.62, -70);
  g.visible = false;
  return g;
}

function setupPreview() {
  const video = document.createElement("video");
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = "none";
  video.setAttribute("playsinline", "");
  video.setAttribute("muted", "");
  const texture = new THREE.VideoTexture(video);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { video, texture, pause() { video.pause(); }, play() { return video.play(); }, get src() { return video.getAttribute("src"); }, set src(v) { video.src = v; }, load() { video.load(); }, getAttribute: (n) => video.getAttribute(n) };
}

function buildBloom(renderer) {
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);
  let colorRT, brightRT, blurA, blurB;
  const brightMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, threshold: { value: 0.62 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float threshold;
      varying vec2 vUv;
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        gl_FragColor = vec4(c * smoothstep(threshold, threshold + 0.45, l), 1.0);
      }
    `,
  });
  const blurMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, direction: { value: new THREE.Vector2(1, 0) }, texel: { value: new THREE.Vector2(1, 1) } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 direction;
      uniform vec2 texel;
      varying vec2 vUv;
      void main(){
        vec2 o = direction * texel;
        vec3 c = texture2D(tDiffuse, vUv).rgb * 0.227;
        c += texture2D(tDiffuse, vUv + o * 1.4).rgb * 0.194;
        c += texture2D(tDiffuse, vUv - o * 1.4).rgb * 0.194;
        c += texture2D(tDiffuse, vUv + o * 3.2).rgb * 0.122;
        c += texture2D(tDiffuse, vUv - o * 3.2).rgb * 0.122;
        c += texture2D(tDiffuse, vUv + o * 5.4).rgb * 0.07;
        c += texture2D(tDiffuse, vUv - o * 5.4).rgb * 0.07;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
  const compositeMat = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null },
      tBloom: { value: null },
      uTime: { value: 0 },
    },
    toneMapped: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform sampler2D tBloom;
      uniform float uTime;
      varying vec2 vUv;
      vec3 aces(vec3 x){
        return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0);
      }
      void main(){
        vec3 base = texture2D(tDiffuse, vUv).rgb;
        vec3 bloom = texture2D(tBloom, vUv).rgb;
        vec2 d = vUv - 0.5;
        float edge = smoothstep(0.2, 0.9, length(d));
        vec3 col = aces(base * 1.05 + bloom * 0.72);
        col = mix(col, col * vec3(1.06, 0.98, 0.9), 0.4);
        col *= 1.0 - edge * 0.42;
        float n = fract(sin(dot(vUv * vec2(uTime * 0.15, 1.7), vec2(12.9898, 78.233))) * 43758.5453);
        col += (n - 0.5) * 0.035;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const brightQuad = new THREE.Mesh(quadGeo, brightMat);
  const blurQuad = new THREE.Mesh(quadGeo, blurMat);
  const compQuad = new THREE.Mesh(quadGeo, compositeMat);
  const post = new THREE.Scene();

  function rt(w, h) {
    return new THREE.WebGLRenderTarget(w, h, {
      depthBuffer: true,
      type: THREE.HalfFloatType,
    });
  }
  function resize(w, h) {
    if (colorRT) {
      colorRT.dispose();
      brightRT.dispose();
      blurA.dispose();
      blurB.dispose();
    }
    colorRT = rt(w, h);
    const hw = Math.max(2, w >> 1);
    const hh = Math.max(2, h >> 1);
    brightRT = rt(hw, hh);
    blurA = rt(hw, hh);
    blurB = rt(hw, hh);
    blurMat.uniforms.texel.value.set(1 / hw, 1 / hh);
  }
  resize(window.innerWidth, window.innerHeight);

  function pass(target, mesh) {
    while (post.children.length) post.remove(post.children[0]);
    post.add(mesh);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(post, ortho);
  }

  return {
    resize,
    render(scene, camera) {
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setRenderTarget(colorRT);
      renderer.render(scene, camera);
      brightMat.uniforms.tDiffuse.value = colorRT.texture;
      pass(brightRT, brightQuad);
      blurMat.uniforms.tDiffuse.value = brightRT.texture;
      blurMat.uniforms.direction.value.set(1, 0);
      pass(blurA, blurQuad);
      blurMat.uniforms.tDiffuse.value = blurA.texture;
      blurMat.uniforms.direction.value.set(0, 1);
      pass(blurB, blurQuad);
      compositeMat.uniforms.tDiffuse.value = colorRT.texture;
      compositeMat.uniforms.tBloom.value = blurB.texture;
      compositeMat.uniforms.uTime.value = performance.now() * 0.001;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      pass(null, compQuad);
    },
  };
}
