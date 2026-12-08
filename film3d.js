/* APZ – 3D-Scroll-Film: Geländewagen im Aufbereitungsstudio (Three.js) */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const canvas = document.getElementById('filmCanvas');
const stage = canvas.parentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const SHOT = new URLSearchParams(location.search).has('shot');
const MOBILE = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !MOBILE, powerPreference: 'high-performance', preserveDrawingBuffer: SHOT });
renderer.setPixelRatio(SHOT ? 2 : Math.min(devicePixelRatio, MOBILE ? 1.25 : 1.6));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050506);
scene.fog = new THREE.Fog(0x050506, 14, 30);
const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 80);

/* ---------- Studio (wird auch für Spiegelungen genutzt) ---------- */
const S3 = Math.sqrt(3);
function buildStudio({ sunset = 0, env = false } = {}) {
  const g = new THREE.Group();
  const tubeGeo = new THREE.BoxGeometry(1, 0.05, 0.07);
  const tubeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.98, 0.95).multiplyScalar(sunset ? 1.2 : 3.2), toneMapped: false });
  // Wabendecke: Kanten von Sechsecken als Instanzen
  const R = 0.62, edges = [];
  const seen = new Set();
  for (let i = -7; i <= 7; i++) for (let j = -6; j <= 6; j++) {
    const cx = i * R * 1.5, cz = j * R * S3 + (i % 2 ? R * S3 / 2 : 0);
    if (Math.hypot(cx * 0.8, cz) > 6.2) continue;
    for (let k = 0; k < 6; k++) {
      const a0 = (k * Math.PI) / 3, a1 = ((k + 1) * Math.PI) / 3;
      const x0 = cx + R * Math.cos(a0), z0 = cz + R * Math.sin(a0), x1 = cx + R * Math.cos(a1), z1 = cz + R * Math.sin(a1);
      const key = [Math.round((x0 + x1) * 50), Math.round((z0 + z1) * 50)].join(',');
      if (seen.has(key)) continue; seen.add(key);
      edges.push([(x0 + x1) / 2, (z0 + z1) / 2, Math.atan2(z1 - z0, x1 - x0), Math.hypot(x1 - x0, z1 - z0) * 0.86]);
    }
  }
  const inst = new THREE.InstancedMesh(tubeGeo, tubeMat, edges.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  edges.forEach(([x, z, rot, len], idx) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -rot); sc.set(len, 1, 1);
    m.compose(new THREE.Vector3(x, 4.3, z), q, sc); inst.setMatrixAt(idx, m);
  });
  g.add(inst);
  // Raum
  const room = new THREE.Mesh(new THREE.BoxGeometry(26, 9, 20), new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.95, side: THREE.BackSide }));
  room.position.y = 4.4; g.add(room);
  // rote Lichtleisten an den Wänden
  const red = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.06, 0.03).multiplyScalar(sunset ? 1.2 : 4), toneMapped: false });
  [-1, 1].forEach((s) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(18, 0.06, 0.06), red);
    strip.position.set(0, 1.2, s * 9.8); g.add(strip);
    const strip2 = strip.clone(); strip2.position.y = 3.2; g.add(strip2);
  });
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 16), red); back.position.set(-12.8, 1.6, 0); g.add(back);
  // Seitliche Softbox
  const box = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(1.6), toneMapped: false }));
  box.position.set(1, 2.6, -9.7); if (env) g.add(box);
  if (sunset) {
    // offenes Tor mit Abendhimmel vor dem Auto
    const c = document.createElement('canvas'); c.width = 4; c.height = 256;
    const x = c.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#2a0c2e'); gr.addColorStop(.55, '#ff6a1f'); gr.addColorStop(.8, '#ffc26b'); gr.addColorStop(1, '#3a1a10');
    x.fillStyle = gr; x.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const door = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: new THREE.Color(2.2, 2.2, 2.2) }));
    door.position.set(12.9, 3, 0); door.rotation.y = -Math.PI / 2; g.add(door);
  }
  return g;
}
const studio = buildStudio();
scene.add(studio);

