// Dark immersive world. Three.js r170 via the page import map.
import * as THREE from "three";

const SHOT = {
  pf: ["/images/screens/pf-iphone-basic.jpg", "/images/screens/pf-iphone-fee.jpg"],
  ruby: ["/images/screens/ruby-iphone-today.jpg", "/images/screens/ruby-iphone-wellness.jpg"],
  icon: "/images/AIOS_icon.png",
  portrait: "/images/ansel_portrait.jpg",
};

function setScreen(phone, tex) {
  if (!tex || phone.screen.material.map === tex) return;
  phone.screen.material.map = tex;
  phone.screen.material.color.set(0xffffff);
  phone.screen.material.needsUpdate = true;
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function smooth(t) { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); }

export function start(canvas, opts) {
  const world = create(canvas, opts || {});
  return world.ready;
}

function create(canvas, opts) {
  const capture = opts.capture === true;
  const coarse = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 860;
  let quality = coarse ? 1 : 2;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !coarse,
    alpha: false,
    powerPreference: "high-performance",
    preserveDrawingBuffer: capture,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x05070d, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070d);
  scene.fog = new THREE.FogExp2(0x05070d, 0.055);
  const env = buildEnv(renderer);
  scene.environment = env;

  const camera = new THREE.PerspectiveCamera(coarse ? 36 : 30, 1, 0.08, 80);
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const wantPos = new THREE.Vector3();
  const wantLook = new THREE.Vector3();

  scene.add(new THREE.AmbientLight(0xb9c7ee, 0.35));
  scene.add(new THREE.HemisphereLight(0x1c2744, 0x05060c, 0.7));
  const key = new THREE.DirectionalLight(0xf2f6ff, 1.6);
  key.position.set(3, 6, 5);
  scene.add(key);

  const loader = new THREE.TextureLoader();
  function loadTex(url) {
    const t = loader.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }

  const hero = buildHero(quality);
  scene.add(hero.group);
  const phones = {
    pf: buildPhone(loadTex(SHOT.pf[0]), quality),
    ruby: buildPhone(loadTex(SHOT.ruby[0]), quality),
    aios: buildPhone(null, quality, loadTex(SHOT.icon)),
  };
  const works = new THREE.Group();
  works.position.z = -16;
  Object.values(phones).forEach((p) => works.add(p.group));
  scene.add(works);
  const pfAlt = loadTex(SHOT.pf[1]);
  const rubyAlt = loadTex(SHOT.ruby[1]);

  const city = buildCity(quality >= 2 ? 36 : 18, false);
  city.group.position.set(1.15, 0.1, -32);
  city.group.scale.setScalar(0.72);
  scene.add(city.group);

  const gallery = buildGallery(loadTex(SHOT.portrait));
  gallery.group.position.z = -48;
  scene.add(gallery.group);

  const field = buildField(quality >= 2 ? 420 : 140);
  field.points.position.z = -62;
  scene.add(field.points);

  const bloom = quality >= 2 ? buildBloom(renderer) : null;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let fpsEma = 60;
  let last = performance.now();
  let droppedAt = performance.now() + 4000;
  const floorQ = coarse ? 0 : 1;
  let first = true;
  let running = true;
  let resolveReady;
  const ready = new Promise((res) => { resolveReady = res; });

  window.addEventListener("pointermove", (e) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });
  window.addEventListener("touchmove", (e) => {
    if (!e.touches[0]) return;
    pointer.tx = (e.touches[0].clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.touches[0].clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  const sections = ["hero", "works", "process", "about", "contact"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const steps = [...document.querySelectorAll("#process .steps li")];

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, quality >= 2 ? 1.6 : 1.25);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.fov = w < 860 ? 38 : 30;
    camera.updateProjectionMatrix();
    if (bloom) bloom.resize(Math.floor(w * dpr), Math.floor(h * dpr));
    window.__gl = { fps: Math.round(fpsEma), quality, dpr };
  }
  resize();
  window.addEventListener("resize", resize);

  function focusId() {
    const y = window.scrollY + window.innerHeight * 0.4;
    let id = sections[0] ? sections[0].id : "hero";
    for (const el of sections) {
      const top = el.getBoundingClientRect().top + window.scrollY;
      if (y >= top) id = el.id;
    }
    return id;
  }
  function sectionLocal(id) {
    const el = document.getElementById(id);
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    const passed = window.innerHeight * 0.42 - r.top;
    return clamp(passed / Math.max(1, r.height), 0, 1);
  }
  function beatId() {
    const beats = [...document.querySelectorAll("#works .beat")];
    const mid = window.innerHeight * 0.45;
    let best = beats[0];
    let bestD = Infinity;
    beats.forEach((el) => {
      const r = el.getBoundingClientRect();
      const d = Math.abs(r.top + r.height * 0.4 - mid);
      if (d < bestD) { best = el; bestD = d; }
    });
    return best ? best.dataset.product : "pf";
  }

  window.__go = (id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY + window.innerHeight * 0.12;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: clamp(top, 0, max), behavior: "instant" });
  };
  window.__scrub = (t) => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo(0, max * clamp(t, 0, 1));
  };

  const stations = { hero: 0, works: -16, process: -32, about: -48, contact: -62 };

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    fpsEma = fpsEma * 0.9 + (1 / Math.max(0.008, dt)) * 0.1;
    if (now > droppedAt && fpsEma < 26 && quality > floorQ) {
      quality -= 1;
      droppedAt = now + 2500;
      resize();
    }
    window.__gl.fps = Math.round(fpsEma);
    window.__gl.quality = quality;

    const time = now * 0.001;
    pointer.x += (pointer.tx - pointer.x) * 0.08;
    pointer.y += (pointer.ty - pointer.y) * 0.08;
    const id = focusId();
    document.body.dataset.scene = id;
    const mobile = window.innerWidth < 860;
    const z = stations[id] ?? 0;
    const aboutLocal = sectionLocal("about");
    const processLocal = sectionLocal("process");
    const xShift = id === "about" ? lerp(-2.1, 2.1, aboutLocal) : 0;
    const yLift = mobile ? 0.45 : 0.05;
    wantPos.set(xShift * 0.12 + pointer.x * 0.12, (mobile ? 0.15 : 0.08) - pointer.y * 0.06, z + (mobile ? 7.4 : 6.4));
    wantLook.set(id === "about" ? xShift : (mobile ? 0 : 0.35), mobile ? 0.7 : 0.1, z);
    const follow = capture ? 1 : 0.14;
    camPos.lerp(wantPos, follow);
    camLook.lerp(wantLook, follow);
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    hero.group.visible = Math.abs(camPos.z - stations.hero) < 14;
    works.visible = Math.abs(camPos.z - stations.works) < 14;
    city.group.visible = Math.abs(camPos.z - stations.process) < 14;
    gallery.group.visible = Math.abs(camPos.z - stations.about) < 16;
    field.points.visible = Math.abs(camPos.z - stations.contact) < 14;

    const breathe = 1 + Math.sin(time * 0.7) * 0.018;
    hero.group.scale.setScalar(breathe);
    hero.spin.rotation.y = time * 0.18 + pointer.x * 0.55;
    hero.spin.rotation.x = pointer.y * 0.22 + Math.sin(time * 0.5) * 0.05;
    hero.ribbons.rotation.y = -time * 0.35;
    hero.ribbons.rotation.z = time * 0.12;
    hero.ring.rotation.z = time * 0.2;
    hero.group.position.set(mobile ? 0 : 0.55, mobile ? 1.05 : 0.12, 0);

    const product = beatId();
    ["pf", "ruby", "aios"].forEach((key) => {
      const phone = phones[key];
      const on = product === key && id === "works";
      phone.group.visible = on;
      phone.group.scale.setScalar(1);
      phone.group.position.set(mobile ? 0 : 0.95, mobile ? 0.95 : 0.05, 0);
      phone.pivot.rotation.y = -0.22 + pointer.x * 0.28 + Math.sin(time * 0.35) * 0.02;
      phone.pivot.rotation.x = pointer.y * 0.08;
    });
    setScreen(phones.pf, product === "pf" && sectionLocal("profitfairy") > 0.45 ? pfAlt : phones.pf.baseMap);
    setScreen(phones.ruby, product === "ruby" && sectionLocal("rubydays") > 0.45 ? rubyAlt : phones.ruby.baseMap);

    city.update(processLocal, time);
    const step = Math.min(4, Math.floor(processLocal * 5));
    steps.forEach((li, i) => li.classList.toggle("is-on", i === step));

    gallery.update(aboutLocal, time);
    field.update(time);

    [hero, works, city.group, gallery.group, field.points].forEach((obj) => {
      const light = obj.userData && obj.userData.rim;
      if (light) light.intensity = obj.visible ? 8 : 0;
    });

    if (bloom && quality >= 2) bloom.render(scene, camera, time);
    else {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }
    if (first) { first = false; resolveReady(); }
  }
  requestAnimationFrame(frame);
  return { ready, stop() { running = false; } };
}

