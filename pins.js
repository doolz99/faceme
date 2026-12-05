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
const LV = [[1, ['intro:dive', 'outro:poop', 'thumb:youtuber']], [2, ['outro:gun']], [3, ['intro:particles']], [4, ['thumb:thisyou']], [5, ['outro:squad']],
  [6, ['intro:voxels']], [7, ['outro:shred']], [8, ['intro:ascii']], [9, ['outro:stomp']], [10, ['intro:tiles']], [12, ['outro:rocket']], [14, ['intro:cube']]];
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
const FW = 24, FH = 24;
let cap = null;
const fc = document.createElement('canvas'); fc.width = FW; fc.height = FH; const fx = fc.getContext('2d', { willReadFrequently: true });
FMP.startCapture = ev => {
  FMP.endCapture(true);
  const c = { t0: performance.now(), frames: [], ts: [], voice: [], vmime: '', shot: null, big: null, full: ev && ev.cv ? ev.cv : null, link: ev ? (ev.link || '') : '' };
  if (ev && ev.cv) {
    const s = ev.cv, k1 = Math.min(1, 200 / s.width), k2 = Math.min(1, 520 / s.width);
    const a = document.createElement('canvas'); a.width = Math.round(s.width * k1); a.height = Math.round(s.height * k1); a.getContext('2d').drawImage(s, 0, 0, a.width, a.height);
    c.shot = a.toDataURL('image/jpeg', 0.6);
    const b = document.createElement('canvas'); b.width = Math.round(s.width * k2); b.height = Math.round(s.height * k2); b.getContext('2d').drawImage(s, 0, 0, b.width, b.height);
    c.big = b;
  }
  c.iv = setInterval(() => {
    const now = performance.now();
    if (!HX.S.recording || !HX.S.introStart || now < HX.S.introStart + HX.INTRO * 1000 || HX.S.outroStart) return;
    if (c.frames.length >= 240) return;
    const W = HX.cv.width, CH = HX.cv.height, side = Math.min(W, CH) * 0.78, x = (W - side) / 2, y = Math.max(0, (CH - side) / 2 - CH * 0.04);
    fx.drawImage(HX.cv, x, y, side, side, 0, 0, FW, FH);
    const d = fx.getImageData(0, 0, FW, FH).data, rgb = new Uint8Array(FW * FH * 3);
    for (let i = 0, j = 0; i < d.length; i += 4) { rgb[j++] = d[i]; rgb[j++] = d[i + 1]; rgb[j++] = d[i + 2]; }
    c.frames.push(rgb); c.ts.push(Math.round((now - c.t0) / 100));
  }, 200);
  try {
    const tr = HX.A.dest && HX.A.dest.stream.getAudioTracks()[0];
    if (tr && window.MediaRecorder) {
      const types = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'], mt = types.find(t => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } });
      const r = new MediaRecorder(new MediaStream([tr]), mt ? { mimeType: mt, audioBitsPerSecond: 12000 } : { audioBitsPerSecond: 12000 });
      c.vmime = (r.mimeType || mt || 'audio/webm').split(';')[0];
      r.ondataavailable = e => { if (e.data && e.data.size) c.voice.push(e.data); };
      r.start(1000); c.rec = r;
    }
  } catch (e) { console.warn('voice capture off', e); }
  cap = c;
};
FMP.endCapture = drop => {
  if (!cap) return; clearInterval(cap.iv); cap.dur = (performance.now() - cap.t0) / 1000;
  try { if (cap.rec && cap.rec.state !== 'inactive') cap.rec.stop(); } catch (e) {}
  if (drop) cap = null;
};

