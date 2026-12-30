// Finds the face and cuts out the person, inside the visitor's own browser. Nothing is sent anywhere.
// Face: YuNet (OpenCV, MIT). Cut-out: Longpipe portrait matting, size "large" (Sam Bhattacharyya, MIT). They run on ONNX Runtime Web (Microsoft, MIT).
'use strict';
// The engine asks for up to 4 GB of shared memory, and iPhones refuse that ("Out of memory"). It needs less than 200 MB here, so it gets a smaller limit
const Memory = WebAssembly.Memory; WebAssembly.Memory = function (d) { if (!d || !d.shared || !(d.maximum > 8192)) return new Memory(d); let last; for (const maximum of [8192, 6144, 4096]) try { return new Memory({ ...d, maximum }) } catch (e) { last = e } throw last }; WebAssembly.Memory.prototype = Memory.prototype;
importScripts('ort.wasm.min.js');
const SIZE = { 'ort-wasm-simd-threaded.wasm': 14848852, 'person.bin': 7648546, 'face.onnx': 229738 }, ALL = Object.values(SIZE).reduce((a, b) => a + b);
let got = 0, tools = null;
async function take(name) { for (let i = 0; ; i++) { const before = got; try { return await fetchOne(name) } catch (e) { got = Math.min(got, before); if (i > 2) throw e; await new Promise(r => setTimeout(r, 800 * (i + 1))) } } }
async function fetchOne(name) {
  const r = await fetch(name); if (!r.ok) throw new Error(name + ' ' + r.status); const out = new Uint8Array(SIZE[name]); let p = 0;
  if (!r.body || !r.body.getReader) { out.set(new Uint8Array(await r.arrayBuffer())); got += SIZE[name]; postMessage({ progress: got / ALL }); return out }
  const reader = r.body.getReader(); for (; ;) { const { done, value } = await reader.read(); if (done) break; out.set(value, p); p += value.length; got += value.length; postMessage({ progress: got / ALL }) }
  if (p !== out.length) throw new Error(name + ' is not complete'); return out;
}
const start = file => ort.InferenceSession.create(file, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
function open() {
  return tools ||= (async () => {
    ort.env.logLevel = 'error'; ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = new URL('./', self.location.href).href;
    const [engine, person, face] = await Promise.all(Object.keys(SIZE).map(take)); ort.env.wasm.wasmBinary = engine.buffer; return { face: await start(face), build: unpack(person), shapes: [] };
  })();
}
// person.bin holds the model in two shapes, tall and wide, with one set of weights as 16-bit numbers, so visitors download half as much. This puts one shape back together
function unpack(b) {
  const n = 4 + new DataView(b.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, n))), low = b.subarray(n, n + head.count), high = b.subarray(n + head.count, n + 2 * head.count), value = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) { const e = i >> 10 & 31, m = i & 1023, v = e ? 2 ** (e - 15) * (1 + m / 1024) : 2 ** -24 * m; value[i] = i >> 15 ? -v : v }
  return which => {
    const s = head.shapes[which], from = n + 2 * head.count + (which ? head.shapes[0].rest : 0), rest = b.subarray(from, from + s.rest), out = new Uint8Array(s.total); let w = 0, r = 0, at = 0;
    head.sizes.forEach((c, i) => { const next = s.at[i], f = new Float32Array(c); out.set(rest.subarray(r, r + next - at), at); r += next - at; for (let k = 0; k < c; k++, w++) f[k] = value[low[w] | high[w] << 8]; out.set(new Uint8Array(f.buffer), next); at = next + 4 * c }); out.set(rest.subarray(r), at); return out;
  };
}
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;

