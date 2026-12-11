import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const V3 = THREE.Vector3;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ---------------------------------------------------------------- renderer
const stage = $('#stage');
const overlay = $('#labels');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.domElement.className = 'absolute inset-0 w-full h-full block';
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
camera.position.set(7.5, 5.5, 8.5);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 2;
controls.maxDistance = 30;
controls.autoRotateSpeed = 0.7;
controls.target.set(0, 1.7, 0);

scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.3));
const d1 = new THREE.DirectionalLight(0xffffff, 1.7); d1.position.set(5, 10, 7); scene.add(d1);
const d2 = new THREE.DirectionalLight(0xffffff, 0.6); d2.position.set(-6, 4, -5); scene.add(d2);

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, ...o });
const C = {
  wl: 0x7d8fa8, oxide: 0xdbe4ee, block: 0x5eead4, trap: 0xf5a524, tunnel: 0x93c5fd,
  channel: 0x8b5cf6, core: 0xe5e7eb, source: 0x57534e, bitline: 0xc0844f,
  electron: 0x38bdf8, current: 0x4ade80, cell: 0x22d3ee,
};

// ---------------------------------------------------------------- state
const st = {
  ch: 0, view: 'array', sel: 2, charges: [0, 0, 0, 0, 0, 0], mode: 'idle', hl: null,
  bits: 3, level: 5, n: 8, readStart: 0, blocked: false, stopY: 0,
};
const PROG_E = 12;     // electrons injected by an SLC program
const MAX_E = 16;      // electrons for the highest multi-level state
const READ_TH = 6;     // >= this many electrons blocks the SLC read
const animated = [];
const track = (m) => (animated.push(m), m);

// ================================================================ ARRAY VIEW
const arrayG = new THREE.Group(); scene.add(arrayG);
const A = { pitch: 0.5, th: 0.3, W: 2.4, D: 1.8, xs: [-1.8, -0.6, 0.6, 1.8], zs: [-1.2, 0, 1.2], hole: 0.4, step: 0.5 };
const topA = (n) => (n - 1) * A.pitch + A.th;

const ps = new THREE.Shape();
ps.moveTo(-A.W, -A.D); ps.lineTo(A.W, -A.D); ps.lineTo(A.W, A.D); ps.lineTo(-A.W, A.D); ps.closePath();
for (const x of A.xs) for (const z of A.zs) { const h = new THREE.Path(); h.absarc(x, z, A.hole, 0, Math.PI * 2, true); ps.holes.push(h); }
const plateGeo = new THREE.ExtrudeGeometry(ps, { depth: A.th, bevelEnabled: false, curveSegments: 28 });
plateGeo.rotateX(-Math.PI / 2);
const extGeo = new THREE.BoxGeometry(1, A.th, A.D * 2); extGeo.translate(-0.5, A.th / 2, 0);
const contGeo = new THREE.CylinderGeometry(0.07, 0.07, 1, 12); contGeo.translate(0, 0.5, 0);

const aPlates = [], aExt = [], aCont = [];
for (let i = 0; i < 8; i++) {
  const p = track(new THREE.Mesh(plateGeo, mat(C.wl, { metalness: 0.35, transparent: true })));
  p.position.y = p.userData.ty = i * A.pitch; p.userData.op = 1; arrayG.add(p); aPlates.push(p);
  const e = track(new THREE.Mesh(extGeo, mat(C.wl, { metalness: 0.35, transparent: true })));
  e.position.set(-A.W, i * A.pitch, 0); e.userData.op = 1; arrayG.add(e); aExt.push(e);
  const c = track(new THREE.Mesh(contGeo, mat(C.bitline, { metalness: 0.6, roughness: 0.35, transparent: true })));
  c.position.y = i * A.pitch + A.th; c.userData.op = 1; arrayG.add(c); aCont.push(c);
}
const srcA = new THREE.Mesh(new THREE.BoxGeometry(A.W * 2 + 4.3, 0.2, A.D * 2), mat(C.source));
srcA.position.set(-2.15, -0.2, 0); arrayG.add(srcA);

const chGeo = new THREE.CylinderGeometry(0.28, 0.28, 1, 24); chGeo.translate(0, 0.5, 0);
const slGeo = new THREE.CylinderGeometry(0.37, 0.37, 1, 28, 1, true); slGeo.translate(0, 0.5, 0);
const mChA = mat(C.channel), mSlA = mat(C.trap, { side: THREE.DoubleSide });
const aCh = [], aBL = [];
for (const x of A.xs) for (const z of A.zs) {
  for (const [g, m] of [[chGeo, mChA], [slGeo, mSlA]]) {
    const o = track(new THREE.Mesh(g, m)); o.position.set(x, -0.1, z); arrayG.add(o); aCh.push(o);
  }
}
for (const x of A.xs) {
  const b = track(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, A.D * 2 + 0.6), mat(C.bitline, { metalness: 0.6, roughness: 0.35 })));
  b.position.set(x, 0, 0); arrayG.add(b); aBL.push(b);
}
const puck = track(new THREE.Mesh(
  new THREE.CylinderGeometry(0.6, 0.6, A.th + 0.08, 36),
  mat(C.cell, { transparent: true, opacity: 0.5, emissive: C.cell, emissiveIntensity: 0.8, depthWrite: false })));
puck.position.set(1.8, 0, 1.2); arrayG.add(puck);