const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene(); envScene.add(buildStudio({ env: true }));
const envStudio = pmrem.fromScene(envScene, 0.02).texture;
let envSunset = null; // erst bei Bedarf berechnen (schnellerer Start)
const getSunset = () => envSunset || (envSunset = pmrem.fromScene((() => { const s = new THREE.Scene(); s.add(buildStudio({ sunset: 1, env: true })); return s; })(), 0.02).texture);
scene.environment = envStudio;

// Boden: dunkel glänzend
const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 20), new THREE.MeshPhysicalMaterial({ color: 0x08080a, roughness: 0.22, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.08 }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);

// Kontaktschatten
function radialTex(inner, outer, a = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'); const g = x.createRadialGradient(128, 128, inner, 128, 128, outer);
  g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c);
}
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.6), new THREE.MeshBasicMaterial({ map: radialTex(20, 128, .95), transparent: true, depthWrite: false }));
shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.005;

/* ---------- Auto: CarConcept (Khronos, CC BY 4.0) ---------- */
const car = new THREE.Group();
car.add(shadow);
scene.add(car);
let paints = [], headMats = [], tailMats = [], dirtMeshes = [], carReady = false, hoodPt = new THREE.Vector3(1.4, 1.0, 0);

// schwarzes APZ-Logo fürs Kennzeichen
function logoTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
  x.fillStyle = '#f4f4f2'; x.fillRect(0, 0, 1024, 512);
  x.fillStyle = '#0a0a0a';
  x.font = 'italic 900 300px "Helvetica Neue", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('APZ', 512, 220);
  x.font = '700 56px "Helvetica Neue", Arial, sans-serif'; x.fillText('AUTOPFLEGEZENTRUM', 512, 420);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; return t;
}

