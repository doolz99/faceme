// Face tracking off the main thread: receives small frames, sends back the 478 face points.
const VENDOR = new URL('../vendor/mediapipe/', self.location.href).href;
const LM_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
let lm = null, lastTs = 0, hl = null, lastHTs = 0;
const HAND_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
// MediaPipe loads its wasm glue with importScripts(), which module workers don't allow ("ModuleFactory not set").
// Load the script ourselves and run it at global scope instead.
self.importScripts = (...urls) => { for (const u of urls) { const x = new XMLHttpRequest(); x.open('GET', u, false); x.send(); if (x.status && x.status >= 400) throw new Error('load failed ' + u); (0, eval)(x.responseText); } };

self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'init') {
    try {
      const v = await import(VENDOR + 'vision_bundle.mjs');
      const fs = await v.FilesetResolver.forVisionTasks(VENDOR + 'wasm');
      const o = d => ({ baseOptions: { modelAssetPath: LM_URL, delegate: d }, runningMode: 'VIDEO', numFaces: 1 });
      // GPU first (much lighter on phones), CPU only if the GPU can't be used from a worker
      let del = 'GPU'; lm = await v.FaceLandmarker.createFromOptions(fs, o('GPU')).catch(() => { del = 'CPU'; return v.FaceLandmarker.createFromOptions(fs, o('CPU')); });
      self.postMessage({ type: 'ready', del });
      // hands too, so neither tracker ever blocks the 3D world
      const ho = d => ({ baseOptions: { modelAssetPath: HAND_URL, delegate: d }, runningMode: 'VIDEO', numHands: 2 }); let hdel = 'GPU';
      v.HandLandmarker.createFromOptions(fs, ho('GPU')).catch(() => { hdel = 'CPU'; return v.HandLandmarker.createFromOptions(fs, ho('CPU')); })
        .then(h => { hl = h; self.postMessage({ type: 'hready', del: hdel }); }).catch(err => self.postMessage({ type: 'herr', message: String(err && err.message || err) }));
    } catch (err) { self.postMessage({ type: 'error', message: String(err && err.message || err) }); }
    return;
  }
  if (m.type === 'hframe') {
    let out = [];
    try { if (hl) { const ts = Math.max(m.ts, lastHTs + 1); lastHTs = ts; const r = hl.detectForVideo(m.bitmap, ts);
      out = ((r && r.landmarks) || []).slice(0, 2).map(L => { const a = new Float32Array(L.length * 3); L.forEach((q, i) => { a[i * 3] = q.x; a[i * 3 + 1] = q.y; a[i * 3 + 2] = q.z; }); return a; }); } } catch (err) {}
    if (m.bitmap && m.bitmap.close) m.bitmap.close();
    self.postMessage({ type: 'hands', hands: out }, out.map(a => a.buffer)); return;
  }
  if (m.type === 'frame') {
    let pts = null;
    try {
      if (lm) {
        const ts = Math.max(m.ts, lastTs + 1); lastTs = ts;
        const r = lm.detectForVideo(m.bitmap, ts), L = r && r.faceLandmarks && r.faceLandmarks[0];
        if (L) { pts = new Float32Array(L.length * 3); for (let i = 0; i < L.length; i++) { pts[i * 3] = L[i].x; pts[i * 3 + 1] = L[i].y; pts[i * 3 + 2] = L[i].z; } }
      }
    } catch (err) { if (m.bitmap && m.bitmap.close) m.bitmap.close(); self.postMessage({ type: 'pts', pts: null, err: String(err && err.message || err) }); return; }
    if (m.bitmap && m.bitmap.close) m.bitmap.close();
    self.postMessage({ type: 'pts', pts }, pts ? [pts.buffer] : []);
  }
};