function setLayers(n) {
  st.n = n; const top = topA(n);
  for (let i = 0; i < 8; i++) {
    const on = i < n, p = aPlates[i], e = aExt[i], c = aCont[i];
    c.userData.tx = -A.W - (n - i - 0.5) * A.step;
    for (const m of [p, e, c]) {
      if (on && !m.visible) {
        m.visible = true; m.material.opacity = 0;
        if (m === p) m.position.y = i * A.pitch + 1.5;
        if (m === c) m.position.x = c.userData.tx;
      }
      m.userData.op = on ? 1 : 0;
    }
    e.userData.tsx = Math.max(0.001, (n - i) * A.step);
    c.userData.tsy = Math.max(0.001, top + 0.3 - (i * A.pitch + A.th));
  }
  aCh.forEach((m) => (m.userData.tsy = top + 0.4));
  aBL.forEach((b) => (b.userData.ty = top + 0.35));
  puck.userData.ty = (n - 1) * A.pitch + A.th / 2;
}

// ================================================================ STRING VIEW (cut-away)
const stringG = new THREE.Group(); scene.add(stringG); stringG.visible = false;
const S = { N: 6, y0: 0.45, pitch: 0.85, th: 0.5, W: 2.4, D: 2.4, r: { core: 0.4, ch: 0.6, tun: 0.72, trap: 0.98, blk: 1.1 } };
const topS = S.y0 + S.N * S.pitch;
const yb = (i) => S.y0 + i * S.pitch;
const yc = (i) => yb(i) + S.th / 2;

function extrudeUp(shape, h, seg = 40) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: seg });
  g.rotateX(-Math.PI / 2); // shape +y -> world -z, extrusion -> world +y
  return g;
}
function halfAnnulus(r1, r2, h) {
  const s = new THREE.Shape();
  s.moveTo(-r2, 0); s.absarc(0, 0, r2, Math.PI, 0, true); s.lineTo(r1, 0);
  if (r1 > 0) s.absarc(0, 0, r1, 0, Math.PI, false); else s.lineTo(0, 0);
  s.closePath();
  return extrudeUp(s, h);
}
function halfPlate(rh, W, D, h) {
  const s = new THREE.Shape();
  s.moveTo(-W, 0); s.lineTo(-rh, 0); s.absarc(0, 0, rh, Math.PI, 0, true);
  s.lineTo(W, 0); s.lineTo(W, D); s.lineTo(-W, D); s.closePath();
  return extrudeUp(s, h);
}

const M = {
  core: mat(C.core), channel: mat(C.channel), tunnel: mat(C.tunnel), trap: mat(C.trap), block: mat(C.block),
  oxide: mat(C.oxide, { transparent: true, opacity: 0.45, depthWrite: false }),
  source: mat(C.source), bitline: mat(C.bitline, { metalness: 0.6, roughness: 0.35 }),
};
const R = S.r;
[[0, R.core, 'core'], [R.core, R.ch, 'channel'], [R.ch, R.tun, 'tunnel'], [R.tun, R.trap, 'trap'], [R.trap, R.blk, 'block']]
  .forEach(([a, b, k]) => stringG.add(new THREE.Mesh(halfAnnulus(a, b, topS), M[k])));

const plateGeoS = halfPlate(R.blk, S.W, S.D, S.th);
const sPlates = [];
for (let i = 0; i < S.N; i++) {
  const p = new THREE.Mesh(plateGeoS, mat(C.wl, { metalness: 0.4, roughness: 0.45 }));
  p.position.y = yb(i); p.userData.layer = i; stringG.add(p); sPlates.push(p);
}
for (let i = 0; i <= S.N; i++) {
  const lo = i === 0 ? 0 : yb(i - 1) + S.th, hi = i === S.N ? topS : yb(i);
  const o = new THREE.Mesh(halfPlate(R.blk, S.W, S.D, hi - lo), M.oxide);
  o.position.y = lo; stringG.add(o);
}
const srcS = new THREE.Mesh(new THREE.BoxGeometry(S.W * 2, 0.5, S.D), M.source);
srcS.position.set(0, -0.25, -S.D / 2); stringG.add(srcS);
const plug = new THREE.Mesh(halfAnnulus(0, 0.6, 0.35), M.bitline); plug.position.y = topS; stringG.add(plug);
const blS = new THREE.Mesh(new THREE.BoxGeometry(S.W * 2, 0.25, 0.8), M.bitline);
blS.position.set(0, topS + 0.35 + 0.125, -0.4); stringG.add(blS);

// electrons (stored charge) -------------------------------------------------
const eGeo = new THREE.SphereGeometry(0.048, 14, 10);
const eMat = mat(C.electron, { emissive: 0x0ea5e9, emissiveIntensity: 0.9, roughness: 0.3 });
const ROWS = [-0.06, 0.06, -0.18, 0.18];
const slotPos = (i, j) => {
  const side = j % 2 ? 1 : -1, k = j >> 1, row = k % 4, col = k >> 2;
  return new V3(side * (0.79 + col * 0.12), yc(i) + ROWS[row], 0.07);
};
const chanPos = (i, j) => { const p = slotPos(i, j); p.x = Math.sign(p.x) * 0.5; return p; };
const E = [];
for (let i = 0; i < S.N; i++) {
  E[i] = [];
  for (let j = 0; j < MAX_E; j++) { const m = new THREE.Mesh(eGeo, eMat); m.visible = false; stringG.add(m); E[i].push(m); }
}
const tweening = new Set();
function tween(m, from, to, delay, dur, then) {
  m.userData.tw = { from: from.clone(), to: to.clone(), t0: performance.now() + delay, dur, then };
  m.position.copy(from); tweening.add(m);
}
function stepTween(m, now) {
  const tw = m.userData.tw; if (!tw) { tweening.delete(m); return; }
  let k = (now - tw.t0) / tw.dur;
  if (k < 0) return;
  if (k > 1) k = 1;
  const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  m.position.lerpVectors(tw.from, tw.to, e);
  if (k >= 1) { m.userData.tw = null; tweening.delete(m); tw.then && tw.then(m); }
}
function setCharge(i, count, animate = true) {
  const cur = st.charges[i]; st.charges[i] = count;
  for (let j = 0; j < MAX_E; j++) {
    const e = E[i][j];
    if (j < count && j >= cur) {
      e.visible = true;
      if (animate) tween(e, chanPos(i, j), slotPos(i, j), j * 55, 750);
      else { e.userData.tw = null; e.position.copy(slotPos(i, j)); }
    } else if (j >= count && j < cur) {
      if (animate) {
        tween(e, slotPos(i, j), chanPos(i, j), (j - count) * 40 + i * 60, 450, (m) =>
          tween(m, m.position, new V3(m.position.x, -0.4, 0.07), 0, 900, (mm) => (mm.visible = false)));
      } else { e.userData.tw = null; e.visible = false; }
    }
  }
}