// Dreck: triplanar über Weltkoordinaten (Modell-UVs egal)
function dirtTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
  const rnd = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < 1100; i++) {
    const r = rnd(10, 110), px = rnd(0, 1024), py = rnd(0, 1024);
    const g = x.createRadialGradient(px, py, 0, px, py, r); const tone = rnd(40, 95);
    g.addColorStop(0, `rgba(${tone + 80},${tone + 58},${tone + 30},${rnd(.45, .9)})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  for (let i = 0; i < 7000; i++) { x.fillStyle = `rgba(${rnd(70, 125)},${rnd(55, 92)},${rnd(35, 60)},${rnd(.5, 1)})`; const s = rnd(1, 5); x.fillRect(rnd(0, 1024), rnd(0, 1024), s, s); }
  for (let i = 0; i < 30; i++) {
    const px = rnd(0, 1024), py = rnd(0, 1024), len = rnd(30, 90);
    const g = x.createLinearGradient(px, py, px, py + len); g.addColorStop(0, 'rgba(95,72,45,.75)'); g.addColorStop(1, 'rgba(95,72,45,0)');
    x.fillStyle = g; x.fillRect(px, py, rnd(2, 8), len);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const uFront = { value: 10 }, uDirt = { value: dirtTexture() };
const dirtMat = new THREE.MeshStandardMaterial({ transparent: true, roughness: 1, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
dirtMat.onBeforeCompile = (sh) => {
  sh.uniforms.uFront = uFront; sh.uniforms.uDirt = uDirt;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;')
    .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal);');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform float uFront; uniform sampler2D uDirt;')
    .replace('#include <map_fragment>', `
      if(vW.x>uFront+sin(vW.y*7.+vW.z*5.)*.12) discard;
      vec3 bw=abs(vWN); bw=pow(bw,vec3(4.)); bw/=bw.x+bw.y+bw.z;
      vec4 tx=texture2D(uDirt,vW.zy*.55)*bw.x+texture2D(uDirt,vW.xz*.55)*bw.y+texture2D(uDirt,vW.xy*.55)*bw.z;
      float low=1.-smoothstep(.2,1.3,vW.y);
      tx.a=clamp(tx.a*1.15+low*.45,0.,1.);
      diffuseColor=vec4(tx.rgb*mix(1.,.8,low),tx.a);`);
};

const loadUI = document.getElementById('filmLoad'), loadBar = loadUI && loadUI.querySelector('span');
new GLTFLoader().load('assets/model/car.glb', (gltf) => {
  const m = gltf.scene;
  // Ausrichtung automatisch finden: Länge → x, Höhe → y, Scheinwerfer vorne (+x), Dach oben
  const find = (n) => { let r = null; m.traverse((o) => { if (!r && o.name === n) r = o; }); return r; };
  const headN = find('BodyHeadlights'), roofN = find('BodyRoofPanel');
  const center = (o) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
  const angs = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  let best = null;
  for (const ax of angs) for (const ay of angs) for (const az of angs) {
    m.rotation.set(ax, ay, az); m.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(m), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    if (!(sz.x >= sz.z && sz.z >= sz.y)) continue;
    if (headN && center(headN).x < c.x) continue;
    if (roofN && center(roofN).y < c.y) continue;
    best = [ax, ay, az]; break;
  }
  if (best) m.rotation.set(...best);
  m.updateMatrixWorld(true);
  let bb = new THREE.Box3().setFromObject(m); const sz = bb.getSize(new THREE.Vector3());
  const k = 4.6 / sz.x; m.scale.setScalar(k); m.updateMatrixWorld(true);
  bb = new THREE.Box3().setFromObject(m); const c = bb.getCenter(new THREE.Vector3());
  m.position.set(-c.x, -bb.min.y, -c.z);
  car.add(m); m.updateMatrixWorld(true);

  m.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((mt) => {
      const n = mt.name || '';
      if (/^Paint/.test(n)) {
        if (mt.isMeshPhysicalMaterial) { mt.clearcoat = 1; }
        mt.envMapIntensity = 1.3; paints.push(mt);
      }
      if (n === 'License') { mt.map = logoTexture(); mt.needsUpdate = true; }
      if (n === 'Headlight') headMats.push(mt);
      if (n === 'Brakelight' || n === 'Signallight') tailMats.push(mt);
    });
    if (/Emblem/.test(o.name)) o.material = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: .4, metalness: .6 });
    // Dreck nur außen
    if (/^(Body|Wheel)/.test(o.name) && !/Interior|Under/.test(o.name)) {
      const d = new THREE.Mesh(o.geometry, dirtMat); d.renderOrder = 2; o.add(d);
      dirtMeshes.push(d);
    }
  });
  // Haubenpunkt für die Nahaufnahme per Strahl von oben finden
  const rc = new THREE.Raycaster(new THREE.Vector3(1.75, 5, 0.3), new THREE.Vector3(0, -1, 0));
  const hit = rc.intersectObject(m, true)[0]; if (hit) hoodPt.copy(hit.point);
  buildKeys();
  carReady = true;
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('car-ready')));
  if (SHOT) setTimeout(() => {
    const k = new URLSearchParams(location.search).get('shot');
    resize(); uFront.value = 3.0; const c0 = cam(0); camera.position.copy(c0.pos); camera.lookAt(c0.tgt); renderer.render(scene, camera);
    fetch('http://127.0.0.1:8812/' + k, { method: 'POST', body: canvas.toDataURL('image/jpeg', 0.82) });
  }, 300);
}, (e) => {
  if (loadBar && e.total) loadBar.style.width = `${Math.round((e.loaded / e.total) * 100)}%`;
}, () => { if (loadUI) loadUI.classList.add('is-error'); });

// Scheinwerfer-Licht (nur am Ende)
const beams = [-1, 1].map((s) => {
  const l = new THREE.SpotLight(0xfff4e6, 0, 18, 0.5, 0.6, 1.2);
  l.position.set(2.2, 0.7, s * 0.7); l.target.position.set(8, 0, s * 1.2); car.add(l, l.target); return l;
});
const warm = new THREE.DirectionalLight(0xff8a3c, 0); warm.position.set(10, 3, 2); scene.add(warm);
const key = new THREE.SpotLight(0xffffff, 110, 20, 0.75, 0.7, 1.3);
const fill = new THREE.DirectionalLight(0xffffff, 1.1); fill.position.set(6, 3, 6); scene.add(fill); key.position.set(0, 4.2, 0); key.target.position.set(0, 0, 0); scene.add(key, key.target);
scene.add(new THREE.HemisphereLight(0x334, 0x000, 0.35));

/* ---------- Sprühwasser (Hochdruck) ---------- */
function dotTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(220,235,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
const N = MOBILE ? 1200 : 3000;
const sprayGeo = new THREE.BufferGeometry();
const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
sprayGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({ map: dotTex(), color: 0xd8ecff, size: 0.09, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
spray.frustumCulled = false; scene.add(spray);
// Wasserfilm-Kante: weiches Lichtband, das mit der Front mitläuft
const sheen = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.2), new THREE.MeshBasicMaterial({ map: (() => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 4; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, 'rgba(200,225,255,0)'); g.addColorStop(.5, 'rgba(220,240,255,.55)'); g.addColorStop(1, 'rgba(200,225,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 4); return new THREE.CanvasTexture(c); })(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
sheen.rotation.y = Math.PI / 2; sheen.position.y = 0.8;
function respawn(i, fx) {
  const side = Math.random() < .5 ? -1 : 1;
  const top = Math.random() < .35;
  pos[i * 3] = fx + (Math.random() - .5) * .15;
  pos[i * 3 + 1] = top ? 2.2 : 0.3 + Math.random() * 0.9;
  pos[i * 3 + 2] = top ? (Math.random() - .5) * 1.6 : side * 1.6;
  vel[i * 3] = (Math.random() - .5) * .8;
  vel[i * 3 + 1] = top ? -2 - Math.random() * 2 : (Math.random() - .3) * 1.5;
  vel[i * 3 + 2] = top ? (Math.random() - .5) * .6 : -side * (2.5 + Math.random() * 2.5);
  life[i] = Math.random() * .3;
}
for (let i = 0; i < N; i++) { respawn(i, 10); }

/* ---------- Kamera-Fahrt ---------- */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
let KEYS = [];
function buildKeys() {
  const hp = hoodPt;
  KEYS = [
    { p: 0.00, pos: V(6.0, 1.35, 5.0), tgt: V(0.2, 0.55, 0) },
    { p: 0.33, pos: V(4.0, 1.15, 5.6), tgt: V(0, 0.55, 0) },
    { p: 0.44, pos: V(5.0, 2.2, 3.4), tgt: V(hp.x - .3, hp.y, 0) },
    { p: 0.54, pos: V(hp.x - 0.75, hp.y + 0.55, hp.z + 0.75), tgt: V(hp.x + 0.45, hp.y - 0.05, hp.z - 0.1) },
    { p: 0.80, pos: V(hp.x - 0.35, hp.y + 0.42, hp.z + 0.95), tgt: V(hp.x + 0.6, hp.y - 0.02, hp.z - 0.45) },
    { p: 0.90, pos: V(8.2, 1.0, 3.6), tgt: V(0.4, 0.35, -0.6) },
    { p: 1.00, pos: V(7.6, 0.9, 3.2), tgt: V(1.2, 0.35, -0.6) },
  ];
}
buildKeys();
const ease = (t) => t * t * (3 - 2 * t);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function cam(p) {
  let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = ease(Math.min(1, Math.max(0, (p - a.p) / (b.p - a.p))));
  const pos = a.pos.clone().lerp(b.pos, t), tgt = a.tgt.clone().lerp(b.tgt, t);
  // Hochformat: in den Totalen weiter zurück, damit das ganze Auto ins Bild passt
  if (W / H < 0.9) {
    const wide = 1 - Math.min(smooth(0.38, 0.5, p), 1 - smooth(0.82, 0.9, p));
    pos.sub(tgt).multiplyScalar(1 + 0.45 * wide).add(tgt);
  }
  return { pos, tgt };
}

/* ---------- Größe / Bildausschnitt ---------- */
let W = 0, H = 0, lastFin = -1;
function applyOffset(fin) {
  const portrait = W / H < 0.9;
  // Desktop: Auto rechts, im Finale mittig-oben (links Text, rechts Buchung); Handy: Auto unten, im Finale mittig
  if (portrait) camera.setViewOffset(W, H, 0, -H * 0.13 * (1 - fin) + H * 0.02 * fin, W, H);
  else camera.setViewOffset(W, H, -W * 0.16 * (1 - fin) + W * 0.04 * fin, H * 0.14 * fin, W, H);
  camera.updateProjectionMatrix();
}
function resize() {
  W = stage.clientWidth; H = stage.clientHeight;
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  const portrait = W / H < 0.9;
  camera.fov = portrait ? 52 : 34;
  // Auto rechts (Desktop) bzw. unten (Handy) platzieren, Text hat links/oben Platz
  applyOffset(0);
}
addEventListener('resize', resize); resize();

/* ---------- Schleife ---------- */
let shown = 0, last = performance.now(), running = false, raf = 0, envIsSunset = false;
const clock0 = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const target = window.__apzP || 0;
  shown += (target - shown) * (reduced ? 1 : Math.min(1, dt * 6));
  const p = shown, t = (now - clock0) / 1000;

  // Wäsche
  const wash = smooth(0.05, 0.33, p);
  const fx = 3.0 - wash * 6.2;
  uFront.value = fx;
  const dv = wash < 0.999; if (dirtMeshes.length && dirtMeshes[0].visible !== dv) dirtMeshes.forEach((d) => { d.visible = dv; });
  const washing = wash > 0.001 && wash < 0.999;
  sheen.visible = washing; sheen.position.x = fx;
  spray.visible = washing;
  if (washing) {
    for (let i = 0; i < N; i++) {
      life[i] += dt * 1.6;
      if (life[i] > 1) { respawn(i, fx); life[i] = 0; }
      vel[i * 3 + 1] -= 9.8 * dt * 0.6;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      if (pos[i * 3 + 1] < 0.02) { pos[i * 3 + 1] = 0.02; vel[i * 3 + 1] *= -0.15; vel[i * 3] *= .5; vel[i * 3 + 2] *= .5; }
      if (Math.abs(pos[i * 3 + 2]) < 0.95 && pos[i * 3 + 1] < 1.1 && pos[i * 3 + 1] > 0.25) { vel[i * 3 + 2] *= -0.25; vel[i * 3 + 1] += 1.2 * dt * 20 * Math.random(); }
    }
    sprayGeo.attributes.position.needsUpdate = true;
  }

  // Politur: Klarlack von matt-verschleiert zu Spiegel
  const pol = smooth(0.56, 0.8, p);
  paints.forEach((mt) => {
    if ('clearcoatRoughness' in mt) mt.clearcoatRoughness = THREE.MathUtils.lerp(0.38, 0.01, pol);
    mt.roughness = THREE.MathUtils.lerp(0.55, 0.3, pol);
    mt.envMapIntensity = THREE.MathUtils.lerp(0.8, 1.6, pol);
  });

  // Finale: Licht an, Tor auf, losfahren
  const fin = smooth(0.84, 0.97, p);
  const sunsetNow = fin > 0.35;
  if (sunsetNow !== envIsSunset) { scene.environment = sunsetNow ? getSunset() : envStudio; envIsSunset = sunsetNow; }
  const lightOn = smooth(0.82, 0.86, p);
  const flick = lightOn > 0 && lightOn < 1 ? (Math.sin(t * 60) > 0 ? 1 : 0.3) : 1;
  headMats.forEach((mt) => { mt.emissiveIntensity = 0.2 + 12 * lightOn * flick; });
  tailMats.forEach((mt) => { mt.emissiveIntensity = 0.3 + 6 * lightOn; });
  beams.forEach((b) => { b.intensity = 60 * lightOn; });
  warm.intensity = 2.2 * fin;
  car.position.x = fin * 1.6;
  if (Math.abs(fin - lastFin) > 0.001) { applyOffset(fin); lastFin = fin; }
  scene.background.setRGB(0.02 + 0.06 * fin, 0.02 + 0.025 * fin, 0.024);
  scene.fog.color.copy(scene.background);

  // Kamera + leichtes Atmen
  if (!KEYS.length) { if (running) raf = requestAnimationFrame(frame); return; }
  const c = cam(p);
  c.pos.x += Math.sin(t * 0.25) * 0.08; c.pos.y += Math.sin(t * 0.31) * 0.04;
  camera.position.copy(c.pos); camera.lookAt(c.tgt);

  renderer.render(scene, camera);
  if (running) raf = requestAnimationFrame(frame);
}
const film = document.getElementById('film');
new IntersectionObserver(([e]) => {
  if (e.isIntersecting && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
  else if (!e.isIntersecting) { running = false; cancelAnimationFrame(raf); }
}).observe(film);
document.documentElement.classList.add('film-ready');
