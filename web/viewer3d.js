// The live 3D frame on the stage: drag to spin, follows the pointer, sways when idle.
// Models are generic shapes made for this demo, coloured from each frame's listed attributes.
import * as T from './vendor/three.js';

const HEX = { pink: '#e36f8c', red: '#a5142b', orange: '#e0601c', yellow: '#e3a114', green: '#3c8150', blue: '#2560b0', purple: '#7a46ad', brown: '#643216', beige: '#dcbf96', tortoise: '#7a3c10', black: '#0c0c0e', grey: '#74757b', white: '#f4f2ee', silver: '#d3d6db', gold: '#d8a75e', multicolour: '#a2607a' };
const METAL = ['metal', 'titanium', 'stainless-steel'], REST = -0.34;
const kindOf = (r) => (r.rim === 'rimless' ? 'rimless' : r.rim === 'half' ? 'half' : r.shapes[0] === 'browline' ? 'brow' : METAL.includes(r.material) ? 'metal' : 'acetate');
export const modelOf = (r) => `${r.shapes[0]}-${kindOf(r)}`;

function studio(renderer) { // soft boxes, so curved plastic and metal catch real highlights
  const room = new T.Scene(), box = new T.BoxGeometry();
  const add = (color, k, pos, size, side = T.FrontSide) => { const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k), side })); m.position.set(...pos); m.scale.set(...size); room.add(m); };
  add('#8d8a8f', 0.62, [0, 0, 0], [20, 20, 20], T.BackSide);
  add('#ffffff', 9, [0, 8, 2], [11, 0.2, 3]); add('#fff4ec', 6, [-8, 2, 4], [0.2, 9, 2.2]); add('#eef4ff', 5, [8, 1, 5], [0.2, 9, 1.6]);
  add('#ffffff', 4, [2, 4, 9], [7, 0.9, 0.2]); add('#ffffff', 1.2, [0, -8, 3], [9, 0.2, 5]);
  return new T.PMREMGenerator(renderer).fromScene(room, 0.025).texture;
}
function tortoise(m) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vObj;
float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 q=vObj*3.6; q+=1.1*vec3(n3(q*.7),n3(q*.7+9.),n3(q*.7+17.)); float tn=n3(q)*.72+n3(q*2.3)*.28;
diffuseColor.rgb=mix(mix(vec3(.018,.006,.003),vec3(.16,.045,.008),smoothstep(.3,.5,tn)),vec3(.62,.23,.045),smoothstep(.5,.72,tn));`);
  };
  return m;
}
function materials(r) {
  const c = r.colours[0], t = r.tones ?? [], kind = kindOf(r), metal = METAL.includes(r.material);
  const col = new T.Color(/rose gold/i.test(r.listed?.colour ?? '') ? '#e39a83' : HEX[c] ?? '#eef5f6');
  if (t.includes('pastel') || t.includes('light')) col.lerp(new T.Color('#fff'), 0.45);
  if (t.includes('dark')) col.multiplyScalar(0.42);
  const matte = t.includes('matte');
  const plastic = (color, o = {}) => new T.MeshPhysicalMaterial({ color, roughness: matte ? 0.6 : 0.16, clearcoat: matte ? 0 : 1, clearcoatRoughness: 0.04, envMapIntensity: matte ? 0.6 : 0.85, ...o });
  let body;
  if (metal) body = new T.MeshPhysicalMaterial({ color: c === 'black' ? '#1a1a1d' : c === 'grey' ? '#6b6d74' : col, metalness: 1, roughness: 0.2, envMapIntensity: 1.35 });
  else if (c === 'tortoise') body = tortoise(plastic('#fff'));
  else if (r.finish === 'transparent') body = plastic(col.clone().lerp(new T.Color('#fff'), c ? 0.25 : 0.4), { transparent: true, opacity: 0.42, roughness: 0.05, envMapIntensity: 1.7 });
  else if (r.finish === 'translucent') body = plastic(col.clone().lerp(new T.Color('#fff'), 0.3), { transparent: true, opacity: 0.8, roughness: 0.1, side: T.DoubleSide, envMapIntensity: 1.05 });
  else body = plastic(col);
  const gold = new T.MeshPhysicalMaterial({ color: HEX.gold, metalness: 1, roughness: 0.2, envMapIntensity: 1.35 }), black = plastic(HEX.black);
  const lens = new T.MeshPhysicalMaterial(r.tint ? { color: '#17120f', transparent: true, opacity: 0.8, roughness: 0.04, envMapIntensity: 1.1, clearcoat: 1 } : { color: '#ffffff', transparent: true, opacity: kind === 'rimless' ? 0.2 : 0.11, roughness: 0.02, envMapIntensity: 1.8, depthWrite: false });
  const pad = plastic('#fff', { transparent: true, opacity: 0.55 });
  return { front: kind === 'brow' ? gold : body, brow: black, arm: kind === 'brow' ? black : body, lens, pad: pad, Sphere: pad };
}

export function createViewer(host, { still = false } = {}) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: still });
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.08; renderer.setPixelRatio(still ? 1 : Math.min(devicePixelRatio, 2));
  host.append(renderer.domElement);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(9.8, 2, 0.1, 100), loader = new T.GLTFLoader(), cache = new Map();
  scene.environment = studio(renderer);
  const key = new T.DirectionalLight('#fff', 1.1); key.position.set(2, 6, 7); scene.add(key);
  camera.position.set(0, 0.1, 17.4);
  const s = { yaw: REST, pitch: 0.15, spin: 0, dragYaw: 0, dragPitch: 0, px: 0, py: 0, held: false, now: null, old: null, t0: 0, live: true, token: 0 };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  new ResizeObserver(size).observe(host); size();
  const load = (key) => { if (!cache.has(key)) cache.set(key, loader.loadAsync(`./models/${key}.glb`).then((g) => g.scene)); return cache.get(key); };

  async function show(r) {
    const token = ++s.token, src = await load(modelOf(r));
    if (token !== s.token) return;
    const model = src.clone(true), mats = materials(r), g = new T.Group();
    model.traverse((o) => { if (o.isMesh) { const n = Object.keys(mats).find((k) => o.name.startsWith(k) || o.parent?.name.startsWith(k)) ?? 'front'; o.material = mats[n]; o.renderOrder = n === 'lens' ? 2 : 1; } });
    model.position.z = 0.5; model.position.y = 0.05; g.add(model); scene.add(g);
    if (s.old) scene.remove(s.old);
    s.old = s.now; s.now = g; s.t0 = performance.now(); s.dragYaw = s.dragPitch = s.spin = 0;
    if (still || calm) { if (s.old) scene.remove(s.old); s.old = null; s.t0 = 0; }
  }
  const ease = (x) => 1 - (1 - x) ** 4;
  function frame(now) {
    if (!s.live) return;
    requestAnimationFrame(frame);
    if (document.hidden || !s.now) return;
    const k = ease(Math.min(1, (now - s.t0) / 950)), sway = calm || s.held ? 0 : Math.sin(now / 1900) * 0.07;
    if (s.held) s.spin *= 0.8; else { s.dragYaw += s.spin; s.spin *= 0.95; }
    s.yaw += (REST + s.dragYaw + s.px * 0.32 + sway - s.yaw) * 0.12; s.pitch += (0.15 + s.dragPitch + s.py * 0.14 - s.pitch) * 0.12;
    s.now.rotation.set(s.pitch, s.yaw + (1 - k) * 1.5, 0); s.now.position.x = (1 - k) * 5.5; s.now.scale.setScalar(0.55 + 0.45 * k);
    if (s.old) { s.old.position.x = -k * 9; s.old.rotation.y = s.yaw - k * 1.6; s.old.scale.setScalar(1 - 0.5 * k); if (k > 0.97) { scene.remove(s.old); s.old = null; } }
    renderer.render(scene, camera);
  }
  if (!still) requestAnimationFrame(frame);

  if (!still) {
    let x = 0, y = 0;
    host.addEventListener('pointerdown', (e) => { s.held = true; x = e.clientX; y = e.clientY; host.setPointerCapture(e.pointerId); host.dispatchEvent(new CustomEvent('grab', { bubbles: true })); });
    host.addEventListener('pointermove', (e) => { if (!s.held) return; const dx = e.clientX - x, dy = e.clientY - y; x = e.clientX; y = e.clientY; s.spin = dx * 0.009; s.dragYaw += s.spin; s.dragPitch = Math.max(-0.7, Math.min(0.7, s.dragPitch + dy * 0.005)); });
    const drop = () => { s.held = false; }; host.addEventListener('pointerup', drop); host.addEventListener('pointercancel', drop);
    if (!calm) host.closest('.stage')?.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { s.px = e.clientX / innerWidth - 0.5; s.py = e.clientY / innerHeight - 0.5; } });
  }
  return { show, turn: (d) => { s.dragYaw += d; }, snap(yaw = REST) { s.now.rotation.set(0.15, yaw, 0); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); } };
}
