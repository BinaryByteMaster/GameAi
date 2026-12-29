// Block scenes for the four non-Minecraft banners. Everything is built from plain
// coloured cubes: no game textures, characters, maps or logos.
const vox = new Map(), glowVox = new Map();
const key = (x, y, z) => x + ',' + y + ',' + z;
const put = (x, y, z, c, g) => { x = Math.round(x); y = Math.round(y); z = Math.round(z); const k = key(x, y, z); vox.delete(k); glowVox.delete(k); (g ? glowVox : vox).set(k, [x, y, z, c]); };
const del = (x, y, z) => vox.delete(key(x, y, z));
const cube = (x0, x1, y0, y1, z0, z1, c, g) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) put(x, y, z, typeof c === 'function' ? c(x, y, z) : c, g); };
const cut = (x0, x1, y0, y1, z0, z1) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) del(x, y, z); };
const ball = (cx, cy, cz, rx, ry, rz, c, g, holes = 0) => { for (let x = Math.floor(-rx); x <= rx; x++) for (let y = Math.floor(-ry); y <= ry; y++) for (let z = Math.floor(-rz); z <= rz; z++) { const d = (x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2; if (d <= 1 && !(holes && d > .55 && rnd() < holes)) put(cx + x, cy + y, cz + z, typeof c === 'function' ? c(x, y, z) : c, g); } };
const any = (...a) => () => a[Math.floor(rnd() * a.length)];
const ground = (x0, x1, z0, z1, h, c) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const t = Math.round(h(x, z)); for (let y = t - 4; y <= t; y++) put(x, y, z, c(x, z, y, t)); } };
const halo = (x, y, z, s, col, o = .8) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: col, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sp.position.set(x, y, z); sp.scale.set(s, s, 1); scene.add(sp); };
const lampAt = (x, y, z, col, i, d) => { const l = new THREE.PointLight(col, i, d, 1.3); l.position.set(x, y, z); scene.add(l); };
const softTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.38)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv); })();
function look(o) {
  SKY_TOP.set(o.top); SKY_HOR.set(o.hor); scene.background = SKY_HOR.clone(); scene.fog = new THREE.Fog(SKY_HOR.clone(), o.fog[0], o.fog[1]);
  hemi.color.set(o.hemi[0]); hemi.groundColor.set(o.hemi[1]); hemi.intensity = o.hemi[2];
  sun.color.set(o.sun[0]); sun.intensity = o.sun[1]; sun.position.set(...o.sun[2]); sun.target.position.set(0, 6, 0);
  Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 70, bottom: -70, near: 1, far: 320 }); sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = .2; sun.shadow.camera.updateProjectionMatrix();
  camera.fov = o.fov || 24; camera.position.set(...o.cam); camera.lookAt(...o.at); camera.updateProjectionMatrix();
}
const pine = (x, y, z, h, cs) => { cube(x, x, y, y + 3, z, z, '#4a3524'); for (let k = 0; k < h; k++) { const r = Math.max(0, (h - k) / h * (h * .34) * (k % 3 === 0 ? 1.15 : .8)); for (let a = -Math.ceil(r); a <= r; a++) for (let b = -Math.ceil(r); b <= r; b++) if (a * a + b * b <= r * r + .4) put(x + a, y + 3 + k, z + b, pick(cs)); } };