// read current particles -------------------------------------------------
const pMat = mat(C.current, { emissive: 0x22c55e, emissiveIntensity: 0.9 });
const pGeo = new THREE.SphereGeometry(0.04, 10, 8);
const P = [];
for (let k = 0; k < 30; k++) {
  const m = new THREE.Mesh(pGeo, pMat); m.visible = false;
  m.userData.side = k % 2 ? 1 : -1; m.userData.off = k * 0.1; m.userData.jit = (Math.random() - 0.5) * 0.08;
  stringG.add(m); P.push(m);
}
const P_SPEED = 2.6;

// ================================================================ LABELS
const labels = [];
function addLabel(o) {
  const el = document.createElement('div'); el.className = 'lbl';
  el.innerHTML = '<div class="ln"></div><div class="dot"></div><div class="tx"></div>';
  overlay.appendChild(el);
  Object.assign(o, { el, ln: el.children[0], dot: el.children[1], tx: el.children[2], _t: null });
  if (o.side === 'left') o.tx.classList.add('left');
  if (o.onClick) { o.tx.classList.add('clickable'); o.tx.addEventListener('click', o.onClick); }
  labels.push(o);
}
const vec = (x, y, z) => () => new V3(x, y, z);
const inA = (c) => c <= 1, inS = (c) => c >= 2;

// array labels
addLabel({ pos: () => new V3(A.W, Math.max(0, st.n - 3) * A.pitch + A.th / 2, A.D), text: '<b>字线 Word Line</b> ≈ 一层楼板', show: inA });
addLabel({ pos: () => new V3(1.8 + 0.28, A.th + 0.1, 1.2), text: '<b>垂直通道</b> ≈ 电梯井', show: (c) => c === 0 });
addLabel({ pos: () => new V3(0.6, topA(st.n) + 0.4, A.D + 0.3), text: '<b>位线 Bit Line</b>（在楼顶读电流）', show: (c) => c === 0 });
addLabel({ pos: vec(A.W, -0.2, A.D), text: '<b>源线 Source</b>（电流的"地面"）', show: (c) => c === 0 });
addLabel({ pos: () => new V3(-A.W - (st.n - 0.5) * A.step, topA(st.n) + 0.3, 0), side: 'left', text: '<b>阶梯</b>：给每层字线接线', show: inA });
addLabel({ pos: () => new V3(1.8 + 0.6, puck.position.y, 1.2), text: '<b>存储单元</b> = 楼板 × 电梯井 的交叉处', show: inA });

// string labels — anatomy (chapter 2) with leader lines to a column
const COL = 2.9;
[
  ['core', 0.2, 5.2, '中心填充（氧化物）'],
  ['channel', 0.5, 4.5, '通道（多晶硅）'],
  ['tunnel', 0.66, 3.8, '隧穿氧化层 · "门"'],
  ['trap', 0.85, 3.1, '<b>电荷捕获层 · "抽屉"</b>'],
  ['block', 1.04, 2.45, '阻挡氧化层 · "外墙"'],
  ['oxide', 1.8, yb(1) + S.th + 0.17, '层间绝缘'],
  ['wl', 1.8, yc(1) - 0.1, '字线 / 控制栅（钨）'],
].forEach(([k, x, y, t]) => addLabel({ pos: vec(x, y, 0.01), col: COL, text: t, show: (c) => c === 2, key: k }));

addLabel({ pos: vec(S.W, -0.25, 0), show: inS, text: () => (st.mode === 'erase' ? '源极 / 衬底 · <b style="color:#ef4444">≈20V</b>' : '源极 / 衬底 Source') });
addLabel({ pos: vec(S.W, topS + 0.47, -0.4), show: inS, text: '位线 Bit Line' });
for (let i = 0; i < S.N; i++) {
  addLabel({
    pos: vec(-S.W, yc(i), 0), col: -S.W - 0.35, side: 'left', show: (c) => c >= 3,
    onClick: () => select(i),
    text: () => {
      const b = `WL${i}`;
      if (st.mode === 'program') return i === st.sel ? `${b} · <b style="color:#f97316">20V 编程</b>` : `${b} · 10V`;
      if (st.mode === 'read') return i === st.sel ? `${b} · <b style="color:#06b6d4">判断电压</b>` : `${b} · 通行电压`;
      if (st.mode === 'erase') return `${b} · 0V`;
      return i === st.sel ? `<b>${b} ◀ 选中</b>` : b;
    },
  });
}

