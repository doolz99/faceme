// Face tracking off the main thread: receives small frames, sends back the 478 face points.
const VENDOR = new URL('../vendor/mediapipe/', self.location.href).href;
const LM_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
let lm = null, lastTs = 0;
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
      lm = await v.FaceLandmarker.createFromOptions(fs, o('CPU'));
      self.postMessage({ type: 'ready' });
    } catch (err) { self.postMessage({ type: 'error', message: String(err && err.message || err) }); }
    return;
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
