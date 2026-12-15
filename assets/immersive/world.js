// One camera path through a dark room. Screens come from ./screens.js.
import * as THREE from "three";
import { SCREENS } from "./screens.js?v=3";

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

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
  renderer.toneMappingExposure = 1.08;
  renderer.setClearColor(0x070708, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070708);
  scene.fog = new THREE.FogExp2(0x070708, 0.028);
  scene.environment = buildEnv(renderer);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.08, 60);
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const wantPos = new THREE.Vector3();
  const wantLook = new THREE.Vector3();

  scene.add(new THREE.AmbientLight(0xc8c2b4, 0.22));
  const key = new THREE.DirectionalLight(0xfff6ea, 2.1);
  key.position.set(3.2, 4.4, 5);
  scene.add(key);
  const rim = new THREE.PointLight(0x6d8cff, 6, 14, 2);
  rim.position.set(-2.2, 1.2, 2);
  scene.add(rim);

  const loader = new THREE.TextureLoader();
  function loadTex(url) {
    if (!url) return null;
    const t = loader.load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      tex.needsUpdate = true;
    });
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const orb = buildOrb(quality);
  scene.add(orb.group);
  let works = null;
  function ensureWorks() {
    if (works) return;
    works = {
      ruby: buildCluster("ruby", loadTex, quality),
      pf: buildCluster("pf", loadTex, quality),
      aios: buildCluster("aios", loadTex, quality),
    };
    Object.values(works).forEach((g) => scene.add(g));
  }
  if (capture) ensureWorks();
  else setTimeout(ensureWorks, 1400);
  addRoom(scene, quality);

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let fpsEma = 60;
  let last = performance.now();
  let droppedAt = performance.now() + 5000;
  const floorQ = coarse ? 0 : 1;
  let first = true;
  let running = true;
  let resolveReady;
  const ready = new Promise((res) => { resolveReady = res; });

  window.addEventListener("pointermove", (e) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  const sections = ["hero", "manifesto", "capabilities", "works", "approach", "about", "contact"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const dpr = capture ? 1.5 : Math.min(window.devicePixelRatio || 1, quality >= 2 ? 1.5 : 1.15);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.fov = w < 860 ? 38 : 30;
    camera.updateProjectionMatrix();
    window.__gl = { fps: Math.round(fpsEma), quality, dpr };
  }
  resize();
  window.addEventListener("resize", resize);

  function focusId() {
    const y = window.scrollY + window.innerHeight * 0.42;
    let id = sections[0] ? sections[0].id : "hero";
    for (const el of sections) {
      if (y >= el.getBoundingClientRect().top + window.scrollY) id = el.id;
    }
    return id;
  }
  function beatProduct() {
    const beats = [...document.querySelectorAll("#works .screen")];
    const mid = window.innerHeight * 0.46;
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
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: "instant" });
  };
  window.__scrub = (t) => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo(0, max * clamp(t, 0, 1));
  };

  const stations = {
    hero: 0, manifesto: -12, capabilities: -24, works: -40,
    approach: -78, about: -90, contact: -102,
  };
  const workZ = { ruby: -40, pf: -52, aios: -64 };

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    fpsEma = fpsEma * 0.9 + (1 / Math.max(0.008, dt)) * 0.1;
    if (!capture && now > droppedAt && fpsEma < 24 && quality > floorQ) {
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
    const product = beatProduct();
    const z = id === "works" ? (workZ[product] || -40) : (stations[id] ?? 0);
    const dist = mobile ? 7.2 : 6.1;
    wantPos.set(pointer.x * 0.12, (mobile ? 0.7 : 0.28) - pointer.y * 0.05, z + dist);
    wantLook.set(id === "works" ? (mobile ? 0.05 : 0.7) : (id === "hero" ? 0.35 : 0.15), mobile ? 0.35 : 0.05, z);
    const follow = capture ? 1 : 0.1;
    camPos.lerp(wantPos, follow);
    camLook.lerp(wantLook, follow);
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    const places = {
      hero: [mobile ? 0.02 : 1.45, mobile ? 1.05 : 0.12, 0, mobile ? 0.58 : 0.86],
      manifesto: [mobile ? 0.1 : 1.15, 0.15, -12, 0.72],
      capabilities: [mobile ? 0 : 1.5, 0.85, -24, 0.42],
      works: [mobile ? 1.15 : 1.35, -1.45, z - 1.6, 0.1],
      approach: [mobile ? 0.2 : 1.4, 0.2, -78, 0.34],
      about: [mobile ? 0.4 : 1.6, 0.35, -90, 0.28],
      contact: [mobile ? 0.1 : 0.9, 0.25, -102, 0.55],
    };
    const p = places[id] || places.hero;
    orb.group.position.set(p[0] + pointer.x * 0.06, p[1], p[2]);
    orb.group.scale.setScalar(p[3] * (1 + Math.sin(time * 0.5) * 0.012));
    orb.spin.rotation.y = time * 0.12 + pointer.x * 0.28;
    orb.spin.rotation.x = Math.sin(time * 0.35) * 0.08 + pointer.y * 0.1;
    if (orb.caustic) orb.caustic.uniforms.uTime.value = time;

    if (id === "works" || id === "approach") ensureWorks();
    if (works) Object.entries(works).forEach(([key, group]) => {
      const on = id === "works" && product === key;
      group.visible = on;
      if (!on) return;
      group.position.set(mobile ? 0.02 : 0.85, mobile ? 0.55 : 0.02, workZ[key]);
      group.rotation.y = pointer.x * 0.08 + Math.sin(time * 0.2) * 0.03;
      const watch = group.userData.watch;
      const maps = group.userData.watchMaps;
      if (watch && maps && maps.length > 1) {
        const frame = Math.floor(time / 2.4) % maps.length;
        if (watch.material.map !== maps[frame]) watch.material.map = maps[frame];
      }
    });

    renderer.render(scene, camera);
    if (first) { first = false; resolveReady(); }
  }
  requestAnimationFrame(frame);
  return { ready, stop() { running = false; } };
}