const tmp = new V3();
function project(p, w, h) { tmp.copy(p).project(camera); return [(tmp.x + 1) / 2 * w, (1 - tmp.y) / 2 * h, tmp.z]; }
function updateLabels() {
  const w = stage.clientWidth, h = stage.clientHeight;
  for (const o of labels) {
    const vis = o.show(st.ch);
    o.el.style.display = vis ? '' : 'none';
    if (!vis) continue;
    const p = o.pos();
    const [sx, sy, sz] = project(p, w, h);
    if (sz > 1) { o.el.style.display = 'none'; continue; }
    let cx;
    if (o.col !== undefined) cx = project(new V3(o.col, p.y, p.z), w, h)[0];
    else cx = sx + (o.side === 'left' ? -16 : 16);
    o.dot.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-50%)`;
    o.ln.style.transform = `translate(${Math.min(sx, cx)}px,${sy}px)`;
    o.ln.style.width = `${Math.abs(cx - sx)}px`;
    o.tx.style.left = `${cx}px`; o.tx.style.top = `${sy}px`;
    const t = typeof o.text === 'function' ? o.text() : o.text;
    if (t !== o._t) { o.tx.innerHTML = t; o._t = t; }
    o.tx.classList.toggle('hl', !!o.key && o.key === st.hl);
  }
}

// ================================================================ CAMERA
let camTw = null;
function flyTo(p, t, dur = 1300) {
  const aspect = stage.clientWidth / Math.max(1, stage.clientHeight);
  const f = aspect < 1.25 ? 1.25 / aspect : 1;
  const t1 = new V3(...t), p1 = new V3(...p).sub(t1).multiplyScalar(f).add(t1);
  camTw = { p0: camera.position.clone(), q0: controls.target.clone(), p1, t1, s: performance.now(), dur };
}
controls.addEventListener('start', () => { camTw = null; controls.autoRotate = false; });

// ================================================================ ACTIONS
const banner = $('#banner');
let bannerTimer = 0;
function showBanner(html, kind = 'ok') {
  banner.innerHTML = html; banner.dataset.kind = kind; banner.classList.add('show');
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => banner.classList.remove('show'), 4200);
}
const bit = (i) => (st.charges[i] >= READ_TH ? '0' : '1');
const busy = () => st.mode !== 'idle';

function select(i) {
  st.sel = i; refreshCells();
  if (st.ch === 6) { const L = 1 << st.bits; st.level = Math.round((st.charges[i] / MAX_E) * (L - 1)); updateML(false); }
}
function doProgram() {
  if (busy()) return;
  const i = st.sel;
  if (st.charges[i] >= READ_TH) {
    showBanner(`WL${i} 已经是 <b>0</b> 了。闪存不能直接覆盖，要先<b>擦除</b>（第 6 步）。`, 'warn'); return;
  }
  st.mode = 'program'; refreshCells();
  setTimeout(() => setCharge(i, PROG_E, true), 350);
  setTimeout(() => { st.mode = 'idle'; refreshCells(); showBanner(`✅ 写入完成：电子被困进 WL${i} 的"抽屉"，它现在存的是 <b>0</b>`); }, 1900);
}
function doRead() {
  if (busy()) return;
  const i = st.sel;
  st.mode = 'read'; st.readStart = performance.now(); st.blocked = st.charges[i] >= READ_TH; st.stopY = yb(i) - 0.03;
  refreshCells();
  P.forEach((m) => (m.visible = false));
  setTimeout(() => {
    showBanner(st.blocked
      ? `⛔ 电流在 WL${i} 被挡住 → 抽屉里有电子 → 读出 <b>0</b>`
      : `✅ 电流顺利通过整串 → WL${i} 抽屉是空的 → 读出 <b>1</b>`, st.blocked ? 'warn' : 'ok');
    const r = $('#readres');
    if (r) r.innerHTML = `上次读取：WL${i} = <b class="font-mono">${st.blocked ? 0 : 1}</b>`;
  }, 1900);
  setTimeout(() => { st.mode = 'idle'; P.forEach((m) => (m.visible = false)); refreshCells(); }, 4000);
}
function doErase() {
  if (busy()) return;
  if (st.charges.every((c) => c === 0)) { showBanner('整块已经是空的（全部为 1）。先点「随机写入」再试试。', 'warn'); return; }
  st.mode = 'erase'; refreshCells();
  setTimeout(() => st.charges.forEach((_, i) => setCharge(i, 0, true)), 300);
  setTimeout(() => { st.mode = 'idle'; refreshCells(); showBanner('🧹 擦除完成：整块所有单元都回到了 <b>1</b>'); }, 2600);
}
function randomWrite() {
  if (busy()) return;
  let any = false;
  const pat = st.charges.map(() => { const v = Math.random() < 0.5; any = any || v; return v; });
  if (!any) pat[st.sel] = true;
  pat.forEach((v, i) => setCharge(i, v ? PROG_E : 0, true));
  setTimeout(refreshCells, 50);
}

// ================================================================ PANEL / CHAPTERS
const sw = (c) => `<span class="sw" style="background:#${c.toString(16).padStart(6, '0')}"></span>`;
const cellsHTML = () => `
  <div class="text-xs text-[var(--muted-foreground)] mb-1">这一串的 6 个单元（点击选择）</div>
  <div class="cells">${[0, 1, 2, 3, 4, 5].map((i) => `<button data-cell="${i}"><span>WL${i}</span><b>1</b></button>`).join('')}</div>`;

function refreshCells() {
  $$('[data-cell]').forEach((b) => {
    const i = +b.dataset.cell;
    b.classList.toggle('sel', i === st.sel);
    b.classList.toggle('zero', bit(i) === '0');
    b.querySelector('b').textContent = bit(i);
  });
  $$('[data-act]').forEach((b) => (b.disabled = busy()));
}

const LEGEND = [
  ['core', C.core, '中心填充（氧化物）', '只是填空用的绝缘材料。'],
  ['channel', C.channel, '通道（多晶硅）', '电子流动的"走廊"。'],
  ['tunnel', C.tunnel, '隧穿氧化层', '极薄的绝缘"门"。平时关紧，高电压下电子能"穿墙"而过（量子隧穿）。'],
  ['trap', C.trap, '电荷捕获层（氮化硅）', '存数据的"抽屉"，能把电子牢牢困住。'],
  ['block', C.block, '阻挡氧化层', '"外墙"，防止电子溜到字线上。'],
  ['wl', C.wl, '字线 / 控制栅（钨）', '加电压的"开关"，每层对应一个单元。'],
  ['oxide', C.oxide, '层间绝缘', '把上下两层字线隔开。'],
];

const grayBits = (lv, bits) => { const L = 1 << bits; const g = lv ^ (lv >> 1); return ((~g) & (L - 1)).toString(2).padStart(bits, '0'); };
const countFor = (lv, bits) => Math.round((lv * MAX_E) / ((1 << bits) - 1));
const ML = [
  ['SLC', 1, 2, '约 10 万次'], ['MLC', 2, 4, '约 1 万次'], ['TLC', 3, 8, '约 1000–3000 次'], ['QLC', 4, 16, '约几百–1000 次'],
];

function vtSVG(bits, level) {
  const L = 1 << bits, W = 360, H = 132, x0 = 10, x1 = W - 10, base = H - 30;
  const step = (x1 - x0) / L, sig = step * 0.17;
  let s = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" style="font-size:12px">`;
  for (let k = 1; k < L; k++) {
    const x = x0 + step * k;
    s += `<line x1="${x}" x2="${x}" y1="8" y2="${base}" stroke="var(--muted-foreground)" stroke-dasharray="3 3" opacity="0.55"/>`;
  }
  for (let k = 0; k < L; k++) {
    const cx = x0 + step * (k + 0.5); let d = '';
    for (let q = 0; q <= 24; q++) {
      const x = cx - 3 * sig + (6 * sig * q) / 24;
      const y = base - (base - 12) * Math.exp(-0.5 * ((x - cx) / sig) ** 2);
      d += (q ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    const FBC = ['#2563eb', '#16a34a', '#f59e0b', '#db2777', '#7c3aed', '#0891b2'];
    const on = k === level, col = `var(--chart-${(k % 6) + 1},${FBC[k % 6]})`;
    s += `<path d="${d}Z" fill="${col}" fill-opacity="${on ? 0.9 : 0.28}" stroke="${col}" stroke-width="${on ? 2 : 1}"/>`;
    if (L <= 8 || on) s += `<text x="${cx}" y="${base + 15}" text-anchor="middle" fill="currentColor" font-family="ui-monospace,monospace" font-weight="${on ? 700 : 400}">${grayBits(k, bits)}</text>`;
  }
  s += `<line x1="${x0}" x2="${x1}" y1="${base}" y2="${base}" stroke="var(--muted-foreground)"/>`;
  s += `<text x="${x1}" y="${H - 1}" text-anchor="end" fill="var(--muted-foreground)">阈值电压 Vt（电子越多越靠右）→</text></svg>`;
  return s;
}

function updateML(animate = true) {
  const L = 1 << st.bits;
  st.level = Math.max(0, Math.min(L - 1, st.level));
  setCharge(st.sel, countFor(st.level, st.bits), animate);
  const sl = $('#lvl'); if (sl) { sl.max = L - 1; sl.value = st.level; }
  const ro = $('#mlro');
  if (ro) ro.innerHTML = `<div>WL${st.sel} · 等级 <b>${st.level}</b> / ${L - 1}</div>
    <div>存储内容 <b class="font-mono text-base">${grayBits(st.level, st.bits)}</b> · 电子约 <b>${countFor(st.level, st.bits)}</b> 个</div>`;
  const sv = $('#vt'); if (sv) sv.innerHTML = vtSVG(st.bits, st.level);
  $$('[data-bits]').forEach((b) => b.classList.toggle('on', +b.dataset.bits === st.bits));
  $$('[data-mlrow]').forEach((r) => r.classList.toggle('on', +r.dataset.mlrow === st.bits));
}

const chapters = [
  {
    tab: '总览', view: 'array', cam: [[7.5, 5.5, 8.5], [-0.6, 1.6, 0]], auto: true,
    html: () => `
      <p class="kicker">第 1 步 · 总览</p>
      <h2>一栋存数据的"摩天大楼"</h2>
      <p>你的 SSD、手机里存照片的芯片叫 <b>NAND 闪存</b>。<b>3D V-NAND</b>（V = Vertical，垂直）把存储单元像盖楼一样一层层往上叠。</p>
      <ul class="pts">
        <li>${sw(C.wl)}<span><b>字线 Word Line</b> = 楼板。一层楼板管着这一层的所有单元。</span></li>
        <li>${sw(C.channel)}<span><b>垂直通道 Channel</b> = 电梯井。电流在里面上下流动。</span></li>
        <li>${sw(C.cell)}<span><b>存储单元</b> = 楼板和电梯井相交的"小房间"，每个存 1 bit 或更多。</span></li>
        <li>${sw(C.bitline)}<span><b>位线</b>在楼顶读电流，<b>源线</b>在楼底当"地面"。</span></li>
      </ul>
      <p class="tip">🖱️ 拖动旋转，滚轮 / 双指缩放。点「下一步」继续。</p>`,
  },
  {
    tab: '为何竖起来', view: 'array', cam: [[7, 4.2, 8.8], [-1.4, 1.5, 0]],
    html: () => `
      <p class="kicker">第 2 步 · 为什么要做成 3D</p>
      <h2>从"平房"到"摩天楼"</h2>
      <p>早期的 <b>2D NAND</b> 把单元平铺在硅片上，想要更大容量只能把单元越做越小。做到十几纳米时，一个单元里只剩几十个电子，邻居之间互相干扰，数据很容易出错。平房已经挤不下了。</p>
      <p><b>3D 的思路：</b>单元不再缩小，而是<b>往上叠</b>。占地面积不变，层数翻几倍，容量就翻几倍。</p>
      <div class="box space-y-2">
        <div class="flex items-center gap-3">
          <input id="layers" type="range" min="1" max="8" value="${st.n}" class="flex-1 accent-[var(--primary)]">
          <button id="auto" class="btn">▶ 自动盖楼</button>
        </div>
        <div id="layro" class="text-sm"></div>
      </div>
      <p class="tip">左边的"台阶"是为了让每层字线都能单独接出导线（阶梯接触）。今天量产的芯片已经叠到 <b>200～300 多层</b>。</p>`,
  },
  {
    tab: '剖开看结构', view: 'string', cam: [[3.0, 3.6, 9.2], [1.1, 2.8, 0]],
    html: () => `
      <p class="kicker">第 3 步 · 单元结构</p>
      <h2>剖开一根"电梯井"</h2>
      <p>把一根垂直通道纵向切开，就能看到一串上下串联的存储单元（叫 <b>NAND 串</b>），像一串糖葫芦。由内到外是一圈圈"洋葱皮"：</p>
      <div class="legend">${LEGEND.map(([k, c, n, d]) => `<button data-hl="${k}">${sw(c)}<span><b>${n}</b><br><span class="text-[var(--muted-foreground)]">${d}</span></span></button>`).join('')}</div>
      <div class="callout">💡 关键：<b>电荷捕获层</b>这个"抽屉"里有没有电子，决定了单元存的是 <b>1</b> 还是 <b>0</b>。断电后电子仍被关在里面，所以数据不会丢。</div>
      <p class="tip">点击上面的条目，3D 模型里对应的部分会闪烁。</p>`,
  },
  {
    tab: '写入', view: 'string', cam: [[3.2, 3.8, 10.2], [-0.4, 2.8, 0]],
    html: () => `
      <p class="kicker">第 4 步 · 写入（编程）</p>
      <h2>把电子"塞进抽屉"</h2>
      <ol class="pts num">
        <li><span>选中一层（点下方格子，或直接点 3D 模型里的字线）。</span></li>
        <li><span>给这层字线加约 <b>20V</b> 高压，通道接 0V；其他层加约 10V，保证不被误写。</span></li>
        <li><span>强电场把通道里的电子"拽"过隧穿氧化层，困进电荷捕获层。</span></li>
      </ol>
      <div class="callout">约定：抽屉<b>空</b> = <b>1</b>（擦除态）；抽屉<b>有电子</b> = <b>0</b>（已写入）。</div>
      ${cellsHTML()}
      <button data-act id="prog" class="btn btn-primary w-full">⚡ 给选中的字线加 20V（写入 0）</button>
      <p class="tip">写入只能把 1 变成 0。想把 0 改回 1，必须先"擦除"（第 6 步）。</p>`,
  },
  {
    tab: '读取', view: 'string', cam: [[3.2, 3.8, 10.2], [-0.4, 2.8, 0]],
    html: () => `
      <p class="kicker">第 5 步 · 读取</p>
      <h2>看电流"过不过得去"</h2>
      <p>困住的电子带负电，会"抵消"字线电压，让这一格更难打开（专业说法：<b>阈值电压变高</b>）。</p>
      <ol class="pts num">
        <li><span>给要读的那层加一个<b>判断电压</b>：空抽屉的单元能被打开，有电子的打不开。</span></li>
        <li><span>给其他层加<b>通行电压</b>，不管存了什么都让它们导通。</span></li>
        <li><span>从底部源线往顶部位线送电流：<b>通了 → 1</b>，<b>被挡住 → 0</b>。</span></li>
      </ol>
      ${cellsHTML()}
      <button data-act id="read" class="btn btn-primary w-full">🔍 读取选中的单元</button>
      <div id="readres" class="text-sm text-[var(--muted-foreground)]"></div>
      <p class="tip">绿色小球代表电流。试试分别读一个 1 和一个 0。</p>`,
  },
  {
    tab: '擦除', view: 'string', cam: [[3.2, 3.8, 10.2], [-0.4, 2.8, 0]],
    html: () => `
      <p class="kicker">第 6 步 · 擦除</p>
      <h2>整块一起"清空抽屉"</h2>
      <p>擦除就是把写入反过来：字线接 0V，给底部衬底加约 <b>20V</b>，把电子从捕获层拉回通道。</p>
      <ul class="pts">
        <li>${sw(0xef4444)}<span>擦除不能只擦一格，而是以<b>块（Block）</b>为单位，成千上万个单元一起清空。</span></li>
        <li>${sw(0xf59e0b)}<span>写入以<b>页（Page）</b>为单位。所以 SSD 改数据时，通常先写到新位置，旧数据攒够了再整块擦除，这就是<b>垃圾回收</b>。</span></li>
        <li>${sw(0x64748b)}<span>每次擦写都会让隧穿氧化层"磨损"一点，所以闪存有<b>寿命</b>（擦写次数）。SSD 用<b>磨损均衡</b>让各块平均使用。</span></li>
      </ul>
      ${cellsHTML()}
      <div class="grid grid-cols-2 gap-2">
        <button data-act id="erase" class="btn btn-primary">🧹 擦除整块</button>
        <button data-act id="rand" class="btn">🎲 随机写入</button>
      </div>`,
  },
  {
    tab: '一格多比特', view: 'string', cam: [[3.2, 3.8, 10.2], [-0.4, 2.8, 0]],
    html: () => `
      <p class="kicker">第 7 步 · SLC / MLC / TLC / QLC</p>
      <h2>一格存多位：控制电子"装多少"</h2>
      <p>不只是"有 / 没有"。精确控制电子的<b>数量</b>，一个单元就能分出多个电压等级，存下更多比特。</p>
      <div class="seg">${ML.map(([n, b]) => `<button data-bits="${b}">${n}</button>`).join('')}</div>
      <div class="box space-y-2">
        <label class="flex items-center gap-3 text-xs text-[var(--muted-foreground)]">电子数量
          <input id="lvl" type="range" min="0" max="7" value="${st.level}" class="flex-1 accent-[var(--primary)]"></label>
        <div id="mlro" class="text-sm space-y-0.5"></div>
        <div id="vt" class="text-[var(--foreground)]"></div>
      </div>
      <table class="mltab"><thead><tr><th>类型</th><th>每格</th><th>等级</th><th>大致寿命</th></tr></thead>
        <tbody>${ML.map(([n, b, l, life]) => `<tr data-mlrow="${b}"><td>${n}</td><td>${b} bit</td><td>${l}</td><td>${life}</td></tr>`).join('')}</tbody></table>
      <p class="text-[var(--muted-foreground)] text-xs">等级越多，容量越大、成本越低，但相邻等级越"挤"，读写更慢、寿命更短，需要更强的纠错。如今主流 SSD 多用 TLC，大容量盘常用 QLC。</p>
      <div class="callout">🎯 <b>一句话总结</b>：3D V-NAND 就是把能"困住电子"的存储单元竖着串起来，一层层叠成高楼。<b>写入</b>是把电子注入抽屉，<b>读取</b>是测通道能不能导电，<b>擦除</b>是按块把电子拉出来。</div>`,
  },
];

const panel = $('#panel');
const tabs = $('#tabs');
tabs.innerHTML = chapters.map((c, i) => `<button data-tab="${i}" class="tab"><span class="n">${i + 1}</span>${c.tab}</button>`).join('');
tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) goTo(+b.dataset.tab); });
$('#prev').addEventListener('click', () => goTo(st.ch - 1));
$('#next').addEventListener('click', () => goTo(st.ch + 1));

