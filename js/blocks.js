'use strict';
/* One set of 3D blocks that rebuilds itself into a new shape for each section.
   Sections opt in with data-shape="..."; scrolling blends from one shape to the next. */
{
const canvas = document.querySelector('#scene');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const start = async () => {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }); }
  catch { canvas.remove(); document.documentElement.classList.remove('cubed'); return; } // no WebGL: the page still works, just without the blocks
  if (!window.PORTRAIT) document.documentElement.classList.remove('cubed');
  await Promise.race([document.fonts.load('700 40px "Clash Display"'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});

  const N = innerWidth < 700 ? 620 : 1000;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 120);
  camera.position.z = 30;
  scene.add(new THREE.HemisphereLight('#ffffff', '#30343d', 1.9));
  const key = new THREE.DirectionalLight('#ffffff', 2.1); key.position.set(-8, 14, 16); scene.add(key);
  const rim = new THREE.DirectionalLight('#ffffff', 0.8); rim.position.set(12, -6, -8); scene.add(rim);

  // a pillowed cube (superellipsoid): every face is slightly curved, so edges stay crisp but never harsh
  const seg = N > 700 ? 5 : 3, n = 14, geometry = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg);
  const vp = geometry.attributes.position, vn = geometry.attributes.normal;
  for (let i = 0; i < vp.count; i++) {
    if (N <= 700) { // phones: flat faces with a thin bevel, so small cubes still read as cubes
      const at = [vp.getX(i), vp.getY(i), vp.getZ(i)], core = at.map((v) => Math.sign(v) * 0.43), out = at.map((v) => (Math.abs(v) > 0.49 ? Math.sign(v) : 0)), l = Math.hypot(...out);
      vp.setXYZ(i, ...core.map((v, a) => v + (out[a] / l) * 0.07)); vn.setXYZ(i, out[0] / l, out[1] / l, out[2] / l);
      continue;
    }
    const p = [vp.getX(i), vp.getY(i), vp.getZ(i)], k = 0.5 / Math.pow(p.reduce((a, v) => a + Math.pow(Math.abs(v), n), 0), 1 / n);
    const q = p.map((v) => v * k), d = q.map((v) => Math.sign(v) * Math.pow(Math.abs(v) * 2, n - 1)), len = Math.hypot(...d);
    vp.setXYZ(i, ...q); vn.setXYZ(i, d[0] / len, d[1] / len, d[2] / len);
  }
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 }), N);
  mesh.frustumCulled = false;
  const group = new THREE.Group(); group.add(mesh); scene.add(group);

  const seed = Array.from({ length: N }, (_, i) => { const r = (k) => { const v = Math.sin((i + 1) * k) * 43758.5453; return v - Math.floor(v); }; return [r(12.9898), r(78.233), r(37.719), r(93.989)]; });
  const TAU = Math.PI * 2;
  const climbing = () => !still && window.gsap && window.ScrollTrigger && matchMedia('(max-width: 900px) and (min-height: 600px)').matches;
  let W = 30, H = 19, wide = true;

  // Letters: sample the glyphs on a small grid, two blocks deep; spare blocks float around as dust
  const letters = (text, cx, cy, maxW, maxH, rows, spread) => {
    const c = document.createElement('canvas'), ctx = c.getContext('2d', { willReadFrequently: true });
    c.width = rows * (text.length * 1.5 + 2); c.height = rows * 2;
    ctx.font = `700 ${rows * 1.36}px "Clash Display", sans-serif`; ctx.textBaseline = 'middle';
    // each letter is drawn on whole cells with an empty column between, so they never merge
    let pen = 2; const starts = [];
    for (const ch of text) { starts.push(pen - 1 - c.width / 2); const b = ctx.measureText(ch); ctx.fillText(ch, Math.round(pen + b.actualBoundingBoxLeft), c.height / 2); pen += Math.ceil(b.actualBoundingBoxLeft + b.actualBoundingBoxRight) + 2; }
    const px = ctx.getImageData(0, 0, c.width, c.height).data, cells = [];
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (px[(y * c.width + x) * 4 + 3] > 120) cells.push([x - c.width / 2 + 0.5, c.height / 2 - y - 0.5]);
    const xs = cells.map((p) => p[0]), ys = cells.map((p) => p[1]), left = Math.min(...xs), wide_ = Math.max(...xs) - left + 1, tall = Math.max(...ys) - Math.min(...ys) + 1;
    const u = Math.min(maxW / wide_, maxH / tall), size = u * tall, midX = left + wide_ / 2 - 0.5, midY = (Math.max(...ys) + Math.min(...ys)) / 2, slots = [];
    for (let d = 0; d < 2; d++) cells.forEach(([x, y]) => slots.push([cx + (x - midX) * u, cy + (y - midY) * u, (0.5 - d) * u, u * (wide ? 0.95 : 0.9), 0, starts.filter((s) => s <= x).length - 1]));
    return (i) => {
      if (i < slots.length) return slots[i];
      if (spread) return [(seed[i][0] - 0.5) * W * 1.3, (seed[i][1] - 0.5) * H * 1.3, -4 - seed[i][2] * 9, i - slots.length < 60 ? 0.12 + seed[i][3] * 0.3 : 0, 1];
      const s = seed[i], a = s[0] * TAU, r = size * (0.75 + s[1] * 0.9);
      return [cx + Math.cos(a) * r * 1.2, cy + Math.sin(a) * r * 0.8, -3 - s[2] * 9, i - slots.length < 60 ? 0.12 + s[3] * 0.3 : 0, 1];
    };
  };

  // phones: the name is drawn from hand-made 5 by 7 letters, so its cubes are as big as the screen allows
  const glyphs = { G: '01110 10001 10000 10111 10001 10001 01110', A: '01110 10001 10001 11111 10001 10001 10001', U: '10001 10001 10001 10001 10001 10001 01110', R: '11110 10001 10001 11110 10100 10010 10001', V: '10001 10001 10001 10001 10001 01010 00100' };
  const smallName = (text, cx, cy, maxW) => {
    const u = maxW / (text.length * 6 - 1), slots = [];
    for (let d = 0; d < 3; d++) [...text].forEach((ch, n) => glyphs[ch].split(' ').forEach((row, y) => [...row].forEach((on, x) => {
      if (+on) slots.push([cx + (n * 6 + x - (text.length * 6 - 2) / 2) * u, cy + (3 - y) * u, -d * u, u * 0.92, 0, n]);
    })));
    return (i) => slots[i] || [(seed[i][0] - 0.5) * W * 1.5, cy + (seed[i][1] > 0.5 ? 2.6 + (seed[i][1] - 0.5) * 12 : -2.4 - seed[i][1] * 5), -8 - seed[i][2] * 6, i % 6 ? 0 : 0.12 + seed[i][3] * 0.2, 1];
  };

  // the name fills the empty .name-spot box in the hero, so the page layout decides where it goes
  const spot = (box = '.name-spot') => {
    const r = document.querySelector(box).getBoundingClientRect(), tall = canvas.clientHeight || innerHeight, across = canvas.clientWidth || innerWidth;
    return [((r.left + r.width / 2) / across - 0.5) * W, (0.5 - (r.top + scrollY + r.height / 2) / tall) * H, (r.width / across) * W, (r.height / tall) * H];
  };

  const shapes = {
    name: () => { const [x, y, w, h] = spot(); return wide ? letters('GAURAV', x, y, w, h, 14, true) : smallName('GAURAV', x, y, w); },
    wave: () => { const cols = Math.ceil(Math.sqrt(N * 1.9)), rows = Math.ceil(N / cols), g = (W * 1.5) / cols; return (i) => [((i % cols) - cols / 2) * g, -H * 0.42, 4 - Math.floor(i / cols) * g * 1.15 + rows * 0.2, g * 0.72]; },
    ring: () => (i) => { const s = seed[i], a = (i / N) * TAU * 3, r = (wide ? 1.08 : 1.3) + s[0] * 0.28; return [Math.cos(a) * W * 0.5 * r, Math.sin(a) * H * 0.52 * r, -4 - s[1] * 5, 0.25 + s[2] * 0.75, 1]; },
    helix: () => (i) => { const strand = i % 2, t = i / N, s = seed[i], a = t * TAU * 2.6 + strand * Math.PI, r = wide ? 2.7 : 2.2, rung = i % 11 < 2 ? s[1] * 2 - 1 : 1; return [(wide ? W * 0.37 : W * 0.32) + Math.cos(a) * r * rung + (s[0] - 0.5) * 0.7, (t - 0.5) * H * 1.35, Math.sin(a) * r * rung - 2 + (s[2] - 0.5) * 0.7, 0.36 + s[3] * 0.3]; },
    stairs: () => {
      if (climbing()) { // phones: one step per job, two blocks wide, each a row higher than the last
        const g = W / 10, per = [];
        for (let s = 0; s < 10; s++) for (let d = 0; d < 3; d++) for (let y = 0; y < (s >> 1) + 2; y++) per.push([(s - 4.5) * g, -H * 0.5 + (y + 0.5) * g, -1 - d * g, g * 0.94, 0, s >> 1, (s >> 1) + 1]);
        return (i) => per[i] || [(seed[i][0] - 0.5) * W * 1.3, (seed[i][1] * 0.5 - 0.56) * H, -9 - seed[i][2] * 6, i % 12 ? 0 : 0.1 + seed[i][3] * 0.16, 1];
      }
      const steps = wide ? 26 : 12, g = (W * 1.12) / steps, per = []; let left = N; for (let s = 0; s < steps; s++) for (let d = 0; d < 3; d++) for (let y = 0; y <= s * (wide ? 0.2 : 0.35) && left; y++, left--) per.push([(s - steps / 2 + 0.5) * g, -H * 0.5 + (y + 0.3) * g, -1 - d * g, g * 0.93]); return (i) => per[i] || [(seed[i][0] - 0.5) * W * 1.3, (seed[i][1] - 0.2) * H, -9 - seed[i][2] * 6, i % 9 ? 0 : 0.12 + seed[i][3] * 0.25, 1]; },
    globe: () => {
      if (!wide) { const n = 330, R = W * 0.31; return (i) => { if (i >= n) return [0, H * 0.24, 0, 0]; const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996, k = R * (i % 23 ? 1 : 1.2); return [Math.cos(a) * r * k, H * 0.24 + y * k, Math.sin(a) * r * k, R * 0.165]; }; }
      const R = wide ? Math.min(H * 0.25, W * 0.145) : W * 0.3; return (i) => { const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996, k = R * (1 + (i % 9 === 0 ? 0.22 : 0)); return [(wide ? W * 0.31 : 0) + Math.cos(a) * r * k, (wide ? H * 0.1 : H * 0.24) + y * k, Math.sin(a) * r * k, R * 0.125]; }; },
    hello: () => letters('HI', wide ? W * 0.27 : 0, wide ? H * 0.17 : H * 0.3, wide ? W * 0.32 : W * 0.6, wide ? H * 0.4 : H * 0.22, wide ? 15 : 9),
  };
  const BLUE = '#4b63ff', RED = '#ff6a4d', SUN = '#ffc93c', PALE = '#eef0ff', INK = '#11142a';
  // nested lists colour a word letter by letter
  const blue = [BLUE, BLUE, '#5a70ff'], red = [RED, RED, '#ff7a60'], sun = [SUN, SUN, '#ffd154'], pale = [PALE, PALE, '#ffffff'];
  const paints = { name: [blue, red, sun, pale, blue, red], wave: [BLUE, '#3448d6', '#2a3ab0', RED], ring: [BLUE, RED, SUN, '#8b9aff'], helix: [BLUE, BLUE, SUN, RED], stairs: [PALE, SUN, PALE, RED], globe: [BLUE, RED, SUN, INK], hello: [pale, sun] };
  // on phones the text runs over these shapes, so they sit close to the background colour
  const quiet = { helix: ['#3b4cc8', '#2c39a0', '#3444b4'], stairs: ['#3a4eea', '#2f43e2', '#4457f0'], globe: ['#7f92ff', '#93a3ff', '#ffcf57', '#ff9179'] };

  const steps = [pale, sun, red, pale, sun];

  const sections = [...document.querySelectorAll('[data-shape]')];
  let stops = [];
  const build = () => {
    stops = sections.map((el) => {
      const name = el.dataset.shape, at = shapes[name](), pos = new Float32Array(N * 5), col = new Float32Array(N * 3), step = new Uint8Array(N), c = new THREE.Color();
      for (let i = 0; i < N; i++) {
        const p = at(i); pos.set([p[0], p[1], p[2], p[3], p[4] || 0], i * 5);
        step[i] = p[6] || 0;
        let set = name === 'stairs' && climbing() ? steps : (!wide && quiet[name]) || paints[name]; if (Array.isArray(set[0])) set = set[p[5] || 0];
        c.set(set[Math.floor(seed[i][3] * set.length)]); col.set([c.r, c.g, c.b], i * 3);
      }
      return { el, name, pos, col, step };
    });
  };
  const touch = matchMedia('(hover: none)').matches;

  // Portrait: its own set of small cubes. It scrolls with the hero and flies apart on the way to the next section
  const face = window.PORTRAIT && (() => {
    const { grid, cubes } = window.PORTRAIT, count = cubes.length / 6, at = (i, k, n = 2) => parseInt(cubes.substr(i * 6 + k, n), 16);
    const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0 }), count);
    blocks.frustumCulled = false; group.add(blocks);
    const c = new THREE.Color(), home = new Float32Array(count * 3), shove = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      blocks.setColorAt(i, c.set([PALE, BLUE, '#9aa8ff'][at(i, 5, 1)]));
      home.set([at(i, 0) - grid / 2 + 0.5, grid / 2 - at(i, 2) - 0.5, at(i, 4, 1) / 15], i * 3); // column, row, and size: bigger cubes read as brighter
    }
    let cx = 0, cy = 0, u = 1, settled = false;
    const rnd = (i, k) => { const v = Math.sin((i + 1) * k) * 43758.5453; return v - Math.floor(v); };
    return {
      fit() { const [x, y, w] = spot('.portrait'); cx = x; cy = y; u = w / grid; settled = false; },
      draw(gone, intro, age) {
        blocks.visible = gone < 1; if (!blocks.visible) return;
        const up = (scrollY / (canvas.clientHeight || innerHeight)) * H; blocks.position.y = up;
        const quietNow = gone === 0 && intro > 1.6 && pointer.x === 99 && age > 1.6;
        if (quietNow && settled) return; // nothing is moving, so leave the cubes alone
        let moving = false;
        for (let i = 0; i < count; i++) {
          const a = rnd(i, 12.9898), b = rnd(i, 78.233), d = rnd(i, 37.719);
          const out = smooth(gone * 1.6 - a * 0.6), come = still ? 1 : 1 - (1 - smooth(intro * 1.1 - 0.15 - a * 0.5)) ** 2, away = 1 - come;
          let x = cx + home[i * 3] * u, y = cy + home[i * 3 + 1] * u, z = u * 0.6;
          const dx = x - pointer.x, dy = y + up - pointer.y, r = Math.hypot(dx, dy) || 1;
          let force = still ? 0 : Math.max(0, 1 - r / 2) * 0.7;
          if (age < 1.6 && !still) { const bx = x - burst.x, by = y + up - burst.y; force += Math.exp(-((Math.hypot(bx, by) - age * 16) ** 2) / 4) * 1.6 * (1 - age / 1.6); }
          shove[i * 2] += ((dx / r) * force - shove[i * 2]) * 0.12; shove[i * 2 + 1] += ((dy / r) * force - shove[i * 2 + 1]) * 0.12;
          const px = shove[i * 2], py = shove[i * 2 + 1], p = Math.hypot(px, py); if (p > 0.002) moving = true;
          x += px + (a - 0.5) * 14 * out + (b - 0.5) * 34 * away; y += py + (b - 0.5) * 12 * out + (d - 0.5) * 26 * away; z += p * 1.4 + d * 6 * out + (d * 20 - 6) * away;
          const spin = p * 1.2 + out * 5 + away * 6, size = u * 0.96 * home[i * 3 + 2] * (1 - out) * come;
          eul.set(spin * (a - 0.3), spin * (b + 0.2), spin * (d - 0.5));
          m.compose(P.set(x, y, z), q.setFromEuler(eul), SC.setScalar(size));
          blocks.setMatrixAt(i, m);
        }
        blocks.instanceMatrix.needsUpdate = true; settled = quietNow && !moving;
      },
    };
  })();

  let sizedFor = 0, detail = touch ? 2.5 : 1.6;
  // section positions are measured when the page changes height, not on every frame
  let tops = [];
  const measure = () => { tops = sections.map((el) => el.getBoundingClientRect().top + scrollY); };
  if (touch) new ResizeObserver(measure).observe(document.body);
  const resize = () => {
    // a phone's address bar sliding away changes only the height: nothing needs rebuilding
    if (touch && sizedFor === innerWidth) return;
    sizedFor = innerWidth;
    const tall = canvas.clientHeight || innerHeight;
    camera.aspect = innerWidth / tall; camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, detail)); renderer.setSize(innerWidth, tall, false);
    H = 2 * 30 * Math.tan((35 * Math.PI) / 360); W = H * camera.aspect; wide = innerWidth > 900;
    build(); measure(); if (face) face.fit();
  };

  let born = 0, T = 0, last = 0;
  const pointer = { x: 99, y: 99, nx: 0, ny: 0 };
  const push = new Float32Array(N * 2), burst = { t: -9 };
  addEventListener('pointermove', (ev) => { pointer.nx = (ev.clientX / innerWidth) * 2 - 1; pointer.ny = 1 - (ev.clientY / innerHeight) * 2; pointer.x = pointer.nx * W / 2; pointer.y = pointer.ny * H / 2; }, { passive: true });
  addEventListener('pointerdown', (ev) => { if (!ev.target.closest('a,button,input,textarea,.pit')) { burst.t = performance.now() / 1000; burst.x = pointer.x; burst.y = pointer.y; } }, { passive: true });

  // a lifted finger stops pushing the blocks
  const lift = (ev) => { if (ev.pointerType === 'touch') { pointer.x = pointer.y = 99; pointer.nx = pointer.ny = 0; } };
  addEventListener('pointerup', lift, { passive: true }); addEventListener('pointercancel', lift, { passive: true });
  let swing = 0, wasAt = scrollY;

  const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), eul = new THREE.Euler(), P = new THREE.Vector3(), SC = new THREE.Vector3(), color = new THREE.Color();

  let climb = 0;
  const pa = [0, 0, 0], pb = [0, 0, 0];
  const place = (S, i, t, out) => {
    const j = i * 5, s = seed[i];
    let x = S.pos[j], y = S.pos[j + 1], z = S.pos[j + 2];
    if (S.name === 'wave') y += Math.sin(x * 0.35 + t * 1.1) * 0.8 + Math.cos(z * 0.5 + t * 0.8) * 0.8;
    else if (S.name === 'globe' || S.name === 'helix') { // turn around the shape's own vertical axis
      const cx = S.name === 'globe' ? (wide ? W * 0.31 : 0) : (wide ? W * 0.37 : W * 0.32), cz = S.name === 'helix' ? -2 : 0, cos = Math.cos(t * 0.35), sin = Math.sin(t * 0.35), dx = x - cx, dz = z - cz;
      x = cx + dx * cos + dz * sin; z = cz - dx * sin + dz * cos;
    }
    if (S.step[i] > 1) { // a step waits below the screen until its job arrives
      const up = smooth((climb - S.step[i] + 1.4) * 2.2 - s[0] * 0.5);
      y -= (1 - up) * 11;
    }
    if (S.pos[j + 4]) { y += Math.sin(t * 0.6 + s[1] * 9) * 0.4; x += Math.cos(t * 0.45 + s[2] * 9) * 0.4; }
    out[0] = x; out[1] = y; out[2] = z;
  };
  // if a device can't keep up, lower the sharpness a little, but never so far that the cubes blur
  const softest = touch ? 2 : 0.9;
  let slow = 0, frames = 0;
  const pace = (dt) => {
    frames++; if (dt > 0.024) slow++;
    if (frames < 90) return;
    const now = Math.min(detail, devicePixelRatio || 1);
    if (slow > 25 && now > softest) { detail = Math.max(softest, now - 0.25); renderer.setPixelRatio(detail); }
    slow = frames = 0;
  };

  const draw = (ms) => {
    const t = still ? 4 : ms / 1000; born ||= t;
    const intro = still ? 1 : (t - born) / 2.2;
    // how far through the sections we are: 0 = first shape, 1 = second, ...
    let goal = 0;
    const from = scrollY, view = innerHeight;
    for (let i = 1; i < stops.length; i++) goal += Math.min(1, Math.max(0, (view * 0.95 - (touch ? tops[i] - from : stops[i].el.getBoundingClientRect().top)) / (view * 0.85)));
    const dt = Math.min(0.05, t - last); last = t;
    if (!still && t - born > 3) pace(dt);
    T = still ? Math.round(goal) : T + (goal - T) * (1 - Math.exp(-dt * 7));
    const a = Math.min(stops.length - 1, Math.floor(T)), b = Math.min(stops.length - 1, a + 1), f = T - a;
    const A = stops[a], B = stops[b];
    const age = t - burst.t;
    climb += ((window.climb || 0) - climb) * (1 - Math.exp(-dt * 9));
    // without a pointer, scrolling itself tips and loosens the blocks
    if (touch && !still) { const speed = dt ? (scrollY - wasAt) / dt : 0; wasAt = scrollY; swing += (Math.max(-1, Math.min(1, speed / 2600)) - swing) * (1 - Math.exp(-dt * 6)); }

    for (let i = 0; i < N; i++) {
      const s = seed[i], j = i * 5, c = i * 3;
      const k = smooth(f * 1.6 - s[0] * 0.6);
      place(A, i, t, pa); if (k > 0) place(B, i, t, pb); else { pb[0] = pa[0]; pb[1] = pa[1]; pb[2] = pa[2]; }
      const arc = Math.sin(k * Math.PI);
      let x = pa[0] + (pb[0] - pa[0]) * k + arc * (s[1] - 0.5) * 7, y = pa[1] + (pb[1] - pa[1]) * k + arc * (s[2] - 0.5) * 6, z = pa[2] + (pb[2] - pa[2]) * k + arc * s[3] * 5;
      let size = S_(A, j) + (S_(B, j) - S_(A, j)) * k;

      const inK = still ? 1 : 1 - (1 - smooth(intro * 1.5 - s[0] * 0.5)) ** 2;
      if (inK < 1) { x += (s[1] - 0.5) * 50 * (1 - inK); y += (s[2] - 0.5) * 36 * (1 - inK); z += (s[3] * 26 - 8) * (1 - inK); size *= inK; }

      // blocks lean away from the pointer, and a click sends out a ring
      const dx = x - pointer.x, dy = y - pointer.y, d = Math.hypot(dx, dy) || 1;
      let force = Math.max(0, 1 - d / 3) * 1.7;
      if (age < 1.6) { const bx = x - burst.x, by = y - burst.y; force += Math.exp(-((Math.hypot(bx, by) - age * 16) ** 2) / 4) * 2.4 * (1 - age / 1.6); }
      push[i * 2] += ((dx / d) * force - push[i * 2]) * 0.12; push[i * 2 + 1] += ((dy / d) * force - push[i * 2 + 1]) * 0.12;
      if (still) push.fill(0);
      const px = push[i * 2], py = push[i * 2 + 1], shove = Math.hypot(px, py);

      const loose = A.pos[j + 4] * (1 - k) + B.pos[j + 4] * k, tumble = arc * 5 + shove * 1.1 + loose * (t * 0.4 + s[1] * 6) + (1 - inK) * 6 + swing * 1.5;
      eul.set(tumble * (s[1] - 0.3), tumble * (s[2] + 0.2), tumble * (s[3] - 0.5));
      m.compose(P.set(x + px, y + py, z + shove * 1.4), q.setFromEuler(eul), SC.setScalar(size));
      mesh.setMatrixAt(i, m);
      const h = wide ? k : smooth((k - 0.4) * 5); // on phones change colour quickly, so blocks never sit at a muddy in-between
      color.setRGB(A.col[c] + (B.col[c] - A.col[c]) * h, A.col[c + 1] + (B.col[c + 1] - A.col[c + 1]) * h, A.col[c + 2] + (B.col[c + 2] - A.col[c + 2]) * h);
      mesh.setColorAt(i, color);
    }
    if (face) face.draw(Math.min(1, T < 0.002 ? 0 : T), intro, age);
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    if (!still) { group.rotation.y += (pointer.nx * 0.13 - group.rotation.y) * 0.05; group.rotation.x += (-pointer.ny * 0.09 + swing * 0.3 - group.rotation.x) * 0.05; }
    renderer.render(scene, camera);
  };
  const S_ = (S, j) => S.pos[j + 3];

  addEventListener('resize', resize); resize();
  if (still) { const once = () => requestAnimationFrame(draw); addEventListener('scroll', once, { passive: true }); addEventListener('resize', once); once(); }
  else { const loop = (ms) => { if (!document.hidden) draw(ms); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
};
if (canvas && window.THREE) start(); else document.documentElement.classList.remove('cubed');
}
