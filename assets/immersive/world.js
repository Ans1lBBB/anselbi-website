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
  let quality = capture ? 2 : (coarse ? 1 : 2);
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
    const t = loader.load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      tex.needsUpdate = true;
    });
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }

  const mirrorOn = capture || (!coarse && quality >= 2);
  const hero = buildHero(quality, mirrorOn ? renderer : null);
  scene.add(hero.group);
  const clusters = {
    pf: buildCluster([loadTex(SHOT.pf[0]), loadTex(SHOT.pf[1])], false, mirrorOn ? renderer : null),
    ruby: buildCluster([
      loadTex(SHOT.ruby[0]),
      loadTex(SHOT.ruby[1]),
      loadTex("/images/screens/ruby-iphone-journal.jpg"),
    ], false, mirrorOn ? renderer : null),
    aios: buildCluster([loadTex(SHOT.icon), loadTex(SHOT.icon)], true, mirrorOn ? renderer : null),
  };
  const works = new THREE.Group();
  works.position.z = -16;
  Object.values(clusters).forEach((c) => works.add(c.group));
  scene.add(works);

  const city = buildCity(quality >= 2 ? 27 : 12);
  city.group.position.set(1.15, 0.1, -32);
  city.group.scale.setScalar(0.72);
  scene.add(city.group);

  const gallery = buildGallery(
    loadTex(SHOT.portrait),
    loadTex("/assets/video/posters/profitfairy-zh-1.jpg"),
    loadTex("/images/screens/pf-iphone-basic.jpg"),
    mirrorOn ? renderer : null
  );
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
    const dpr = capture ? 1.75 : Math.min(window.devicePixelRatio || 1, quality >= 2 ? 1.5 : 1.25);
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
    if (!capture && now > droppedAt && fpsEma < 26 && quality > floorQ) {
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
    wantPos.set(xShift * 0.1 + pointer.x * 0.1, (mobile ? 0.95 : 1.15) - pointer.y * 0.05, z + (mobile ? 7.2 : 6.2));
    wantLook.set(id === "about" ? xShift : (mobile ? 0 : 0.45), mobile ? 0.55 : 0.12, z);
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
    Object.entries(clusters).forEach(([key, cluster]) => {
      const on = product === key && id === "works";
      cluster.group.visible = on;
      if (!on) return;
      cluster.group.position.set(mobile ? 0 : 0.72, mobile ? 1.15 : 0.02, 0);
      cluster.group.rotation.y = Math.sin(time * 0.28) * 0.05 + pointer.x * 0.16;
      cluster.group.rotation.x = pointer.y * 0.04;
    });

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

function buildHero(quality, renderer) {
  const group = new THREE.Group();
  const spin = new THREE.Group();
  const seg = quality >= 2 ? 128 : 64;
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(0.92, seg, seg),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transmission: 1,
      thickness: 1.6,
      roughness: 0.03,
      metalness: 0,
      ior: 1.45,
      iridescence: 0.8,
      iridescenceIOR: 1.3,
      iridescenceThicknessRange: [120, 420],
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      attenuationColor: new THREE.Color("#7eb6ff"),
      attenuationDistance: 2.2,
      envMapIntensity: 1.4,
      transparent: true,
      opacity: 0.22,
    })
  );
  glass.material.depthWrite = false;
  glass.renderOrder = 2;
  spin.add(glass);
  const fresnel = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    vertexShader: `
      varying vec3 vN; varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      varying vec3 vN; varying vec3 vW;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW))), 2.6);
        vec3 col = mix(vec3(0.20, 0.42, 1.0), vec3(0.72, 0.62, 1.0), f);
        gl_FragColor = vec4(col * f, f);
      }
    `,
  });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.96, seg, seg), fresnel);
  shell.renderOrder = 3;
  spin.add(shell);
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 32, 32),
    new THREE.MeshBasicMaterial({
      color: 0x3d6dff,
      transparent: true,
      opacity: 0.07,
      side: THREE.BackSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  group.add(glow);
  const ribbons = new THREE.Group();
  const colors = [0x7eb6ff, 0xb9a2ff, 0xe7efff];
  for (let i = 0; i < 3; i++) {
    const pts = [];
    for (let k = 0; k < 28; k++) {
      const t = k / 28;
      const a = t * Math.PI * 2;
      const b = Math.sin(a + i * 1.4) * 0.55;
      const r = 0.5 + i * 0.05;
      pts.push(new THREE.Vector3(Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r, Math.sin(a) * Math.cos(b) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const mat = new THREE.MeshBasicMaterial({
      color: colors[i],
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    mat.color.multiplyScalar(3.2);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.018, 12, true), mat);
    tube.renderOrder = 1;
    ribbons.add(tube);
  }
  ribbons.renderOrder = 1;
  spin.add(ribbons);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xd6e6ff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  ringMat.color.multiplyScalar(1.35);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.008, 16, 280), ringMat);
  ring.rotation.x = 1.2;
  group.add(spin, ring);
  const floor = renderer ? makeMirror(renderer, 3.4, 3.4, 0.28) : glossyFloor(3.4, 3.4);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.22;
  group.add(floor);
  return { group, spin, ribbons, ring, floor };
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

function buildPhone(map, iconMode) {
  const group = new THREE.Group();
  const pivot = new THREE.Group();
  const metal = new THREE.MeshPhysicalMaterial({
    color: 0x8e959e,
    metalness: 1,
    roughness: 0.3,
    clearcoat: 0.4,
    clearcoatRoughness: 0.25,
    envMapIntensity: 1.25,
  });
  const shell = new THREE.Mesh(roundedGeo(0.74, 1.58, 0.046, 0.1), metal);
  const screenMat = new THREE.MeshBasicMaterial({
    map: iconMode ? null : map,
    color: iconMode ? 0x071018 : 0xffffff,
    toneMapped: false,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.32), screenMat);
  screen.position.z = 0.085;
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.6, 1.32),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.05,
      roughness: 0.04,
      transparent: true,
      opacity: 0.1,
      envMapIntensity: 1.5,
      depthWrite: false,
    })
  );
  glass.position.z = 0.092;
  const island = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.018, 0.08, 4, 12),
    new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.4, metalness: 0.15 })
  );
  island.rotation.z = Math.PI / 2;
  island.position.set(0, 0.54, 0.1);
  const bump = new THREE.Mesh(roundedGeo(0.28, 0.32, 0.03, 0.06), metal);
  bump.position.set(-0.14, 0.46, -0.05);
  function lens(x, y) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 8, 24), metal);
    const dot = new THREE.Mesh(
      new THREE.CircleGeometry(0.026, 20),
      new THREE.MeshStandardMaterial({ color: 0x0c1424, metalness: 0.6, roughness: 0.18, emissive: 0x1a3a6e, emissiveIntensity: 0.45 })
    );
    dot.position.z = 0.01;
    g.add(ring, dot);
    g.position.set(x, y, -0.068);
    return g;
  }
  const volume = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.22, 0.02), metal);
  volume.position.set(-0.38, 0.12, 0);
  const power = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.12, 0.02), metal);
  power.position.set(0.38, 0.28, 0);
  pivot.add(shell, screen, glass, island, bump, lens(-0.2, 0.54), lens(-0.1, 0.54), lens(-0.15, 0.4), volume, power);
  if (iconMode && map) {
    const tile = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.42),
      new THREE.MeshBasicMaterial({ map, toneMapped: false })
    );
    tile.position.z = 0.09;
    pivot.add(tile);
  }
  group.add(pivot);
  return { group, pivot };
}