function buildEnv(renderer) {
  const room = new THREE.Scene();
  const geo = new THREE.BoxGeometry();
  const shell = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    side: THREE.BackSide, color: 0x0c0c10, roughness: 0.7, metalness: 0.15,
  }));
  shell.scale.set(14, 8, 14);
  room.add(shell);
  const ivory = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xf4efe4 }));
  ivory.scale.set(5, 0.25, 1.4);
  ivory.position.set(0, 3.4, -1);
  const blue = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x2c4dff }));
  blue.scale.set(0.3, 3.2, 2);
  blue.position.set(-5, 0.4, 1);
  const violet = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x6a3dff }));
  violet.scale.set(1.6, 0.2, 1.2);
  violet.position.set(3.5, -0.4, 2);
  room.add(ivory, blue, violet, new THREE.PointLight(0xfff4e4, 40, 24), new THREE.PointLight(0x4466ff, 22, 18));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(room, 0.04).texture;
  pmrem.dispose();
  return tex;
}

function buildOrb(quality) {
  const group = new THREE.Group();
  const spin = new THREE.Group();
  const seg = quality >= 2 ? 96 : 48;
  const causticMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: "varying vec3 vN; varying vec3 vP; void main(){ vN=normalize(normal); vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: `
      uniform float uTime; varying vec3 vN; varying vec3 vP;
      void main(){
        vec3 p=normalize(vP);
        float w1=sin(p.x*7.0+uTime*0.7)*sin(p.y*6.0-uTime*0.5);
        float w2=sin((p.y+p.z)*8.0-uTime*0.4)*sin(p.x*5.0+uTime*0.6);
        float c=smoothstep(0.05,0.72,w1*w2);
        vec3 warm=vec3(0.96,0.90,0.78);
        vec3 cool=vec3(0.35,0.48,0.95);
        vec3 col=mix(cool,warm,c);
        float edge=pow(1.0-abs(dot(vN,vec3(0.0,0.0,1.0))),1.6);
        gl_FragColor=vec4(col*(0.22+c*0.85)*edge,0.9);
      }`,
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.58, seg, seg), causticMat);
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(0.92, seg, seg),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transmission: 1,
      thickness: 1.8,
      roughness: 0.03,
      metalness: 0,
      ior: 1.5,
      iridescence: 0.35,
      iridescenceIOR: 1.28,
      iridescenceThicknessRange: [140, 420],
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.22,
      envMapIntensity: 1.5,
      attenuationColor: new THREE.Color("#c9d6f2"),
      attenuationDistance: 2.1,
    })
  );
  glass.material.depthWrite = false;
  const fresnel = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 vN; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }",
    fragmentShader: "varying vec3 vN; varying vec3 vW; void main(){ float f=pow(1.0-abs(dot(normalize(vN),normalize(cameraPosition-vW))),3.0); gl_FragColor=vec4(mix(vec3(1.0,0.96,0.9), vec3(0.55,0.68,1.0), f)*f*0.9, f); }",
  });
  spin.add(core, glass, new THREE.Mesh(new THREE.SphereGeometry(0.96, seg, seg), fresnel));
  const chrome = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.045, 20, 180),
    new THREE.MeshPhysicalMaterial({ color: 0xe7e2d8, metalness: 1, roughness: 0.16, clearcoat: 0.6, envMapIntensity: 1.6 })
  );
  chrome.rotation.x = 1.15;
  group.add(spin, chrome);
  return { group, spin, caustic: causticMat };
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
    depth: d, bevelEnabled: true, bevelThickness: 0.012, bevelSize: r * 0.28, bevelSegments: 2, curveSegments: 6,
  });
  geo.translate(0, 0, -d / 2);
  return geo;
}

function buildPhone(map, s = 1) {
  const metal = new THREE.MeshPhysicalMaterial({ color: 0xc5c8ce, metalness: 1, roughness: 0.24, envMapIntensity: 1.3 });
  const shell = new THREE.Mesh(roundedGeo(0.72 * s, 1.52 * s, 0.045 * s, 0.1 * s), metal);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.6 * s, 1.28 * s),
    new THREE.MeshBasicMaterial({ map, toneMapped: false })
  );
  screen.position.z = 0.07 * s;
  const g = new THREE.Group();
  g.add(shell, screen);
  return g;
}

function buildWatch(map) {
  const metal = new THREE.MeshPhysicalMaterial({ color: 0xd5d2c8, metalness: 1, roughness: 0.22, envMapIntensity: 1.2 });
  const body = new THREE.Mesh(roundedGeo(0.52, 0.64, 0.06, 0.12), metal);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.4, 0.477),
    new THREE.MeshBasicMaterial({ map, toneMapped: false })
  );
  screen.position.z = 0.05;
  const g = new THREE.Group();
  g.add(body, screen);
  return g;
}

function buildCard(map, i) {
  const hero = i === 0;
  const w = hero ? 0.7 : 0.46;
  const h = hero ? 1.05 : 0.7;
  const g = new THREE.Group();
  const frame = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshPhysicalMaterial({ color: 0xe8e2d4, metalness: 0.75, roughness: 0.28, envMapIntensity: 1.1 })
  );
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.9, h * 0.9),
    new THREE.MeshBasicMaterial({ map, toneMapped: false })
  );
  face.position.z = 0.012;
  g.add(frame, face);
  const spots = [
    [0.92, -0.02, 0.48],
    [1.38, 0.58, -0.02],
    [1.32, -0.62, 0.08],
  ];
  const spot = spots[i] || spots[0];
  g.position.set(spot[0], spot[1], spot[2]);
  g.rotation.y = hero ? -0.25 : -0.55 - i * 0.12;
  g.rotation.z = hero ? 0.02 : (i - 1) * 0.06;
  return g;
}

function buildCluster(key, loadTex, quality) {
  const spec = SCREENS[key];
  const group = new THREE.Group();
  const phone = buildPhone(loadTex(spec.phone[0]));
  phone.rotation.y = -0.18;
  group.add(phone);
  if (spec.phone[1]) {
    const back = buildPhone(loadTex(spec.phone[1]), 0.82);
    back.position.set(-0.85, 0.08, -0.45);
    back.rotation.y = 0.55;
    group.add(back);
  }
  const orbit = spec.orbit || [];
  orbit.forEach((url, i) => {
    const mini = buildPhone(loadTex(url), 0.34);
    const n = Math.max(1, orbit.length - 1);
    const a = -0.85 + (i / n) * 1.7;
    mini.position.set(Math.sin(a) * 0.85, 1.05, -0.62 + Math.cos(a) * 0.12);
    mini.rotation.y = -0.2 - a * 0.15;
    group.add(mini);
  });
  let watchScreen = null;
  const watchMaps = [];
  if (spec.watch[0]) {
    spec.watch.forEach((url) => watchMaps.push(loadTex(url)));
    const watch = buildWatch(watchMaps[0]);
    watch.position.set(0.62, -0.35, 0.25);
    watch.rotation.y = -0.4;
    watch.rotation.z = -0.08;
    watchScreen = watch.children[1];
    group.add(watch);
  }
  (spec.cards || []).forEach((url, i) => group.add(buildCard(loadTex(url), i)));
  group.userData.watch = watchScreen;
  group.userData.watchMaps = watchMaps;
  return group;
}

function addRoom(scene, quality) {
  const grid = new THREE.GridHelper(80, 40, 0x3a342c, 0x1a1916);
  grid.position.set(0, -1.55, -40);
  grid.material.transparent = true;
  grid.material.opacity = 0.35;
  scene.add(grid);
  const beam = new THREE.MeshBasicMaterial({
    color: 0xfff1d6, transparent: true, opacity: 0.045,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 10), beam);
    m.position.set(-1.5 + i * 1.8, 2, -10 - i * 22);
    scene.add(m);
  }
  const count = quality >= 2 ? 180 : 70;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 10;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 4;
    pos[i * 3 + 2] = -Math.random() * 90;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xf3efe6, size: 0.02, transparent: true, opacity: 0.45, depthWrite: false,
  })));
}