const SCENES = {
  dota2() {
    look({ top: '#1c1d4a', hor: '#a65a62', fog: [130, 330], hemi: ['#b9b4ff', '#4a3040', 1.5], sun: ['#ffc79a', 2.3, [-60, 80, 70]], cam: [0, 42, 128], at: [0, 17, 0], fov: 25 });
    const river = (x, z) => Math.abs(x - z * .35 - 3 * Math.sin(z * .12)) ;
    const h = (x, z) => { const r = river(x, z); return r < 11 ? -2 : Math.min(9, (r - 11) * .5) * .7 + vnoise(x * .07, z * .07, 4) * 4; };
    ground(-105, 105, -75, 62, h, (x, z, y, t) => { const r = river(x, z), L = x - z * .35 < 0; if (r < 11) return pick(['#2d8fb0', '#3aa4c2', '#2a7fa6']); if (r < 13) return pick(['#8c8578', '#777064']); return L ? (y < t ? '#5b4630' : pick(['#4f9a4a', '#5cab52', '#458a44'])) : (y < t ? '#2c1c1c' : pick(['#5a3a34', '#4b2f2d', '#6a4238', '#3f2728'])); });
    // lava cracks on the scorched side
    for (let n = 0; n < 9; n++) { let x = 25 + rnd() * 50, z = -30 + rnd() * 55; for (let k = 0; k < 14; k++) { if (river(x, z) > 14) put(x, h(x, z), z, pick(['#ff7a2a', '#ffb03a']), 1); x += rnd() < .5 ? 1 : 0; z += rnd() < .5 ? 1 : -1; } }
    for (let n = 0; n < 70; n++) { const x = Math.round(-92 + rnd() * 74), z = Math.round(-68 + rnd() * 90); if (river(x, z) < 17 || Math.hypot(x + 38, z - 2) < 13) continue; pine(x, Math.round(h(x, z)), z, 11 + Math.floor(rnd() * 7), ['#2f7a45', '#38894d', '#256a3b']); }
    for (let n = 0; n < 34; n++) { const x = Math.round(22 + rnd() * 72), z = Math.round(-66 + rnd() * 88); if (river(x, z) < 17 || Math.hypot(x - 38, z - 2) < 13) continue; const y = Math.round(h(x, z)), t = 7 + Math.floor(rnd() * 6); cube(x, x, y, y + t, z, z, '#1d1416'); for (const [a, b] of [[1, 0], [-1, 0], [0, 1]]) for (let k = 1; k < 4; k++) put(x + a * k, y + t - 4 + k + (a ? 1 : -1), z + b * k, '#1d1416'); }
    const tower = (cx, cz, stone, trim, gem) => { const y = Math.round(h(cx, cz)); for (let k = 0; k < 24; k++) { const r = k < 3 ? 6 : k < 18 ? 4 : k < 21 ? 6 : 5; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.max(Math.abs(a), Math.abs(b)) >= r - 1 || k === 20) if (!(k > 21 && (a + b) & 1)) put(cx + a, y + k, cz + b, k === 18 || k === 2 ? trim : pick(stone)); } cube(cx - 1, cx + 1, y + 8, y + 13, cz + 4, cz + 4, gem, 1); for (let k = -6; k <= 6; k++) { const r = Math.round((6 - Math.abs(k)) * .55); cube(cx - r, cx + r, y + 32 + k, y + 32 + k, cz - r, cz + r, gem, 1); } halo(cx, y + 32, cz + 5, 32, gem, .5); lampAt(cx, y + 32, cz + 6, gem, 260, 60); };
    tower(-38, 2, ['#b9b4a4', '#a8a393', '#c6c1b2'], '#e0c060', '#7dffb0');
    tower(38, 2, ['#4b434b', '#3d363e', '#585059'], '#a03a2c', '#ff5a3a');
    // stone island with a big golden crystal
    for (let k = 0; k < 6; k++) for (let a = -9 + k; a <= 9 - k; a++) for (let b = -9 + k; b <= 9 - k; b++) if (a * a + b * b < (9.6 - k) ** 2) put(a, k - 2, b, pick(['#8f8a86', '#a29c95', '#7c7773']));
    for (let k = -11; k <= 11; k++) { const r = Math.round((11 - Math.abs(k)) * .46); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.abs(a) + Math.abs(b) <= r * 1.5) put(a, 19 + k, b, (a + b + k) % 5 === 0 ? '#ffe9a0' : a < 0 ? '#f7c040' : '#e08f22', 1); }
    halo(0, 19, 6, 58, '#ffb040', .5); lampAt(0, 19, 14, '#ffc860', 220, 70);
  },

  cs2() {
    look({ top: '#3f86d8', hor: '#a9d0ee', fog: [150, 420], hemi: ['#fff3da', '#a98a62', 1.7], sun: ['#fff0cf', 2.9, [-70, 85, 75]], cam: [16, 32, 122], at: [0, 20, 0], fov: 25 });
    const sand = ['#dcb980', '#d3ae74', '#e4c48d', '#cda66b'], dark = ['#b98f58', '#ad8450'];
    ground(-115, 115, -66, 70, () => 0, (x, z) => (Math.floor(x / 5) + Math.floor(z / 5)) % 2 ? pick(['#cfae78', '#c8a670']) : pick(['#d8b983', '#d1b07a']));
    const house = (x0, x1, h, z0, z1, pal = sand) => { cube(x0, x1, 1, h, z0, z1, () => pick(pal)); cube(x0 - 1, x1 + 1, h, h, z0 - 1, z1 + 1, () => pick(dark)); for (let x = x0; x <= x1; x += 3) cube(x, x + 1, h + 1, h + 2, z1, z1, () => pick(pal)); };
    const win = (x, y, z, w = 3, h = 5) => { cube(x, x + w, y, y + h, z, z, '#4a3a30'); cube(x - 1, x + w + 1, y - 1, y - 1, z + 1, z + 1, '#8a5f38'); cube(x, x + 1, y, y + h, z + 1, z + 1, '#3f7f86'); };
    house(-105, -62, 26, -40, -14); house(-60, -20, 20, -44, -18, ['#e6cfa0', '#dcc391', '#ecd7ac']); house(20, 58, 24, -44, -18, ['#d9a878', '#cf9c6b', '#e0b284']); house(60, 108, 30, -40, -12);
    // gate with a round arch
    cube(-20, 20, 1, 30, -30, -20, () => pick(sand)); cube(-21, 21, 30, 31, -31, -19, () => pick(dark)); for (let x = -20; x <= 20; x += 5) cube(x, x + 2, 32, 34, -21, -20, () => pick(sand));
    for (let x = -9; x <= 9; x++) for (let y = 1; y <= 22; y++) if (y <= 13 || x * x + (y - 13) ** 2 < 85) cut(x, x, y, y, -32, -18);
    for (let a = 0; a <= 40; a++) { const t = Math.PI * a / 40; put(Math.cos(t) * 10.4, 13 + Math.sin(t) * 10.4, -19, '#a8763f'); }
    // tower with a dome behind the gate
    cube(-6, 6, 1, 38, -66, -54, () => pick(['#e8d2a4', '#dec797'])); ball(0, 38, -60, 8, 8, 8, any('#3f9a98', '#46a8a4', '#378b8a')); cube(0, 0, 46, 51, -60, -60, '#e6b84a');
    for (const [x, y] of [[-98, 13], [-86, 13], [-74, 13]]) win(x, y, -13); for (const x of [-54, -42, -30]) win(x, 9, -17); for (const x of [26, 38, 50]) win(x, 12, -17); for (const x of [68, 82, 96]) win(x, 16, -11);
    // striped awnings with stalls
    const awning = (x0, x1, z, c) => { for (let x = x0; x <= x1; x++) for (let k = 0; k < 9; k++) put(x, 11 - Math.floor(k / 2), z + k, Math.floor((x - x0) / 3) % 2 ? '#f4ecd8' : c); cube(x0, x0, 1, 7, z + 8, z + 8, '#6d4a2c'); cube(x1, x1, 1, 7, z + 8, z + 8, '#6d4a2c'); cube(x0 + 2, x1 - 2, 1, 4, z + 2, z + 5, '#8a5f38'); for (let x = x0 + 3; x < x1 - 2; x += 2) put(x, 5, z + 4, pick(['#e0762c', '#d23c34', '#6fae3c', '#f1c531'])); };
    awning(-56, -32, -16, '#c9463a'); awning(30, 54, -16, '#2f7fa8');
    // crates, barrels, palms
    const crate = (x, y, z, s) => { for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) for (let c = 0; c < s; c++) { const e = (a === 0 || a === s - 1) + (b === 0 || b === s - 1) + (c === 0 || c === s - 1); put(x + a, y + b, z + c, e >= 2 ? '#7a5129' : a === b || a === s - 1 - b ? '#94652f' : pick(['#b98444', '#c08c4b'])); } };
    crate(-27, 1, 4, 9); crate(-17, 1, 6, 8); crate(-24, 10, 5, 7); crate(18, 1, 0, 9); crate(28, 1, 5, 7);
    for (const [x, z, c] of [[39, 8, '#3f7a56'], [45, 6, '#3f7a56'], [-37, 9, '#a63f2e']]) for (let y = 1; y <= 8; y++) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (a * a + b * b < 7) put(x + a, y, z + b, y === 3 || y === 6 ? '#2b3a34' : c);
    const palm = (x, z, H) => { for (let y = 0; y <= H; y++) cube(x + Math.round(y * y * .003), x + 1 + Math.round(y * y * .003), y, y, z, z + 1, y % 3 ? '#8d6b43' : '#74552f'); const tx = x + Math.round(H * H * .003); for (let a = 0; a < 9; a++) { const t = a / 9 * Math.PI * 2; for (let k = 1; k < 13; k++) { const px = tx + Math.cos(t) * k, pz = z + Math.sin(t) * k, py = H + 2 + k * .45 - k * k * .075; put(px, py, pz, pick(['#4f9a3f', '#5fae49', '#428735'])); if (k > 2 && k < 11) put(px + Math.sin(t), py - 1, pz - Math.cos(t), '#428735'); } } };
    palm(-68, 2, 30); palm(64, 0, 33); palm(-92, 8, 25); palm(90, 6, 27);
    // smoke cloud in the gate
    for (const [x, y, z, r] of [[3, 5, -8, 8], [-6, 4, -10, 7], [10, 6, -12, 7], [2, 11, -12, 6]]) ball(x, y, z, r, r * .8, r, any('#e9e9e6', '#d6d7d5', '#f6f6f3', '#c8cac9'), 0, .35);
  },

  cod() {
    look({ top: '#3c4a5e', hor: '#f0a45c', fog: [110, 330], hemi: ['#ffd9ae', '#3a342e', 1.25], sun: ['#ffb468', 3.0, [75, 50, 60]], cam: [-34, 25, 112], at: [-4, 15, 0], fov: 25 });
    ground(-125, 125, -80, 70, (x, z) => vnoise(x * .06, z * .06, 9) * 4 - 1, (x, z, y, t) => y < t ? '#4c3d2e' : Math.abs(z - 4) > 9 && Math.abs(z - 4) < 14 && Math.abs(x) < 105 ? pick(['#4b3c2c', '#54432f']) : pick(['#7a6a48', '#84734e', '#6d5d40', '#75704a']));
    // tank
    const A = ['#6f7a45', '#66713f', '#78834c'], D = ['#4e5732', '#475030'];
    for (const s of [-10, 7]) { for (let x = -23; x <= 23; x++) for (let y = 1; y <= 9; y++) { const e = Math.max(0, Math.abs(x) - 18); if (y < 1 + e * .9 || y > 9 - e * .5) continue; cube(x, x, y + 1, y + 1, s, s + 4, (y <= 2 + e * .9 || y >= 8 - e * .5) ? (x % 3 ? '#2e2c29' : '#4a4742') : '#3a3b30'); } }
    for (const x of [-16, -8, 0, 8, 16]) for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (a * a + b * b < 11) put(x + a, 6 + b, 12, Math.max(Math.abs(a), Math.abs(b)) < 2 ? '#8a8f63' : pick(D));
    for (let y = 0; y < 7; y++) cube(-22 - (y < 4 ? y : 6 - y), 22, 8 + y, 8 + y, -7, 7, () => pick(A)); cube(-20, 22, 14, 14, -10, 11, () => pick(D));
    for (let y = 0; y < 8; y++) { const k = Math.round(y * .6); cube(-11 + k, 13 - k, 15 + y, 15 + y, -7 + Math.round(k * .6), 7 - Math.round(k * .6), () => pick(A)); }
    cube(-7, 9, 23, 23, -4, 4, () => pick(D)); cube(3, 7, 24, 25, -2, 2, () => pick(A)); cube(-1, -1, 24, 33, -3, -3, '#2b2b26');
    for (let k = 0; k < 34; k++) { const r = k > 29 ? 2 : 1; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) put(-10 - k, 19 + k * .1 + a, b, k > 29 ? '#33352a' : pick(A)); }
    cube(-24, -23, 11, 12, 4, 6, '#ffe9a8', 1); cube(-24, -23, 11, 12, -6, -4, '#ffe9a8', 1); halo(-26, 12, 7, 20, '#ffe0a0', .8); cube(16, 21, 15, 18, -6, 6, () => pick(['#8b7a50', '#7c6d47']));
    // ruined buildings
    const ruin = (x0, x1, H, z0, z1, s) => { for (let x = x0; x <= x1; x++) { const top = H * (.45 + .6 * vnoise(x * .13, s, s)); for (let y = 0; y <= top; y++) for (const z of [z0, z1]) if (!((x - x0) % 9 > 3 && (x - x0) % 9 < 8 && y % 11 > 4 && y % 11 < 10)) put(x, y, z, pick(['#8a7a6b', '#7c6d60', '#978776'])); } for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) for (let y = 0; y < H * .8; y++) put(x, y, z, pick(['#75675b', '#6a5d52'])); for (let n = 0; n < 60; n++) put(x0 + rnd() * (x1 - x0), 2 + rnd() * 3, z1 + 1 + rnd() * 6, pick(['#8a7a6b', '#5d5148'])); };
    ruin(-86, -50, 38, -48, -34, 3); ruin(-42, -14, 27, -62, -50, 8); ruin(34, 68, 42, -50, -36, 5); ruin(76, 104, 30, -44, -30, 12);
    // sandbags and wire posts
    for (const [x0, x1, z] of [[-74, -44, 14], [40, 74, 14]]) for (let y = 0; y < 3; y++) for (let x = x0 + y * 2; x < x1 - y * 2; x++) cube(x, x, 2 + y * 2, 3 + y * 2, z, z + 3, (Math.floor((x + y * 3) / 6) % 2) ? '#b79f6e' : '#a68f60');
    // smoke columns and fire
    for (const [bx, bz, n] of [[52, -30, 13], [-66, -28, 11]]) { for (let k = 0; k < n; k++) ball(Math.round(bx + k * 2.1), 10 + k * 5, bz, 5 + k * .7, 4 + k * .4, 5 + k * .5, any('#3a3431', '#4a423d', '#2f2a28', '#5a5049'), 0, .5); ball(bx, 5, bz + 3, 6, 6, 4, any('#ff8a2a', '#ffc04a', '#ff5f1f'), 1, .55); halo(bx, 8, bz + 9, 56, '#ff8a3a', .85); lampAt(bx, 9, bz + 10, '#ff8a3a', 300, 60); }
    halo(70, 34, -170, 210, '#ffd08a', .75);
  },

  deltaforce() {
    look({ top: '#071a2c', hor: '#2f7480', fog: [120, 330], hemi: ['#9fd8e0', '#12303a', 1.35], sun: ['#cfeaff', 1.9, [-50, 90, 80]], cam: [24, 24, 120], at: [2, 26, 0], fov: 26 });
    const h = (x, z) => 2 + vnoise(x * .06, z * .06, 6) * 5 + Math.max(0, -z - 28) * .35 * (.4 + vnoise(x * .035, 2, 8));
    ground(-125, 125, -100, 72, h, (x, z, y, t) => y < t - 1 ? '#40525a' : y < t ? '#9fb8c0' : pick(['#dcebef', '#cfe2e8', '#e8f3f5']));
    for (let n = 0; n < 90; n++) { const x = Math.round(-110 + rnd() * 220), z = Math.round(-85 + rnd() * 105); if ((Math.abs(x - 2) < 24 && z > -30) || (x > 40 && x < 80 && z > -34)) continue; pine(x, Math.round(h(x, z)), z, 12 + Math.floor(rnd() * 8), ['#1f5a55', '#276a62', '#18483f', '#b9d6da']); }
    // helicopter, facing left
    const G = ['#4a5b58', '#43534f', '#536562'], K = ['#27312f', '#2e3937'], cy = 32;
    const hull = (x, y, z) => pick(G);
    ball(-6, cy, 0, 17, 8, 7, hull); cube(-6, 12, cy - 6, cy + 5, -6, 6, hull); ball(-15, cy - 1, 0, 11, 7, 6, (x, y) => y > -1 && x < 1 ? '#8fe0e6' : pick(G));
    for (let k = 0; k < 32; k++) { const r = Math.max(1, Math.round(4 - k * .1)); cube(12 + k, 12 + k, Math.round(cy + 1 + k * .12) - r, Math.round(cy + 1 + k * .12) + r - 1, -Math.min(r, 3), Math.min(r, 3), hull); }
    for (let k = 0; k < 12; k++) cube(41 + Math.round(k * .5), 46 + Math.round(k * .4), cy + 5 + k, cy + 5 + k, 0, 1, hull); cube(36, 43, cy + 4, cy + 4, -8, 8, () => pick(K));
    for (let a = -7; a <= 7; a++) { put(47 + a * .7, cy + 15 + a * .7, 3, '#1c2423'); put(47 - a * .7, cy + 15 + a * .7, 3, '#1c2423'); }
    cube(-7, 9, cy + 6, cy + 9, -4, 4, () => pick(K)); cube(0, 1, cy + 10, cy + 12, 0, 1, '#1c2423'); cube(-46, 48, cy + 13, cy + 13, 0, 2, '#0c1212'); for (let k = -30; k <= 30; k++) cube(1 + Math.round(k * .35), 2 + Math.round(k * .35), cy + 13, cy + 13, k, k, '#1a2221');
    cube(-2, 7, cy - 4, cy + 3, 7, 7, '#141b1a'); cube(-2, 7, cy - 4, cy - 4, 7, 8, '#6c807c'); cube(-14, 12, cy - 10, cy - 10, 5, 5, '#1c2423'); cube(-14, 12, cy - 10, cy - 10, -5, -5, '#1c2423'); for (const x of [-9, 7]) for (const z of [-5, 5]) cube(x, x, cy - 10, cy - 6, z, z, '#1c2423');
    put(46, cy + 18, 0, '#ff4a3a', 1); halo(46, cy + 18, 3, 16, '#ff4a3a', .9); put(-10, cy - 8, 4, '#ff4a3a', 1);
    // searchlight
    cube(-20, -18, cy - 9, cy - 8, -1, 1, '#f4ffff', 1); halo(-19, cy - 9, 5, 26, '#d8ffff', .9);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(15, 36, 40, 1, true), new THREE.MeshBasicMaterial({ color: '#bff6ff', transparent: true, opacity: .17, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); cone.position.set(-27, cy - 26, 2); cone.rotation.z = -.4; scene.add(cone);
    const sl = new THREE.SpotLight('#d8ffff', 4200, 90, .42, .5, 1.4); sl.position.set(-19, cy - 9, 1); sl.target.position.set(-36, 0, 4); scene.add(sl, sl.target);
    // small camp hut with warm windows
    cube(46, 74, 3, 14, -26, -14, () => pick(['#5c6a68', '#54625f'])); for (let k = 0; k < 5; k++) cube(47 + k, 73 - k, 15 + k, 15 + k, -27, -13, () => pick(['#dcebef', '#cfe2e8'])); for (const x of [52, 60, 67]) cube(x, x + 2, 8, 11, -13, -13, '#ffca6a', 1); halo(61, 10, -10, 34, '#ffb84a', .6);
    for (let n = 0; n < 220; n++) { const m = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({ color: '#e8f6f8', transparent: true, opacity: .75 })); m.scale.setScalar(.3 + rnd() * .35); m.position.set(-70 + rnd() * 140, rnd() * 55, 14 + rnd() * 30); scene.add(m); }
  },
};

SCENES[window.SCENE]();
{
  const all = (k) => vox.has(k) || glowVox.has(k), cc = new THREE.Color(), N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const flush = (map, mat, lit) => {
    const L = []; for (const v of map.values()) if (N.some(([a, b, c]) => !all(key(v[0] + a, v[1] + b, v[2] + c)))) L.push(v);
    const im = new THREE.InstancedMesh(boxGeo, mat, Math.max(1, L.length));
    L.forEach(([x, y, z, c], i) => { im.setMatrixAt(i, m4.makeTranslation(x, y, z)); let n = 0; if (lit) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (all(key(x + a, y + 1, z + b))) n++; cc.set(c); if (lit) cc.multiplyScalar((1 - .055 * n) * (.94 + rnd() * .12)); im.setColorAt(i, cc); });
    im.castShadow = im.receiveShadow = lit; im.frustumCulled = false; scene.add(im); return L.length;
  };
  console.log(window.SCENE, flush(vox, new THREE.MeshLambertMaterial(), true), flush(glowVox, new THREE.MeshBasicMaterial({ fog: false }), false));
}
sky.position.copy(camera.position);
renderer.render(scene, camera);
window.DONE = 1;