function buildCluster(textures, iconMode, renderer) {
  const group = new THREE.Group();
  const poses = [
    { x: -0.78, y: 0.02, z: 0.05, ry: 2.55, rx: 0.12 },
    { x: 0.05, y: -0.02, z: 0.2, ry: -0.42, rx: 0.06 },
    { x: 0.78, y: 0.16, z: -0.05, ry: 0.38, rx: -0.05 },
  ];
  textures.forEach((tex, i) => {
    const phone = buildPhone(tex, iconMode);
    const pose = poses[i] || poses[0];
    phone.group.position.set(pose.x, pose.y, pose.z);
    phone.pivot.rotation.set(pose.rx, pose.ry, 0);
    phone.group.scale.setScalar(i === 0 ? 0.92 : 1);
    group.add(phone.group);
  });
  const floor = renderer ? makeMirror(renderer, 4.2, 3.2, 0.32) : glossyFloor(4.2, 3.2);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.95;
  group.add(floor);
  const rim = new THREE.PointLight(0x3d7eff, 3.2, 12, 2);
  rim.position.set(1.8, 0.6, 1.6);
  group.add(rim);
  return { group };
}

function crispPhoto(tex, w, h) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
  );
}

function buildCity(count) {
  const group = new THREE.Group();
  const box = new THREE.BoxGeometry(0.72, 0.72, 0.72);
  const edges = new THREE.EdgesGeometry(box);
  const homes = [];
  const scatters = [];
  const cubes = [];
  const cols = Math.ceil(Math.cbrt(count));
  for (let i = 0; i < count; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      box,
      new THREE.MeshPhysicalMaterial({
        color: 0x1a2740,
        metalness: 0.72,
        roughness: 0.22,
        clearcoat: 1,
        clearcoatRoughness: 0.15,
        envMapIntensity: 1.1,
        emissive: 0x1a3d86,
        emissiveIntensity: 0.28 + (i % 5) * 0.1,
        transparent: false,
      })
    );
    const line = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({
        color: i % 3 === 0 ? 0xe4d8ff : 0xd6e8ff,
        transparent: true,
        opacity: 0.9,
        toneMapped: false,
      })
    );
    g.add(body, line);
    const x = (i % cols) - (cols - 1) / 2;
    const y = Math.floor(i / cols) % cols - (cols - 1) / 2;
    const z = Math.floor(i / (cols * cols)) - 0.5;
    homes.push(new THREE.Vector3(x * 1.2, y * 1.2, z * 1.2));
    scatters.push(new THREE.Vector3((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 4.2, (Math.random() - 0.5) * 5));
    g.position.copy(scatters[i]);
    group.add(g);
    cubes.push(g);
  }
  return {
    group,
    update(t, time) {
      const k = smooth(t);
      cubes.forEach((g, i) => {
        g.position.lerpVectors(scatters[i], homes[i], k);
        g.rotation.y = (1 - k) * i * 0.35 + time * 0.04;
      });
    },
  };
}