function buildEnv(renderer) {
  const room = new THREE.Scene();
  const geo = new THREE.BoxGeometry();
  geo.deleteAttribute("uv");
  const shell = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ side: THREE.BackSide, color: 0x0b1224, roughness: 0.55, metalness: 0.4 })
  );
  shell.scale.set(18, 12, 18);
  room.add(shell);
  const white = new THREE.MeshBasicMaterial({ color: 0xeef3ff });
  const blue = new THREE.MeshBasicMaterial({ color: 0x2f6dff });
  const violet = new THREE.MeshBasicMaterial({ color: 0x7a5cff });
  const a = new THREE.Mesh(geo, white);
  a.scale.set(6, 0.4, 2);
  a.position.set(0, 5.2, -2);
  const b = new THREE.Mesh(geo, blue);
  b.scale.set(0.3, 3, 3);
  b.position.set(-6, 1, 2);
  const c = new THREE.Mesh(geo, violet);
  c.scale.set(2.2, 0.25, 2.2);
  c.position.set(4, -1, 3);
  room.add(a, b, c);
  room.add(new THREE.PointLight(0xffffff, 40, 30));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(room, 0.04).texture;
  pmrem.dispose();
  return tex;
}

function buildHero(quality) {
  const group = new THREE.Group();
  const spin = new THREE.Group();
  const seg = quality >= 2 ? 96 : 48;
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(1.05, seg, seg),
    new THREE.MeshPhysicalMaterial({
      transmission: quality >= 2 ? 1 : 0.92,
      thickness: 1.5,
      roughness: 0.04,
      metalness: 0,
      ior: 1.45,
      iridescence: quality >= 2 ? 0.85 : 0,
      iridescenceIOR: 1.3,
      iridescenceThicknessRange: [80, 360],
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      attenuationColor: new THREE.Color("#3d6dff"),
      attenuationDistance: 0.85,
      envMapIntensity: 1.6,
      transparent: true,
    })
  );
  spin.add(glass);
  const ribbons = new THREE.Group();
  const colors = [0x8eb7ff, 0xc4b6ff, 0xf4f7ff];
  for (let i = 0; i < 3; i++) {
    const pts = [];
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + i;
      const r = 0.45 + (k % 3) * 0.08;
      pts.push(new THREE.Vector3(Math.cos(a) * r, (k - 5) * 0.09, Math.sin(a * 1.3) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 64, 0.012, 6, false),
      new THREE.MeshBasicMaterial({ color: colors[i], toneMapped: false })
    );
    ribbons.add(tube);
  }
  spin.add(ribbons);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.32, 0.006, 12, 140),
    new THREE.MeshBasicMaterial({ color: 0xb7d4ff, toneMapped: false })
  );
  ring.rotation.x = 1.15;
  group.add(spin, ring);
  const rim = new THREE.PointLight(0x4d7dff, 6, 8, 2);
  rim.position.set(1.5, 0.4, 1.2);
  group.add(rim);
  return { group, spin, ribbons, ring };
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
function frameGeo(w, h, d, r, inset) {
  const s = roundedShape(w, h, r);
  const hole = roundedShape(w - inset * 2, h - inset * 2, Math.max(0.05, r - inset));
  s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -d / 2);
  return geo;
}
function roundedGeo(w, h, d, r) {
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
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: Math.min(0.02, d * 0.45),
    bevelSize: r * 0.42,
    bevelSegments: 4,
    curveSegments: 8,
  });
  geo.translate(0, 0, -d / 2);
  return geo;
}