let autoTimer = 0;
function layRO() {
  const r = $('#layro'); if (!r) return;
  r.innerHTML = `<b class="text-lg">${st.n}</b> 层 · 示意图共 <b>${12 * st.n}</b> 个单元 · 占地不变，容量 <b>×${st.n}</b>`;
}

function bind(ch) {
  if (ch === 1) {
    const sl = $('#layers');
    sl.addEventListener('input', () => { clearInterval(autoTimer); setLayers(+sl.value); layRO(); });
    $('#auto').addEventListener('click', () => {
      clearInterval(autoTimer); setLayers(1); sl.value = 1; layRO();
      autoTimer = setInterval(() => {
        if (st.n >= 8) { clearInterval(autoTimer); return; }
        setLayers(st.n + 1); sl.value = st.n; layRO();
      }, 650);
    });
    layRO();
  }
  if (ch === 2) {
    $$('[data-hl]').forEach((b) => b.addEventListener('click', () => {
      st.hl = st.hl === b.dataset.hl ? null : b.dataset.hl;
      $$('[data-hl]').forEach((x) => x.classList.toggle('on', x.dataset.hl === st.hl));
    }));
  }
  $$('[data-cell]').forEach((b) => b.addEventListener('click', () => select(+b.dataset.cell)));
  $('#prog')?.addEventListener('click', doProgram);
  $('#read')?.addEventListener('click', doRead);
  $('#erase')?.addEventListener('click', doErase);
  $('#rand')?.addEventListener('click', randomWrite);
  if (ch === 6) {
    $$('[data-bits]').forEach((b) => b.addEventListener('click', () => {
      const oldL = 1 << st.bits; st.bits = +b.dataset.bits; const L = 1 << st.bits;
      st.level = Math.round((st.level / (oldL - 1)) * (L - 1)); updateML();
    }));
    $('#lvl').addEventListener('input', (e) => { st.level = +e.target.value; updateML(); });
  }
}

