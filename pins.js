/* Face Me: territories, pins, people and progression.
   Hooks from index.html: FMP.startCapture(ev), FMP.endCapture(), FMP.newResult(), FMP.ready(words),
   FMP.outroPool(pool), FMP.introKinds(kinds), FMP.has(key). */
(() => {
const FMP = window.FMP = {};
const HX = window.FMH || {};
const $id = id => document.getElementById(id);
const escH = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const agoS = t => { const s = Math.max(0, Date.now() / 1000 - t); return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : Math.floor(s / 86400) + 'd ago'; };
const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/* ---------- progression ---------- */
const LV = [[1, ['intro:dive', 'outro:poop', 'thumb:youtuber', 'thumb:thisyou']], [2, ['outro:gun']], [3, ['intro:particles']], [4, ['outro:squad']],
  [5, ['intro:voxels']], [6, ['outro:shred']], [7, ['intro:ascii']], [8, ['outro:stomp']], [9, ['intro:tiles']], [11, ['outro:rocket']], [13, ['intro:cube']]];
const NICE = k => { const [a, b] = k.split(':'); return (a === 'thumb' ? 'thumbnail' : a) + ' “' + (b === 'thisyou' ? 'this you?' : b) + '”'; };
const lvlAt = l => 50 * (l - 1) * l;               // xp needed to reach level l (L2 = 100, L3 = 300, L4 = 600…)
const levelOf = xp => { let l = 1; while (xp >= lvlAt(l + 1)) l++; return l; };
let XP = ls.get('faceme.xp', 0) | 0;
FMP.level = () => levelOf(XP);
FMP.has = key => LV.some(([l, ks]) => l <= levelOf(XP) && ks.includes(key));
FMP.outroPool = pool => { const p = ['poop', ...pool].filter(k => FMP.has('outro:' + k)); return p.length ? p : ['poop']; };
FMP.introKinds = kinds => { const k = kinds.filter(x => FMP.has('intro:' + x)); return k.length ? k : [kinds[0]]; };
const nextUnlock = () => { const l = levelOf(XP); const n = LV.find(([lv]) => lv > l); return n ? { lv: n[0], ks: n[1] } : null; };
const unlocksAt = l => (LV.find(([lv]) => lv === l) || [0, []])[1];

function snd(kind) {
  try {
    HX.ensureAudio(); if (HX.A.ac.state === 'suspended') HX.A.ac.resume();
    const t = HX.A.ac.currentTime + 0.02;
    if (kind === 'coin') { HX.tone('square', 988, t, 0.07, 0.06); HX.tone('square', 1319, t + 0.07, 0.2, 0.06); }
    if (kind === 'big') { [523, 659, 784, 1047].forEach((f, i) => HX.tone('triangle', f, t + i * 0.05, 0.4, 0.09)); HX.tone('square', 1568, t + 0.25, 0.3, 0.05); }
    if (kind === 'level') { [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => HX.tone('square', f, t + i * 0.09, i === 7 ? 0.6 : 0.12, 0.07)); }
    if (kind === 'tick') HX.tone('square', 1760, t, 0.03, 0.03);
  } catch (e) {}
}

/* ---------- capture while recording ---------- */
const FW = 32, FH = 32, VSR = 6000, VMAX = 12;
let cap = null;
const fc = document.createElement('canvas'); fc.width = FW; fc.height = FH; const fx = fc.getContext('2d', { willReadFrequently: true });
FMP.startCapture = ev => {
  FMP.endCapture(true);
  const c = { t0: performance.now(), frames: [], ts: [], lvs: [], segs: [], voiced: 0, lvNow: 0, shot: null, big: null, full: ev && ev.cv ? ev.cv : null, link: ev ? (ev.link || '') : '' };
  if (ev && ev.cv) {
    const s = ev.cv, k1 = Math.min(1, 360 / s.width), k2 = Math.min(1, 520 / s.width);
    const a = document.createElement('canvas'); a.width = Math.round(s.width * k1); a.height = Math.round(s.height * k1); a.getContext('2d').drawImage(s, 0, 0, a.width, a.height);
    c.shot = a.toDataURL('image/jpeg', 0.55);
    const b = document.createElement('canvas'); b.width = Math.round(s.width * k2); b.height = Math.round(s.height * k2); b.getContext('2d').drawImage(s, 0, 0, b.width, b.height);
    c.big = b;
  }
  const live = () => { const now = performance.now(); return HX.S.recording && HX.S.introStart && now >= HX.S.introStart + HX.INTRO * 1000 && !HX.S.outroStart; };
  c.iv = setInterval(() => {
    if (!live() || c.frames.length >= 400) return;
    const W = HX.cv.width, CH = HX.cv.height, side = Math.min(W, CH) * 0.78, x = (W - side) / 2, y = Math.max(0, (CH - side) / 2 - CH * 0.04);
    fx.drawImage(HX.cv, x, y, side, side, 0, 0, FW, FH);
    const d = fx.getImageData(0, 0, FW, FH).data, rgb = new Uint8Array(FW * FH * 3);
    for (let i = 0, j = 0; i < d.length; i += 4) { rgb[j++] = d[i]; rgb[j++] = d[i + 1]; rgb[j++] = d[i + 2]; }
    c.frames.push(rgb); c.ts.push(Math.round((performance.now() - c.t0) / 100)); c.lvs.push(c.lvNow);
  }, 200);
  // voice: only keep the stretches where there's sound, downsampled to 6 kHz
  try {
    const ac = HX.A.ac, src = HX.A.chainIn;   // your voice only (after shy-mode disguise), before intro/outro sounds are mixed in
    if (ac && src) {
      const sp = ac.createScriptProcessor(2048, 1, 1), z = ac.createGain(); z.gain.value = 0;
      src.connect(sp); sp.connect(z); z.connect(ac.destination);
      const acT0 = ac.currentTime, sr = ac.sampleRate; let floor = 0.01, hang = 0, prev = null, open = null;
      sp.onaudioprocess = e => {
        const inp = e.inputBuffer.getChannelData(0); let sum = 0; for (let i = 0; i < inp.length; i++) sum += inp[i] * inp[i];
        const rms = Math.sqrt(sum / inp.length); c.lvNow = rms;
        const tt = (e.playbackTime || ac.currentTime) - acT0, n = Math.floor(inp.length * VSR / sr), ds = new Float32Array(n), r = sr / VSR;
        for (let i = 0; i < n; i++) { let a = 0, k = 0; for (let j = Math.floor(i * r); j < Math.floor((i + 1) * r) && j < inp.length; j++) { a += inp[j]; k++; } ds[i] = k ? a / k : 0; }
        floor = rms < floor ? floor * 0.8 + rms * 0.2 : floor * 0.995 + rms * 0.005;
        const on = live() && rms > Math.max(0.018, floor * 3.2);
        if (on) hang = 4; else if (hang > 0) hang--;
        if ((on || hang > 0) && live() && c.voiced < VMAX) {
          if (!open) { open = { t: prev ? prev.t : tt, parts: prev ? [prev.d] : [] }; c.segs.push(open); }
          open.parts.push(ds); c.voiced += ds.length / VSR;
        } else { if (open && open.parts.length < 5) { c.segs.pop(); c.voiced -= open.parts.reduce((a, p) => a + p.length, 0) / VSR; } open = null; }
        prev = { t: tt, d: ds };
      };
      c.audio = { src, sp, z };
    }
  } catch (e) { console.warn('voice capture off', e); }
  cap = c;
};
FMP.endCapture = drop => {
  if (!cap) return; clearInterval(cap.iv); cap.dur = (performance.now() - cap.t0) / 1000;
  if (cap.audio) { try { cap.audio.sp.onaudioprocess = null; cap.audio.src.disconnect(cap.audio.sp); cap.audio.sp.disconnect(); cap.audio.z.disconnect(); } catch (e) {} cap.audio = null; }
  if (drop) cap = null;
};

/* IMA ADPCM, 4 bits a sample */
const IMA_STEP = [7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767];
const IMA_IDX = [-1,-1,-1,-1,2,4,6,8,-1,-1,-1,-1,2,4,6,8];
function adpcmEnc(f32) {
  const out = new Uint8Array(Math.ceil(f32.length / 2)); let pred = 0, idx = 0, peak = 0;
  for (let i = 0; i < f32.length; i++) peak = Math.max(peak, Math.abs(f32[i]));
  const g = peak > 0 ? Math.min(8, 0.9 / peak) : 1;   // normalise quiet voices
  for (let i = 0; i < f32.length; i++) {
    const s = Math.max(-32768, Math.min(32767, Math.round(f32[i] * g * 32767))), step = IMA_STEP[idx]; let diff = s - pred, code = 0;
    if (diff < 0) { code = 8; diff = -diff; }
    let dq = step >> 3; if (diff >= step) { code |= 4; diff -= step; dq += step; } if (diff >= step >> 1) { code |= 2; diff -= step >> 1; dq += step >> 1; } if (diff >= step >> 2) { code |= 1; dq += step >> 2; }
    pred = Math.max(-32768, Math.min(32767, pred + (code & 8 ? -dq : dq))); idx = Math.max(0, Math.min(88, idx + IMA_IDX[code]));
    out[i >> 1] |= (i & 1) ? code << 4 : code;
  }
  return out;
}
function adpcmDec(u8, n) {
  const out = new Float32Array(n); let pred = 0, idx = 0;
  for (let i = 0; i < n; i++) {
    const code = (i & 1) ? u8[i >> 1] >> 4 : u8[i >> 1] & 15, step = IMA_STEP[idx]; let dq = step >> 3;
    if (code & 4) dq += step; if (code & 2) dq += step >> 1; if (code & 1) dq += step >> 2;
    pred = Math.max(-32768, Math.min(32767, pred + (code & 8 ? -dq : dq))); idx = Math.max(0, Math.min(88, idx + IMA_IDX[code])); out[i] = pred / 32768;
  }
  return out;
}
// squash the voiced stretches together (short gaps between) and move the transcript's word times onto the new timeline
function packVoice(c, words) {
  const segs = c.segs.filter(s => s.parts.length).map(s => { const n = s.parts.reduce((a, p) => a + p.length, 0), d = new Float32Array(n); let o = 0; s.parts.forEach(p => { d.set(p, o); o += p.length; }); return { t0: s.t, t1: s.t + n / VSR, d }; });
  if (!segs.length) return { voice: null, words: words.map(w => [w.text, Math.round(w.ws * 100) / 100, Math.round(w.we * 100) / 100]), dur: c.dur || 0 };
  const GAP = 0.22; let at = 0; segs.forEach(s => { s.n0 = at; at += s.t1 - s.t0 + GAP; });
  const total = Math.round((at - GAP) * VSR), all = new Float32Array(total);
  segs.forEach(s => all.set(s.d.subarray(0, Math.max(0, Math.min(s.d.length, total - Math.round(s.n0 * VSR)))), Math.round(s.n0 * VSR)));
  const map = t => { for (const s of segs) if (t >= s.t0 - 0.15 && t <= s.t1 + 0.15) return s.n0 + Math.max(0, Math.min(s.t1 - s.t0, t - s.t0)); const nx = segs.find(s => s.t0 > t); return nx ? nx.n0 : at - GAP; };
  const ws = words.map(w => { const a = map(w.ws), b = Math.max(a + 0.12, map(w.we)); return [w.text, Math.round(a * 100) / 100, Math.round(b * 100) / 100]; });
  return { voice: { sr: VSR, n: total, a: b64e(adpcmEnc(all)) }, words: ws, dur: Math.round((at - GAP) * 10) / 10 };
}

// three face frames: mouth closed (quietest), half (middle), open (loudest)
function packFrames(frames, ts, lvs) {
  if (!frames.length) return null;
  const order = frames.map((_, i) => i).sort((a, b) => (lvs[a] || 0) - (lvs[b] || 0));
  const idx = [order[0], order[Math.floor(order.length / 2)], order[order.length - 1]];
  const counts = new Map();
  idx.forEach(i => { const f = frames[i]; for (let p = 0; p < f.length; p += 3) { const k = (f[p] >> 4) << 8 | (f[p + 1] >> 4) << 4 | (f[p + 2] >> 4); const o = counts.get(k); if (o) { o.n++; o.r += f[p]; o.g += f[p + 1]; o.b += f[p + 2]; } else counts.set(k, { n: 1, r: f[p], g: f[p + 1], b: f[p + 2] }); } });
  const pal = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 16).map(o => [o.r / o.n | 0, o.g / o.n | 0, o.b / o.n | 0]);
  const near = (r, g, b) => { let bi = 0, bd = 1e9; for (let i = 0; i < pal.length; i++) { const p = pal[i], d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2; if (d < bd) { bd = d; bi = i; } } return bi; };
  const n = FW * FH, out = new Uint8Array(idx.length * n / 2);
  idx.forEach((fi, k) => { const f = frames[fi]; for (let p = 0; p < n; p++) { const c = near(f[p * 3], f[p * 3 + 1], f[p * 3 + 2]); out[k * n / 2 + (p >> 1)] |= (p & 1) ? c << 4 : c; } });
  return { w: FW, h: FH, pal: pal.map(p => '#' + p.map(v => v.toString(16).padStart(2, '0')).join('')).join(''), px: b64e(out), ts: [0, 1, 2], k: 3 };
}
const frameCache = new WeakMap();
function frameCanvas(fr, i) {
  let cache = frameCache.get(fr); if (!cache) { cache = {}; frameCache.set(fr, cache); }
  if (cache[i]) return cache[i];
  if (!cache.bytes) { cache.bytes = b64d(fr.px); cache.pal = fr.pal.match(/#[0-9a-f]{6}/g).map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]); }
  const n = fr.w * fr.h, c = document.createElement('canvas'); c.width = fr.w; c.height = fr.h; const x = c.getContext('2d'), im = x.createImageData(fr.w, fr.h);
  for (let p = 0; p < n; p++) { const byte = cache.bytes[i * n / 2 + (p >> 1)], ci = (p & 1) ? byte >> 4 : byte & 15, col = cache.pal[ci] || [0, 0, 0]; im.data[p * 4] = col[0]; im.data[p * 4 + 1] = col[1]; im.data[p * 4 + 2] = col[2]; im.data[p * 4 + 3] = 255; }
  x.putImageData(im, 0, 0); cache[i] = c; return c;
}
const frameCount = fr => fr ? fr.ts.length : 0;

/* ---------- encoding ---------- */
function b64e(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
function b64d(s) { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); }
async function gz(str) { if (!window.CompressionStream) return 'js:' + str; const r = new Response(new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'))); return 'gz:' + b64e(new Uint8Array(await r.arrayBuffer())); }
async function ungz(s) { if (s.startsWith('js:')) return JSON.parse(s.slice(3)); if (!s.startsWith('gz:')) return JSON.parse(s); const r = new Response(new Blob([b64d(s.slice(3))]).stream().pipeThrough(new DecompressionStream('gzip'))); return JSON.parse(await r.text()); }
const blobB64 = b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.onerror = () => res(''); fr.readAsDataURL(b); });

/* ---------- local stores ---------- */
let TERRS = ls.get('faceme.terrs', {}), PEOPLE = ls.get('faceme.people', {});
const saveReg = () => { ls.set('faceme.terrs', TERRS); ls.set('faceme.people', PEOPLE); };
const db = (() => { let p; const open = () => p || (p = new Promise((res, rej) => { const r = indexedDB.open('faceme', 1); r.onupgradeneeded = () => r.result.createObjectStore('pins', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = async (mode, fn) => { const d = await open(); return new Promise((res, rej) => { const t = d.transaction('pins', mode), s = t.objectStore('pins'), r = fn(s); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); };
  return { put: v => tx('readwrite', s => s.put(v)), all: () => tx('readonly', s => s.getAll()) }; })();
let PINS = [];
const pinsReady = db.all().then(a => { PINS = (a || []).sort((x, y) => x.t - y.t); }).catch(e => { console.warn('pins db', e); PINS = []; });

/* ---------- nostr ---------- */
const RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://nostr.mom', 'wss://offchain.pub'];
let nsLib = null;
const ns = async () => nsLib || (nsLib = await import(new URL('vendor/nostr-sign.mjs', location.href).href));
async function keys() {
  const L = await ns(); let hex = ls.get('faceme.sk', '');
  if (!/^[0-9a-f]{64}$/.test(hex)) { hex = L.bytesToHex(crypto.getRandomValues(new Uint8Array(32))); ls.set('faceme.sk', hex); }
  const sk = Uint8Array.from(hex.match(/../g).map(h => parseInt(h, 16)));
  return { L, sk, pk: L.bytesToHex(L.schnorr.getPublicKey(sk)) };
}
function relayTalk(url, msg, onMsg, ms = 6000) { return new Promise(res => { let ws, done = false; const end = v => { if (done) return; done = true; try { ws.close(); } catch (e) {} res(v); };
  try { ws = new WebSocket(url); } catch (e) { return res(null); } const to = setTimeout(() => end(null), ms);
  ws.onopen = () => ws.send(JSON.stringify(msg)); ws.onerror = () => { clearTimeout(to); end(null); };
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } const r = onMsg(m); if (r !== undefined) { clearTimeout(to); end(r); } }; }); }
const te = new TextEncoder();
async function send(tags, content) {
  const { L, sk, pk } = await keys();
  const ev = { pubkey: pk, created_at: Math.floor(Date.now() / 1000), kind: 30078, tags, content };
  ev.id = L.bytesToHex(L.sha256(te.encode(JSON.stringify([0, ev.pubkey, ev.created_at, ev.kind, ev.tags, ev.content])))); ev.sig = L.bytesToHex(L.schnorr.sign(ev.id, sk));
  const oks = await Promise.all(RELAYS.map(u => relayTalk(u, ['EVENT', ev], m => m[0] === 'OK' ? !!m[2] : undefined)));
  return oks.filter(Boolean).length;
}
const pubTerr = t => send([['d', 'fmterr:' + t.id], ['t', 'faceme-terr']], JSON.stringify(t)).catch(() => 0);
const pubPerson = p => send([['d', 'fmperson:' + p.id], ['t', 'faceme-person']], JSON.stringify(p)).catch(() => 0);
const pubProgress = () => send([['d', 'faceme-progress'], ['t', 'faceme-progress']], JSON.stringify({ xp: XP })).catch(() => 0);
async function pubPin(pin) {
  let body = { ...pin }; delete body.lite; let enc = await gz(JSON.stringify(body));
  while (enc.length > 60000 && body.voice && body.voice.n > 6000) { const n = Math.floor(body.voice.n * 0.7); body.voice = { ...body.voice, n, a: b64e(b64d(body.voice.a).slice(0, Math.ceil(n / 2))) }; enc = await gz(JSON.stringify(body)); }
  if (enc.length > 60000 && body.voice) { delete body.voice; delete body.vmime; enc = await gz(JSON.stringify(body)); }
  while (enc.length > 60000 && body.frames && body.frames.ts.length > 8) { body.frames = thinFrames(body.frames); enc = await gz(JSON.stringify(body)); }
  const n = await send([['d', 'fmpin:' + pin.id], ['t', 'faceme-pin'], ['terr', pin.terr || '']], enc).catch(() => 0);
  if (n) pubLite(pin);
  return n;
}
function thinFrames(fr) { const n = fr.w * fr.h / 2, b = b64d(fr.px), keep = fr.ts.map((_, i) => i).filter(i => i % 2 === 0), out = new Uint8Array(keep.length * n); keep.forEach((i, k) => out.set(b.subarray(i * n, i * n + n), k * n)); return { ...fr, px: b64e(out), ts: keep.map(i => fr.ts[i]) }; }
/* ---------- everyone's territories ---------- */
const GT = {}, GP = new Map(), FULL = new Map(); let MYPK = '';
const terrOf = id => TERRS[id] || GT[id];
function shrinkShot(src, w) { return new Promise(res => { if (!src) return res(''); const im = new Image(); im.onload = () => { const k = Math.min(1, w / im.width), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.6)); }; im.onerror = () => res(''); im.src = src; }); }
async function pubLite(pin) {
  const pr = PEOPLE[pin.who] || {};
  const lite = { id: pin.id, t: pin.t, terr: pin.terr || '', who: pin.who || '', wname: pr.name || '', wpfp: pin.pfp || pr.pfp || '', shot: await shrinkShot(pin.shot, 140), frames: pin.frames || null };
  const n = await send([['d', 'fmpinl:' + pin.id], ['t', 'faceme-pinlite'], ['terr', pin.terr || '']], JSON.stringify(lite)).catch(() => 0);
  if (n) { pin.lite = 2; db.put(pin).catch(() => {}); }
  return n;
}
async function pullGlobal() {
  try { MYPK = (await keys()).pk; } catch (e) {}
  const terrs = new Map(), lites = new Map();
  await Promise.all(RELAYS.map(u => relayTalk(u, ['REQ', 'all', { kinds: [30078], '#t': ['faceme-terr', 'faceme-pinlite'], limit: 400 }], m => {
    if (m[0] === 'EVENT' && m[2]) { const e = m[2], tt = (e.tags.find(t => t[0] === 't') || [])[1], d = (e.tags.find(t => t[0] === 'd') || [])[1] || '';
      const key = e.pubkey + '|' + d; const box = tt === 'faceme-terr' ? terrs : lites; const o = box.get(key); if (!o || o.created_at < e.created_at) box.set(key, e); }
    if (m[0] === 'EOSE' || m[0] === 'CLOSED') return true; }, 8000)));
  // territories: a verified record with an invite beats an unverified one; among verified, the first one made wins
  [...terrs.values()].sort((a, b) => a.created_at - b.created_at).forEach(e => { try { const t = JSON.parse(e.content); if (!t || !t.id) return; const o = GT[t.id]; if (!o || (!o.verified && t.verified)) GT[t.id] = { id: t.id, site: t.site, name: String(t.name || '').slice(0, 40), icon: typeof t.icon === 'string' && t.icon.length < 30000 ? t.icon : '', verified: !!t.verified, invite: t.invite || '' }; } catch (x) {} });
  lites.forEach(e => { try { const p = JSON.parse(e.content); if (!p || !p.id || e.pubkey === MYPK) return; GP.set(p.id, { id: p.id, t: p.t | 0, terr: String(p.terr || ''), who: String(p.who || ''), wname: String(p.wname || '').slice(0, 32), wpfp: typeof p.wpfp === 'string' && p.wpfp.length < 20000 ? p.wpfp : '', shot: typeof p.shot === 'string' ? p.shot : '', frames: p.frames || null, pk: e.pubkey, lite: true }); } catch (x) {} });
  renderMap();
  // pins saved before previews existed: read the full ones that have no preview yet
  const fulls = new Map();
  await Promise.all(RELAYS.map(u => relayTalk(u, ['REQ', 'full', { kinds: [30078], '#t': ['faceme-pin'], limit: 60 }], m => {
    if (m[0] === 'EVENT' && m[2]) { const e = m[2], d = ((e.tags.find(t => t[0] === 'd') || [])[1] || '').replace('fmpin:', ''); if (d && (!GP.has(d) || (!GP.get(d).who && !GP.get(d).wpfp)) && e.pubkey !== MYPK && !fulls.has(d)) fulls.set(d, e); }
    if (m[0] === 'EOSE' || m[0] === 'CLOSED') return true; }, 9000)));
  for (const [id, e] of fulls) { try { if (GP.has(id) && (GP.get(id).who || GP.get(id).wpfp)) continue; const full = await ungz(e.content); if (!full || !full.id) continue; full.pk = e.pubkey; FULL.set(full.id, full); GP.set(full.id, { id: full.id, t: full.t | 0, terr: String(full.terr || ''), who: String(full.who || ''), wname: String(full.wname || '').slice(0, 32), wpfp: full.pfp || '', shot: full.shot || '', frames: full.frames || null, pk: e.pubkey, lite: true }); } catch (x) {} }
  if (fulls.size) renderMap();
  // backfill previews for my own pins made before this existed
  PINS.filter(p => p.lite !== 2).forEach(p => pubLite(p));
}
async function fetchFull(p) {
  if (FULL.has(p.id)) return FULL.get(p.id); let ev = null;
  await Promise.all(RELAYS.map(u => relayTalk(u, ['REQ', 'one', { kinds: [30078], authors: [p.pk], '#d': ['fmpin:' + p.id], limit: 1 }], m => { if (m[0] === 'EVENT' && m[2] && m[2].pubkey === p.pk) { ev = m[2]; return true; } if (m[0] === 'EOSE' || m[0] === 'CLOSED') return true; }, 6000)));
  if (!ev) return null; try { const full = await ungz(ev.content); full.pk = p.pk; FULL.set(p.id, full); return full; } catch (e) { return null; }
}
async function pullMine() {
  const { pk } = await keys(); const got = new Map();
  await Promise.all(RELAYS.map(u => relayTalk(u, ['REQ', 'mine', { kinds: [30078], authors: [pk], '#t': ['faceme-pin', 'faceme-terr', 'faceme-person', 'faceme-progress'], limit: 500 }], m => {
    if (m[0] === 'EVENT' && m[2] && m[2].pubkey === pk) { const e = m[2], d = (e.tags.find(t => t[0] === 'd') || [])[1]; const o = got.get(d); if (!o || o.created_at < e.created_at) got.set(d, e); }
    if (m[0] === 'EOSE' || m[0] === 'CLOSED') return true; }, 8000)));
  let changed = false;
  for (const [d, e] of got) {
    try {
      if (d === 'faceme-progress') { const x = JSON.parse(e.content).xp | 0; if (x > XP) { XP = x; ls.set('faceme.xp', XP); changed = true; } }
      else if (d.startsWith('fmterr:')) { const t = JSON.parse(e.content); if (t && t.id && !TERRS[t.id]) { TERRS[t.id] = t; changed = true; } }
      else if (d.startsWith('fmperson:')) { const p = JSON.parse(e.content); if (p && p.id && !PEOPLE[p.id]) { PEOPLE[p.id] = p; changed = true; } }
      else if (d.startsWith('fmpin:') && !PINS.some(p => 'fmpin:' + p.id === d)) { const p = await ungz(e.content); if (p && p.id) { if (p.lite === true) delete p.lite; PINS.push(p); await db.put(p); changed = true; } }
    } catch (x) {}
  }
  if (changed) { PINS.sort((a, b) => a.t - b.t); saveReg(); renderMap(); }
}

/* ---------- links ---------- */
function parseLink(u) {
  u = String(u || '').trim();
  let m = u.match(/discord(?:app)?\.com\/channels\/(@me|\d{15,22})\/(\d{15,22})(?:\/(\d{15,22}))?/i);
  if (m) return m[1] === '@me' ? { site: 'discord', dm: true } : { site: 'discord', guild: m[1], channel: m[2], msg: m[3] };
  m = u.match(/(?:^|\/\/|\.)(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)/i);
  if (m) return { site: 'x', handle: m[1], id: m[2] };
  return null;
}
const inviteCode = s => { s = String(s || '').trim(); const m = s.match(/(?:discord(?:app)?\.(?:gg|com\/invite)\/)([A-Za-z0-9-]{2,32})/i); return m ? m[1] : (/^[A-Za-z0-9-]{2,32}$/.test(s) ? s : ''); };
async function checkInvite(code) {
  const r = await fetch('https://discord.com/api/v10/invites/' + encodeURIComponent(code));
  if (!r.ok) throw new Error(r.status === 404 ? 'That invite is invalid or expired' : 'Discord said ' + r.status);
  const j = await r.json(), gd = j.guild || {}; if (!gd.id) throw new Error('No server in that invite');
  let icon = '';
  if (gd.icon) { const url = 'https://cdn.discordapp.com/icons/' + gd.id + '/' + gd.icon + '.png?size=64'; icon = await imgData(url, 64).catch(() => url); }
  return { id: gd.id, name: gd.name || 'server', icon };
}
const imgData = (src, size) => new Promise((res, rej) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').drawImage(im, 0, 0, size, size); res(c.toDataURL('image/png')); } catch (e) { rej(e); } }; im.onerror = rej; im.src = src; });
const fileData = (file, size) => new Promise((res, rej) => { const u = URL.createObjectURL(file); const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = size; const k = Math.min(im.width, im.height); c.getContext('2d').drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, 0, 0, size, size); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', 0.8)); }; im.onerror = rej; im.src = u; });

/* ---------- styles ---------- */
const css = document.createElement('style');
css.textContent = `
.pinc{border:1px solid #c5d3df;border-radius:12px;overflow:hidden;background:#fff}
.pinc .ph,.tsec .ph{padding:10px 14px;background:linear-gradient(#8cc8f5,#3d9be0 50%,#2585d1 51%,#4aa6e8);color:#fff;font-weight:700;text-shadow:0 -1px 0 rgba(0,0,0,.25);display:flex;justify-content:space-between;align-items:center;gap:8px}
.pinc .pb{padding:12px;display:flex;flex-direction:column;gap:12px}
.pinc label,.pinc .lab{font-size:12px;color:#5a6b7b;font-weight:700;display:flex;flex-direction:column;gap:6px}
.pinc input,.pinc textarea{height:40px;border-radius:10px;border:1px solid #b9d3ea;padding:0 10px;font:15px "Trebuchet MS",sans-serif;color:#2b3a48;background:#fff;width:100%;box-sizing:border-box}
.pinc textarea{height:64px;padding:8px 10px;resize:vertical}
.fchips{display:flex;flex-wrap:wrap;gap:6px}
.fchip{min-height:36px;display:flex;align-items:center;gap:6px;padding:4px 12px 4px 4px;border-radius:18px;border:2px solid #d3e3f0;background:#fff;font:700 13px "Trebuchet MS",sans-serif;color:#2b3a48}
.fchip[aria-pressed="true"]{border-color:#f5a623;background:#fff6e6}
.fchip.add{padding:4px 12px;border-style:dashed;color:#2a6aa6}
.fmic{width:26px;height:26px;border-radius:13px;flex:none;background:#c9dcec center/cover;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:700}
.fmic.sq{border-radius:5px}
.rp .rh .fmic{width:20px;height:20px;font-size:10px}
.vtick{color:#2a7fc9}.unv{font-size:10px;color:#9a6a20;font-weight:400}
.opt{border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:8px}
.opt.v{background:#eef6ff;border:2px solid #5c9bd6}.opt.u{background:#fbf6ec;border:2px dashed #d9b97a}
.opt b{font-size:13px}.opt.v b{color:#2a6aa6}.opt.u b{color:#8a5a10}
.opt .row2{display:flex;gap:8px;align-items:flex-end}.opt .row2>*{flex:1}
.sbtn{flex:none!important;height:40px;padding:0 14px;border-radius:20px;border:1px solid #1a6aad;background:linear-gradient(#8cc8f5,#3d9be0 50%,#2585d1 51%,#4aa6e8);color:#fff;font:700 13px "Trebuchet MS",sans-serif}
.sbtn.y{border-color:#b07a20;background:linear-gradient(#ffe0a3,#f5b54a 50%,#e8a030 51%,#f2bb5c)}
.perr{font-size:12px;color:#b02020}.pok{font-size:12px;color:#3a7d2c}
.shotw{position:relative;border-radius:8px;overflow:hidden;background:#313338}
.shotw canvas{display:block;width:100%;touch-action:manipulation}
.rew{display:flex;flex-direction:column;gap:6px}
.rew .it{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;border:1px solid #d3e3f0;background:#fff;animation:fmpop .25s ease-out}
.rew .it.big{background:#eef6ff;border-color:#5c9bd6}
.rew .it span{flex:1;font-size:13px}.rew .it b{color:#e6900c;font-size:16px}
@keyframes fmpop{from{transform:scale(.6);opacity:0}to{transform:scale(1);opacity:1}}
.lvrow{display:flex;align-items:center;gap:10px}
.lvb{flex:none;width:48px;height:48px;border-radius:50%;background:linear-gradient(#ffd27a,#f5a623 55%,#e6900c 56%,#f7b541);border:1px solid #b86e00;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font-weight:700;line-height:1;text-shadow:0 -1px 0 rgba(0,0,0,.25)}
.lvb small{font-size:9px}.lvb span{font-size:21px}
.lvbar{height:12px;border-radius:6px;background:#e4edf5;overflow:hidden;box-shadow:inset 0 1px 2px rgba(0,0,0,.12)}
.lvbar i{display:block;height:100%;background:linear-gradient(#ffd27a,#f5a623);transition:width .35s}
.lvtx{font-size:12px;color:#4a5b6b;margin-top:4px}
.lvup{padding:12px;border-radius:12px;background:#1b2230;color:#fff;display:flex;flex-direction:column;gap:4px;animation:fmpop .3s ease-out}
.lvup b{color:#f5a623;font-size:20px}
.tsec{padding:0!important;overflow:hidden;gap:0!important}
.tsec .tb{padding:12px 14px;display:flex;flex-direction:column;gap:12px}
#tMap{display:block;width:100%;border-radius:10px;touch-action:manipulation}
.tleg{font-size:11px;color:#5a6b7b}
.rp{border-radius:12px;background:#1b2230;padding:10px;display:flex;flex-direction:column;gap:8px;color:#c7d4e6}
.rp .rh{display:flex;align-items:center;gap:6px;font-size:12px}
.rp .stage{position:relative;min-height:230px}
.rp .post{width:74%;border-radius:8px;display:block;background:#313338}
.rp .post.none{height:90px;display:flex;align-items:center;justify-content:center;font-size:12px;color:#8fa6c4}
.rp .head{position:absolute;width:76px;height:76px;border-radius:6px;border:3px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,.5);image-rendering:pixelated;transition:left .6s cubic-bezier(.3,1.4,.6,1),top .6s cubic-bezier(.3,1.4,.6,1);background:#222}
.rp .bub{position:absolute;padding:8px 10px;border-radius:8px;background:#fff;color:#1b2230;font:16px/1.25 "Trebuchet MS",sans-serif;min-height:24px}
.rp .bub:before{content:"";position:absolute;left:-8px;top:14px;border:8px solid transparent;border-right-color:#fff;border-left:0}
.rp .ctl{display:flex;gap:8px;align-items:center}
.rp .ctl button{flex:none;height:36px;padding:0 16px;border-radius:18px;border:1px solid #3f8a1e;background:linear-gradient(#b6ec8a,#6cc93a 50%,#55b829 51%,#78d145);color:#fff;font:700 13px "Trebuchet MS",sans-serif}
.rp .ctl small{font-size:11px;color:#8fa6c4}
.zm{position:absolute;border:2px solid;border-radius:12px;overflow:hidden;transition:left .35s ease,top .35s ease,width .35s ease,height .35s ease;box-shadow:0 4px 14px rgba(0,30,60,.25);cursor:pointer;-webkit-tap-highlight-color:transparent}
.zm .zin{position:absolute;inset:0;padding:10px;display:flex;flex-direction:column;gap:8px;opacity:0;transition:opacity .2s .2s}
.zm.open .zin{opacity:1}
.zh{display:flex;align-items:center;gap:6px;font-size:13px;color:#2b3a48;min-width:0}.zh .zmeta{color:#5a6b7b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}.zh b{white-space:nowrap}.zjoin{flex:none;height:30px;padding:0 12px;border-radius:15px;background:#5865f2;color:#fff!important;font-weight:700;font-size:13px;display:flex;align-items:center;text-decoration:none}
.zh .fmic{width:20px;height:20px;font-size:10px}
.zx{flex:none;width:36px;height:36px;border-radius:18px;border:1px solid #b9cbdc;background:#fff;color:#2b3a48;font-size:16px;font-weight:700}
.zshot{flex:1;min-height:0;display:flex;filter:drop-shadow(0 2px 6px rgba(0,0,0,.25));align-items:center;justify-content:center}
.zshot img{width:100%;height:100%;object-fit:contain;display:block}
.zno{padding:14px;border-radius:8px;background:#313338;color:#dbdee1;font-size:14px}
.zdlg{flex:none;display:flex;gap:10px;align-items:stretch;padding:8px;border-radius:10px;background:#141a26;border:3px solid #e9eef5;min-height:84px;box-sizing:border-box}
.zdlg canvas{flex:none;width:64px;height:64px;border-radius:6px;image-rendering:pixelated;background:#222;align-self:center}
.ztx{flex:1;position:relative;color:#fff;font:600 17px/1.3 "Trebuchet MS",sans-serif;padding-right:16px;min-width:0;word-wrap:break-word}
.zc{position:absolute;right:0;bottom:0;color:#f5a623;font-size:14px}.zc.blink{animation:zb .8s steps(1) infinite}@keyframes zb{50%{opacity:0}}
.zf{flex:none;display:flex;justify-content:space-between;font-size:11px;color:#5a6b7b}.zf a{color:#2a6aa6}
.zp .ztl{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:10px;padding:4px 2px 4px 18px;position:relative}
.zp .ztl:before{content:"";position:absolute;left:7px;top:0;bottom:0;width:2px;background:rgba(43,58,72,.25)}
.zti{position:relative;display:block;width:100%;padding:0;border:0;background:none;text-align:left;cursor:pointer}
.zti:before{content:"";position:absolute;left:-15px;top:6px;width:8px;height:8px;border-radius:50%;background:#2b3a48}
.ztd{display:block;font-size:11px;color:#5a6b7b;margin-bottom:3px}
.ztsh{display:block;border-radius:8px;overflow:hidden;background:#313338;box-shadow:0 2px 6px rgba(0,0,0,.2)}.ztsh img{display:block;width:100%}.ztsh i{display:block;padding:14px;color:#8fa6c4;font-size:12px}
.ztf{position:absolute;right:-4px;bottom:-6px;width:40px;height:40px;border-radius:5px;border:2px solid #fff;image-rendering:pixelated;background:#222}
.zpf{flex:none;width:28px;height:28px;border-radius:14px;background:#c9dcec center/cover;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:13px}
.zpeople{flex:1;min-height:0;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:14px 10px;align-content:start;padding:8px 2px}
.zpn{display:flex;flex-direction:column;align-items:center;gap:4px;padding:0;border:0;background:none;cursor:pointer;font:inherit;color:#2b3a48}
.zpn b{font-size:12px;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.zpfw{position:relative}.zpf.big{width:54px;height:54px;border-radius:27px;font-size:20px;border:3px solid #fff;box-shadow:0 3px 8px rgba(0,30,60,.2)}
.zcnt{position:absolute;right:-4px;top:-4px;min-width:20px;height:20px;border-radius:10px;background:#e8590c;color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;padding:0 4px;box-sizing:border-box}
.zcyc{position:relative;display:block;width:100%;aspect-ratio:16/10;border-radius:7px;overflow:hidden;background:#313338;box-shadow:0 3px 8px rgba(0,0,0,.2)}.zcyc img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:left top;transition:opacity .6s}
.zsay{position:absolute;left:8px;right:8px;bottom:8px;z-index:5}
.zsay .zdlg{position:relative;box-shadow:0 4px 14px rgba(0,0,0,.3)}
.zsay .zx{position:absolute;right:-6px;top:-14px;width:30px;height:30px;font-size:13px}
#tMap{cursor:grab;border-radius:10px}
.zsayhint{position:absolute;right:46px;top:-24px;font-size:11px;color:#5a6b7b;background:rgba(255,255,255,.85);padding:2px 8px;border-radius:9px}
.zwho{position:absolute;left:0;top:-34px;height:28px;padding:0 12px;border-radius:14px;border:1px solid #b9cbdc;background:#fff;color:#2a6aa6;font:700 12px "Trebuchet MS",sans-serif}
.zedbox{position:absolute;left:8px;right:8px;top:8px;max-height:calc(100% - 16px);overflow-y:auto;z-index:6;box-shadow:0 6px 20px rgba(0,30,60,.3)}
.zedbox .zx{width:30px;height:30px;font-size:13px;color:#2b3a48}
.prow{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid #e1ecf5}
.prow .pf{flex:none;width:36px;height:36px;border-radius:6px;background:#c9dcec center/cover;border:2px solid #d3e3f0;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700}
.prow .pn{flex:1;display:flex;flex-direction:column;gap:2px;font-size:14px;font-weight:700}.prow .pn small{font-size:11px;font-weight:400;color:#5a6b7b}
.prow .tc{display:flex;gap:3px}.prow .tc i{width:16px;height:16px;border-radius:8px;background:#c9dcec center/cover;display:block}
.ulist{display:flex;flex-direction:column;gap:4px;font-size:12px}
.ulist div{display:flex;gap:8px;align-items:center}.ulist .n{flex:none;width:26px;height:26px;border-radius:13px;display:flex;align-items:center;justify-content:center;font-weight:700;background:#e4edf5;color:#7b8a98}
.ulist .got .n{background:linear-gradient(#ffd27a,#f5a623);color:#fff}.ulist .lk{color:#7b8a98}
`;
document.head.appendChild(css);

/* ---------- icons ---------- */
const hueOf = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
function iconHTML(o, cls) { if (o && (o.icon || o.pfp)) return `<span class="fmic ${cls || ''}" style="background-image:url('${escH(o.icon || o.pfp)}')"></span>`; const nm = o ? o.name : '?', x = o && o.site === 'x'; return `<span class="fmic ${cls || ''}" style="background:hsl(${hueOf(nm)},45%,52%)">${x ? '𝕏' : escH((nm || '?').replace(/^@/, '')[0].toUpperCase())}</span>`; }
const badge = o => o.verified ? ' <span class="vtick">✓</span>' : ' <span class="unv">unverified</span>';

/* ---------- pin card ---------- */
let PC = null;  // current pin-card state
FMP.newResult = () => { if (!cap) return; const old = $id('pinCard'); if (old) old.remove(); PC = null; FMP.endCapture(); };
FMP.ready = words => {
  if (!cap || !$id('result') || $id('result').hidden) return;
  if ($id('pinCard')) return;
  const c = cap; cap = null;
  PC = { cap: c, words: words || [], link: parseLink(c.link), terr: null, who: null, pfp: null, newTerr: null, newWho: null, textSrc: '', ocr: c.full ? 'busy' : '' };
  if (c.big) { try { const g = guessPfp(c.big); if (g) { cropPfp(g.x, g.y, g.s); PC.pfpGuess = true; } } catch (e) { console.warn(e); } }
  buildCard();
  if (c.full) readShot(c.full);
};
function buildCard() {
  const res = $id('result'), row = $id('resRow');
  const el = document.createElement('div'); el.className = 'pinc'; el.id = 'pinCard';
  el.innerHTML = `<div class="ph"><span>PIN IT TO YOUR MAP</span><span style="font-size:12px">level ${levelOf(XP)}</span></div><div class="pb" id="pcBody"></div>`;
  res.insertBefore(el, row.nextSibling);
  const lk = PC.link;
  if (lk && lk.site === 'x') {
    const tid = 'x:' + lk.handle.toLowerCase();
    if (!TERRS[tid]) PC.newTerr = { id: tid, site: 'x', name: '@' + lk.handle, verified: true, auto: true };
    PC.terr = tid;
    if (!PEOPLE[tid]) PC.newWho = { id: tid, site: 'x', name: '@' + lk.handle, verified: true, auto: true };
    PC.who = tid;
  } else if (lk && lk.site === 'discord' && lk.guild) {
    const tid = 'd:' + lk.guild; if (TERRS[tid]) PC.terr = tid; else if (GT[tid]) { PC.newTerr = { ...GT[tid], auto: true }; PC.terr = tid; } else PC.setup = 'terr';
  } else if (lk && lk.dm) {
    PC.terr = 'dm'; if (!TERRS.dm) PC.newTerr = { id: 'dm', site: 'discord', name: 'Discord DMs', verified: true, auto: true };
  } else { const recent = Object.values(TERRS).sort((a, b) => (b.used || 0) - (a.used || 0))[0]; if (recent) PC.terr = recent.id; }
  renderCard();
}
function terrList() { const l = Object.values(TERRS).sort((a, b) => (b.used || 0) - (a.used || 0)); if (PC.newTerr && !TERRS[PC.newTerr.id]) l.unshift(PC.newTerr); return l; }
function whoList() { const l = Object.values(PEOPLE).sort((a, b) => (b.used || 0) - (a.used || 0)); if (PC.newWho && !PEOPLE[PC.newWho.id]) l.unshift(PC.newWho); return l; }
function renderCard() {
  const b = $id('pcBody'); if (!b || !PC) return;
  if (PC.done) return;
  const lk = PC.link, gid = lk && lk.site === 'discord' && lk.guild;
  const tchips = terrList().map(t => `<button class="fchip" data-t="${escH(t.id)}" aria-pressed="${PC.terr === t.id && PC.setup !== 'terr'}">${iconHTML(t, t.site === 'x' ? 'sq' : '')}${escH(t.name)}${badge(t)}</button>`).join('');
  const wchips = whoList().map(p => `<button class="fchip" data-w="${escH(p.id)}" aria-pressed="${PC.who === p.id && PC.setup !== 'who'}">${iconHTML(p, 'sq')}${escH(p.name)}${badge(p)}</button>`).join('');
  let h = `<div class="lab">Territory${lk ? ' · from your link' : ''}<div class="fchips">${tchips}<button class="fchip add" data-t="+">+ new</button></div></div>`;
  if (PC.setup === 'terr') h += `<div class="opt v"><b>${gid ? 'New server · verify it' : 'New territory · verify it'}</b><span style="font-size:12px;color:#5a6b7b">Paste an invite link to this server. Face Me checks it${gid ? ' matches your message link' : ''} and gets its real name and icon.</span>
    <div class="row2"><label>Invite link<input id="pInv" inputmode="url" autocomplete="off" placeholder="discord.gg/…"></label><button class="sbtn" id="pInvGo">Check</button></div><div id="pInvMsg"></div></div>
    <div class="opt u"><b>Or leave it unverified</b><div class="row2"><label>Name<input id="pTName" autocomplete="off" placeholder="what you call it"></label><label style="flex:none">Pic<input id="pTPic" type="file" accept="image/*" style="width:110px;padding:8px 4px;height:40px"></label></div><button class="sbtn y" id="pTSave" style="align-self:flex-start">Use unverified</button></div>`;
  h += `<div class="lab">Who to · optional<div class="fchips">${wchips}<button class="fchip add" data-w="+">+ new</button></div></div>`;
  if (PC.setup === 'who') h += `<div class="opt v"><b>Verify · paste their User ID</b><span style="font-size:12px;color:#5a6b7b">In Discord: long-press them → Copy User ID (turn on Developer Mode in Settings › Advanced). It's the same in every server, so they're recognised everywhere.</span>
    <label>Their name<input id="pWName" autocomplete="off" placeholder="what to call them"></label><div class="row2"><label>User ID<input id="pWId" inputmode="numeric" autocomplete="off" placeholder="17–20 digits"></label><button class="sbtn" id="pWGo">Verify</button></div><div id="pWMsg"></div>
    <button class="sbtn y" id="pWSave" style="align-self:flex-start">Or just the name (unverified)</button></div>`;
  if (PC.cap.big) h += `<div class="lab">Their profile pic · +5 XP<div class="shotw"><canvas id="pShot"></canvas></div>${PC.pfp ? (PC.pfpGuess ? '<span class="pok">found it ✓ · wrong? tap the right spot</span>' : '<span class="pok">pfp set ✓ · tap again to redo</span>') : '<span style="font-size:12px">tap their pic in the screenshot</span>'}</div>`;
  const ocrNote = ocrNoteText();
  h += `<label>Post text · +10 XP pasted<textarea id="pText" placeholder="Copy Text on the message, paste here">${escH(PC.text || '')}</textarea><span id="pOcr" style="font-size:12px;font-weight:400">${ocrNote}</span></label>`;
  h += `<button class="gbtn green" id="pGo" style="height:52px">Pin it to the map</button>`;
  b.innerHTML = h;
  b.querySelectorAll('[data-t]').forEach(x => x.onclick = () => { const v = x.dataset.t; if (v === '+') PC.setup = 'terr'; else { PC.terr = v; if (PC.setup === 'terr') PC.setup = null; } keepText(); renderCard(); });
  b.querySelectorAll('[data-w]').forEach(x => x.onclick = () => { const v = x.dataset.w; if (v === '+') PC.setup = 'who'; else { PC.who = PC.who === v ? null : v; if (PC.setup === 'who') PC.setup = null; } keepText(); renderCard(); });
  const pt = $id('pText'); if (pt) pt.oninput = () => { PC.text = pt.value; PC.textSrc = 'user'; };
  const wn = $id('pWName'); if (wn && !wn.value && PC.ocrName) wn.value = PC.ocrName;
  if (PC.setup === 'terr') {
    $id('pInvGo').onclick = async () => {
      const code = inviteCode($id('pInv').value), msg = $id('pInvMsg'); if (!code) { msg.innerHTML = '<span class="perr">Paste an invite like discord.gg/abc123</span>'; return; }
      msg.innerHTML = '<span style="font-size:12px;color:#5a6b7b">checking…</span>';
      try {
        const g = await checkInvite(code);
        if (gid && g.id !== gid) { msg.innerHTML = `<span class="perr">That invite is for “${escH(g.name)}”, not the server your message link is from.</span>`; return; }
        PC.newTerr = { id: 'd:' + g.id, site: 'discord', name: g.name, icon: g.icon, verified: true, invite: code }; PC.terr = PC.newTerr.id; PC.setup = null; snd('big'); keepText(); renderCard();
      } catch (e) { msg.innerHTML = `<span class="perr">${escH(e.message && /fetch|network|Failed/i.test(e.message) ? 'Discord blocked the check from this page. Use unverified for now.' : e.message)}</span>`; }
    };
    $id('pTSave').onclick = async () => {
      const nm = $id('pTName').value.trim(); if (!nm) { $id('pTName').focus(); return; }
      let icon = ''; const f = $id('pTPic').files[0]; if (f) icon = await fileData(f, 64).catch(() => '');
      PC.newTerr = { id: gid ? 'd:' + gid : 'n:' + rid(), site: 'discord', name: nm, icon, verified: false }; PC.terr = PC.newTerr.id; PC.setup = null; keepText(); renderCard();
    };
  }
  if (PC.setup === 'who') {
    $id('pWId').oninput = () => { const v = $id('pWId').value.replace(/\D/g, ''); $id('pWMsg').innerHTML = /^\d{17,20}$/.test(v) ? idNote(v) : ''; };
    $id('pWGo').onclick = () => {
      const nm = $id('pWName').value.trim(), uid = $id('pWId').value.replace(/\D/g, ''), msg = $id('pWMsg');
      if (!/^\d{17,20}$/.test(uid) || !idDate(uid)) { msg.innerHTML = '<span class="perr">That isn’t a real Discord User ID</span>'; return; }
      if (PEOPLE['d:' + uid]) { PC.who = 'd:' + uid; PC.setup = null; keepText(); renderCard(); return; }
      if (!nm) { $id('pWName').focus(); return; }
      PC.newWho = { id: 'd:' + uid, site: 'discord', name: nm, verified: true }; PC.who = PC.newWho.id; PC.setup = null; snd('big'); keepText(); renderCard();
    };
    $id('pWSave').onclick = () => { const nm = $id('pWName').value.trim(); if (!nm) { $id('pWName').focus(); return; } PC.newWho = { id: 'n:' + rid(), site: 'discord', name: nm, verified: false }; PC.who = PC.newWho.id; PC.setup = null; keepText(); renderCard(); };
  }
  const sc = $id('pShot');
  if (sc) {
    const big = PC.cap.big; sc.width = big.width; sc.height = big.height; const x = sc.getContext('2d'); x.drawImage(big, 0, 0);
    if (PC.pfpBox) { x.strokeStyle = '#f5a623'; x.lineWidth = 3; x.beginPath(); x.arc(PC.pfpBox.x + PC.pfpBox.s / 2, PC.pfpBox.y + PC.pfpBox.s / 2, PC.pfpBox.s / 2, 0, 7); x.stroke(); }
    sc.onclick = e => {
      const r = sc.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * sc.width, py = (e.clientY - r.top) / r.height * sc.height;
      const s = Math.max(20, Math.round(sc.width * 0.1)), bx = Math.max(0, Math.min(sc.width - s, px - s / 2)), by = Math.max(0, Math.min(sc.height - s, py - s / 2));
      cropPfp(bx, by, s); PC.pfpGuess = false; snd('tick'); keepText(); renderCard();
    };
  }
  $id('pGo').onclick = doPin;
}
function ocrNoteText() { return PC.ocr === 'busy' ? 'reading the screenshot…' : PC.textSrc === 'ocr' ? 'read off the screenshot (+3) · fix it, or paste the exact text for +10' : PC.ocr === 'fail' ? 'couldn’t read it, paste the text instead' : ''; }
function keepText() { const pt = $id('pText'); if (pt) PC.text = pt.value; }
function cropPfp(bx, by, s) {
  const big = PC.cap.big, c = document.createElement('canvas'); c.width = c.height = 48; const cx = c.getContext('2d'); cx.beginPath(); cx.arc(24, 24, 24, 0, 7); cx.clip(); cx.drawImage(big, bx, by, s, s, 0, 0, 48, 48);
  PC.pfp = c.toDataURL('image/png'); PC.pfpBox = { x: bx, y: by, s };
}
// Discord puts the avatar as a round blob at the top left of a message: find the first roughly-round, avatar-sized blob there
function guessPfp(big) {
  const w = 260, k = w / big.width, h = Math.max(8, Math.round(big.height * k)), t = document.createElement('canvas'); t.width = w; t.height = h;
  const x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(big, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data;
  const cnt = new Map(); const edge = (px, py) => { const i = (py * w + px) * 4, key = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | (d[i + 2] >> 4); cnt.set(key, (cnt.get(key) || 0) + 1); };
  for (let px = 0; px < w; px++) { edge(px, 0); edge(px, h - 1); } for (let py = 0; py < h; py++) { edge(0, py); edge(w - 1, py); }
  const bk = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0][0], bg = [(bk >> 8) * 16 + 8, ((bk >> 4) & 15) * 16 + 8, (bk & 15) * 16 + 8];
  const RW = Math.round(w * 0.42), RH = Math.round(h * 0.85), m = new Uint8Array(RW * RH);
  for (let py = 0; py < RH; py++) for (let px = 0; px < RW; px++) { const i = (py * w + px) * 4; if (Math.hypot(d[i] - bg[0], d[i + 1] - bg[1], d[i + 2] - bg[2]) > 42) m[py * RW + px] = 1; }
  const seen = new Uint8Array(RW * RH), cands = [];
  for (let st = 0; st < m.length; st++) {
    if (!m[st] || seen[st]) continue;
    let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; const q = [st]; seen[st] = 1;
    while (q.length) { const p = q.pop(), px = p % RW, py = p / RW | 0; n++; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
      for (const nb of [p - 1, p + 1, p - RW, p + RW]) { if (nb < 0 || nb >= m.length || seen[nb] || !m[nb]) continue; if ((nb === p - 1 && px === 0) || (nb === p + 1 && px === RW - 1)) continue; seen[nb] = 1; q.push(nb); } }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, ar = bw / bh, fill = n / (bw * bh);
    if (bw >= w * 0.05 && bw <= w * 0.32 && bh >= w * 0.05 && ar > 0.7 && ar < 1.4 && fill > 0.5 && fill < 0.97) cands.push({ x0, y0, bw, bh, score: y0 + x0 * 0.5 });
  }
  if (!cands.length) return null;
  cands.sort((a, b) => a.score - b.score); const c = cands[0], sz = Math.max(c.bw, c.bh) + 2;
  return { x: Math.max(0, (c.x0 - 1) / k), y: Math.max(0, (c.y0 - 1) / k), s: sz / k };
}
// read the screenshot's text (OCR), loaded only when needed; fills the text box as a guess you can fix
let tessP = null;
function tess() {
  if (tessP) return tessP;
  const base = new URL('vendor/tesseract/', location.href).href;
  tessP = new Promise((res, rej) => { if (window.Tesseract) return res(); const sc = document.createElement('script'); sc.src = base + 'tesseract.min.js'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); })
    .then(() => Tesseract.createWorker('eng', 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base + 'lang', gzip: true }))
    .catch(e => { tessP = null; throw e; });
  return tessP;
}
const TIME_RE = /(\b\d{1,2}[:.]\d{2}\s*(?:[ap]\.?m\.?)?\b|\btoday at\b|\byesterday\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b)/i;
async function readShot(src) {
  const me = PC;
  try {
    const k = Math.max(1, Math.min(2.5, 1100 / src.width)), c = document.createElement('canvas'); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, c.width, c.height);
    const im = x.getImageData(0, 0, c.width, c.height), d = im.data; let sum = 0;
    for (let i = 0; i < d.length; i += 4) { const v = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; d[i] = d[i + 1] = d[i + 2] = v; sum += v; }
    if (sum / (d.length / 4) < 128) for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = 255 - d[i];
    x.putImageData(im, 0, 0);
    if (PC.pfpBox && PC.cap.big) { const kk = c.width / PC.cap.big.width, edge = (PC.pfpBox.x + PC.pfpBox.s) * kk + 4; if (edge < c.width * 0.45) { x.fillStyle = 'rgb(' + d[0] + ',' + d[0] + ',' + d[0] + ')'; x.fillRect(0, 0, edge, c.height); } }
    const wk = await tess(), r = await wk.recognize(c);
    if (PC !== me) return;
    const lines = (r.data.text || '').split('\n').map(l => l.trim()).filter(l => l.length > 1);
    let name = '', body = [];
    const clean = l => l.replace(/^(?:\S{1,4}\s+)?(?=\S)/, m => /[A-Za-z]{2}/.test(m) ? m : '').trim();
    lines.forEach(l => { l = /^[^A-Za-z0-9]*\S{0,3}[^A-Za-z0-9\s]\S*\s/.test(l) ? clean(l) : l; const m = l.match(TIME_RE); if (m) { if (!name) name = l.slice(0, m.index).replace(/[^\w .'-]+$/g, '').trim(); } else body.push(l); });
    PC.ocrName = name.slice(0, 32);
    const txt = body.join(' ').replace(/\s+/g, ' ').trim().slice(0, 600);
    PC.ocr = txt ? 'done' : 'fail';
    if (txt && PC.textSrc !== 'user' && !(PC.text || '').trim()) { PC.text = txt; PC.ocrText = txt; PC.textSrc = 'ocr'; }
  } catch (e) { console.warn('ocr', e); if (PC === me) PC.ocr = 'fail'; }
  if (PC === me && !PC.done) { const pt = $id('pText'); if (pt && PC.textSrc === 'ocr') pt.value = PC.text; const no = $id('pOcr'); if (no) no.textContent = ocrNoteText(); const wn = $id('pWName'); if (wn && !wn.value && PC.ocrName) wn.value = PC.ocrName; }
}

async function doPin() {
  keepText(); if (!PC.terr && !PC.newTerr) { PC.setup = 'terr'; renderCard(); HX.toast('Pick a territory first'); return; }
  const c = PC.cap, rew = [], tNew = PC.newTerr && PC.newTerr.id === PC.terr && !TERRS[PC.terr] ? PC.newTerr : null, wNew = PC.newWho && PC.newWho.id === PC.who && !PEOPLE[PC.who] ? PC.newWho : null;
  rew.push(['Faceme pinned', 10]);
  if (PC.text && PC.text.trim().length > 1) rew.push(PC.textSrc === 'ocr' && PC.text.trim() === PC.ocrText ? ['Post text (read off the screenshot)', 3] : ['Post text', 10]);
  if (PC.pfp) rew.push(['Their pfp', 5]);
  if (tNew) rew.push(tNew.verified && !tNew.auto ? ['Territory claimed · ' + tNew.name + ' ✓', 50, 1] : tNew.verified ? ['New territory · ' + tNew.name, 15] : ['New territory (unverified)', 5]);
  if (wNew) rew.push(wNew.verified && !wNew.auto ? [wNew.name + ' · verified with User ID ✓', 30, 1] : wNew.verified ? ['New person · ' + wNew.name, 10] : [wNew.name + ' (unverified)', 5]);
  else if (PC.who) { const seen = PINS.filter(p => p.who === PC.who); if (seen.length && !seen.some(p => p.terr === PC.terr)) rew.push([(PEOPLE[PC.who] || {}).name + ' again, new territory', 20, 1]); else if (seen.length) rew.push(['Faced ' + (PEOPLE[PC.who] || {}).name + ' again', 5]); }
  // commit registry
  const now = Math.floor(Date.now() / 1000);
  if (tNew) { TERRS[tNew.id] = { ...tNew, t: now }; delete TERRS[tNew.id].auto; pubTerr(TERRS[tNew.id]); }
  if (TERRS[PC.terr]) TERRS[PC.terr].used = now;
  if (wNew) { PEOPLE[wNew.id] = { ...wNew, t: now }; delete PEOPLE[wNew.id].auto; }
  if (PC.who && PEOPLE[PC.who]) { PEOPLE[PC.who].used = now; if (PC.pfp) PEOPLE[PC.who].pfp = PC.pfp; pubPerson(PEOPLE[PC.who]); }
  saveReg();
  // build the pin
  const vp = packVoice(c, PC.words);
  const pin = { v: 2, id: rid(), t: now, terr: PC.terr, who: PC.who || '', wname: (PEOPLE[PC.who] || {}).name || '', link: c.link || '', text: (PC.text || '').trim().slice(0, 600), shot: c.shot || '', pfp: PC.pfp || '',
    dur: vp.dur, words: vp.words, frames: packFrames(c.frames, c.ts, c.lvs) };
  if (vp.voice) { pin.voice = vp.voice; pin.vmime = 'adpcm'; }
  PINS.push(pin); db.put(pin).catch(() => {});
  PC.done = true;
  showRewards(rew);
  renderMap();
  pubPin(pin).then(n => { const s = $id('pcSaved'); if (s) s.innerHTML = n ? `<span class="pok">saved to ${n} relay${n > 1 ? 's' : ''} ✓</span>` : '<span class="perr">couldn\'t reach the relays, kept on this phone</span>'; });
}
function showRewards(rew) {
  const b = $id('pcBody'), lv0 = levelOf(XP);
  b.innerHTML = `<div class="rew" id="pcRew"></div><div class="lvrow"><span class="lvb"><small>LEVEL</small><span id="pcLv">${lv0}</span></span><div style="flex:1"><div class="lvbar"><i id="pcBar"></i></div><div class="lvtx" id="pcXp"></div></div></div><div id="pcUp"></div><div id="pcSaved" style="font-size:12px;color:#5a6b7b">saving…</div>`;
  const upd = () => { const l = levelOf(XP), a = lvlAt(l), z = lvlAt(l + 1); $id('pcLv').textContent = l; $id('pcBar').style.width = Math.round((XP - a) / (z - a) * 100) + '%'; $id('pcXp').textContent = (XP - a) + ' / ' + (z - a) + ' XP'; };
  upd();
  rew.forEach(([lbl, xp, big], i) => setTimeout(() => {
    const d = document.createElement('div'); d.className = 'it' + (big ? ' big' : ''); d.innerHTML = `<span>${escH(lbl)}</span><b>+${xp}</b>`; $id('pcRew').appendChild(d);
    const before = levelOf(XP); XP += xp; ls.set('faceme.xp', XP); snd(big ? 'big' : 'coin'); upd();
    const after = levelOf(XP);
    if (after > before) setTimeout(() => {
      snd('level'); const ks = []; for (let l = before + 1; l <= after; l++) ks.push(...unlocksAt(l));
      $id('pcUp').innerHTML = `<div class="lvup"><b>LEVEL ${after}!</b><span>${ks.length ? 'Unlocked: ' + ks.map(NICE).join(', ') : 'Keep going'}</span><small style="color:#8fa6c4">${ks.length ? 'it joins your random pool' : ''}</small></div>`;
      renderMap();
    }, 380);
    if (i === rew.length - 1) { pubProgress(); renderMap(); }
  }, 300 + i * 600));
}

/* ---------- territories section ---------- */
let sec = null, layout = null, sel = null;
function mountSection() {
  const main = document.querySelector('main.panel'); if (!main) return;
  sec = document.createElement('section'); sec.className = 'panel tsec'; sec.id = 'terrSec'; sec.setAttribute('aria-label', 'Your territories');
  sec.innerHTML = `<div class="ph"><span>TERRITORIES</span><span style="font-size:12px" id="tCount"></span></div><div class="tb">
    <div class="lvrow"><span class="lvb"><small>LEVEL</small><span id="tLv">1</span></span><div style="flex:1"><div class="lvbar"><i id="tBar"></i></div><div class="lvtx" id="tXp"></div></div></div>
    <div id="tEmpty" class="tleg" hidden>Nobody's pinned a faceme yet. Add the post you're replying to (screenshot + link) before you record, then pin it after. Each server or X account becomes a territory here, for everyone to see.</div>
    <div id="tWrap" style="position:relative"><canvas id="tMap" aria-label="Map of the places you've faced, tap a pin to replay it"></canvas></div>
    <div class="tleg" id="tLeg">pinch or scroll to zoom, drag to move · tap a server, a person, a head or a post to fly to it · tap empty space to step back out · <b style="color:#2a7fc9">blue</b> = you</div>
    <div id="tPeople"></div>
    <details class="pinc" style="border:0"><summary style="font-size:13px;font-weight:700;color:#2a6aa6;cursor:pointer">Your key · use the same account on every device</summary><div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">
      <span style="font-size:12px;color:#4a5b6b">Make up any key phrase, like a password with no username. Type it on another phone or computer and it's the same you there: pins, XP, unlocks, people. Whoever knows it is you, and a forgotten one can't be recovered.</span>
      <div id="kStat" style="font-size:12px;color:#2b3a48"></div>
      <label>Key phrase<span style="display:flex;gap:8px"><input id="kIn" type="password" autocomplete="off" style="flex:1"><button class="sbtn y" id="kShow" type="button">show</button></span></label>
      <div style="display:flex;gap:8px"><button class="gbtn green" id="kNew" style="flex:1;height:44px;font-size:14px">Make a new key</button><button class="gbtn blue" id="kLog" style="flex:1;height:44px;font-size:14px">Use my key</button></div>
      <div id="kMsg" style="font-size:12px;color:#4a5b6b"></div></div></details>
    <details><summary style="font-size:13px;font-weight:700;color:#2a6aa6;cursor:pointer">Unlocks</summary><div class="ulist" id="tUl" style="margin-top:8px"></div></details>
  </div>`;
  main.after(sec);
  bindGestures();
  addEventListener('resize', () => { clearTimeout(mountSection.rt); mountSection.rt = setTimeout(renderMap, 150); });
}
const inPolyG = (pts, px, py) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c; } return c; };
const imgCache = new Map();
const getImg = src => { if (!src) return null; let im = imgCache.get(src); if (!im) { im = new Image(); im.onload = () => renderMap(); im.src = src; imgCache.set(src, im); } return im.complete && im.naturalWidth ? im : null; };
function squarify(items, x, y, w, h) {   // items: [{v}], returns rects
  const out = [], total = items.reduce((a, b) => a + b.v, 0) || 1; let rest = items.slice(), rx = x, ry = y, rw = w, rh = h;
  while (rest.length) {
    const side = Math.min(rw, rh), area = rw * rh, sum = rest.reduce((a, b) => a + b.v, 0); let row = [], best = Infinity;
    for (const it of rest) { const r2 = row.concat(it), s = r2.reduce((a, b) => a + b.v, 0) / sum * area, worst = Math.max(...r2.map(q => { const a = q.v / sum * area, len = s / side; return Math.max(len * len / a, a / (len * len)); })); if (worst > best) break; best = worst; row = r2; }
    const s = row.reduce((a, b) => a + b.v, 0) / sum * area, thick = s / side; let off = 0;
    row.forEach(it => { const a = it.v / sum * area, len = a / thick; if (rw >= rh) out.push({ it, x: rx, y: ry + off, w: thick, h: len }); else out.push({ it, x: rx + off, y: ry, w: len, h: thick }); off += len; });
    if (rw >= rh) { rx += thick; rw -= thick; } else { ry += thick; rh -= thick; }
    rest = rest.slice(row.length);
  }
  return out;
}
function renderMap() {
  if (!sec) return;
  const l = levelOf(XP), a = lvlAt(l), z = lvlAt(l + 1), nu = nextUnlock();
  $id('tLv').textContent = l; $id('tBar').style.width = Math.round((XP - a) / (z - a) * 100) + '%';
  $id('tXp').textContent = (XP - a) + ' / ' + (z - a) + ' XP' + (nu ? ' · next: ' + nu.ks.map(NICE).join(', ') + ' at level ' + nu.lv : ' · everything unlocked');
  $id('tUl').innerHTML = LV.map(([lv, ks]) => `<div class="${lv <= l ? 'got' : ''}"><span class="n">${lv}</span><span class="${lv <= l ? '' : 'lk'}">${ks.map(NICE).join(', ')}${lv <= l ? '' : ' · locked'}</span></div>`).join('');
  const cvs = $id('tMap'), byT = new Map(), mine = new Set(PINS.map(p => p.id)), ALL = PINS.map(p => ({ ...p, mine: true })).concat([...GP.values()].filter(p => !mine.has(p.id)));
  ALL.forEach(p => { const k = p.terr || 'n:?'; if (!byT.has(k)) byT.set(k, []); byT.get(k).push(p); });
  const people = new Set(ALL.map(p => p.pk || 'me')).size;
  $id('tCount').textContent = ALL.length ? ALL.length + ' facemes · ' + byT.size + ' place' + (byT.size > 1 ? 's' : '')  : '';
  $id('tEmpty').hidden = !!ALL.length; cvs.hidden = !ALL.length; $id('tLeg').hidden = !ALL.length;
  renderPeople();
  if (!ALL.length) { layout = null; WD.servers = []; return; }
  sizeCanvas();
  buildWorld(byT);
  startLoop();
}
/* ---------- the zoomable space: servers → people → posts, with everyone's heads living in it ---------- */
const WD = { servers: [], heads: [], shots: [], all: null }, cam = { x: 0, y: 0, s: 0.3 }, CV = { w: 340, h: 440, dpr: 1 };
let camAnim = null, vel = null, raf = 0, visible = true, fitted = false, lastT = 0, hover = null;
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v, ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
function buildWorld(byT) {
  const prevHeads = new Map(WD.heads.map(h => [h.key, h]));
  WD.servers = []; WD.shots = []; WD.heads = [];
  [...byT.entries()].sort((a, b) => b[1].length - a[1].length).forEach(([tid, ps], i) => {
    const a = i * 2.4, rr = i ? 860 * Math.sqrt(i) : 0, cx = Math.cos(a) * rr, cy = Math.sin(a) * rr * 0.8;
    const G = peopleIn(ps), n = G.length, ring = 150 + Math.max(0, n - 6) * 14;
    const srv = { id: tid, x: cx, y: cy, ps, people: [], ring, shotsWithImg: ps.filter(p => p.shot), R: ring + 230 };
    G.forEach((g, k) => {
      const side = k % 2, m = side ? Math.floor(n / 2) : Math.ceil(n / 2), fr = m === 1 ? 0.5 : Math.floor(k / 2) / (m - 1), ang = (side ? 130 + fr * 100 : -50 + fr * 100) * Math.PI / 180,   // people sit left and right, leaving above/below for the name
         px = cx + Math.cos(ang) * ring, py = cy + Math.sin(ang) * ring, ux = Math.cos(ang), uy = Math.sin(ang);
      const person = { ...g, x: px, y: py, ang, srv, shots: [] };
      g.ps.slice().reverse().forEach((p, j) => {   // newest closest to the pfp
        const lat = ((j % 3) - 1) * 56, rad = 72 + Math.floor(j / 3) * 44;
        const sh = { p, x: px + ux * rad - uy * lat, y: py + uy * rad + ux * lat, w: 48, h: 30, person, srv };
        person.shots.push(sh); WD.shots.push(sh);
      });
      srv.people.push(person);
    });
    // one head per replier per server, hopping between the screenshots they replied to
    const byR = new Map(); WD.shots.filter(s => s.srv === srv).forEach(s => { const k = s.p.pk || 'me'; if (!byR.has(k)) byR.set(k, []); byR.get(k).push(s); });
    byR.forEach((list, rk) => {
      const key = tid + '|' + rk, old = prevHeads.get(key), at = old ? Math.min(old.at, list.length - 1) : Math.floor(Math.random() * list.length);
      const face = list.map(s => s.p.frames).find(f => f && frameCount(f));
      const h = { key, list, at, from: null, t0: 0, next: performance.now() + 1500 + Math.random() * 4000, mutter: 0, face, mine: rk === 'me', srv };
      WD.heads.push(h);
    });
    WD.servers.push(srv);
  });
  if (!fitted || !WD.servers.length) fitAll(false);
}
const headSpot = s => ({ x: s.x + s.w / 2 - 2, y: s.y - s.h / 2 - 9 });
function bounds() { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; WD.servers.forEach(s => { a = Math.min(a, s.x - s.R); b = Math.min(b, s.y - s.R); c = Math.max(c, s.x + s.R); d = Math.max(d, s.y + s.R); }); return { x: (a + c) / 2, y: (b + d) / 2, w: c - a, h: d - b }; }
function fitAll(anim) { if (!WD.servers.length) return; const b = bounds(), s = Math.min(CV.w / b.w, CV.h / b.h) * 0.98; flyTo(b.x, b.y, s, anim ? 650 : 0); fitted = true; }
function minS() { const b = bounds(); return Math.min(CV.w / b.w, CV.h / b.h) * 0.6; }
function flyTo(x, y, s, ms) { s = Math.max(minS(), Math.min(14, s)); if (!ms) { cam.x = x; cam.y = y; cam.s = s; camAnim = null; return; } camAnim = { fx: cam.x, fy: cam.y, fs: cam.s, x, y, s, t0: performance.now(), ms }; vel = null; wake(); }
const toScr = (wx, wy) => [(wx - cam.x) * cam.s + CV.w / 2, (wy - cam.y) * cam.s + CV.h / 2];
const toWorld = (sx, sy) => [(sx - CV.w / 2) / cam.s + cam.x, (sy - CV.h / 2) / cam.s + cam.y];
function zoomAt(sx, sy, f) { const [wx, wy] = toWorld(sx, sy); cam.s = Math.max(minS(), Math.min(14, cam.s * f)); cam.x = wx - (sx - CV.w / 2) / cam.s; cam.y = wy - (sy - CV.h / 2) / cam.s; }
function wake() { if (!raf && visible) raf = requestAnimationFrame(loop); }
function startLoop() { const c = $id('tMap'); if (!c) return; sizeCanvas(); wake(); }
function sizeCanvas() { const c = $id('tMap'); CV.w = c.clientWidth || 340; CV.h = 440; CV.dpr = Math.min(2, devicePixelRatio || 1); c.width = CV.w * CV.dpr; c.height = CV.h * CV.dpr; c.style.height = CV.h + 'px'; }
function loop(now) {
  raf = 0; if (!visible || !WD.servers.length) return;
  const dt = Math.min(0.05, (now - (lastT || now)) / 1000); lastT = now;
  if (camAnim) { const k = clamp01((now - camAnim.t0) / camAnim.ms), e = ease(k); cam.x = camAnim.fx + (camAnim.x - camAnim.fx) * e; cam.y = camAnim.fy + (camAnim.y - camAnim.fy) * e; cam.s = Math.exp(Math.log(camAnim.fs) + (Math.log(camAnim.s) - Math.log(camAnim.fs)) * e); if (k >= 1) camAnim = null; }
  if (vel) { cam.x -= vel.x * dt / cam.s; cam.y -= vel.y * dt / cam.s; vel.x *= Math.pow(0.04, dt); vel.y *= Math.pow(0.04, dt); if (Math.hypot(vel.x, vel.y) < 8) vel = null; }
  // heads: every few seconds hop to another of their screenshots, or mutter
  WD.heads.forEach(h => {
    if (zoom && zoom.p && h.list.some(s => s.p.id === zoom.p.id)) return;
    if (now > h.next) {
      h.next = now + 2500 + Math.random() * 5000;
      if (h.list.length > 1 && Math.random() < 0.6) { h.from = headSpot(h.list[h.at]); h.at = (h.at + 1 + Math.floor(Math.random() * (h.list.length - 1))) % h.list.length; h.t0 = now; }
      else h.mutter = now + 900 + Math.random() * 900;
    }
  });
  draw(now);
  raf = requestAnimationFrame(loop);
}
function headPos(h, now) {
  const to = headSpot(h.list[h.at]); if (!h.from) return { ...to, air: 0 };
  const k = clamp01((now - h.t0) / 480); if (k >= 1) { h.from = null; return { ...to, air: 0 }; }
  return { x: h.from.x + (to.x - h.from.x) * k, y: h.from.y + (to.y - h.from.y) * k, air: Math.sin(k * Math.PI) };
}
function draw(now) {
  const c = $id('tMap'), x = c.getContext('2d'), S = cam.s; x.setTransform(CV.dpr, 0, 0, CV.dpr, 0, 0);
  x.fillStyle = '#dfe9f2'; x.fillRect(0, 0, CV.w, CV.h);
  // dot grid that scales with the zoom, so moving in feels like moving in
  [80, 16].forEach((g, li) => { const sp = g * S; const al = li ? clamp01((sp - 14) / 20) * 0.5 : clamp01((sp - 6) / 14) * 0.5 * (1 - clamp01((sp - 160) / 200)); if (al < 0.02) return;
    x.fillStyle = `rgba(90,120,150,${al})`; const [ox, oy] = toScr(0, 0), r = li ? 1 : 1.4;
    for (let gx = ((ox % sp) + sp) % sp; gx < CV.w; gx += sp) for (let gy = ((oy % sp) + sp) % sp; gy < CV.h; gy += sp) x.fillRect(gx - r / 2, gy - r / 2, r, r); });
  const cyc = Math.floor(now / 2200);
  WD.servers.forEach(srv => {
    const t = terrOf(srv.id) || { name: 'somewhere' }, hue = hueOf(srv.id), [sx, sy] = toScr(srv.x, srv.y);
    if (sx < -srv.R * S - 60 || sx > CV.w + srv.R * S + 60 || sy < -srv.R * S - 60 || sy > CV.h + srv.R * S + 60) return;
    const iconR = 60 * S, iconA = 1 - clamp01((iconR - 160) / 220) * 0.8;
    // soft glow instead of a border
    const gr = x.createRadialGradient(sx, sy, 0, sx, sy, (srv.ring + 160) * S); gr.addColorStop(0, `hsla(${hue},70%,92%,.95)`); gr.addColorStop(1, `hsla(${hue},70%,92%,0)`); x.fillStyle = gr; x.beginPath(); x.arc(sx, sy, (srv.ring + 160) * S, 0, 7); x.fill();
    // threads from the server to its people
    const pa = clamp01((22 * S - 4) / 8);
    if (pa > 0.02) { x.strokeStyle = `hsla(${hue},30%,55%,${0.35 * pa})`; x.lineWidth = Math.max(1, 2 * S); srv.people.forEach(pp => { const [px, py] = toScr(pp.x, pp.y); x.beginPath(); x.moveTo(sx, sy); x.lineTo(px, py); x.stroke(); }); }
    // the server icon with screenshots cycling behind it
    x.globalAlpha = iconA;
    if (srv.shotsWithImg.length) { const sh = srv.shotsWithImg[cyc % srv.shotsWithImg.length], im = getImg(sh.shot), cw = 150 * S, ch = im ? Math.min(150, 150 * im.height / im.width) * S : 94 * S, ccx = sx + 46 * S, ccy = sy - 40 * S;
      x.save(); x.translate(ccx, ccy); x.rotate(-0.08); x.fillStyle = '#313338'; x.shadowColor = 'rgba(0,0,0,.25)'; x.shadowBlur = 10; x.fillRect(-cw / 2, -ch / 2, cw, ch); x.shadowBlur = 0; if (im) x.drawImage(im, -cw / 2, -ch / 2, cw, ch); x.restore(); }
    const ic = getImg(t.icon); x.save(); x.beginPath(); x.arc(sx, sy, iconR, 0, 7); x.clip();
    if (ic) x.drawImage(ic, sx - iconR, sy - iconR, iconR * 2, iconR * 2); else { x.fillStyle = `hsl(${hue},45%,52%)`; x.fillRect(sx - iconR, sy - iconR, iconR * 2, iconR * 2); x.fillStyle = '#fff'; x.font = `bold ${Math.max(8, iconR * 0.9)}px "Trebuchet MS", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t.site === 'x' ? 'X' : (t.name || '?').replace(/^@/, '')[0].toUpperCase(), sx, sy + 1); }
    x.restore(); x.lineWidth = Math.max(2, 4 * S); x.strokeStyle = srv.ps.some(q => q.mine) ? '#2a7fc9' : '#fff'; x.beginPath(); x.arc(sx, sy, iconR, 0, 7); x.stroke();
    x.globalAlpha = 1;
    // name + join
    const la = clamp01((iconR - 6) / 8) * (1 - clamp01((22 * S - 5) / 5));   // the big label belongs to the zoomed-out view
    const la2 = clamp01((22 * S - 10) / 5) * (1 - clamp01((iconR - 260) / 160));
    if (la2 > 0.02) { x.globalAlpha = la2; x.font = `bold ${Math.min(16, Math.max(11, iconR * 0.22))}px "Trebuchet MS", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const nm2 = (t.name || '') + (t.verified ? ' ✓' : ''); x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = 'rgba(255,255,255,.9)'; x.strokeText(nm2, sx, sy - iconR - 10); x.fillStyle = '#2b3a48'; x.fillText(nm2, sx, sy - iconR - 10); x.globalAlpha = 1; }
    if (la > 0.02) { x.globalAlpha = la; x.font = 'bold 13px "Trebuchet MS", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const nm = (t.name || '') + (t.verified ? ' ✓' : ''), ny = sy + iconR + 18;
      x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = 'rgba(255,255,255,.9)'; x.strokeText(nm, sx, ny); x.fillStyle = '#2b3a48'; x.fillText(nm, sx, ny);
      x.font = '11px "Trebuchet MS", sans-serif'; x.fillStyle = '#5a6b7b'; x.fillText(srv.ps.length + ' faceme' + (srv.ps.length > 1 ? 's' : '') + ' · ' + srv.people.length + ' ' + (srv.people.length > 1 ? 'people' : 'person'), sx, ny + 15);
      if (t.invite) { const jw = 44, jh = 20, jx = sx - jw / 2, jy = ny + 22; x.fillStyle = '#5865f2'; x.beginPath(); x.roundRect ? x.roundRect(jx, jy, jw, jh, 10) : x.rect(jx, jy, jw, jh); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 11px "Trebuchet MS", sans-serif'; x.fillText('join', sx, jy + 14); WD.join = { x: jx - 6, y: jy - 6, w: jw + 12, h: jh + 12, url: 'https://discord.gg/' + t.invite, a: la }; }
      x.globalAlpha = 1; }
    // people + their screenshots
    srv.people.forEach(pp => {
      const [px, py] = toScr(pp.x, pp.y), pr = 22 * S, a = clamp01((pr - 4) / 6); if (a < 0.02) return;
      pp.shots.forEach(sh => { const im0 = getImg(sh.p.shot); if (im0) sh.h = Math.min(90, sh.w * im0.height / im0.width);   // keep the whole screenshot, at its own shape
        const [qx, qy] = toScr(sh.x, sh.y), w = sh.w * S, h = sh.h * S, sa = clamp01((w - 8) / 14) * a; if (sa < 0.02) return;
        x.globalAlpha = sa * 0.5; x.strokeStyle = `hsl(${hue},25%,60%)`; x.lineWidth = Math.max(1, 1.5 * S); x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke();
        x.globalAlpha = sa; x.fillStyle = '#313338'; x.fillRect(qx - w / 2, qy - h / 2, w, h);
        const im = w > 18 ? im0 : null; if (im) x.drawImage(im, qx - w / 2, qy - h / 2, w, h);
        x.strokeStyle = zoom && zoom.p && zoom.p.id === sh.p.id ? '#f5a623' : sh.p.mine ? '#2a7fc9' : '#fff'; const lw = Math.max(1, 2 * S); x.lineWidth = lw; x.strokeRect(qx - w / 2 - lw / 2, qy - h / 2 - lw / 2, w + lw, h + lw); x.globalAlpha = 1; });
      x.globalAlpha = a; const im = getImg(pp.pfp); x.save(); x.beginPath(); x.arc(px, py, pr, 0, 7); x.clip();
      if (im) x.drawImage(im, px - pr, py - pr, pr * 2, pr * 2); else { x.fillStyle = pp.who === 'anon' ? '#b9c6d3' : `hsl(${hueOf(pp.who)},45%,55%)`; x.fillRect(px - pr, py - pr, pr * 2, pr * 2); x.fillStyle = '#fff'; x.font = `bold ${Math.max(6, pr * 0.9)}px "Trebuchet MS", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(pp.who === 'anon' ? '?' : (pp.name || '?').replace(/^@/, '')[0].toUpperCase(), px, py + 1); }
      x.restore(); x.lineWidth = Math.max(1.5, 3 * S); x.strokeStyle = '#fff'; x.beginPath(); x.arc(px, py, pr, 0, 7); x.stroke();
      const na = clamp01((pr - 10) / 8) * a; if (na > 0.02) { x.globalAlpha = na; x.font = '12px "Trebuchet MS", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.9)'; x.strokeText(pp.name, px, py - pr - 6); x.fillStyle = '#2b3a48'; x.fillText(pp.name, px, py - pr - 6); }
      x.globalAlpha = 1;
    });
  });
  // the heads: always visible, whatever the zoom
  WD.heads.forEach(h => {
    const hp = headPos(h, now), [hx, hy0] = toScr(hp.x, hp.y), hs = Math.max(15, Math.min(70, 22 * S)), hy = hy0 - hp.air * Math.max(16, hs * 1.1) + Math.sin(now / 420 + h.key.length) * Math.min(2, hs * 0.04);
    if (hx < -40 || hx > CV.w + 40 || hy < -40 || hy > CV.h + 40) return;
    const speaking = zoom && zoom.p && h.list[h.at].p.id === zoom.p.id, mut = now < h.mutter;
    const m = speaking ? Math.max(0, zoom.lastM) : mut ? (Math.floor(now / 120) % 2 ? 2 : 1) : 0;
    x.fillStyle = 'rgba(0,30,60,.2)'; x.beginPath(); x.ellipse(hx, hy0 + hs * 0.55, hs * 0.35 * (1 - hp.air * 0.4), hs * 0.1, 0, 0, 7); x.fill();
    if (h.face) { x.imageSmoothingEnabled = false; x.drawImage(frameCanvas(h.face, mouthFrame(h.face, m)), hx - hs / 2, hy - hs / 2, hs, hs); x.imageSmoothingEnabled = true; } else { x.fillStyle = '#666'; x.fillRect(hx - hs / 2, hy - hs / 2, hs, hs); }
    x.lineWidth = 2; x.strokeStyle = speaking ? '#f5a623' : h.mine ? '#2a7fc9' : '#fff'; x.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
    h.scr = { x: hx - hs / 2 - 4, y: hy - hs / 2 - 4, w: hs + 8, h: hs + 8 };
  });
}
// tap: head or screenshot plays it, a pfp flies to that person, the icon flies to the server, empty space steps back out
function tapAt(px, py) {
  const inR = r => r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  if (WD.join && WD.join.a > 0.3 && inR(WD.join)) { window.open(WD.join.url, '_blank', 'noopener'); return; }
  const h = [...WD.heads].reverse().find(q => inR(q.scr)); if (h) { playShot(h.list[h.at], h); return; }
  const S = cam.s;
  const sh = WD.shots.find(s => { const [qx, qy] = toScr(s.x, s.y); return s.w * S > 12 && Math.abs(px - qx) <= s.w * S / 2 + 4 && Math.abs(py - qy) <= s.h * S / 2 + 4; });
  if (sh) { playShot(sh); return; }
  for (const srv of WD.servers) {
    const pp = srv.people.find(q => { const [qx, qy] = toScr(q.x, q.y); return 22 * S > 5 && Math.hypot(px - qx, py - qy) <= Math.max(12, 22 * S); });
    if (pp) { let a = pp.x, b = pp.y, c = pp.x, d = pp.y; pp.shots.forEach(s => { a = Math.min(a, s.x - 30); b = Math.min(b, s.y - 30); c = Math.max(c, s.x + 30); d = Math.max(d, s.y + 30); }); flyTo((a + c) / 2, (b + d) / 2 - 10, Math.min(CV.w / (c - a + 60), CV.h / (d - b + 120)), 650); return; }
    const [sx, sy] = toScr(srv.x, srv.y); if (Math.hypot(px - sx, py - sy) <= Math.max(14, 60 * S)) { flyTo(srv.x, srv.y, Math.min(CV.w, CV.h) / (srv.ring * 2 + 260), 650); return; }
  }
  // empty space: step back out
  if (zoom) { closeZoom(true); return; }
  const near = WD.servers.slice().sort((p, q) => Math.hypot(p.x - cam.x, p.y - cam.y) - Math.hypot(q.x - cam.x, q.y - cam.y))[0], srvS = Math.min(CV.w, CV.h) / (near.ring * 2 + 260);
  if (cam.s > srvS * 1.3) flyTo(near.x, near.y, srvS, 600); else fitAll(true);
}
async function playShot(sh, head) {
  closeZoom(true);
  const hd = head || WD.heads.find(q => q.list.includes(sh)); if (hd) { const i = hd.list.indexOf(sh); if (i !== hd.at) { hd.from = headSpot(hd.list[hd.at]); hd.at = i; hd.t0 = performance.now(); } }
  flyTo(sh.x, sh.y + 20, Math.min(CV.w * 0.55 / sh.w, 9), 650);
  let p = sh.p; if (p.lite === true && p.pk && !p.mine) p = (await fetchFull(p)) || { ...p, words: [], dur: 0, gone: true };   // only other people's previews need downloading
  sayPin(p, sh.p.id);
}
// the dialogue box along the bottom of the space; the head in the space does the talking
// fix who one of your posts replied to after pinning: pick someone, add a new person, or verify them with a User ID
const idDate = uid => { try { const ms = Number((BigInt(uid) >> 22n) + 1420070400000n); return ms > 1420070400000 && ms < Date.now() + 864e5 ? new Date(ms) : null; } catch (e) { return null; } };
const idNote = uid => { const d = idDate(uid); return d ? `<span class="pok">real Discord ID · account made ${d.toLocaleString(undefined, { month: 'long', year: 'numeric' })}</span>` : '<span class="perr">that isn’t a real Discord User ID</span>'; };
function migratePerson(oldId, newId, name) {
  const old = PEOPLE[oldId] || {}; if (!PEOPLE[newId]) PEOPLE[newId] = { ...old, id: newId, site: 'discord', name: name || old.name || 'someone', verified: true, t: Math.floor(Date.now() / 1000) };
  else if (old.pfp && !PEOPLE[newId].pfp) PEOPLE[newId].pfp = old.pfp;
  if (oldId !== newId) delete PEOPLE[oldId];
  PINS.forEach(p => { if (p.who === oldId) { p.who = newId; p.wname = PEOPLE[newId].name; db.put(p).catch(() => {}); pubPin(p); } });
  saveReg(); pubPerson(PEOPLE[newId]);
}
function editWho(id) {
  const pin = PINS.find(q => q.id === id); if (!pin) return; closeZoom(true);
  const wrap = $id('tWrap'), el = document.createElement('div'); el.className = 'pinc zedbox';
  let pick = pin.who || '', mode = '';
  const draw = () => {
    const cur = PEOPLE[pick];
    el.innerHTML = `<div class="ph"><span>WHO WAS THIS REPLYING TO?</span><button class="zx" aria-label="Close">✕</button></div><div class="pb">
      <div class="fchips">${Object.values(PEOPLE).sort((a, b) => (b.used || 0) - (a.used || 0)).map(p => `<button class="fchip" data-w="${escH(p.id)}" aria-pressed="${p.id === pick && mode !== 'new'}">${iconHTML(p, 'sq')}${escH(p.name)}${badge(p)}</button>`).join('')}<button class="fchip add" data-w="+" aria-pressed="${mode === 'new'}">+ new</button></div>
      ${mode === 'new' ? `<div class="opt v"><b>New person</b><label>Their name<input id="eName" autocomplete="off"></label><label>User ID (optional, verifies them · +30 XP)<input id="eUid" inputmode="numeric" autocomplete="off" placeholder="long-press them → Copy User ID"></label><div id="eIdN"></div></div>`
        : cur ? `<label style="font-size:12px;color:#5a6b7b;font-weight:700;display:flex;flex-direction:column;gap:6px">Their name<input id="eRen" value="${escH(cur.name)}" autocomplete="off"></label>` + (cur.verified ? (cur.id.startsWith('d:') ? `<div style="font-size:12px">${idNote(cur.id.slice(2))}</div>` : '') : `<div class="opt v"><b>Verify ${escH(cur.name)} · +30 XP</b><span style="font-size:12px;color:#5a6b7b">In Discord: long-press them → Copy User ID (turn on Developer Mode in Settings › Advanced). This fixes every post you've pinned to them.</span><label>User ID<input id="eUid" inputmode="numeric" autocomplete="off" placeholder="17–20 digits"></label><div id="eIdN"></div></div>`) : ''}
      <div id="eMsg"></div><button class="gbtn green" id="eSave" style="height:48px">Save</button></div>`;
    el.querySelector('.zx').onclick = () => el.remove();
    const ue = el.querySelector('#eUid'); if (ue) ue.oninput = () => { const v = ue.value.replace(/\D/g, ''); el.querySelector('#eIdN').innerHTML = /^\d{17,20}$/.test(v) ? idNote(v) : ''; };
    el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { if (b.dataset.w === '+') mode = 'new'; else { pick = b.dataset.w; mode = ''; } draw(); });
    el.querySelector('#eSave').onclick = () => {
      const msg = el.querySelector('#eMsg'), uidEl = el.querySelector('#eUid'), uid = uidEl ? uidEl.value.replace(/\D/g, '') : '';
      if (uid && (!/^\d{17,20}$/.test(uid) || !idDate(uid))) { msg.innerHTML = '<span class="perr">That isn’t a real Discord User ID</span>'; return; }
      const ren = el.querySelector('#eRen'); if (ren && mode !== 'new' && PEOPLE[pick] && ren.value.trim() && ren.value.trim() !== PEOPLE[pick].name) { const nn = ren.value.trim().slice(0, 40); PEOPLE[pick].name = nn; PINS.forEach(q => { if (q.who === pick) { q.wname = nn; db.put(q).catch(() => {}); pubPin(q); } }); }
      let xp = 0;
      if (mode === 'new') {
        const nm = el.querySelector('#eName').value.trim(); if (!nm && !uid) { el.querySelector('#eName').focus(); return; }
        const nid = uid ? 'd:' + uid : 'n:' + rid(); if (!PEOPLE[nid]) { PEOPLE[nid] = { id: nid, site: 'discord', name: nm || 'someone', verified: !!uid, t: Math.floor(Date.now() / 1000) }; xp = uid ? 30 : 5; }
        pick = nid;
      } else if (uid && PEOPLE[pick] && !PEOPLE[pick].verified) { const nid = 'd:' + uid; migratePerson(pick, nid, PEOPLE[pick].name); pick = nid; xp = 30; }
      if (pin.who !== pick) { pin.who = pick; pin.wname = (PEOPLE[pick] || {}).name || ''; if (!PEOPLE[pick].pfp && pin.pfp) PEOPLE[pick].pfp = pin.pfp; db.put(pin).catch(() => {}); pubPin(pin); }
      PEOPLE[pick].used = Math.floor(Date.now() / 1000); saveReg(); pubPerson(PEOPLE[pick]);
      if (xp) { XP += xp; ls.set('faceme.xp', XP); pubProgress(); snd('big'); HX.toast('+' + xp + ' XP'); }
      el.remove(); renderMap();
    };
  };
  draw(); wrap.appendChild(el);
}
function sayPin(p, id) {
  closeZoom(true);
  const wrap = $id('tWrap'), el = document.createElement('div'); el.className = 'zsay';
  el.innerHTML = `<div class="zdlg"><canvas width="${p.frames ? p.frames.w : 32}" height="${p.frames ? p.frames.h : 32}" aria-hidden="true"></canvas><div class="ztx"><span class="zt"></span><span class="zc"></span></div><button class="zx" aria-label="Stop">✕</button></div><span class="zhint zsayhint"></span>${PINS.some(q => q.id === id) ? '<button class="zwho">edit who</button>' : ''}`;
  wrap.appendChild(el);
  zoom = { z: el, r: { x: 0, y: 0, w: 0, h: 0 }, p: { ...p, id }, i: -1, lines: dialogueLines(p), done: true, lastM: -1, cv: el.querySelector('canvas'), tx: el.querySelector('.zt'), car: el.querySelector('.zc') };
  zoom.cx = zoom.cv.getContext('2d'); zoom.cx.imageSmoothingEnabled = false; faceDraw(0);
  if (p.voice && p.vmime === 'adpcm') { try { HX.ensureAudio(); const ac = HX.A.ac, f = adpcmDec(b64d(p.voice.a), p.voice.n); zoom.buf = ac.createBuffer(1, f.length, p.voice.sr); zoom.buf.copyToChannel(f, 0); } catch (e) {} }
  el.onclick = e => { e.stopPropagation(); if (e.target.closest('.zx')) { closeZoom(true); return; } if (e.target.closest('.zwho')) { editWho(id); return; } advance(); };
  setTimeout(() => { if (zoom && zoom.z === el) advance(); }, 520);
}
function bindGestures() {
  const c = $id('tMap'), pts = new Map(); let moved = false, pinch = null, last = null, downAt = 0;
  c.style.touchAction = 'none';
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); moved = false; downAt = performance.now(); camAnim = null; vel = null; last = { x: e.offsetX, y: e.offsetY, t: performance.now() }; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; } wake(); });
  c.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; const p = pts.get(e.pointerId), dx = e.offsetX - p.x, dy = e.offsetY - p.y; p.x = e.offsetX; p.y = e.offsetY;
    if (pts.size === 1) { if (Math.abs(dx) + Math.abs(dy) > 0.5) { if (Math.hypot(e.offsetX - last.x, e.offsetY - last.y) > 6 || moved) moved = true; } if (moved) { cam.x -= dx / cam.s; cam.y -= dy / cam.s; const now = performance.now(), dt = Math.max(1, now - last.t); vel = { x: dx / dt * 1000, y: dy / dt * 1000 }; last = { x: e.offsetX, y: e.offsetY, t: now }; vel.hold = true; } }
    else if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; zoomAt(mx, my, d / pinch.d); cam.x -= (mx - pinch.mx) / cam.s; cam.y -= (my - pinch.my) / cam.s; pinch = { d, mx, my }; moved = true; vel = null; }
    wake();
  });
  const up = e => { if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) { if (!moved && performance.now() - downAt < 500) { vel = null; tapAt(e.offsetX, e.offsetY); } else if (vel) { if (performance.now() - last.t > 80) vel = null; else delete vel.hold; } } wake(); };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', e => { e.preventDefault(); camAnim = null; zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0016)); wake(); }, { passive: false });
  if (window.IntersectionObserver) new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) wake(); }).observe(c);
  addEventListener('resize', () => { sizeCanvas(); wake(); });
}
function fit(x, s, w) { if (x.measureText(s).width <= w) return s; while (s.length > 1 && x.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; }
function renderPeople() {
  const box = $id('tPeople'), cnt = new Map();
  PINS.forEach(p => { if (!p.who) return; const o = cnt.get(p.who) || { n: 0, t: new Set() }; o.n++; o.t.add(p.terr); cnt.set(p.who, o); });
  const rows = [...cnt.entries()].sort((a, b) => b[1].t.size - a[1].t.size || b[1].n - a[1].n).slice(0, 12);
  if (!rows.length) { box.innerHTML = ''; return; }
  box.innerHTML = '<div style="font-size:13px;font-weight:700;color:#2b3a48;margin-bottom:2px">RECURRING · yours</div>' + rows.map(([id, o]) => {
    const p = PEOPLE[id] || { name: '?', verified: false }, col = o.t.size > 1 ? `hsl(${hueOf(id)},75%,50%)` : '#d3e3f0';
    const tcs = [...o.t].map(tid => { const t = terrOf(tid) || {}; return `<i title="${escH(t.name || '')}" style="${t.icon ? `background-image:url('${escH(t.icon)}')` : `background:hsl(${hueOf(tid)},45%,52%)`}"></i>`; }).join('');
    return `<div class="prow"><span class="pf" style="border-color:${col};${p.pfp ? `background-image:url('${escH(p.pfp)}')` : `background:hsl(${hueOf(p.name)},45%,52%)`}">${p.pfp ? '' : escH((p.name || '?').replace(/^@/, '')[0].toUpperCase())}</span>
      <span class="pn"><span>${escH(p.name)}${badge(p)}</span><small>faced ${o.n}× · ${o.t.size} ${o.t.size === 1 ? 'territory' : 'territories'}${p.verified ? (p.site === 'x' ? ' · from link' : ' · User ID') : ''}</small></span><span class="tc">${tcs}</span>${p.site !== 'x' ? `<button class="sbtn ${p.verified ? '' : 'y'}" data-fix="${escH(id)}" style="height:32px;padding:0 10px;font-size:12px">${p.verified ? 'edit' : 'add ID'}</button>` : ''}</div>`;
  }).join('');
  box.querySelectorAll('[data-fix]').forEach(b => b.onclick = () => { const mine = PINS.filter(q => q.who === b.dataset.fix).sort((q, r) => r.t - q.t)[0]; if (mine) { $id('tWrap').scrollIntoView({ behavior: 'smooth', block: 'center' }); editWho(mine.id); } });
}

/* ---------- replay ---------- */
function mouthFrame(fr, m) { const n = frameCount(fr); if (!n) return -1; if (fr.k === 3 || n === 3) return m; return [0, Math.floor(n / 3), Math.floor(n * 2 / 3)][m]; }
let zoom = null;
function closeZoom(instant) {
  if (!zoom) return; const zz = zoom; clearInterval(zz.iv);
  if (!instant && zz.back) { const b = zz.back; zz.back = null; closeZoom(true); b(); return; }
  zoom = null; cancelAnimationFrame(zz.raf); if (zz.bs) { try { zz.bs.stop(); } catch (e) {} }
  sel = null; renderMap();
  if (instant) { zz.z.remove(); return; }
  zz.z.classList.remove('open'); Object.assign(zz.z.style, { left: zz.r.x + 'px', top: zz.r.y + 'px', width: zz.r.w + 'px', height: zz.r.h + 'px' });
  setTimeout(() => zz.z.remove(), 380);
}
function dialogueLines(p) {
  const L = []; let cur = null;
  (p.words || []).forEach(w => {
    if (cur && (w[1] - cur.b > 0.55 || (cur.text + ' ' + w[0]).length > 46)) { L.push(cur); cur = null; }
    if (!cur) cur = { text: '', a: w[1], b: w[2], ws: [] };
    cur.text += (cur.text ? ' ' : '') + w[0]; cur.b = w[2]; cur.ws.push(w);
  });
  if (cur) L.push(cur);
  if (!L.length) L.push({ text: p.loading ? 'loading…' : p.gone ? '(couldn’t load this one)' : p.voice ? '…' : '(no words on this one)', a: 0, b: p.dur || 1.5, ws: [] });
  return L;
}
async function openAny(p, r, instant, back) {
  if (!(p.lite === true && p.pk && !p.mine)) { openPin(p, r, instant); if (zoom) zoom.back = back; return; }
  openPin({ ...p, words: [], dur: 0, loading: true }, r, instant); if (zoom) zoom.back = back;   // zoom in straight away with the preview
  const full = await fetchFull(p);
  if (!zoom || zoom.p.id !== p.id) return;
  const wrap = $id('tWrap'); openPin(full ? { ...full, pk: p.pk } : { ...p, words: [], dur: 0, gone: true }, { x: 0, y: 0, w: wrap.clientWidth, h: wrap.clientHeight }, true); if (zoom) zoom.back = back;
}
// zoom into one person on a territory: their screenshots in time order, newest at the bottom; tap one for the face + dialogue
// group a territory's pins by the person replied to
function peopleIn(ps) {
  const m = new Map(); ps.slice().sort((a, b) => a.t - b.t).forEach(p => { const k = p.who || 'anon'; if (!m.has(k)) m.set(k, []); m.get(k).push(p); });
  return [...m.entries()].map(([who, list]) => { const pr = PEOPLE[who] || {}; return { who, ps: list, name: pr.name || list.map(q => q.wname).find(Boolean) || 'someone', pfp: pr.pfp || list.map(q => q.wpfp || q.pfp).find(Boolean) || '' }; })
    .sort((a, b) => b.ps.length - a.ps.length || b.ps[b.ps.length - 1].t - a.ps[a.ps.length - 1].t);
}
const pfpHTML = g => g.pfp ? `<span class="zpf" style="background-image:url('${escH(g.pfp)}')"></span>` : `<span class="zpf" style="background:${g.who === 'anon' ? '#b9c6d3' : `hsl(${hueOf(g.who)},45%,55%)`}">${g.who === 'anon' ? '?' : escH((g.name || '?').replace(/^@/, '')[0].toUpperCase())}</span>`;
// zoom level 2: one territory, its people as pfps, each with a screenshot underneath that cycles through their posts
function openTerr(tid, r, instant) {
  closeZoom(true);
  const wrap = $id('tWrap'), t = terrOf(tid) || { name: 'somewhere' }, hue = hueOf(tid), tl = (layout && layout.terrs || []).find(q => q.id === tid); if (!tl) return;
  const G = peopleIn(tl.ps);
  const z = document.createElement('div'); z.className = 'zm zt';
  z.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;background:hsl(${hue},55%,94%);border-color:${t.verified ? `hsl(${hue},35%,60%)` : '#c9a46a'}`;
  z.innerHTML = `<div class="zin"><div class="zh">${iconHTML(t, t.site === 'x' ? 'sq' : '')}<b>${escH(t.name)}</b>${badge(t)}<span class="zmeta">· ${tl.ps.length} faceme${tl.ps.length > 1 ? 's' : ''}</span>${t.invite ? `<a class="zjoin" href="https://discord.gg/${escH(t.invite)}" target="_blank" rel="noopener">join ↗</a>` : ''}<button class="zx" aria-label="Back to the map">✕</button></div>
    <div class="zpeople">${G.map((g, i) => `<button class="zpn" data-i="${i}"><span class="zpfw">${pfpHTML(g).replace('class="zpf"', 'class="zpf big"')}${g.ps.length > 1 ? `<span class="zcnt">${g.ps.length}</span>` : ''}</span><b>${escH(g.name)}</b>
      <span class="zcyc">${g.ps.slice(-4).map((p, k) => `<img src="${escH(p.shot || '')}" alt="" style="opacity:${k === Math.min(3, g.ps.length - 1) ? 1 : 0}">`).join('')}</span></button>`).join('')}</div></div>`;
  wrap.appendChild(z);
  zoom = { z, r, p: { id: '' }, terr: tid };
  const full = { x: 0, y: 0, w: wrap.clientWidth, h: wrap.clientHeight };
  if (instant) { Object.assign(z.style, { transition: 'none', left: '0px', top: '0px', width: full.w + 'px', height: full.h + 'px' }); z.classList.add('open'); requestAnimationFrame(() => { z.style.transition = ''; }); }
  else requestAnimationFrame(() => requestAnimationFrame(() => { Object.assign(z.style, { left: '0px', top: '0px', width: full.w + 'px', height: full.h + 'px' }); z.classList.add('open'); }));
  // each person's screenshot slowly cycles through their latest few, out of step with each other
  let tick = 0; zoom.iv = setInterval(() => { tick++; z.querySelectorAll('.zcyc').forEach((c, i) => { const ims = c.querySelectorAll('img'); if (ims.length < 2 || (tick + i) % 2) return; const cur = [...ims].findIndex(im => im.style.opacity === '1'); ims[cur].style.opacity = 0; ims[(cur + 1) % ims.length].style.opacity = 1; }); }, 1300);
  z.onclick = e => {
    if (e.target.closest('.zx')) { e.stopPropagation(); closeZoom(); return; }
    if (e.target.closest('a')) return;
    const b = e.target.closest('.zpn'); if (!b) return;
    const g = G[+b.dataset.i], br = b.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
    openPerson({ ...g, terr: tid }, { x: br.left - wr.left, y: br.top - wr.top, w: br.width, h: br.height }, false, () => openTerr(tid, full, true));
  };
}
function openPerson(g, r, instant, back) {
  closeZoom(true);
  const wrap = $id('tWrap'), t = terrOf(g.terr) || { name: 'somewhere' }, hue = hueOf(g.terr || '');
  const z = document.createElement('div'); z.className = 'zm zp';
  z.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;background:hsl(${hue},55%,94%);border-color:${t.verified ? `hsl(${hue},35%,60%)` : '#c9a46a'}`;
  const pf = g.pfp ? `<span class="zpf" style="background-image:url('${escH(g.pfp)}')"></span>` : `<span class="zpf" style="background:hsl(${hueOf(g.who)},45%,55%)">${escH((g.name || '?').replace(/^@/, '')[0].toUpperCase())}</span>`;
  z.innerHTML = `<div class="zin"><div class="zh">${pf}<b>${escH(g.name)}</b><span class="zmeta">· ${escH(t.name)} · ${g.ps.length} ${g.ps.length === 1 ? 'reply' : 'replies'}</span>${t.invite ? `<a class="zjoin" href="https://discord.gg/${escH(t.invite)}" target="_blank" rel="noopener">join ↗</a>` : ''}<button class="zx" aria-label="Back to the map">✕</button></div>
    <div class="ztl">${g.ps.map((p, i) => `<button class="zti" data-i="${i}"><span class="ztd">${agoS(p.t)}${p.mine ? ' · you' : ''}</span><span class="ztsh">${p.shot ? `<img src="${escH(p.shot)}" alt="">` : '<i>no screenshot</i>'}</span><canvas class="ztf" width="32" height="32"></canvas></button>`).join('')}</div></div>`;
  wrap.appendChild(z);
  z.querySelectorAll('.ztf').forEach((c, i) => { const p = g.ps[i]; const cx = c.getContext('2d'); cx.imageSmoothingEnabled = false; if (p.frames && frameCount(p.frames)) { c.width = p.frames.w; c.height = p.frames.h; cx.imageSmoothingEnabled = false; cx.drawImage(frameCanvas(p.frames, 0), 0, 0); } else { cx.fillStyle = '#666'; cx.fillRect(0, 0, 32, 32); } });
  zoom = { z, r, person: g, p: { id: '' }, back };
  const full = { x: 0, y: 0, w: wrap.clientWidth, h: wrap.clientHeight };
  if (instant) { Object.assign(z.style, { transition: 'none', left: '0px', top: '0px', width: full.w + 'px', height: full.h + 'px' }); z.classList.add('open'); requestAnimationFrame(() => { z.style.transition = ''; }); }
  else requestAnimationFrame(() => requestAnimationFrame(() => { Object.assign(z.style, { left: '0px', top: '0px', width: full.w + 'px', height: full.h + 'px' }); z.classList.add('open'); }));
  const tl = z.querySelector('.ztl'); setTimeout(() => { tl.scrollTop = tl.scrollHeight; }, 50);
  z.onclick = e => {
    if (e.target.closest('.zx')) { e.stopPropagation(); closeZoom(); return; }
    const it = e.target.closest('.zti'); if (!it) return;
    const p = g.ps[+it.dataset.i]; openAny(p, full, true, () => openPerson(g, r, true, back));
  };
}
function openPin(p, r, instant) {
  closeZoom(true);
  sel = p.id; renderMap();
  const wrap = $id('tWrap'), t = terrOf(p.terr) || { name: 'somewhere' }, who = p.mine || !p.pk ? PEOPLE[p.who] : null, hue = hueOf(p.terr || '');
  const z = document.createElement('div'); z.className = 'zm';
  z.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;background:hsl(${hue},55%,94%);border-color:${t.verified ? `hsl(${hue},35%,60%)` : '#c9a46a'}`;
  z.innerHTML = `<div class="zin"><div class="zh">${iconHTML(t, t.site === 'x' ? 'sq' : '')}<b>${escH(t.name)}</b>${badge(t)}<span class="zmeta">· ${agoS(p.t)}${who ? ' · to ' + escH(who.name) : ''}</span>${t.invite ? `<a class="zjoin" href="https://discord.gg/${escH(t.invite)}" target="_blank" rel="noopener">join ↗</a>` : ''}<button class="zx" aria-label="Back to the map">✕</button></div>
    <div class="zshot">${p.shot ? `<img src="${escH(p.shot)}" alt="Their post (screenshot)">` : `<div class="zno">${p.text ? '“' + escH(p.text) + '”' : 'no screenshot on this one'}</div>`}</div>
    <div class="zdlg"><canvas width="${p.frames ? p.frames.w : 32}" height="${p.frames ? p.frames.h : 32}" aria-label="Your face"></canvas><div class="ztx"><span class="zt"></span><span class="zc"></span></div></div>
    <div class="zf"><span class="zhint">tap to continue</span>${p.link ? `<a href="${escH(p.link)}" target="_blank" rel="noopener">open post ↗</a>` : ''}</div></div>`;
  wrap.appendChild(z);
  zoom = { z, p, r, i: -1, lines: dialogueLines(p), done: true, lastM: -1, cv: z.querySelector('canvas'), tx: z.querySelector('.zt'), car: z.querySelector('.zc') };
  zoom.cx = zoom.cv.getContext('2d'); zoom.cx.imageSmoothingEnabled = false; faceDraw(0);
  if (p.voice && p.vmime === 'adpcm') { try { HX.ensureAudio(); const ac = HX.A.ac, f = adpcmDec(b64d(p.voice.a), p.voice.n); zoom.buf = ac.createBuffer(1, f.length, p.voice.sr); zoom.buf.copyToChannel(f, 0); } catch (e) { console.warn(e); } }
  requestAnimationFrame(() => requestAnimationFrame(() => { Object.assign(z.style, { left: '0px', top: '0px', width: wrap.clientWidth + 'px', height: wrap.clientHeight + 'px' }); z.classList.add('open'); }));
  z.onclick = e => { if (e.target.closest('.zx')) { e.stopPropagation(); closeZoom(); return; } if (e.target.closest('a')) return; advance(); };
  if (instant) { Object.assign(z.style, { transition: 'none', left: '0px', top: '0px', width: wrap.clientWidth + 'px', height: wrap.clientHeight + 'px' }); z.classList.add('open'); requestAnimationFrame(() => { z.style.transition = ''; }); }
  if (!p.loading) setTimeout(() => { if (zoom && zoom.z === z) advance(); }, instant ? 60 : 420); else { zoom.tx.textContent = 'loading…'; }
}
function faceDraw(m) {
  const zz = zoom; if (!zz || m === zz.lastM) return; zz.lastM = m; const p = zz.p, i = p.frames ? mouthFrame(p.frames, m) : -1;
  if (i >= 0) { zz.cx.clearRect(0, 0, zz.cv.width, zz.cv.height); zz.cx.drawImage(frameCanvas(p.frames, i), 0, 0); } else { zz.cx.fillStyle = '#555'; zz.cx.fillRect(0, 0, zz.cv.width, zz.cv.height); }
}
function advance() {
  const zz = zoom; if (!zz) return;
  if (!zz.done) { zz.skip = true; return; }                         // first tap finishes the line
  if (zz.i >= zz.lines.length - 1) zz.i = -1;                       // at the end: start again
  playLine(zz.i + 1);
}
function playLine(i) {
  const zz = zoom; if (!zz) return; cancelAnimationFrame(zz.raf); if (zz.bs) { try { zz.bs.stop(); } catch (e) {} zz.bs = null; }
  zz.i = i; zz.done = false; zz.skip = false; const L = zz.lines[i], last = i === zz.lines.length - 1;
  zz.car.textContent = ''; zz.car.classList.remove('blink');
  let clock;
  if (zz.buf) {
    try { const ac = HX.A.ac; if (ac.state === 'suspended') ac.resume(); const bs = ac.createBufferSource(); bs.buffer = zz.buf; bs.connect(ac.destination);
      const off = Math.max(0, L.a - 0.08), dur = Math.max(0.05, Math.min(zz.buf.duration - off, L.b - L.a + 0.3)), st = ac.currentTime + 0.03; bs.start(st, off, dur); zz.bs = bs; clock = () => L.a + (ac.currentTime - st); } catch (e) { console.warn(e); }
  }
  const t0 = performance.now(); if (!clock) clock = () => L.a + (performance.now() - t0) / 1000;
  const tick = () => {
    if (zoom !== zz) return;
    const t = clock(); let txt = '', typing = false;
    if (zz.skip) txt = L.text;
    else if (L.ws.length) {
      for (const [w, a, b] of L.ws) {
        if (t < a) break;
        if (t >= b) { txt += (txt ? ' ' : '') + w; continue; }
        txt += (txt ? ' ' : '') + w.slice(0, Math.max(1, Math.ceil((t - a) / Math.max(0.05, b - a) * w.length))); typing = true; break;
      }
    } else { txt = L.text.slice(0, Math.floor((performance.now() - t0) / 35)); typing = txt.length < L.text.length; }
    zz.tx.textContent = txt;
    faceDraw(typing ? (txt.length % 2 ? 2 : 1) : 0);
    if (zz.skip || txt.length >= L.text.length && t >= L.b + 0.1 - (L.ws.length ? 0 : 99)) {
      zz.tx.textContent = L.text; faceDraw(0); zz.done = true;
      zz.car.textContent = last ? '↺' : '▼'; zz.car.classList.add('blink');
      zz.z.querySelector('.zhint').textContent = last ? 'tap to replay · ✕ for the map' : 'tap to continue';
      return;
    }
    zz.raf = requestAnimationFrame(tick);
  };
  tick();
}

/* ---------- boot ---------- */
/* ---------- your own key phrase: the same phrase on any device = the same you ---------- */
const normPhrase = s => s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
async function deriveKey(phrase) {
  const L = await ns(), enc = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', enc.encode(normPhrase(phrase)), 'PBKDF2', false, ['deriveBits']);
  let k = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode('faceme-key:v1'), iterations: 400000, hash: 'SHA-256' }, base, 256));
  for (let i = 0; i < 4; i++) { try { L.schnorr.getPublicKey(k); break; } catch (e) { k = L.sha256(k); } }
  return L.bytesToHex(k);
}
const phraseOk = s => normPhrase(s).length > 0;
async function accountExists(pk) {
  let found = false, reached = 0; await Promise.all(RELAYS.map(u => relayTalk(u, ['REQ', 'ex', { kinds: [30078], authors: [pk], limit: 1 }], m => { if (m[0] === 'EVENT' && m[2] && m[2].pubkey === pk) { found = true; return true; } if (m[0] === 'EOSE' || m[0] === 'CLOSED') { reached++; return true; } }, 6000)));
  return { found, reached };
}
async function signWith(hex, kind, tags, content) {
  const L = await ns(), sk = Uint8Array.from(hex.match(/../g).map(h => parseInt(h, 16))), pk = L.bytesToHex(L.schnorr.getPublicKey(sk));
  const ev = { pubkey: pk, created_at: Math.floor(Date.now() / 1000), kind, tags, content };
  ev.id = L.bytesToHex(L.sha256(te.encode(JSON.stringify([0, ev.pubkey, ev.created_at, ev.kind, ev.tags, ev.content])))); ev.sig = L.bytesToHex(L.schnorr.sign(ev.id, sk));
  await Promise.all(RELAYS.map(u => relayTalk(u, ['EVENT', ev], m => m[0] === 'OK' ? !!m[2] : undefined)));
  return pk;
}
async function remoteXP(pk) {
  let best = 0; await Promise.all(RELAYS.map(u => relayTalk(u, ['REQ', 'xp', { kinds: [30078], authors: [pk], '#d': ['faceme-progress'], limit: 1 }], m => { if (m[0] === 'EVENT' && m[2] && m[2].pubkey === pk) { try { best = Math.max(best, JSON.parse(m[2].content).xp | 0); } catch (e) {} } if (m[0] === 'EOSE' || m[0] === 'CLOSED') return true; }, 6000)));
  return best;
}
async function useKey(phrase, say, mode) {
  say('making your key…');
  const hex = await deriveKey(phrase), oldHex = ls.get('faceme.sk', '');
  if (hex === oldHex) { say('this device is already using that key ✓'); return true; }
  const L = await ns(), newPk = L.bytesToHex(L.schnorr.getPublicKey(Uint8Array.from(hex.match(/../g).map(h => parseInt(h, 16)))));
  say('checking…');
  const ex = await accountExists(newPk);
  if (!ex.reached && !ex.found) { say('couldn’t reach the servers to check, try again in a bit'); return false; }
  if (mode === 'new' && ex.found) { say('that key is already taken, pick a different one'); return false; }
  if (mode === 'login' && !ex.found) { say('no account uses that key yet. Check it, or make it as a new key'); return false; }
  const theirs = await remoteXP(newPk), oldPk = MYPK;
  // switch, then move this device's stuff onto the account
  ls.set('faceme.sk', hex); ls.set('faceme.keymode', 'phrase'); MYPK = newPk;
  XP = theirs + (ls.get('faceme.keymode.merged', '') === newPk ? 0 : XP); ls.set('faceme.xp', XP); ls.set('faceme.keymode.merged', newPk);
  say('moving this device’s pins onto your account…');
  const mine = PINS.slice();
  for (const p of mine) { p.lite = 0; await pubPin(p).catch(() => 0); }
  Object.values(TERRS).forEach(t => pubTerr(t)); Object.values(PEOPLE).forEach(p => pubPerson(p)); pubProgress();
  // take the old copies down (relays that honour deletions drop them)
  if (oldHex && oldPk && mine.length) signWith(oldHex, 5, mine.map(p => ['a', '30078:' + oldPk + ':fmpin:' + p.id]).concat(mine.map(p => ['a', '30078:' + oldPk + ':fmpinl:' + p.id])), 'moved to my key').catch(() => {});
  say('pulling in your other devices…');
  await pullMine().catch(() => {}); await pullGlobal().catch(() => {});
  renderMap(); keyStatus();
  say(mode === 'new' ? 'done ✓ your key is made. Use “Use my key” with it on your other devices' : 'done ✓ this device is now your account');
  return true;
}
function keyStatus() {
  const el = $id('kStat'); if (!el) return;
  keys().then(({ pk }) => { MYPK = pk; const linked = ls.get('faceme.keymode', '') === 'phrase'; el.innerHTML = linked ? `using your key ✓ · account <b>#${pk.slice(0, 6)}</b> (same number on every device you've linked)` : `this device has its own random key (account <b>#${pk.slice(0, 6)}</b>). Set your key to use the same account everywhere.`; });
}
function bindKeyBox() {
  const nb = $id('kNew'); if (!nb) return;
  $id('kShow').onclick = () => { const e = $id('kIn'); e.type = e.type === 'password' ? 'text' : 'password'; $id('kShow').textContent = e.type === 'password' ? 'show' : 'hide'; };
  const run = async mode => {
    const a = $id('kIn').value, msg = $id('kMsg'), say = t => { msg.innerHTML = escH(t); };
    if (!phraseOk(a)) { $id('kIn').focus(); return; }
    nb.disabled = $id('kLog').disabled = true;
    try { if (await useKey(a, say, mode)) $id('kIn').value = ''; } catch (e) { console.warn(e); say('something went wrong, try again'); }
    nb.disabled = $id('kLog').disabled = false;
  };
  nb.onclick = () => run('new'); $id('kLog').onclick = () => run('login');
  keyStatus();
}
function boot() { mountSection(); bindKeyBox(); pinsReady.then(() => { renderMap(); setTimeout(() => pullMine().catch(() => {}).then(() => pullGlobal()).catch(() => {}), 1500); }); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
FMP._debug = { get heads() { return WD.heads.map(h => h.scr); }, tap: (x, y) => tapAt(x, y), GP, GT, render: () => renderMap(), get layout() { return layout; }, get pins() { return PINS; }, get terrs() { return TERRS; }, get people() { return PEOPLE; }, setXP(v) { XP = v; ls.set('faceme.xp', XP); renderMap(); }, packFrames, parseLink };
})();