function buildPhone(map, quality, icon) {
  const group = new THREE.Group();
  const pivot = new THREE.Group();
  const metal = new THREE.MeshPhysicalMaterial({
    color: 0xd5dbe6,
    metalness: 1,
    roughness: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.35,
  });
  const black = new THREE.MeshPhysicalMaterial({
    color: 0x07080c,
    metalness: 0.45,
    roughness: 0.32,
    clearcoat: 0.6,
    envMapIntensity: 0.8,
  });
  const shell = new THREE.Mesh(roundedGeo(0.76, 1.62, 0.072, 0.12), metal);
  const screenMat = new THREE.MeshBasicMaterial({
    map: map || null,
    color: map ? 0xffffff : 0x071422,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 1.46), screenMat);
  screen.position.z = 0.08;
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.66, 1.42),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0,
      roughness: 0.02,
      transparent: true,
      opacity: 0.08,
      envMapIntensity: 1.2,
      depthWrite: false,
    })
  );
  glass.position.z = 0.086;
  const island = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.022, 0.09, 4, 10),
    new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.35, metalness: 0.2 })
  );
  island.rotation.z = Math.PI / 2;
  island.position.set(0, 0.62, 0.092);
  const bump = new THREE.Mesh(roundedGeo(0.3, 0.34, 0.02, 0.06), metal);
  bump.position.set(-0.16, 0.5, -0.05);
  function lens(x, y) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.006, 8, 20), metal);
    const dot = new THREE.Mesh(
      new THREE.CircleGeometry(0.03, 20),
      new THREE.MeshStandardMaterial({ color: 0x07111c, metalness: 0.7, roughness: 0.08, emissive: 0x16386e, emissiveIntensity: 0.5 })
    );
    dot.position.z = 0.008;
    g.add(ring, dot);
    g.position.set(x, y, -0.064);
    return g;
  }
  const button = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.028), metal);
  button.position.set(0.4, 0.18, 0);
  pivot.add(shell, screen, glass, island, bump, lens(-0.22, 0.56), lens(-0.1, 0.56), lens(-0.16, 0.42), button);
  if (icon) {
    const tile = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.42),
      new THREE.MeshBasicMaterial({ map: icon, transparent: true })
    );
    tile.position.z = 0.058;
    pivot.add(tile);
  }
  const rim = new THREE.PointLight(0x3d7eff, 1.4, 7, 2);
  rim.position.set(-1.3, 0.3, -0.4);
  const rim2 = new THREE.PointLight(0x7a5cff, 0.8, 6, 2);
  rim2.position.set(1.2, -0.2, -0.2);
  group.add(pivot, rim, rim2);
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.9;
  group.add(shadow);
  return { group, pivot, screen, baseMap: map || null };
}