function packFrames(frames, ts) {
  if (!frames.length) return null;
  let idx = frames.map((_, i) => i);
  const MAXF = 60;
  if (idx.length > MAXF) idx = Array.from({ length: MAXF }, (_, i) => Math.round(i * (frames.length - 1) / (MAXF - 1)));
  const counts = new Map();
  idx.forEach(i => { const f = frames[i]; for (let p = 0; p < f.length; p += 3) { const k = (f[p] >> 4) << 8 | (f[p + 1] >> 4) << 4 | (f[p + 2] >> 4); const o = counts.get(k); if (o) { o.n++; o.r += f[p]; o.g += f[p + 1]; o.b += f[p + 2]; } else counts.set(k, { n: 1, r: f[p], g: f[p + 1], b: f[p + 2] }); } });
  const pal = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 16).map(o => [o.r / o.n | 0, o.g / o.n | 0, o.b / o.n | 0]);
  const near = (r, g, b) => { let bi = 0, bd = 1e9; for (let i = 0; i < pal.length; i++) { const p = pal[i], d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2; if (d < bd) { bd = d; bi = i; } } return bi; };
  const n = FW * FH, out = new Uint8Array(idx.length * n / 2), memo = new Map();
  idx.forEach((fi, k) => { const f = frames[fi]; for (let p = 0; p < n; p++) { const r = f[p * 3], g = f[p * 3 + 1], b = f[p * 3 + 2], key = r << 16 | g << 8 | b; let c = memo.get(key); if (c === undefined) { c = near(r, g, b); memo.set(key, c); } const o = k * n / 2 + (p >> 1); out[o] |= (p & 1) ? c << 4 : c; } });
  return { w: FW, h: FH, pal: pal.map(p => '#' + p.map(v => v.toString(16).padStart(2, '0')).join('')).join(''), px: b64e(out), ts: idx.map(i => ts[i]) };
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
  let body = { ...pin }, enc = await gz(JSON.stringify(body));
  if (enc.length > 60000 && body.voice) { delete body.voice; delete body.vmime; enc = await gz(JSON.stringify(body)); }
  while (enc.length > 60000 && body.frames && body.frames.ts.length > 8) { body.frames = thinFrames(body.frames); enc = await gz(JSON.stringify(body)); }
  return send([['d', 'fmpin:' + pin.id], ['t', 'faceme-pin'], ['terr', pin.terr || '']], enc).catch(() => 0);
}
function thinFrames(fr) { const n = fr.w * fr.h / 2, b = b64d(fr.px), keep = fr.ts.map((_, i) => i).filter(i => i % 2 === 0), out = new Uint8Array(keep.length * n); keep.forEach((i, k) => out.set(b.subarray(i * n, i * n + n), k * n)); return { ...fr, px: b64e(out), ts: keep.map(i => fr.ts[i]) }; }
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
      else if (d.startsWith('fmpin:') && !PINS.some(p => 'fmpin:' + p.id === d)) { const p = await ungz(e.content); if (p && p.id) { PINS.push(p); await db.put(p); changed = true; } }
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
.rp .ptxt{font-size:12px;color:#dbdee1;background:#313338;border-radius:8px;padding:8px}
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
    const tid = 'd:' + lk.guild; if (TERRS[tid]) PC.terr = tid; else PC.setup = 'terr';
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
    $id('pWGo').onclick = () => {
      const nm = $id('pWName').value.trim(), uid = $id('pWId').value.replace(/\D/g, ''), msg = $id('pWMsg');
      if (!/^\d{17,20}$/.test(uid)) { msg.innerHTML = '<span class="perr">A User ID is 17–20 digits</span>'; return; }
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
  const voice = c.voice.length ? new Blob(c.voice, { type: c.vmime || 'audio/webm' }) : null;
  const pin = { v: 1, id: rid(), t: now, terr: PC.terr, who: PC.who || '', link: c.link || '', text: (PC.text || '').trim().slice(0, 600), shot: c.shot || '', pfp: PC.pfp || '',
    dur: Math.round((c.dur || 0) * 10) / 10, words: PC.words.map(w => [w.text, Math.round(w.ws * 100) / 100, Math.round(w.we * 100) / 100]), frames: packFrames(c.frames, c.ts) };
  if (voice && voice.size < 60000) { pin.voice = await blobB64(voice); pin.vmime = voice.type; }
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
let sec = null, layout = null, sel = null, play = null;
function mountSection() {
  const main = document.querySelector('main.panel'); if (!main) return;
  sec = document.createElement('section'); sec.className = 'panel tsec'; sec.id = 'terrSec'; sec.setAttribute('aria-label', 'Your territories');
  sec.innerHTML = `<div class="ph"><span>YOUR TERRITORIES</span><span style="font-size:12px" id="tCount"></span></div><div class="tb">
    <div class="lvrow"><span class="lvb"><small>LEVEL</small><span id="tLv">1</span></span><div style="flex:1"><div class="lvbar"><i id="tBar"></i></div><div class="lvtx" id="tXp"></div></div></div>
    <div id="tEmpty" class="tleg" hidden>Add a screenshot (and its message link) before you record, then pin it after. Each server or X account you reply into becomes a territory here.</div>
    <canvas id="tMap" aria-label="Map of the places you've faced, tap a pin to replay it"></canvas>
    <div class="tleg" id="tLeg">each pin = a post you faced · coloured lines = the same person in different places · dashed border = unverified</div>
    <div class="rp" id="tRp" hidden></div>
    <div id="tPeople"></div>
    <details><summary style="font-size:13px;font-weight:700;color:#2a6aa6;cursor:pointer">Unlocks</summary><div class="ulist" id="tUl" style="margin-top:8px"></div></details>
  </div>`;
  main.after(sec);
  $id('tMap').addEventListener('click', e => { if (!layout) return; const r = e.target.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; const hit = layout.pins.find(p => x >= p.x - 4 && x <= p.x + p.w + 10 && y >= p.y - 4 && y <= p.y + p.h + 10); if (hit) openPin(hit.pin); });
  addEventListener('resize', () => { clearTimeout(mountSection.rt); mountSection.rt = setTimeout(renderMap, 150); });
}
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
  const cvs = $id('tMap'), byT = new Map();
  PINS.forEach(p => { const k = p.terr || 'n:?'; if (!byT.has(k)) byT.set(k, []); byT.get(k).push(p); });
  $id('tCount').textContent = PINS.length ? PINS.length + ' pinned · ' + byT.size + ' place' + (byT.size > 1 ? 's' : '') : '';
  $id('tEmpty').hidden = !!PINS.length; cvs.hidden = !PINS.length; $id('tLeg').hidden = !PINS.length;
  renderPeople();
  if (!PINS.length) { layout = null; return; }
  const W = cvs.clientWidth || 340, H = Math.max(170, Math.min(460, 120 + PINS.length * 26)), dpr = Math.min(2, devicePixelRatio || 1);
  cvs.width = W * dpr; cvs.height = H * dpr; cvs.style.height = H + 'px';
  const x = cvs.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = '#dce9f4'; x.fillRect(0, 0, W, H);
  const items = [...byT.entries()].map(([id, ps]) => ({ id, ps, v: ps.length + 1 })).sort((p, q) => q.v - p.v);
  const rects = squarify(items, 3, 3, W - 6, H - 6); layout = { pins: [] };
  rects.forEach(r => {
    const t = TERRS[r.it.id] || { name: 'somewhere', verified: false }, hue = hueOf(r.it.id), pad = 3;
    x.save(); x.beginPath(); x.roundRect ? x.roundRect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2, 10) : x.rect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2);
    x.fillStyle = `hsl(${hue},60%,95%)`; x.fill(); x.lineWidth = 2; x.strokeStyle = t.verified ? `hsl(${hue},40%,60%)` : '#c9a46a'; if (!t.verified) x.setLineDash([6, 4]); x.stroke(); x.restore();
    const ic = getImg(t.icon), lx = r.x + 10, ly = r.y + 10;
    x.save(); x.beginPath(); x.arc(lx + 9, ly + 9, 9, 0, 7); x.clip(); if (ic) x.drawImage(ic, lx, ly, 18, 18); else { x.fillStyle = `hsl(${hue},45%,52%)`; x.fillRect(lx, ly, 18, 18); x.fillStyle = '#fff'; x.font = 'bold 10px Trebuchet MS'; x.textAlign = 'center'; x.fillText(t.site === 'x' ? 'X' : (t.name || '?').replace(/^@/, '')[0].toUpperCase(), lx + 9, ly + 13); } x.restore();
    x.fillStyle = '#2b3a48'; x.font = 'bold 12px Trebuchet MS'; x.textAlign = 'left'; const label = (t.name || '') + (t.verified ? ' ✓' : ''); x.fillText(fit(x, label, r.w - 40), lx + 24, ly + 13);
    // pins grid
    const pw = 46, ph = 32, gap = 14, cols = Math.max(1, Math.floor((r.w - 16) / (pw + gap))), x0 = r.x + 10, y0 = r.y + 34;
    r.it.ps.forEach((p, i) => {
      const cx = x0 + (i % cols) * (pw + gap) + (i % 2) * 2, cy = y0 + Math.floor(i / cols) * (ph + gap) + ((i * 7) % 5);
      if (cy + ph > r.y + r.h - 4) return;
      x.fillStyle = '#313338'; x.fillRect(cx, cy, pw, ph); const sh = getImg(p.shot); if (sh) { const k = Math.max(pw / sh.width, ph / sh.height); x.save(); x.beginPath(); x.rect(cx, cy, pw, ph); x.clip(); x.drawImage(sh, cx, cy, sh.width * k, sh.height * k); x.restore(); }
      x.strokeStyle = sel === p.id ? '#f5a623' : '#fff'; x.lineWidth = 2; x.strokeRect(cx, cy, pw, ph);
      if (p.frames && frameCount(p.frames)) { x.imageSmoothingEnabled = false; x.drawImage(frameCanvas(p.frames, 0), cx + pw - 10, cy + ph - 10, 20, 20); x.imageSmoothingEnabled = true; x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.strokeRect(cx + pw - 10, cy + ph - 10, 20, 20); }
      layout.pins.push({ x: cx, y: cy, w: pw, h: ph, pin: p });
    });
  });
  // recurring people lines
  const byW = new Map(); layout.pins.forEach(lp => { const w = lp.pin.who; if (!w) return; if (!byW.has(w)) byW.set(w, []); byW.get(w).push(lp); });
  [...byW.entries()].forEach(([w, lps]) => {
    if (new Set(lps.map(q => q.pin.terr)).size < 2) return;
    x.save(); x.strokeStyle = `hsl(${hueOf(w)},75%,50%)`; x.lineWidth = 2.5; x.setLineDash([2, 5]); x.lineCap = 'round'; x.beginPath();
    lps.forEach((q, i) => { const px = q.x + q.w / 2, py = q.y + q.h / 2; i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.stroke(); x.restore();
  });
}
function fit(x, s, w) { if (x.measureText(s).width <= w) return s; while (s.length > 1 && x.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; }
function renderPeople() {
  const box = $id('tPeople'), cnt = new Map();
  PINS.forEach(p => { if (!p.who) return; const o = cnt.get(p.who) || { n: 0, t: new Set() }; o.n++; o.t.add(p.terr); cnt.set(p.who, o); });
  const rows = [...cnt.entries()].sort((a, b) => b[1].t.size - a[1].t.size || b[1].n - a[1].n).slice(0, 12);
  if (!rows.length) { box.innerHTML = ''; return; }
  box.innerHTML = '<div style="font-size:13px;font-weight:700;color:#2b3a48;margin-bottom:2px">RECURRING</div>' + rows.map(([id, o]) => {
    const p = PEOPLE[id] || { name: '?', verified: false }, col = o.t.size > 1 ? `hsl(${hueOf(id)},75%,50%)` : '#d3e3f0';
    const tcs = [...o.t].map(tid => { const t = TERRS[tid] || {}; return `<i title="${escH(t.name || '')}" style="${t.icon ? `background-image:url('${escH(t.icon)}')` : `background:hsl(${hueOf(tid)},45%,52%)`}"></i>`; }).join('');
    return `<div class="prow"><span class="pf" style="border-color:${col};${p.pfp ? `background-image:url('${escH(p.pfp)}')` : `background:hsl(${hueOf(p.name)},45%,52%)`}">${p.pfp ? '' : escH((p.name || '?').replace(/^@/, '')[0].toUpperCase())}</span>
      <span class="pn"><span>${escH(p.name)}${badge(p)}</span><small>faced ${o.n}× · ${o.t.size} ${o.t.size === 1 ? 'territory' : 'territories'}${p.verified ? (p.site === 'x' ? ' · from link' : ' · User ID') : ''}</small></span><span class="tc">${tcs}</span></div>`;
  }).join('');
}

/* ---------- replay ---------- */
function stopPlay() { if (!play) return; cancelAnimationFrame(play.raf); clearTimeout(play.to); if (play.au) { try { play.au.pause(); } catch (e) {} URL.revokeObjectURL(play.url); } play = null; }
function openPin(p) {
  stopPlay(); sel = p.id; renderMap();
  const rp = $id('tRp'), t = TERRS[p.terr] || { name: 'somewhere' }, who = PEOPLE[p.who];
  rp.hidden = false;
  rp.innerHTML = `<div class="rh">${iconHTML(t, t.site === 'x' ? 'sq' : '').replace('class="fmic', 'class="fmic')}<b>${escH(t.name)}</b>${badge(t)}<span style="color:#8fa6c4">· ${agoS(p.t)}${who ? ' · to ' + escH(who.name) : ''}</span></div>
    <div class="stage" id="rpStage">${p.shot ? `<img class="post" src="${escH(p.shot)}" alt="Their post (screenshot)">` : '<div class="post none">no screenshot on this one</div>'}<canvas class="head" id="rpHead" width="24" height="24"></canvas><div class="bub" id="rpBub" hidden></div></div>
    ${p.text ? `<div class="ptxt">“${escH(p.text)}”</div>` : ''}
    <div class="ctl"><button id="rpPlay">▶ replay</button><small>${p.voice ? 'your voice' : 'no voice kept'} · ${frameCount(p.frames)} frames${p.link ? ` · <a href="${escH(p.link)}" target="_blank" rel="noopener" style="color:#8fa6c4">open post</a>` : ''}</small></div>`;
  $id('rpPlay').onclick = () => runPin(p);
  setTimeout(() => runPin(p), 60);
  rp.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function runPin(p) {
  stopPlay();
  const st = $id('rpStage'), hd = $id('rpHead'), bub = $id('rpBub'); if (!st || !hd) return;
  const W = st.clientWidth, postEl = st.querySelector('.post'), ph = postEl ? postEl.offsetHeight : 90;
  const restX = 8, restY = Math.min(ph - 30, 140);
  hd.style.transition = 'none'; hd.style.left = (W - 80) + 'px'; hd.style.top = '150px'; bub.hidden = true; bub.textContent = '';
  const hx = hd.getContext('2d'); hx.imageSmoothingEnabled = false;
  const draw = i => { if (p.frames && frameCount(p.frames)) { hx.clearRect(0, 0, 24, 24); hx.drawImage(frameCanvas(p.frames, i), 0, 0); } else { hx.fillStyle = '#555'; hx.fillRect(0, 0, 24, 24); } };
  draw(0);
  requestAnimationFrame(() => { hd.style.transition = ''; hd.style.left = restX + 'px'; hd.style.top = restY + 'px'; });
  st.style.minHeight = (restY + 86) + 'px';
  play = { };
  play.to = setTimeout(() => {
    bub.hidden = false; bub.style.left = (restX + 90) + 'px'; bub.style.top = (restY + 4) + 'px'; bub.style.right = '0';
    let au = null;
    if (p.voice) { try { const bin = b64d(p.voice); play.url = URL.createObjectURL(new Blob([bin], { type: p.vmime || 'audio/webm' })); au = new Audio(play.url); play.au = au; au.play().catch(() => {}); } catch (e) {} }
    const t0 = performance.now(), dur = p.dur || ((p.words.length ? p.words[p.words.length - 1][2] : 3) + 0.5), ts = p.frames ? p.frames.ts.map(v => v / 10) : [];
    const words = p.words || [];
    const tick = () => {
      if (!play) return;
      const t = au && !au.paused && au.currentTime > 0 ? au.currentTime : (performance.now() - t0) / 1000;
      if (ts.length) { let i = 0; while (i + 1 < ts.length && ts[i + 1] <= t) i++; draw(t > ts[ts.length - 1] + 0.4 ? 0 : i); }
      const said = words.filter(w => w[1] <= t).map(w => w[0]).join(' ');
      bub.textContent = said ? said.split(' ').slice(-22).join(' ') : (words.length ? '…' : '(no transcript)');
      if (t < dur + 0.3 && (!au || !au.ended || t < dur)) play.raf = requestAnimationFrame(tick); else { draw(0); }
    };
    tick();
  }, 650);
}

/* ---------- boot ---------- */
function boot() { mountSection(); pinsReady.then(() => { renderMap(); setTimeout(() => pullMine().catch(() => {}), 1500); }); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
FMP._debug = { get pins() { return PINS; }, get terrs() { return TERRS; }, get people() { return PEOPLE; }, setXP(v) { XP = v; ls.set('faceme.xp', XP); renderMap(); }, packFrames, parseLink };
})();
