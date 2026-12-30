// Opens a photo and prepares it for the cards: finds the face, cuts out the person. Everything happens on the visitor's device.
'use strict';
const Photo = (() => {
  const { canvas, clamp } = Card, ctx = c => c.getContext('2d', { willReadFrequently: true }), hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), lum = (d, i) => d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114;
  const LONG = 1800, FINE = 2400, LOW = .2, HIGH = .8; let worker = null, count = 0, jobs = new Map(), onprogress = () => { }; const LIMIT = 60000, GUARD = .9;
  const pixels = (img, x, y, w, h, tw, th) => { const c = canvas(tw, th), g = ctx(c); g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, w, h, 0, 0, tw, th); return g.getImageData(0, 0, tw, th).data };

  async function open(file) {
    let pic, url = ''; try { pic = await createImageBitmap(file, { imageOrientation: 'from-image' }) } catch (e) { url = URL.createObjectURL(file); try { pic = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('not a picture')); i.src = url }) } catch (x) { URL.revokeObjectURL(url); throw x } }
    const w0 = pic.naturalWidth || pic.width, h0 = pic.naturalHeight || pic.height; if (!w0 || !h0) throw new Error('empty'); const k = Math.min(1, LONG / Math.max(w0, h0)), full = canvas(w0 * k, h0 * k), x = ctx(full); x.imageSmoothingQuality = 'high'; x.drawImage(pic, 0, 0, full.width, full.height);
    const d = pixels(full, 0, 0, full.width, full.height, 64, 64); let clear = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 10) clear++;
    const p = { full, pic, w0, h0, cut: null, back: null, at: null, focus: { x: .5, y: .38, h: 0 }, small: Math.max(w0, h0) < 700, free() { if (p.pic) { if (p.pic.close) p.pic.close(); if (url) URL.revokeObjectURL(url); p.pic = null } } };
    if (clear) { p.ready = clear > 200; const f = canvas(full.width, full.height), fx = ctx(f); fx.fillStyle = '#fff'; fx.fillRect(0, 0, f.width, f.height); fx.drawImage(full, 0, 0); p.full = f } return p;
  }
  function ask(job, send) {
    if (!worker) { worker = new Worker('cut/worker.js'); worker.onmessage = e => { const m = e.data; if (m.progress !== undefined) return onprogress(m.progress); const j = jobs.get(m.id); if (!j) return; if (m.working) { clearTimeout(j.late); j.late = setTimeout(() => { jobs.delete(m.id); j.no(new Error('too slow')) }, LIMIT); return onprogress(1) } clearTimeout(j.late); jobs.delete(m.id); m.error ? j.no(new Error(m.error)) : j.ok(m.out) }; worker.onerror = e => { e.preventDefault(); for (const j of jobs.values()) { clearTimeout(j.late); j.no(new Error(e.message || 'the worker did not start')) } jobs.clear(); stop() } }
    return new Promise((ok, no) => { const id = ++count; jobs.set(id, { ok, no }); worker.postMessage({ id, ...job }, send.map(a => a.buffer)) });
  }
  const stop = () => { if (worker) { worker.terminate(); worker = null } for (const j of jobs.values()) { clearTimeout(j.late); j.no(new Error('stopped')) } jobs.clear() };

  // ---------- the face ----------
  async function face(p) {
    const f = p.full; for (const side of [640, 320]) {
      const k = side / Math.max(f.width, f.height), w = Math.max(64, Math.round(f.width * k / 32) * 32), h = Math.max(64, Math.round(f.height * k / 32) * 32), d = pixels(f, 0, 0, f.width, f.height, w, h), q = w * h, data = new Float32Array(3 * q); for (let i = 0; i < q; i++) { data[i] = d[i * 4 + 2]; data[q + i] = d[i * 4 + 1]; data[2 * q + i] = d[i * 4] }
      const L = await ask({ kind: 'face', data, w, h }, [data]); if (!L.length) continue; const size = o => o.w * o.h * (1 - .6 * Math.abs(o.x + o.w / 2 - .5)), S = [...L].sort((a, b) => size(b) - size(a)).filter((e, i, A) => e.h > .35 * A[0].h), o = S[(p.turn || 0) % S.length]; p.many = S.length; return { x: o.x * f.width, y: o.y * f.height, w: o.w * f.width, h: o.h * f.height, lean: o.lean, all: L.length, others: L.filter(e => e !== o && e.h > .35 * o.h).map(e => ({ x: e.x * f.width, y: e.y * f.height, w: e.w * f.width, h: e.h * f.height })) };
    } return null;
  }
  // only the person stays: loose specks of the background go, and other people who stand apart
  function tidy(a, w, h, seed, others) {
    const id = new Int32Array(w * h), stack = new Int32Array(w * h), size = [0]; let n = 0; for (let s = 0; s < id.length; s++) { if (id[s] || a[s] < .3) continue; id[s] = ++n; let top = 0, c = 0; stack[top++] = s; while (top) { const i = stack[--top], x = i % w; c++; const go = j => { if (!id[j] && a[j] >= .3) { id[j] = n; stack[top++] = j } }; if (x) go(i - 1); if (x < w - 1) go(i + 1); if (i >= w) go(i - w); if (i < a.length - w) go(i + w) } size.push(c) }
    let main = seed ? id[seed] : 0; if (!main) for (let i = 1; i <= n; i++) if (!main || size[i] > size[main]) main = i; const away = new Set(others.map(i => id[i]).filter(i => i && i !== main)); for (let i = 0; i < a.length; i++) if (id[i] !== main && !(id[i] && !away.has(id[i]) && size[id[i]] > .06 * size[main])) { if (id[i]) a[i] = 0 } return main ? size[main] : 0;
  }
  // somebody else touches the person: every part goes to the one whose face and chest are nearer, walking over the picture. A strong edge in the photo counts as a long way
  function split(a, px, w, h, me, others) {
    const s = Math.max(1, Math.round(Math.max(w, h) / 400)), W = Math.ceil(w / s), H = Math.ceil(h / s), n = W * H, A = new Float32Array(n), C = new Float32Array(3 * n), dist = new Int32Array(n).fill(1e9), who = new Int8Array(n).fill(-1), Q = Array.from({ length: 1024 }, () => []), P = [me, ...others].map(f => ({ x: (f.x + f.w / 2) / s, y: (f.y + f.h / 2) / s, rx: f.w / 2 / s, ry: f.h / 2 / s }));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let c = 0; for (let v = y * s; v < Math.min(h, y * s + s); v++) for (let u = x * s; u < Math.min(w, x * s + s); u++) { const q = v * w + u; A[i] += a[q]; for (let z = 0; z < 3; z++) C[3 * i + z] += px[4 * q + z]; c++ } A[i] /= c; for (let z = 0; z < 3; z++) C[3 * i + z] /= c * 255 }
    const face = (p, x, y, k) => ((x - p.x) / p.rx / k) ** 2 + ((y - p.y) / p.ry / k) ** 2 < 1, put = (i, d, l) => { if (d < dist[i]) { dist[i] = d; who[i] = l; Q[d & 1023].push(i) } };
    P.forEach((p, l) => { for (let y = Math.max(0, Math.floor(p.y - p.ry)); y < Math.min(H, p.y + 3.4 * p.ry); y++) for (let x = Math.max(0, Math.floor(p.x - p.rx)); x < Math.min(W, p.x + p.rx); x++) if (face(p, x, y, .95) || y > p.y && Math.abs(x - p.x) < .7 * p.rx && !P.some((q, m) => m !== l && face(q, x, y, 1.2))) put(y * W + x, 0, l) });
    for (let d = 0, idle = 0; idle < 1024; d++) { const q = Q[d & 1023]; if (!q.length) { idle++; continue } idle = 0; for (const i of q) { if (dist[i] !== d) continue; const x = i % W, y = (i - x) / W, l = who[i], f = 700 / P[l].ry; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { if (!u && !v || x + u < 0 || x + u >= W || y + v < 0 || y + v >= H) continue; const j = i + v * W + u; if (A[j] < .04) continue; const c = Math.hypot(C[3 * i] - C[3 * j], C[3 * i + 1] - C[3 * j + 1], C[3 * i + 2] - C[3 * j + 2]); put(j, d + Math.max(1, Math.min(1023, Math.round(f * (u && v ? 1.4 : 1) * (1 + 45 * c + 5 * (1 - A[j]))))), l) } } q.length = 0 }
    const mine = new Float32Array(n); for (let i = 0; i < n; i++) mine[i] = who[i] > 0 ? 0 : 1; const M = blur(blur(mine, W, H, 1), W, H, 1); for (let y = 0; y < h; y++) { const v = clamp((y + .5) / s - .5, 0, H - 1), y0 = v | 0, y1 = Math.min(H - 1, y0 + 1), g = v - y0; for (let x = 0; x < w; x++) { const i = y * w + x; if (!a[i]) continue; const u = clamp((x + .5) / s - .5, 0, W - 1), x0 = u | 0, x1 = Math.min(W - 1, x0 + 1), e = u - x0, m = (M[y0 * W + x0] * (1 - e) + M[y0 * W + x1] * e) * (1 - g) + (M[y1 * W + x0] * (1 - e) + M[y1 * W + x1] * e) * g; a[i] *= clamp((m - .4) / .2) } }
  }
  // where the head is and where the photo's edge cuts the person. All in pixels of the small cut-out
  function shape(a, w, h, f) {
    let x0 = w, x1 = -1, y0 = h, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[y * w + x] > .4) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } if (x1 < 0) return null;
    const edge = X => { let first = -1, n = 0; for (let y = 0; y < h; y++) if (a[y * w + X] > .5) { if (first < 0) first = y; n++ } return n > h * .03 ? first : -1 }, low = (() => { let n = 0; for (let x = 0; x < w; x++) if (a[(h - 2) * w + x] > .5) n++; return n > w * .03 })(), m = { x0, y0, x1: x1 + 1, y1: y1 + 1, l: edge(1), r: edge(w - 2), b: low };
    if (f) {
      const l = Math.max(0, Math.round(f.x - .05 * f.w)), r = Math.min(w - 1, Math.round(f.x + 1.05 * f.w)); let y = clamp(Math.round(f.y + f.h * .2), 0, h - 1), top = y, gap = 0; for (; y >= 0 && gap < h * .012 + 1; y--) { let on = false; for (let x = l; x <= r && !on; x++) on = a[y * w + x] > .5; if (on) { top = y; gap = 0 } else gap++ }
      let s = 0, n = 0; const mx = clamp(Math.round(f.x + f.w / 2), 0, w - 1); for (let y = Math.max(0, Math.round(f.y)); y < Math.min(h, f.y + f.h * .8); y++) { let i = mx, j = mx; while (i > 0 && a[y * w + i - 1] > .5) i--; while (j < w - 1 && a[y * w + j + 1] > .5) j++; s += (i + j) / 2; n++ }
      let flat = 0; for (let x = Math.max(0, Math.round(f.x - f.w)); x < Math.min(w, f.x + 2 * f.w); x++) if (a[w + x] > .5) flat++; return Object.assign(m, { cx: .65 * (f.x + f.w / 2) + .35 * (n ? s / n : f.x + f.w / 2), top, chin: f.y + f.h, fh: f.h, fw: f.w, flat: flat / f.w, t: top <= 1 && flat > .5 * f.w });
    }
    const g = guess(a, w, h); return g && Object.assign(m, g);
  }
  // no face was found, for example from behind: the outline tells where the head ends
  function guess(a, w, h) {
    let y0 = h, y1 = -1, n = 0; const run = new Array(h);
    for (let y = 0; y < h; y++) { let r = [], s = -1; for (let x = 0; x <= w; x++) { const on = x < w && a[y * w + x] > .5; if (on) { n++; if (s < 0) s = x } else if (s >= 0) { if (x - s >= Math.max(2, w * .008)) r.push([s, x]); s = -1 } } run[y] = r; if (r.length) { if (y < y0) y0 = y; if (y > y1) y1 = y } }
    if (n < w * h * .03 || y1 - y0 < 40) return null; const bh = y1 - y0 + 1, wide = [], mid = []; let last = null;
    for (let y = y0; y <= y1; y++) { const r = run[y]; if (!r.length) { wide.push(0); mid.push(last ? (last[0] + last[1]) / 2 : 0); continue } let best = r[0], score = -1; for (const q of r) { const v = last ? Math.min(q[1], last[1]) - Math.max(q[0], last[0]) : q[1] - q[0]; if (v > score) { score = v; best = q } } last = best; wide.push(best[1] - best[0]); mid.push((best[0] + best[1]) / 2) }
    let t = 3; while (t < bh - 1 && wide[t] > 2 * t) t++; let peak = 0, min = 1e9, at = -1, neck = -1; for (let i = 0; i < bh; i++) { const v = wide[i]; if (v > peak) { peak = v; min = 1e9 } else if (v < min) { min = v; at = i } if (min < .88 * peak && v > 1.15 * min && i - at > 1) { neck = at; break } }
    const cut = y0 <= 2 && wide[2] > w * .06; let hh = 2.5 * t; if (neck > 1.7 * t && neck < 3.7 * t) hh = neck; else if (cut) hh = Math.max(2.5 * t, neck > 0 ? neck : 0); hh = clamp(hh, bh * .1, bh); let cx = 0, m = 0; for (let i = Math.round(hh * .25); i < Math.min(bh, Math.round(hh * .75)); i++) { cx += mid[i]; m++ }
    return { cx: m ? cx / m : w / 2, top: y0, chin: y0 + hh, fh: hh / 1.27, fw: hh * .6, t: cut };
  }

  // the photo's own background without the person, soft, from navy to blue
  function backdrop(photo, a, w, h) {
    const k = 128 / Math.max(w, h), sw = Math.max(8, Math.round(w * k)), sh = Math.max(8, Math.round(h * k)), one = canvas(sw, sh), x = ctx(one); x.drawImage(photo, 0, 0, sw, sh); const im = x.getImageData(0, 0, sw, sh), d = im.data;
    for (let y = 0; y < sh; y++) for (let X = 0; X < sw; X++) { let m = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const q = a[Math.min(h - 1, Math.max(0, Math.round((y + .5 + j) / sh * h))) * w + Math.min(w - 1, Math.max(0, Math.round((X + .5 + i) / sw * w)))]; if (q > m) m = q } d[(y * sw + X) * 4 + 3] = m > .05 ? 0 : 255 } x.putImageData(im, 0, 0);
    const soft = pull(one, 1), g = ctx(soft).getImageData(0, 0, sw, sh), v = g.data, all = []; for (let i = 0; i < v.length; i += 4) all.push(lum(v, i)); const s = [...all].sort((p, q) => p - q), lo0 = s[Math.floor(s.length * .04)], hi0 = s[Math.floor(s.length * .96)], mid = (lo0 + hi0) / 2, half = Math.max(45, (hi0 - lo0) / 2), A = hex(Card.C.navy), B = hex(Card.C.blue);
    all.forEach((l, i) => { const t = clamp(.62 + (l - mid) / half * .38, .12, 1); for (let q = 0; q < 3; q++) v[i * 4 + q] = A[q] + (B[q] - A[q]) * t; v[i * 4 + 3] = 255 }); ctx(soft).putImageData(g, 0, 0);
    let out = soft; while (out.width < 540) { const n = canvas(out.width * 2, out.height * 2), nx = ctx(n); nx.imageSmoothingQuality = 'high'; nx.drawImage(out, 0, 0, n.width, n.height); out = n } return out;
  }
  // fills the empty parts of a picture from its neighbours: smaller and smaller copies, laid back from small to big
  function pull(c, first) { const L = [c]; while (Math.min(L[L.length - 1].width, L[L.length - 1].height) > 1) { const p = L[L.length - 1], n = canvas(p.width / 2, p.height / 2), x = ctx(n); x.imageSmoothingQuality = 'high'; x.drawImage(p, 0, 0, n.width, n.height); L.push(n) } const o = canvas(c.width, c.height), x = ctx(o); x.imageSmoothingQuality = 'high'; for (let i = L.length - 1; i >= first; i--) for (let j = i > first + 1 ? 6 : 1; j--;) x.drawImage(L[i], 0, 0, o.width, o.height); return o }

  async function cut(p, tell) {
    onprogress = tell || (() => { }); try { try { return await work(p) } catch (e) { console.warn('first try:', e.message); stop(); if (e.message === 'stopped') throw e; await new Promise(r => setTimeout(r, 1200)); return await work(p) } } catch (e) { stop(); throw e } finally { p.free() }      // a fresh engine for the second try
  }
  async function work(p) {
    const F = p.full, f = await face(p), big = p.w0 / F.width; if (f) { p.focus = { x: (f.x + f.w / 2) / F.width, y: (f.y + f.h / 2) / F.height, h: f.h / F.height }; if (f.h * big < 170) p.small = true }
    // the part of the photo around the person, from the original, so a person far away is still as sharp as possible. A small part is made bigger first: that gives it a smooth edge
    const R = f ? { x: Math.max(0, f.x + f.w / 2 - 2.6 * f.h), y: Math.max(0, f.y - 1.2 * f.h), r: Math.min(F.width, f.x + f.w / 2 + 2.6 * f.h), b: Math.min(F.height, f.y + 5 * f.h) } : { x: 0, y: 0, r: F.width, b: F.height }, rw = R.r - R.x, rh = R.b - R.y, long = Math.max(rw, rh), z = Math.max(Math.min(big, FINE / long), Math.min(4, 1400 / long));
    const c = canvas(rw * z, rh * z), cx = ctx(c); cx.imageSmoothingQuality = 'high'; cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(p.pic, R.x * big, R.y * big, rw * big, rh * big, 0, 0, c.width, c.height);
    const k = Math.min(1100 / long, Math.max(256 / Math.min(rw, rh), f ? 220 / f.h : 900 / long)), w = Math.round(rw * k), h = Math.round(rh * k), q = w * h; let a;
    if (p.ready) { const d = pixels(p.pic, R.x * big, R.y * big, rw * big, rh * big, w, h); a = new Float32Array(q); for (let i = 0; i < q; i++) a[i] = d[i * 4 + 3] / 255 }
    else {
      const looks = [], look = (x0, y0, x1, y1, weight) => { x0 = clamp(x0, 0, rw); x1 = clamp(x1, 0, rw); y0 = clamp(y0, 0, rh); y1 = clamp(y1, 0, rh); const area = (x1 - x0) * (y1 - y0), last = looks[looks.length - 1]; if (last && area > .8 * last.area) { last.weight += weight; return } const tall = y1 - y0 > x1 - x0, tw = tall ? 400 : 640, th = tall ? 640 : 400, n = tw * th, s = pixels(c, x0 * z, y0 * z, (x1 - x0) * z, (y1 - y0) * z, tw, th), data = new Float32Array(3 * n); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) data[j * n + i] = s[i * 4 + j] / 255; looks.push({ data, tall, area, weight, box: [x0 / rw, y0 / rh, (x1 - x0) / rw, (y1 - y0) / rh] }) }; let guard = null; look(0, 0, rw, rh, 1);
      if (f) { const X = f.x + f.w / 2 - R.x, Y = f.y + f.h / 2 - R.y, g = f.h; look(X - 2 * g, Y - 1.7 * g, X + 2 * g, Y + 2 * g, 1.5); look(X - 1.35 * g, Y - 1.35 * g, X + 1.35 * g, Y + g, 2); guard = { x: X * k, y: Y * k, rx: .5 * f.w * k * GUARD, ry: .5 * f.h * k * GUARD, lean: Math.abs(f.lean) < .7 ? f.lean : 0 } }
      a = await ask({ kind: 'cut', w, h, looks, guard }, looks.map(l => l.data));
    }
    const o = f && { x: (f.x - R.x) * k, y: (f.y - R.y) * k, w: f.w * k, h: f.h * k }, spot = (x, y) => clamp(Math.round(y), 0, h - 1) * w + clamp(Math.round(x), 0, w - 1), seed = o ? spot(o.x + o.w / 2, o.y + o.h / 2) : 0; if (o && a[seed] < .5) { p.nobody = true; return p }
    const near = f ? f.others.map(e => ({ x: (e.x - R.x) * k, y: (e.y - R.y) * k, w: e.w * k, h: e.h * k })).filter(e => { const x = e.x + e.w / 2, y = e.y + e.h / 2; return x > 0 && y > 0 && x < w && y < h }) : []; let area = tidy(a, w, h, seed, near.map(e => spot(e.x + e.w / 2, e.y + e.h / 2)));
    const seen = e => { let s = 0, n = 0; for (let y = Math.max(0, Math.floor(e.y)); y < Math.min(h, e.y + e.h); y += 2) for (let x = Math.max(0, Math.floor(e.x)); x < Math.min(w, e.x + e.w); x += 2) { s += a[y * w + x]; n++ } return n ? s / n : 0 }, touch = near.filter(e => !(Math.abs(e.x + e.w / 2 - o.x - o.w / 2) < .8 * o.w && e.y > o.y + o.h && e.h < .8 * o.h) && seen(e) > .06);       // a face printed on the shirt is not another person
    if (touch.length) { split(a, pixels(c, 0, 0, c.width, c.height, w, h), w, h, o, touch); area = tidy(a, w, h, seed, []) } p.touch = touch.length; const m = area > q * .015 ? shape(a, w, h, o) : null; if (!m) { p.nobody = true; return p }

    if (z > 1.2 * big) sharpen(c, z / big);
    // the cut-out in full size, a strip at a time, so a phone needs little memory. In the soft edge the photo shows a mix of the person and the old background: the background's part is taken out
    const mix = unmix(pixels(c, 0, 0, c.width, c.height, w, h), a, w, h, k * (f ? f.h : long / 4)), mc = canvas(w, h), mx = ctx(mc), mi = mx.createImageData(w, h); for (let i = 0; i < q; i++) { mi.data[i * 4] = Math.round(clamp(a[i]) * 255); mi.data[i * 4 + 3] = 255 } mx.putImageData(mi, 0, 0);
    const fx = c.width / w, fy = c.height / h, pad = 6, bx = Math.max(0, Math.floor(m.x0 * fx) - pad), by = Math.max(0, Math.floor(m.y0 * fy) - pad), bw = Math.min(c.width, Math.ceil(m.x1 * fx) + pad) - bx, bh = Math.min(c.height, Math.ceil(m.y1 * fy) + pad) - by, STRIP = 256, part = ctx(canvas(bw, Math.min(bh, STRIP))); part.imageSmoothingQuality = 'high'; p.cut = canvas(bw, bh); const out = ctx(p.cut);
    for (let top = 0; top < bh; top += STRIP) {
      const n = Math.min(STRIP, bh - top), get = s => { part.clearRect(0, 0, bw, STRIP); part.drawImage(s, -bx, -by - top, c.width, c.height); return part.getImageData(0, 0, bw, n) }, I = get(c), O = I.data, M = get(mc).data, A = get(mix.person).data, B = get(mix.behind).data;
      for (let i = 0; i < O.length; i += 4) { const v = clamp((M[i] / 255 - LOW) / (HIGH - LOW)); O[i + 3] = 255 * v; if (v > 0 && v < .99) for (let j = 0; j < 3; j++) O[i + j] = A[i + j] + v * (O[i + j] - v * A[i + j] - (1 - v) * B[i + j]) } out.putImageData(I, 0, top);
    }
    p.base = { photo: c, x: bx, y: by, w, h, o }; finish(p, m); p.auto = { cut: p.cut, at: p.at, map: p.map, x: bx, y: by }; p.back = backdrop(c, a, w, h); p.found = { ...m, faces: f ? f.all : 0 }; return p;
  }
  function blur(s, w, h, r) {
    const t = new Float32Array(s.length), o = new Float32Array(s.length), v = new Float64Array(w); for (let y = 0; y < h; y++) { let g = 0, n = 0; const i = y * w; for (let x = 0; x < r && x < w; x++) { g += s[i + x]; n++ } for (let x = 0; x < w; x++) { if (x + r < w) { g += s[i + x + r]; n++ } if (x > r) { g -= s[i + x - r - 1]; n-- } t[i + x] = g / n } }
    let n = 0; for (let y = 0; y < r && y < h; y++, n++) for (let x = 0; x < w; x++) v[x] += t[y * w + x]; for (let y = 0; y < h; y++) { if (y + r < h) { n++; for (let x = 0; x < w; x++) v[x] += t[(y + r) * w + x] } if (y > r) { n--; for (let x = 0; x < w; x++) v[x] -= t[(y - r - 1) * w + x] } for (let x = 0; x < w; x++) o[y * w + x] = v[x] / n } return o;
  }
  // a small photo that was made bigger looks soft. This gives its lines back a little contrast, nothing else changes
  function sharpen(c, much) { const g = ctx(c), im = g.getImageData(0, 0, c.width, c.height), d = im.data, n = d.length / 4, r = Math.max(1, Math.round(much * .7)), k = Math.min(.85, (much - 1) * .75), s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = lum(d, i * 4); const b = blur(blur(s, c.width, c.height, r), c.width, c.height, r); for (let i = 0; i < n; i++) { const v = k * (s[i] - b[i]); for (let j = 0; j < 3; j++) d[i * 4 + j] += v } g.putImageData(im, 0, 0) }
  // the colours of the person and of the background on both sides of the edge (Forte, "Approximate fast foreground colour estimation", 2021)
  function unmix(px, a, w, h, face) {
    const W = Math.ceil(w / 2), H = Math.ceil(h / 2), n = W * H, A = new Float32Array(n), I = [0, 1, 2].map(() => new Float32Array(n)); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, c = 0; const v = [0, 0, 0]; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const X = 2 * x + i, Y = 2 * y + j; if (X >= w || Y >= h) continue; const q = Y * w + X; c++; s += clamp((a[q] - LOW) / (HIGH - LOW)); for (let z = 0; z < 3; z++) v[z] += px[q * 4 + z] } A[y * W + x] = s / c; for (let z = 0; z < 3; z++) I[z][y * W + x] = v[z] / c }
    const wide = Math.max(4, Math.round(face * .13)), near = Math.max(1, Math.round(face * .015)), a1 = blur(A, W, H, wide), a2 = blur(A, W, H, near), e = 1e-3, out = [canvas(W, H), canvas(W, H)], im = out.map(c => ctx(c).createImageData(W, H)), t = new Float32Array(n), u = new Float32Array(n);
    for (let z = 0; z < 3; z++) {
      const S = I[z]; for (let i = 0; i < n; i++) { t[i] = S[i] * A[i]; u[i] = S[i] * (1 - A[i]) } const f1 = blur(t, W, H, wide), b1 = blur(u, W, H, wide); for (let i = 0; i < n; i++) { const F = a1[i] > e ? f1[i] / a1[i] : S[i], B = 1 - a1[i] > e ? b1[i] / (1 - a1[i]) : S[i]; f1[i] = clamp(F + A[i] * (S[i] - A[i] * F - (1 - A[i]) * B), 0, 255); b1[i] = B; t[i] = f1[i] * A[i]; u[i] = B * (1 - A[i]) }
      const f2 = blur(t, W, H, near), b2 = blur(u, W, H, near); for (let i = 0; i < n; i++) { im[0].data[i * 4 + z] = a2[i] > .02 ? f2[i] / a2[i] : f1[i]; im[1].data[i * 4 + z] = 1 - a2[i] > .02 ? b2[i] / (1 - a2[i]) : b1[i] }
    }
    for (let i = 3; i < 4 * n; i += 4) im[0].data[i] = im[1].data[i] = 255; out.forEach((c, i) => ctx(c).putImageData(im[i], 0, 0)); return { person: out[0], behind: out[1] };
  }
  // where the face is inside the cut-out, and a small map of it
  function finish(p, m) {
    const { photo: c, x, y, w, h } = p.base, fx = c.width / w, fy = c.height / h, d = pixels(p.cut, 0, 0, p.cut.width, p.cut.height, 64, 64); p.map = new Uint8Array(4096); for (let i = 0; i < 4096; i++) p.map[i] = d[i * 4 + 3] > 60 ? 1 : 0;
    p.at = { cx: m.cx * fx - x, top: m.top * fy - y, chin: m.chin * fy - y, fh: m.fh * fy, fw: m.fw * fx, t: m.t, b: m.b, l: m.l < 0 ? -1 : m.l * fy - y, r: m.r < 0 ? -1 : m.r * fy - y };
  }
  // the brush: the whole cut-out on a sheet as big as the photo, and back again. The person stays where they were
  function sheet(p, first) { const s = canvas(p.base.photo.width, p.base.photo.height), q = first ? p.auto : { cut: p.cut, x: p.base.x, y: p.base.y }; ctx(s).drawImage(q.cut, q.x, q.y); return s }
  function settle(p, s) {
    const b = p.base, { w, h, o } = b, d = pixels(s, 0, 0, s.width, s.height, w, h), a = new Float32Array(w * h); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255; const m = shape(a, w, h, o); if (!m) return false;
    const fx = s.width / w, fy = s.height / h, pad = 6, x = Math.max(0, Math.floor(m.x0 * fx) - pad), y = Math.max(0, Math.floor(m.y0 * fy) - pad), cut = canvas(Math.min(s.width, Math.ceil(m.x1 * fx) + pad) - x, Math.min(s.height, Math.ceil(m.y1 * fy) + pad) - y), was = p.at, dx = b.x - x, dy = b.y - y; ctx(cut).drawImage(s, -x, -y);
    p.cut = cut; b.x = x; b.y = y; finish(p, m); Object.assign(p.at, { cx: was.cx + dx, chin: was.chin + dy, fh: was.fh, fw: was.fw, best: was.best }); return true;
  }
  const original = p => { const q = p.auto; p.cut = q.cut; p.at = q.at; p.map = q.map; p.base.x = q.x; p.base.y = q.y };
  return { open, cut, stop, sheet, settle, original };
})();