function goTo(ch) {
  if (ch < 0 || ch >= chapters.length) return;
  const prev = st.ch; st.ch = ch;
  const c = chapters[ch];
  clearInterval(autoTimer);
  st.hl = null;
  banner.classList.remove('show');
  st.view = c.view;
  arrayG.visible = c.view === 'array';
  stringG.visible = c.view === 'string';
  controls.autoRotate = !!c.auto;
  flyTo(...c.cam);
  if (ch === 1 && prev !== 1) setLayers(1);
  if (ch === 0) setLayers(8);
  if ((ch === 4 || ch === 5) && st.charges.every((x) => x === 0)) [PROG_E, 0, PROG_E, 0, 0, PROG_E].forEach((v, i) => setCharge(i, v, true));
  panel.innerHTML = c.html();
  bind(ch);
  if (ch === 6) {
    if (st.charges[st.sel] === 0) st.level = 5;
    else st.level = Math.round((st.charges[st.sel] / MAX_E) * ((1 << st.bits) - 1));
    updateML();
  }
  refreshCells();
  $$('[data-tab]').forEach((b) => b.classList.toggle('on', +b.dataset.tab === ch));
  $(`[data-tab="${ch}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  $('#prev').disabled = ch === 0;
  $('#next').disabled = ch === chapters.length - 1;
  $('#stepno').textContent = `${ch + 1} / ${chapters.length}`;
}

// ================================================================ PICKING
const ray = new THREE.Raycaster();
let down = null;
renderer.domElement.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!down) return;
  const dx = e.clientX - down[0], dy = e.clientY - down[1]; down = null;
  if (dx * dx + dy * dy > 25 || st.view !== 'string' || st.ch < 3) return;
  const r = renderer.domElement.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  const hit = ray.intersectObjects(sPlates, false)[0];
  if (hit) select(hit.object.userData.layer);
});

// ================================================================ LOOP
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);
resize();

const HL_KEYS = ['core', 'channel', 'tunnel', 'trap', 'block', 'oxide'];
let lastNow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const t = now / 1000;
  const dt = Math.min(0.1, lastNow ? (now - lastNow) / 1000 : 0.016); lastNow = now;

  if (camTw) {
    let k = Math.min(1, (now - camTw.s) / camTw.dur); k = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camera.position.lerpVectors(camTw.p0, camTw.p1, k);
    controls.target.lerpVectors(camTw.q0, camTw.t1, k);
    if (k >= 1) camTw = null;
  }

  // generic easing for the array build-up
  const ka = 1 - Math.pow(0.88, dt * 60);
  for (const m of animated) {
    const u = m.userData;
    if (u.ty !== undefined) m.position.y += (u.ty - m.position.y) * ka;
    if (u.tx !== undefined) m.position.x += (u.tx - m.position.x) * ka;
    if (u.tsx !== undefined) m.scale.x += (u.tsx - m.scale.x) * ka;
    if (u.tsy !== undefined) m.scale.y += (u.tsy - m.scale.y) * ka;
    if (u.op !== undefined) {
      m.material.opacity += (u.op - m.material.opacity) * ka;
      if (u.op === 0 && m.material.opacity < 0.02) m.visible = false;
    }
  }
  puck.material.emissiveIntensity = 0.55 + 0.45 * Math.sin(t * 4);
  puck.material.opacity = 0.35 + 0.2 * Math.sin(t * 4);

  // string view
  if (stringG.visible) {
    tweening.forEach((m) => stepTween(m, now));
    for (let i = 0; i < S.N; i++) {
      const m = sPlates[i].material; let c = 0, k = 0;
      if (st.mode === 'program' && i === st.sel) { c = 0xff7a1a; k = 0.55 + 0.35 * Math.sin(t * 12); }
      else if (st.mode === 'read') {
        if (i === st.sel) {
          const reached = st.blocked && (now - st.readStart) / 1000 > (st.stopY + 0.4) / P_SPEED;
          c = reached ? 0xef4444 : 0x22d3ee; k = 0.6;
        } else { c = 0x84cc16; k = 0.28; }
      } else if (st.hl === 'wl') { c = 0xffffff; k = 0.25 + 0.2 * Math.sin(t * 5); }
      else if (st.ch >= 3 && i === st.sel) { c = 0x38bdf8; k = 0.3 + 0.12 * Math.sin(t * 3); }
      m.emissive.setHex(c); m.emissiveIntensity = k;
    }
    for (const key of HL_KEYS) {
      const m = M[key], on = st.hl === key;
      m.emissive.setHex(on ? 0xffffff : 0); m.emissiveIntensity = on ? 0.3 + 0.25 * Math.sin(t * 5) : 0;
    }
    M.oxide.opacity = st.hl === 'oxide' ? 0.85 : 0.45;
    if (st.mode === 'erase') { M.source.emissive.setHex(0xef4444); M.source.emissiveIntensity = 0.5 + 0.3 * Math.sin(t * 10); }
    else M.source.emissiveIntensity = 0;

    if (st.mode === 'read') {
      const el = (now - st.readStart) / 1000;
      for (const m of P) {
        const tt = el - m.userData.off;
        const y = -0.4 + tt * P_SPEED;
        const vis = tt >= 0 && tt < 3.2 && y < topS + 0.3 && !(st.blocked && y > st.stopY);
        m.visible = vis;
        if (vis) m.position.set(m.userData.side * 0.5 + m.userData.jit, y, 0.07);
      }
    }
  }

  controls.update();
  renderer.render(scene, camera);
  updateLabels();
}

// init
setLayers(8);
for (const m of animated) { // snap to targets
  const u = m.userData;
  if (u.ty !== undefined) m.position.y = u.ty;
  if (u.tx !== undefined) m.position.x = u.tx;
  if (u.tsx !== undefined) m.scale.x = u.tsx;
  if (u.tsy !== undefined) m.scale.y = u.tsy;
  if (u.op !== undefined) m.material.opacity = u.op;
}
goTo(0);
camera.position.copy(camTw.p1); controls.target.copy(camTw.t1); camTw = null;
requestAnimationFrame(frame);