function buildGallery(portraitMap, pastMap, transitionMap, renderer) {
  const group = new THREE.Group();
  const floor = renderer ? makeMirror(renderer, 14, 10, 0.42) : glossyFloor(14, 10);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.2;
  group.add(floor);
  const slatMat = new THREE.MeshStandardMaterial({
    color: 0xe7eef8,
    emissive: 0xd5e2f4,
    emissiveIntensity: 1.1,
    roughness: 0.25,
  });
  for (let i = 0; i < 8; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(9, 0.03, 0.08), slatMat);
    slat.position.set(0, 2.55, -2.2 + i * 0.42);
    group.add(slat);
  }
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 4.4),
    new THREE.MeshStandardMaterial({ color: 0x070910, roughness: 0.92 })
  );
  wall.position.set(0, 0.7, -3.2);
  group.add(wall);
  function frame(x, photo, w, h) {
    const g = new THREE.Group();
    const border = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.05),
      new THREE.MeshStandardMaterial({
        color: 0xd5dce8,
        metalness: 0.8,
        roughness: 0.28,
        emissive: 0x243656,
        emissiveIntensity: 0.55,
      })
    );
    g.add(border);
    const pic = crispPhoto(photo, w, h);
    pic.position.z = 0.04;
    g.add(pic);
    const spot = new THREE.SpotLight(0xf7f9ff, 4, 7, 0.5, 0.55, 1);
    spot.position.set(0, 1.6, 1.1);
    spot.target.position.set(0, 0, 0);
    g.add(spot, spot.target);
    g.position.set(x, 0.25, -2.4);
    return g;
  }
  const frames = [
    frame(-2.7, pastMap, 0.95, 1.62),
    frame(0, transitionMap, 0.78, 1.68),
    frame(2.7, portraitMap, 1.28, 1.28),
  ];
  frames.forEach((f) => group.add(f));
  return {
    group,
    update(t) {
      frames.forEach((f, i) => {
        const focus = 1 - Math.abs(t * 2 - i);
        f.scale.setScalar(0.94 + clamp(focus, 0, 1) * 0.08);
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
    fragmentShader: "uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; float l=dot(c,vec3(0.2126,0.7152,0.0722)); gl_FragColor=vec4(c*smoothstep(1.25,2.1,l),1.0); }",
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
        vec3 col=aces(base*1.0+bloom*0.42);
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
      blurMat.uniforms.tDiffuse.value = blurB.texture;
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

let renderingMirror = false;

function glossyFloor(w, h) {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ color: 0x070b14, metalness: 1, roughness: 0.22, envMapIntensity: 1 })
  );
}

function makeMirror(renderer, w, h, opacity) {
  const rt = new THREE.WebGLRenderTarget(640, 640);
  const virtualCamera = new THREE.PerspectiveCamera();
  const textureMatrix = new THREE.Matrix4();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: rt.texture },
      textureMatrix: { value: textureMatrix },
      uOpacity: { value: opacity },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform mat4 textureMatrix;
      varying vec4 vUvR;
      void main() {
        vUvR = textureMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uOpacity;
      varying vec4 vUvR;
      void main() {
        vec4 c = texture2DProj(tDiffuse, vUvR);
        gl_FragColor = vec4(c.rgb, uOpacity);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  const reflectorWorldPosition = new THREE.Vector3();
  const cameraWorldPosition = new THREE.Vector3();
  const rotationMatrix = new THREE.Matrix4();
  const normal = new THREE.Vector3();
  const view = new THREE.Vector3();
  const lookAtPosition = new THREE.Vector3();
  const target = new THREE.Vector3();
  const reflectorPlane = new THREE.Plane();
  const clipPlane = new THREE.Vector4();
  const q = new THREE.Vector4();
  mesh.onBeforeRender = function (r, scene, camera) {
    if (renderingMirror || !mesh.visible) return;
    renderingMirror = true;
    reflectorWorldPosition.setFromMatrixPosition(mesh.matrixWorld);
    cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld);
    rotationMatrix.extractRotation(mesh.matrixWorld);
    normal.set(0, 0, 1).applyMatrix4(rotationMatrix);
    view.subVectors(reflectorWorldPosition, cameraWorldPosition);
    if (view.dot(normal) > 0) {
      renderingMirror = false;
      return;
    }
    view.reflect(normal).negate();
    view.add(reflectorWorldPosition);
    rotationMatrix.extractRotation(camera.matrixWorld);
    lookAtPosition.set(0, 0, -1).applyMatrix4(rotationMatrix).add(cameraWorldPosition);
    target.subVectors(reflectorWorldPosition, lookAtPosition);
    target.reflect(normal).negate();
    target.add(reflectorWorldPosition);
    virtualCamera.position.copy(view);
    virtualCamera.up.set(0, 1, 0).applyMatrix4(rotationMatrix);
    virtualCamera.up.reflect(normal);
    virtualCamera.lookAt(target);
    virtualCamera.near = camera.near;
    virtualCamera.far = camera.far;
    virtualCamera.updateMatrixWorld();
    virtualCamera.projectionMatrix.copy(camera.projectionMatrix);
    textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    textureMatrix.multiply(virtualCamera.projectionMatrix);
    textureMatrix.multiply(virtualCamera.matrixWorldInverse);
    textureMatrix.multiply(mesh.matrixWorld);
    reflectorPlane.setFromNormalAndCoplanarPoint(normal, reflectorWorldPosition);
    reflectorPlane.applyMatrix4(virtualCamera.matrixWorldInverse);
    clipPlane.set(reflectorPlane.normal.x, reflectorPlane.normal.y, reflectorPlane.normal.z, reflectorPlane.constant);
    const proj = virtualCamera.projectionMatrix;
    q.x = (Math.sign(clipPlane.x) + proj.elements[8]) / proj.elements[0];
    q.y = (Math.sign(clipPlane.y) + proj.elements[9]) / proj.elements[5];
    q.z = -1;
    q.w = (1 + proj.elements[10]) / proj.elements[14];
    clipPlane.multiplyScalar(2 / clipPlane.dot(q));
    proj.elements[2] = clipPlane.x;
    proj.elements[6] = clipPlane.y;
    proj.elements[10] = clipPlane.z + 1;
    proj.elements[14] = clipPlane.w;
    mesh.visible = false;
    const prev = r.getRenderTarget();
    r.setRenderTarget(rt);
    r.clear();
    r.render(scene, virtualCamera);
    r.setRenderTarget(prev);
    mesh.visible = true;
    renderingMirror = false;
  };
  return mesh;
}
