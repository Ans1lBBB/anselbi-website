// One camera path. Orb, then a single phone, then quiet black.
import * as THREE from "three";

const SHOT = {
  ruby: "/images/screens/ruby-iphone-today.jpg",
  pf: "/images/screens/pf-iphone-basic.jpg",
  aios: "/assets/video/posters/aiossea-en-merge.jpg",
};

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }

export function start(canvas, opts) {
  return create(canvas, opts || {}).ready;
}

function create(canvas, opts) {
  const capture = opts.capture === true;
  const coarse = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 860;
  let quality = capture ? 2 : (coarse ? 1 : 2);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality >= 2,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.environment = buildEnv(renderer);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.08, 40);
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const wantPos = new THREE.Vector3();
  const wantLook = new THREE.Vector3();

  scene.add(new THREE.AmbientLight(0x9eb0d4, 0.28));
  const key = new THREE.DirectionalLight(0xf4f7ff, 1.8);
  key.position.set(2.4, 3.2, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x6ea2ff, 0.7);
  rim.position.set(-3, 1, -1);
  scene.add(rim);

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
    return t;
  }

  const hero = buildOrb(quality);
  scene.add(hero.group);
  const rig = buildRig(
    loadTex(SHOT.ruby),
    loadTex("/images/screens/ruby-iphone-wellness.jpg")
  );
  const sets = {
    ruby: [loadTex(SHOT.ruby), loadTex("/images/screens/ruby-iphone-wellness.jpg"), false],
    pf: [loadTex(SHOT.pf), loadTex("/images/screens/pf-iphone-fee.jpg"), false],
    aios: [loadTex(SHOT.aios), loadTex("/images/AIOS_icon.png"), true],
  };
  scene.add(rig.group);
  addStage(scene, quality);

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

  const sections = ["hero", "services", "works", "process", "contact"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const dpr = capture ? 1.5 : Math.min(window.devicePixelRatio || 1, quality >= 2 ? 1.5 : 1.15);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.fov = w < 860 ? 38 : 32;
    camera.updateProjectionMatrix();
    window.__gl = { fps: Math.round(fpsEma), quality, dpr };
  }
  resize();
  window.addEventListener("resize", resize);

  function focusId() {
    const y = window.scrollY + window.innerHeight * 0.42;
    let id = sections[0] ? sections[0].id : "hero";
    for (const el of sections) {
      const top = el.getBoundingClientRect().top + window.scrollY;
      if (y >= top) id = el.id;
    }
    return id;
  }
  function beatProduct() {
    const beats = [...document.querySelectorAll("#works .screen")];
    const mid = window.innerHeight * 0.45;
    let best = beats[0];
    let bestD = Infinity;
    beats.forEach((el) => {
      const r = el.getBoundingClientRect();
      const d = Math.abs(r.top + r.height * 0.35 - mid);
      if (d < bestD) { best = el; bestD = d; }
    });
    return best ? best.dataset.product : "ruby";
  }

  window.__go = (id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top, behavior: "instant" });
  };
  window.__scrub = (t) => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo(0, max * clamp(t, 0, 1));
  };

  const stations = { hero: 0, services: -14, works: -28, process: -42, contact: -56 };
  const orbAt = {
    hero: [0.72, 0.06, 0, 0.92],
    services: [1.35, 1.05, -14, 0.46],
    works: [1.15, -0.95, -29.6, 0.18],
    process: [1.55, 0.35, -42, 0.28],
    contact: [0.2, 0.45, -56, 0.4],
  };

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
    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;
    const id = focusId();
    document.body.dataset.scene = id;
    const mobile = window.innerWidth < 860;
    const z = stations[id] ?? 0;
    const dist = mobile ? 6.6 : 5.6;
    wantPos.set(pointer.x * 0.08, (mobile ? 0.55 : 0.35) - pointer.y * 0.04, z + dist);
    const lookX = id === "works" ? (mobile ? 0.12 : 0.85) : id === "hero" ? -0.15 : 0.1;
    wantLook.set(lookX, mobile ? 0.35 : 0.02, z);
    const follow = capture ? 1 : 0.12;
    camPos.lerp(wantPos, follow);
    camLook.lerp(wantLook, follow);
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    const spot = orbAt[id] || orbAt.hero;
    const ox = mobile && id === "hero" ? 0.95 : spot[0];
    const oy = mobile && id === "hero" ? 0.72 : spot[1];
    hero.group.position.set(ox + pointer.x * 0.08, oy, spot[2]);
    const breathe = 1 + Math.sin(time * 0.6) * 0.015;
    hero.group.scale.setScalar(spot[3] * breathe * (mobile && id === "hero" ? 0.72 : 1));
    hero.spin.rotation.y = time * 0.18 + pointer.x * 0.4;
    hero.spin.rotation.x = pointer.y * 0.16;
    hero.dust.rotation.y = time * 0.12;

    const product = beatProduct();
    rig.group.visible = id === "works";
    rig.group.position.set(mobile ? 0.08 : 0.95, mobile ? 0.55 : -0.02, -28);
    rig.group.rotation.y = pointer.x * 0.12 + Math.sin(time * 0.25) * 0.04;
    const pack = sets[product] || sets.ruby;
    rig.set(pack[0], pack[1], pack[2]);

    renderer.render(scene, camera);
    if (first) { first = false; resolveReady(); }
  }
  requestAnimationFrame(frame);
  return { ready, stop() { running = false; } };
}