function buildCity(count, glass) {
  const geo = new THREE.BoxGeometry(0.55, 0.55, 0.55);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x9fd0ff,
    metalness: 0.92,
    roughness: 0.08,
    transmission: 0,
    thickness: 0.4,
    transparent: false,
    opacity: 1,
    emissive: new THREE.Color("#2f6dff"),
    emissiveIntensity: 0.55,
    envMapIntensity: 1.3,
    iridescence: glass ? 0.4 : 0,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const home = [];
  const scatter = [];
  const dummy = new THREE.Object3D();
  const n = Math.ceil(Math.cbrt(count));
  for (let i = 0; i < count; i++) {
    const x = (i % n) - (n - 1) / 2;
    const y = Math.floor(i / n) % n - (n - 1) / 2;
    const z = Math.floor(i / (n * n)) - 0.5;
    home.push(new THREE.Vector3(x * 0.85, y * 0.85, z * 0.85));
    scatter.push(new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 6));
    dummy.position.copy(scatter[i]);
    dummy.rotation.set(Math.random(), Math.random(), 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  const group = new THREE.Group();
  group.add(mesh);
  return {
    group,
    update(t, time) {
      const k = smooth(t);
      for (let i = 0; i < count; i++) {
        dummy.position.lerpVectors(scatter[i], home[i], k);
        dummy.rotation.set(time * 0.15 + i, time * 0.1, 0);
        dummy.scale.setScalar(0.55 + k * 0.45);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      group.rotation.y = time * 0.05;
    },
  };
}

function buildGallery(portraitMap) {
  const group = new THREE.Group();
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 10),
    new THREE.MeshStandardMaterial({ color: 0x070b14, metalness: 1, roughness: 0.16, envMapIntensity: 1 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.15;
  group.add(floor);
  const slatMat = new THREE.MeshStandardMaterial({ color: 0xd5def0, emissive: 0xd5def0, emissiveIntensity: 0.7, roughness: 0.3 });
  for (let i = 0; i < 7; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(8, 0.035, 0.12), slatMat);
    slat.position.set(0, 2.4, -1.5 + i * 0.55);
    group.add(slat);
  }
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 4.2),
    new THREE.MeshStandardMaterial({ color: 0x070910, roughness: 0.9 })
  );
  wall.position.set(0, 0.7, -2.8);
  group.add(wall);
  function frame(x, withPhoto) {
    const g = new THREE.Group();
    const border = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.7, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xcfd6e4, metalness: 0.85, roughness: 0.22, emissive: 0x1a2744, emissiveIntensity: 0.4 })
    );
    g.add(border);
    if (withPhoto) {
      const photo = new THREE.Mesh(
        new THREE.PlaneGeometry(1.18, 1.18),
        new THREE.MeshStandardMaterial({ map: portraitMap, roughness: 0.62, metalness: 0 })
      );
      photo.position.z = 0.03;
      g.add(photo);
    } else {
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.18, 1.32),
        new THREE.MeshBasicMaterial({ color: 0x0b1833 })
      );
      glow.position.z = 0.03;
      g.add(glow);
    }
    const spot = new THREE.SpotLight(0xf4f7ff, 8, 6, 0.45, 0.4, 1);
    spot.position.set(0, 1.5, 0.8);
    spot.target.position.set(0, 0, 0);
    g.add(spot, spot.target);
    g.position.set(x, 0.35, -1.7);
    return g;
  }
  const frames = [frame(-2.35, false), frame(0, false), frame(2.35, true)];
  frames.forEach((f) => group.add(f));
  return {
    group,
    update(t) {
      frames.forEach((f, i) => {
        const focus = 1 - Math.abs(t * 2 - i);
        f.scale.setScalar(0.92 + clamp(focus, 0, 1) * 0.1);
      });
    },
  };
}