// faces as parts of the photo, 0 to 1: score, x, y, w, h. The best one first
async function faces(s, data, w, h) {
  const o = await s.run({ input: new ort.Tensor('float32', data, [1, 3, h, w]) }), L = [];
  for (const st of [8, 16, 32]) {
    const c = o['cls_' + st].data, ob = o['obj_' + st].data, b = o['bbox_' + st].data, e = o['kps_' + st].data, W = w / st;
    for (let i = 0; i < c.length; i++) { const v = Math.sqrt(clamp(c[i]) * clamp(ob[i])); if (v < .6) continue; const q = i % W, r = (i / W) | 0, bw = Math.exp(b[i * 4 + 2]) * st, bh = Math.exp(b[i * 4 + 3]) * st; L.push({ v, x: ((q + b[i * 4]) * st - bw / 2) / w, y: ((r + b[i * 4 + 1]) * st - bh / 2) / h, w: bw / w, h: bh / h, lean: Math.atan2(e[i * 10 + 3] - e[i * 10 + 1], e[i * 10 + 2] - e[i * 10]) }) }
  }
  L.sort((a, b) => b.v - a.v); const same = (a, b) => { const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)), y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)); return x * y > .3 * (a.w * a.h + b.w * b.h - x * y) }, K = []; for (const f of L) if (!K.some(k => same(k, f))) K.push(f); return K;
}
// The model looks at the whole picture, then closer at the shoulders and the head, each time also mirrored. The looks are put together: a mistake of one look disappears, and the head gets a fine edge
// looks = [{ data, tall, box: [x, y, w, h] as parts of the picture, weight }], guard = { x, y, rx, ry, lean } in pixels of the mask: the inside of the face, never cut away
async function cut(T, w, h, looks, guard) {
  const sum = new Float32Array(w * h), part = new Float32Array(w * h);
  for (const l of looks) {
    const [H, W] = l.tall ? [640, 400] : [400, 640], q = W * H, s = await (T.shapes[l.tall ? 0 : 1] ||= start(T.build(l.tall ? 0 : 1))), see = async d => (await s.run({ rgb: new ort.Tensor('float32', d, [1, 3, H, W]) })).alpha.data, m = new Float32Array(3 * q); for (let i = 0; i < 3 * H; i++) for (let x = 0; x < W; x++) m[i * W + x] = l.data[i * W + W - 1 - x];
    const a = Float32Array.from(await see(l.data)), b = await see(m); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a[y * W + x] = (a[y * W + x] + b[y * W + W - 1 - x]) / 2;
    const [bx, by, bw, bh] = l.box, x0 = bx * w, x1 = (bx + bw) * w, y0 = by * h, y1 = (by + bh) * h, fade = .12 * Math.max(x1 - x0, y1 - y0), soft = (v, a, b, end) => Math.min(a > .5 ? v - a : fade, b < end - .5 ? b - v : fade) / fade;
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(h, y1); y++) { const wy = soft(y + .5, y0, y1, h); if (wy <= 0) continue; const v = Math.min(H - 1, Math.max(0, (y + .5 - y0) / (y1 - y0) * H - .5)), v0 = v | 0, v1 = Math.min(H - 1, v0 + 1), fy = v - v0;
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(w, x1); x++) { const g = l.weight * Math.min(wy, soft(x + .5, x0, x1, w)); if (g <= 0) continue; const u = Math.min(W - 1, Math.max(0, (x + .5 - x0) / (x1 - x0) * W - .5)), u0 = u | 0, u1 = Math.min(W - 1, u0 + 1), fx = u - u0, i = y * w + x; sum[i] += g * ((a[v0 * W + u0] * (1 - fx) + a[v0 * W + u1] * fx) * (1 - fy) + (a[v1 * W + u0] * (1 - fx) + a[v1 * W + u1] * fx) * fy); part[i] += g } }
  }
  const a = sum; for (let i = 0; i < a.length; i++) a[i] = clamp(a[i] / part[i]);
  if (guard) { const c = Math.cos(guard.lean), s = Math.sin(guard.lean); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x + .5 - guard.x, Y = y + .5 - guard.y, d = Math.hypot((X * c + Y * s) / guard.rx, (Y * c - X * s) / guard.ry); if (d < 1) { const v = clamp((1 - d) / .12); if (v > a[y * w + x]) a[y * w + x] = v } } }
  return fill(a, w, h, guard);
}
// a hole in the middle of a person is a mistake if it is small or in the head
function fill(a, w, h, guard) {
  const seen = new Uint8Array(w * h), stack = new Int32Array(w * h), small = guard ? .35 * guard.rx * guard.ry : .002 * w * h;
  for (let s = 0; s < a.length; s++) { if (seen[s] || a[s] >= .5) continue; let top = 0, out = false, head = 0; const all = []; stack[top++] = s; seen[s] = 1;
    while (top) { const i = stack[--top], x = i % w, y = (i / w) | 0; all.push(i); if (!x || !y || x === w - 1 || y === h - 1) out = true; if (guard && Math.hypot((x - guard.x) / guard.rx, (y - guard.y) / guard.ry) < 1.45) head++; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < a.length && !seen[j] && a[j] < .5) { seen[j] = 1; stack[top++] = j } }
    if (!out && (all.length < small || head > .7 * all.length)) for (const i of all) a[i] = 1 } return a;
}
onmessage = async e => {
  const { id, kind, data, w, h, looks, guard } = e.data;
  try { const T = await open(); postMessage({ id, working: true }); if (kind === 'face') return postMessage({ id, out: await faces(T.face, data, w, h) }); const a = await cut(T, w, h, looks, guard); postMessage({ id, out: a }, [a.buffer]) } catch (err) { tools = null; got = 0; postMessage({ id, error: String(err && err.message || err) }) }
};