function buildEnv(renderer) {
  const room = new THREE.Scene();
  const geo = new THREE.BoxGeometry();
  const shell = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ side: THREE.BackSide, color: 0x05060a, roughness: 0.6, metalness: 0.2 }));
  shell.scale.set(12, 8, 12);
  room.add(shell);
  const panel = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xe8eef8 }));
  panel.scale.set(4, 0.35, 1.2);
  panel.position.set(0, 3.2, -2);
  room.add(panel);
  const blue = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x2d6bff }));
  blue.scale.set(0.35, 3.4, 2.4);
  blue.position.set(-4.5, 0.2, 1);
  const violet = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x7a4dff }));
  violet.scale.set(2.2, 0.28, 1.6);
  violet.position.set(3.2, 1.4, -1.5);
  room.add(blue, violet);
  room.add(new THREE.PointLight(0x4d7dff, 30, 20));
  room.add(new THREE.PointLight(0x8a5cff, 18, 16));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(room, 0.04).texture;
  pmrem.dispose();
  return tex;
}

function buildOrb(quality) {
  const group = new THREE.Group();
  const spin = new THREE.Group();
  const seg = quality >= 2 ? 80 : 40;
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(0.85, seg, seg),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transmission: 1,
      thickness: 1.2,
      roughness: 0.04,
      metalness: 0,
      ior: 1.45,
      iridescence: 0.55,
      iridescenceIOR: 1.3,
      iridescenceThicknessRange: [100, 320],
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.35,
      envMapIntensity: 1.2,
    })
  );
  glass.material.depthWrite = false;
  spin.add(glass);
  const fresnel = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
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
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW))), 2.8);
        gl_FragColor = vec4(vec3(0.75, 0.84, 1.0) * f * 0.85, f * 0.7);
      }
    `,
  });
  spin.add(new THREE.Mesh(new THREE.SphereGeometry(0.9, seg, seg), fresnel));
  const chrome = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.028, 16, 160),
    new THREE.MeshPhysicalMaterial({ color: 0xd5dbe6, metalness: 1, roughness: 0.18, clearcoat: 1, envMapIntensity: 1.6 })
  );
  chrome.rotation.x = 1.15;
  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.22, 0.006, 8, 180),
    new THREE.MeshBasicMaterial({ color: 0xc9dcff, transparent: true, opacity: 0.9, toneMapped: false })
  );
  glowRing.rotation.x = 1.15;
  const ribbons = new THREE.Group();
  [0x7eb6ff, 0xc4b2ff].forEach((color, i) => {
    const pts = [];
    for (let k = 0; k < 24; k++) {
      const t = k / 24;
      const a = t * Math.PI * 2;
      const b = Math.sin(a + i) * 0.45;
      const r = 0.42 + i * 0.08;
      pts.push(new THREE.Vector3(Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r, Math.sin(a) * Math.cos(b) * r));
    }
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    mat.color.multiplyScalar(2.2);
    ribbons.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 80, 0.012, 8, true), mat));
  });
  ribbons.rotation.set(0.85, 0.35, 0.2);
  spin.add(ribbons);
  const dust = new THREE.Group();
  const mote = new THREE.Mesh(
    new THREE.SphereGeometry(0.012, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xd6e4ff, toneMapped: false })
  );
  for (let i = 0; i < (quality >= 2 ? 28 : 12); i++) {
    const m = mote.clone();
    const a = Math.random() * Math.PI * 2;
    const r = 1.35 + Math.random() * 0.55;
    m.position.set(Math.cos(a) * r, (Math.random() - 0.5) * 1.4, Math.sin(a) * r);
    dust.add(m);
  }
  group.add(spin, chrome, glowRing, dust);
  const blueL = new THREE.PointLight(0x3d6dff, 6, 7, 2);
  blueL.position.set(-1.3, 0.4, 1.1);
  const vioL = new THREE.PointLight(0x7a4dff, 4, 6, 2);
  vioL.position.set(1.2, -0.2, 0.6);
  group.add(blueL, vioL);
  return { group, spin, dust };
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
function roundedGeo(w, h, d, r) {
  const geo = new THREE.ExtrudeGeometry(roundedShape(w, h, r), {
    depth: d,
    bevelEnabled: true,
    bevelThickness: Math.min(0.018, d * 0.4),
    bevelSize: r * 0.35,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.translate(0, 0, -d / 2);
  return geo;
}
function buildPhone(map) {
  const group = new THREE.Group();
  const pivot = new THREE.Group();
  const metal = new THREE.MeshPhysicalMaterial({
    color: 0xb7c0cc,
    metalness: 1,
    roughness: 0.22,
    clearcoat: 0.6,
    envMapIntensity: 1.4,
  });
  const shell = new THREE.Mesh(roundedGeo(0.78, 1.66, 0.05, 0.11), metal);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.64, 1.38),
    new THREE.MeshBasicMaterial({ map, toneMapped: false })
  );
  screen.position.z = 0.09;
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.64, 1.38),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.04,
      metalness: 0.08,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      envMapIntensity: 1.4,
    })
  );
  glass.position.z = 0.096;
  const island = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.018, 0.08, 4, 10),
    new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.4 })
  );
  island.rotation.z = Math.PI / 2;
  island.position.set(0, 0.56, 0.104);
  const tile = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.46),
    new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false })
  );
  tile.position.z = 0.1;
  tile.visible = false;
  pivot.add(shell, screen, glass, island, tile);
  group.add(pivot);
  return { group, pivot, screen, tile };
}

function paintPhone(phone, tex, icon) {
  if (icon) {
    phone.screen.material.map = null;
    phone.screen.material.color.set(0x071018);
    phone.tile.visible = true;
    phone.tile.material.map = tex;
  } else {
    phone.screen.material.map = tex;
    phone.screen.material.color.set(0xffffff);
    phone.tile.visible = false;
  }
  phone.screen.material.needsUpdate = true;
}

function buildRig(frontTex, backTex) {
  const group = new THREE.Group();
  const front = buildPhone(frontTex);
  const back = buildPhone(backTex);
  back.group.position.set(-1.05, 0.16, -0.7);
  back.pivot.rotation.y = 0.62;
  back.pivot.rotation.x = 0.05;
  back.group.scale.setScalar(0.78);
  front.pivot.rotation.y = -0.18;
  group.add(back.group, front.group);
  const edge = new THREE.PointLight(0x8eb6ff, 6, 7, 2);
  edge.position.set(-1.2, 0.55, 1.3);
  group.add(edge);
  return {
    group,
    set(a, b, iconBack) {
      paintPhone(front, a, false);
      paintPhone(back, b, !!iconBack);
    },
  };
}

function addStage(scene, quality) {
  const grid = new THREE.GridHelper(90, 45, 0x31486e, 0x18263f);
  grid.position.set(0, -1.6, -28);
  grid.material.transparent = true;
  grid.material.opacity = 0.4;
  scene.add(grid);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x3d6dff,
    transparent: true,
    opacity: 0.07,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 4; i++) {
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 9), beamMat);
    beam.position.set(-2.4 + i * 1.7, 1.1, -6 - i * 13);
    beam.rotation.y = 0.2;
    scene.add(beam);
  }
  const stars = buildField(quality >= 2 ? 240 : 90);
  stars.points.position.set(0, 0.6, -28);
  stars.points.scale.set(2.2, 1.2, 10);
  scene.add(stars.points);
}

function buildField(count) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 6;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 3;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 2;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: 0x9eb6e8, size: 0.025, transparent: true, opacity: 0.7, depthWrite: false })
  );
  return { points, update(time) { points.rotation.y = time * 0.02; } };
}