function buildField(count) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 8;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 4;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 4;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.4, "rgba(150,190,255,0.8)");
  grd.addColorStop(1, "rgba(80,120,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c);
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      map,
      color: 0xc5d8ff,
      size: 0.045,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    })
  );
  return {
    points,
    update(time) {
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i++) arr[i * 3 + 1] += Math.sin(time + i) * 0.0008;
      geo.attributes.position.needsUpdate = true;
    },
  };
}

function buildBloom(renderer) {
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geo = new THREE.PlaneGeometry(2, 2);
  let colorRT, brightRT, blurA, blurB;
  const brightMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }",
    fragmentShader: "uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; float l=dot(c,vec3(0.2126,0.7152,0.0722)); gl_FragColor=vec4(c*smoothstep(0.68,1.15,l),1.0); }",
  });
  const blurMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, dir: { value: new THREE.Vector2(1, 0) }, texel: { value: new THREE.Vector2() } },
    vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }",
    fragmentShader: "uniform sampler2D tDiffuse; uniform vec2 dir, texel; varying vec2 vUv; void main(){ vec2 o=dir*texel; vec3 c=texture2D(tDiffuse,vUv).rgb*0.227; c+=texture2D(tDiffuse,vUv+o*1.4).rgb*0.194; c+=texture2D(tDiffuse,vUv-o*1.4).rgb*0.194; c+=texture2D(tDiffuse,vUv+o*3.3).rgb*0.122; c+=texture2D(tDiffuse,vUv-o*3.3).rgb*0.122; gl_FragColor=vec4(c,1.0); }",
  });
  const compMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, tBloom: { value: null }, uTime: { value: 0 } },
    toneMapped: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }",
    fragmentShader: `
      uniform sampler2D tDiffuse, tBloom; uniform float uTime; varying vec2 vUv;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
      void main(){
        vec3 base=texture2D(tDiffuse,vUv).rgb;
        vec3 bloom=texture2D(tBloom,vUv).rgb;
        vec3 col=aces(base*1.02+bloom*0.85);
        col=mix(col, col*vec3(0.9,0.95,1.08), 0.35);
        float e=smoothstep(0.35,0.95,length(vUv-0.5));
        col*=1.0-e*0.45;
        float n=fract(sin(dot(vUv*vec2(uTime*0.2,2.0),vec2(12.9898,78.233)))*43758.5453);
        col+=(n-0.5)*0.02;
        gl_FragColor=vec4(col,1.0);
      }`,
  });
  const post = new THREE.Scene();
  const bright = new THREE.Mesh(geo, brightMat);
  const blur = new THREE.Mesh(geo, blurMat);
  const comp = new THREE.Mesh(geo, compMat);
  function makeRT(w, h) {
    return new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: true });
  }
  function resize(w, h) {
    [colorRT, brightRT, blurA, blurB].forEach((rt) => rt && rt.dispose());
    colorRT = makeRT(w, h);
    const hw = Math.max(2, w >> 1);
    const hh = Math.max(2, h >> 1);
    brightRT = makeRT(hw, hh);
    blurA = makeRT(hw, hh);
    blurB = makeRT(hw, hh);
    blurMat.uniforms.texel.value.set(1.4 / hw, 1.4 / hh);
  }
  resize(64, 64);
  function pass(target, mesh) {
    while (post.children.length) post.remove(post.children[0]);
    post.add(mesh);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(post, ortho);
  }
  return {
    resize,
    render(scene, camera, time) {
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setRenderTarget(colorRT);
      renderer.clear();
      renderer.render(scene, camera);
      brightMat.uniforms.tDiffuse.value = colorRT.texture;
      pass(brightRT, bright);
      blurMat.uniforms.tDiffuse.value = brightRT.texture;
      blurMat.uniforms.dir.value.set(1, 0);
      pass(blurA, blur);
      blurMat.uniforms.tDiffuse.value = blurA.texture;
      blurMat.uniforms.dir.value.set(0, 1);
      pass(blurB, blur);
      compMat.uniforms.tDiffuse.value = colorRT.texture;
      compMat.uniforms.tBloom.value = blurB.texture;
      compMat.uniforms.uTime.value = time;
      pass(null, comp);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
    },
  };
}
