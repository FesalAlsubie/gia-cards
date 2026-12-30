// Draws the three GIA announcement cards (1080 x 1350) from the designer's own parts.
'use strict';
const Card = (() => {
  const C = { navy: '#191D32', blue: '#274EEA', deep: '#10288A', soft: '#94ABEE', pale: '#B0C3FB', white: '#FFFFFF' }, W = 1080, H = 1350, U = 18;
  // place of each icon in the official vector file: groups, then x, y, width, height
  const BOX = { horn: [[3], 0, 0, 99.5, 98.1], computer: [[7], 170.6, .3, 125.4, 111.6], trophy: [[4], 392.2, 6, 99.5, 98.3], palm: [[0], 579.1, 11, 143.3, 109.4], page: [[2], 16.2, 190, 101.2, 108.8], spark: [[8], 189.5, 207.4, 86.8, 82.8], pad: [[6], 375.9, 197.4, 116.9, 104.1], cup: [[1], 608.2, 224.2, 83.6, 71.5], pencil: [[5], 103.3, 394.8, 107.1, 95.6], cube: [[9], 289.1, 394.5, 71.7, 71.6] };
  const A = { icon: {}, ground: {} }, isAr = s => /[\u0600-\u06FF]/.test(s), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c };
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('no picture ' + String(src).slice(0, 60))); i.src = src });
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));

  async function prepare() {
    const again = async job => { for (let i = 0; ; i++) try { return await job() } catch (e) { if (i > 2) throw e; await new Promise(r => setTimeout(r, 600 * (i + 1))) } };      // weak mobile internet: try four times
    const get = f => again(async () => { const r = await fetch('assets/' + f); if (!r.ok) throw new Error(f); return r }), font = (name, file, weight) => again(async () => { const f = new FontFace(name, `url(assets/${file})`, { weight }); await f.load(); document.fonts.add(f) });
    const [svg, dots, logo, fade] = await Promise.all([get('icons.svg').then(r => r.text()), get('dots.json').then(r => r.json()), again(() => load('assets/logo_white.png')), again(() => load('assets/fade.png')), font('Pixelify', 'PixelifySans-SemiBold.woff2', '600'), document.fonts.load('400 40px Readex', 'أب Ab'), document.fonts.load('600 40px Readex', 'أب Ab')]);
    Object.assign(A, { dots, logo, fade });
    let sheet = [...new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('#Layer_1-2').children]; if (sheet.length === 1) sheet = [...sheet[0].children];
    A.drawing = (name, body, light, line) => { const [parts, x, y, w, h] = BOX[name], px = name === 'palm' ? 2180 : 1000, st = (c, v) => `.${c}{fill:${v};stroke:${v}}`; return URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${px}" height="${Math.round(px * h / w)}"><style>${st('cls-1', body)}${st('cls-2', light)}${st('cls-3', line)}*{stroke-width:.5}</style>${parts.map(i => new XMLSerializer().serializeToString(sheet[i])).join('')}</svg>`], { type: 'image/svg+xml' })) };
    const paint = async (name, body) => { const [, , , w, h] = BOX[name]; A.icon[name + body] = { w, h, i: await load(A.drawing(name, body, name === 'palm' ? body : C.white, C.navy)) } };
    await Promise.all(Object.keys(BOX).flatMap(n => [paint(n, C.pale), paint(n, C.blue)]));
  }
  function icon(c, name, box, body, x, y) { const k = A.icon[name + body], z = Math.min(box / k.w, box / k.h); c.drawImage(k.i, x - k.w * z / 2, y - k.h * z / 2, k.w * z, k.h * z) }      // centred on x, y
  const rect = (c, colour, x, y, w, h) => { c.fillStyle = colour; c.fillRect(x, y, w, h) };

  // the official fade, blue to navy, with the official grain. Same picture every time, so it is kept
  function ground(c, gh, oy) {
    const key = gh + ',' + oy; if (!A.ground[key]) {
      const f = A.fade, m = canvas(f.width, f.height), mx = m.getContext('2d', { willReadFrequently: true }); mx.drawImage(f, 0, 0); const M = mx.getImageData(0, 0, m.width, m.height).data, g = canvas(W, H), x = g.getContext('2d'), im = x.createImageData(W, H), d = im.data, a = hex(C.navy), b = hex(C.blue);
      let seed = 11; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) >>> 0 }, bell = new Float32Array(65536); for (let i = 0; i < 65536; i++) bell[i] = 7.5 * Math.sqrt(-2 * Math.log((rnd() + 1) / 4294967297)) * Math.cos(2 * Math.PI * rnd() / 4294967296);
      for (let yy = 0, p = 0; yy < H; yy++) { const v = clamp((yy + .5 - oy) / gh * m.height - .5, 0, m.height - 1), y0 = v | 0, y1 = Math.min(y0 + 1, m.height - 1), fy = v - y0;
        for (let xx = 0; xx < W; xx++, p += 4) { const u = (xx + .5) / W * m.width - .5, x0 = u < 0 ? 0 : u | 0, x1 = Math.min(x0 + 1, m.width - 1), fx = u < 0 ? 0 : u - x0, i0 = y0 * m.width, i1 = y1 * m.width, t = ((M[(i0 + x0) * 4] * (1 - fx) + M[(i0 + x1) * 4] * fx) * (1 - fy) + (M[(i1 + x0) * 4] * (1 - fx) + M[(i1 + x1) * 4] * fx) * fy) / 255, n = bell[rnd() >>> 16]; for (let k = 0; k < 3; k++) d[p + k] = a[k] + t * (b[k] - a[k]) + n; d[p + 3] = 255 } }
      x.putImageData(im, 0, 0); A.ground[key] = g;
    }
    c.save(); c.imageSmoothingEnabled = c.getTransform().a < 1; c.drawImage(A.ground[key], 0, 0, W, H); c.restore();
  }
  // the picture closes into navy through the official dots
  function close(c, y0, y1) { const D = A.dots; c.fillStyle = C.navy; if (y1 - y0 > 24) for (let i = 0; i < D.length; i += 3) { const X = D[i] * U + U / 2, Y = y1 - U / 2 - (54 - D[i + 1]) * U; if (X > W + U || Y < y0 || Y > y1) continue; const k = (Y - y0) / (y1 - y0), z = Math.min(U, U * (.22 + .95 * k) * (.55 + .75 * D[i + 2])); if (z >= 5) c.fillRect(X - z / 2, Y - z / 2, z, z) } c.fillRect(0, y1, W, H - y1) }
  // a shadow cut in square steps, like the shadow of the official icons
  function steps(img, w, h, colour) {
    const cw = Math.max(1, Math.ceil(w / U)), ch = Math.max(1, Math.ceil(h / U)), m = canvas(cw * 4, ch * 4), mx = m.getContext('2d'); mx.imageSmoothingQuality = 'high'; mx.drawImage(img, 0, 0, w / U * 4, h / U * 4);
    const s = canvas(cw, ch), x = s.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(m, 0, 0, cw, ch); const d = x.getImageData(0, 0, cw, ch), n = hex(colour); for (let i = 0; i < d.data.length; i += 4) { const on = d.data[i + 3] > 110; d.data[i] = n[0]; d.data[i + 1] = n[1]; d.data[i + 2] = n[2]; d.data[i + 3] = on ? 255 : 0 } x.putImageData(d, 0, 0); return { s, w: cw * U, h: ch * U };
  }
  function person(c, p, at, shadow, S) {
    let img = p.cut, x = at.x, y = at.y, k = at.k;
    if (at.l || at.r || at.b) {          // the photo ends in the middle of the body: that edge breaks into squares, but never on the face
      const o = canvas(W * S, 930 * S), g = o.getContext('2d'); g.scale(S, S); g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, img.width * k, img.height * k); g.globalCompositeOperation = 'destination-out';
      const from = Math.ceil((at.chin + .12 * at.face) / U), bite = (edge, dir) => { for (let j = 0; j < 5; j++) for (let i = Math.max(0, from); i < 52; i++) { const n = Math.abs(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1, z = Math.min(U, U * 1.5 * (1 - (j + .3) / 5) * (.55 + .8 * n)), X = edge + dir * (j + .5) * U; if (z >= 4) g.fillRect(X - z / 2, i * U + (U - z) / 2, z, z) } g.fillRect(Math.min(edge - dir * U, edge + dir * U * .5), from * U, 1.5 * U, 930) }; if (at.b) { const e = y + img.height * k; for (let j = 0; j < 5; j++) for (let i = 0; i < 60; i++) { const n = Math.abs(Math.sin(i * 78.233 + j * 12.9898) * 43758.5453) % 1, z = Math.min(U, U * 1.5 * (1 - (j + .3) / 5) * (.55 + .8 * n)), Y = e - (j + .5) * U; if (z >= 4 && Y - z / 2 > at.chin + .04 * at.face) g.fillRect(i * U + (U - z) / 2, Y - z / 2, z, z) } } if (at.l) bite(x, 1); if (at.r) bite(x + img.width * k, -1); img = o; x = y = 0; k = 1 / S;
    }
    const w = img.width * k, h = img.height * k, q = steps(img, w, h, shadow); c.save(); c.imageSmoothingEnabled = false; c.drawImage(q.s, x - 2 * U, y + U, q.w, q.h); c.restore(); c.drawImage(img, x, y, w, h);
  }

  // ---------- words ----------
  function fit(c, t, weight, size, room, font) { for (; ;) { c.font = `${weight} ${size}px ${font}, Readex, sans-serif`; c.direction = isAr(t) ? 'rtl' : 'ltr'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const m = c.measureText(t), l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight, w = l + r; if (w <= room || size <= 20) return { t, w, l, size, up: m.actualBoundingBoxAscent, down: m.actualBoundingBoxDescent, font: c.font }; size = Math.max(20, Math.min(size - .5, size * room / w)) } }
  function say(c, f, x, y, colour, right) { c.font = f.font; c.fillStyle = colour; c.direction = isAr(f.t) ? 'rtl' : 'ltr'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(f.t, (right ? x - f.w : x) + f.l, y) }
  const face = t => isAr(t) ? 'Readex' : 'Pixelify', low = f => f.size * (isAr(f.t) ? .30 : .35);
  // cards 1 and 2. Built from the bottom up: letters with dots below push the name up instead of touching the position
  function words(c, d, mark) {
    const R = d.lang === 'ar', X = R ? 1008 : 72, top = 1208, h = 78, pad = 34, a = fit(c, d.line, 400, 41, 936, 'Readex'), r = fit(c, d.role, 600, 44, 740, 'Readex'); let n = fit(c, d.name, 600, 160, 936, face(d.name)); const tall = (n.up + n.down) / 168; if (tall > 1) n = fit(c, d.name, 600, n.size / tall, 936, face(d.name));
    const yn = top - Math.max(44, n.down + 26), ya = yn - n.up - 24 - Math.max(8, a.down); say(c, a, X, ya, C.pale, R); say(c, n, X, yn, d.dim ? C.soft : C.white, R);
    const w = r.w + 2 * pad, tx = R ? X - h - w : X + h; rect(c, C.pale, R ? X - h : X, top, h, h); icon(c, mark, h * .74, C.blue, (R ? X - h : X) + h / 2, top + h / 2); rect(c, C.blue, tx, top, w, h); say(c, r, R ? tx + w - pad : tx + pad, top + h / 2 + low(r), C.white, R); return n.size;
  }
  const logo = (c, x, y, w) => c.drawImage(A.logo, x, y, w, w * A.logo.height / A.logo.width);
  // If the person reaches the logo, the logo keeps its own navy block on top
  function reaches(p, at) { const cell = (X, Y) => { const u = Math.floor((X - at.x) / at.k / p.cut.width * 64), v = Math.floor((Y - at.y) / at.k / p.cut.height * 64); return u >= 0 && v >= 0 && u < 64 && v < 64 && p.map[v * 64 + u] }; let hit = false; for (let X = 54; X <= 262 && !hit; X += 13) for (let Y = 42; Y <= 160 && !hit; Y += 13) hit = !!cell(X, Y); return hit }
  function corner(c, p, at) { if (at && reaches(p, at)) rect(c, C.navy, 0, 0, 314, 202); logo(c, 72, 60, 170) }

  // ---------- where the person stands ----------
  // The part of the picture for the person: left, right, need = the body must reach this line, hide = below it the photo's edge is not seen. Then the best place: x = middle of the face, chin, face = its height. low = the chin never goes below this line, dots = a beard should end above this line
  // gap = what it costs if the photo ends above the line: little on cards 1 and 2, because there the navy comes up to the body
  const FREE = { left: 0, right: 1080, need: 872, hide: 822, x: 540, chin: 672, face: 392, low: 778, dots: 798, gap: [2, 18] }, STAND = { palm: FREE, blocks: FREE, squares: { left: 270, right: 1080, need: 811, hide: 806, x: 675, chin: 650, face: 425, low: 740, dots: 806, gap: [5, 7] } };
  // tries many places and sizes and keeps the one with the lowest cost. A cost above 12 means the photo is cut too close to the face for a good cut-out
  function best(p, design) {
    const s = STAND[design], m = p.at, cw = p.cut.width, ch = p.cut.height; if (m.best && m.best[design]) return m.best[design]; let top = null;
    for (let face = 270; face <= 640; face += 10) {
      const k = face / m.fh, size = face > s.face ? 26 : 34, hair = (m.chin - m.top) * k, xs = [s.x]; if (m.l >= 0) xs.push(s.left - 1 + m.cx * k); if (m.r >= 0) xs.push(s.right + 1 - (cw - m.cx) * k);
      for (let chin = 520; chin <= s.low; chin += 8) for (const x of xs) {
        const y = chin - m.chin * k, l = x - m.cx * k, r = l + cw * k, half = m.fw * k / 2; if (x - Math.min(half, m.cx * k) < s.left - 1 || x + Math.min(half, (cw - m.cx) * k) > s.right + 1) continue;       // the whole face stays in the picture
        let cost = size * ((face - s.face) / s.face) ** 2 + 3 * ((chin - s.chin) / 90) ** 2 + 1.8 * (Math.abs(x - s.x) / 100) ** 1.5;
        if (m.t) cost += y > 0 ? 7 + y / 12 : 0; else if (chin - hair < 34) cost += (34 - chin + hair) / 14;                 // the head is cut by the photo: that edge has to leave the picture. A whole head needs some air
        const gap = s.need - (y + ch * k), beard = chin + .12 * face - s.dots; if (gap > 0) cost += s.gap[0] + gap / s.gap[1]; if (beard > 0 && (gap <= 0 || design === 'squares')) cost += beard / 8;
        const side = (first, seen) => { if (first < 0 || !seen) return; const from = y + first * k, long = s.hide - from; if (long > 0) cost += from < chin - .1 * face ? 9 + long / 40 : 1 + long / 90 }; side(m.l, l > s.left); side(m.r, r < s.right);
        if (!top || cost < top.cost) top = { cost, k, x, chin };
      }
    }
    (m.best ||= {})[design] = top || { cost: 99, k: s.face / m.fh, x: s.x, chin: s.chin }; return m.best[design];
  }
  // where the picture closes into navy: the first dots and the last line. If the photo ends higher, for example right below the chin, the navy comes up to it, so nobody floats in the air. The face stays free
  function end(p, design) { const o = best(p, design), last = o.chin + (p.cut.height - p.at.chin) * o.k; if (design === 'squares' || last >= STAND[design].need) return [798, 907]; const y1 = Math.floor(last) - 1; return [Math.max(o.chin + .13 * p.at.fh * o.k, y1 - 109), y1] }
  // the best place, then what the visitor moved
  function place(p, design, adj) {
    const s = STAND[design], m = p.at, o = best(p, design), k = o.k * adj.z, mx = o.x + adj.dx, my = o.chin - m.fh * o.k / 2 + adj.dy, x = mx - m.cx * k, y = my - (m.chin - m.fh / 2) * k, seen = Y => Y >= 0 && y + Y * k < s.hide, behind = m.l >= 0 && x <= s.left + 3 && adj.z === 1 && Math.abs(adj.dx) <= 12;      // behind: card 3 hides the photo's own left edge behind its small squares, until the visitor moves the photo
    return { k, x, y, behind, chin: y + m.chin * k, face: m.fh * k, l: seen(m.l) && !behind && x > 3, r: seen(m.r) && x + p.cut.width * k < s.right - 3, b: m.b && y + p.cut.height * k < (design === 'squares' ? s.need : Math.min(s.need, end(p, design)[1])) - 3 };
  }
  // the photo as it is, in a square
  function framed(c, p, adj, x, y, w, h) { const f = p.full, o = p.focus, cover = Math.max(w / f.width, h / f.height), k0 = Math.max(cover, o.h ? Math.min(cover * 3, h * .46 / (o.h * f.height)) : 0), k = k0 * adj.z, px = o.x * f.width, py = o.y * f.height, ox = clamp(w / 2 - px * k0, w - f.width * k0, 0) + px * (k0 - k) + adj.dx, oy = clamp(h * .46 - py * k0, h - f.height * k0, 0) + py * (k0 - k) + adj.dy; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = C.pale; c.fillRect(x, y, w, h); c.drawImage(f, x + ox, y + oy, f.width * k, f.height * k); c.restore() }

  // ---------- 1: the palm behind you ----------
  function palm(c, d, S) {
    ground(c, 1900, -420); const p = d.photo, at = p && p.cut && place(p, 'palm', d.adj), big = body => { const k = A.icon['palm' + body]; c.drawImage(k.i, -5, 590 - 545 * k.h / k.w, 1090, 1090 * k.h / k.w) };
    if (at) { big(C.pale); person(c, p, at, C.blue, S) }
    else { big(C.blue); block(c, d, C.deep) }
    close(c, ...(at ? end(p, 'palm') : [798, 907])); const s = words(c, d, p ? d.field : 'palm'); corner(c, p, at); return s;
  }
  // no cut-out: the photo in a block. No photo: the icon of the person's field on a block
  function block(c, d, shadow) { const two = !d.photo && d.design === 'blocks', q = d.photo ? 540 : two ? 500 : 468, x = 540 - q / 2, y = two ? 250 : 774 - q; rect(c, shadow, x - 36, y + 36, q, q); if (d.photo) framed(c, d.photo, d.adj, x, y, q, q); else { rect(c, C.pale, x, y, q, q); icon(c, d.field, q * .74, C.blue, 540, y + q / 2) } }
  // ---------- 2: the designer's falling blocks, between you and your background ----------
  const FALL = [[564, 0, 125, 183, 'blue'], [316, 53, 124, 124, 'blue'], [123, 179, 125, 191, 'soft'], [438, 182, 62, 62, 'pale'], [567, 243, 63, 62, 'blue'], [441, 308, 127, 62, 'blue'], [441, 308, 62, 125, 'blue'], [253, 366, 124, 191, 'deep'], [630, 370, 62, 63, 'pale'], [630, 493, 124, 66, 'deep'], [61, 498, 63, 62, 'blue'], [188, 559, 63, 63, 'soft'], [692, 640, 62, 62, 'blue'], [0, 686, 128, 128, 'blue'], [128, 748, 125, 125, 'deep'], [820, 60, 125, 125, 'deep'], [945, 185, 135, 125, 'pale'], [882, 310, 63, 63, 'soft'], [945, 310, 63, 63, 'deep'], [820, 435, 125, 125, 'blue'], [1008, 497, 72, 125, 'soft'], [945, 622, 63, 63, 'blue'], [882, 748, 126, 126, 'deep'], [1008, 811, 72, 63, 'pale']];
  function blocks(c, d, S) {
    const p = d.photo, at = p && p.cut && place(p, 'blocks', d.adj); if (p && p.cut && p.back) { const b = p.back, k = Math.max(W / b.width, 960 / b.height); c.drawImage(b, (W - b.width * k) / 2, (960 - b.height * k) * .35, b.width * k, b.height * k) } else ground(c, 1700, -200);
    for (const [x, y, w, h, col] of FALL) rect(c, C[col], x, y, w, h);
    if (p) { icon(c, d.field === 'trophy' ? 'pad' : 'trophy', 88, C.pale, 882, 122); icon(c, 'palm', 100, C.blue, 1012, 247); if (!at || end(p, 'blocks')[1] > 800) icon(c, d.field === 'computer' ? 'pencil' : 'computer', 92, C.pale, 64, 750) }
    if (at) person(c, p, at, C.navy, S); else block(c, d, C.navy);
    close(c, ...(at ? end(p, 'blocks') : [798, 907])); const s = words(c, d, p ? d.field : 'palm'); corner(c, p, at); return s;
  }
  // ---------- 3: the squares ----------
  function squares(c, d, S) {
    const u = 135, R = d.lang === 'ar', p = d.photo, box = (x, y, w, h, col) => rect(c, C[col], x * u, y * u, w * u, h * u), mark = (n, x, y, s, body, k = .7) => icon(c, n, s * u * k, C[body], (x + s / 2) * u, (y + s / 2) * u); rect(c, C.navy, 0, 0, W, H);
    box(2, 0, 6, 6, 'blue'); c.save(); c.beginPath(); c.rect(2 * u, 0, 6 * u, 6 * u); c.clip(); c.fillStyle = C.deep; const D = A.dots; for (let i = 0; i < D.length; i += 3) { const X = D[i] * U - 279, Y = (57 - D[i + 1]) * U + 9; if (X < 2 * u - U || X > W + U || Y < -U || Y > 640) continue; const z = Math.min(U * 1.02, D[i + 2] * U * 1.25 * clamp(1 - Y / 640)); if (z > .3) c.fillRect(X - z / 2, Y - z / 2, z, z) } c.restore();
    box(0, 2, 2, 2, 'pale'); mark(p ? d.field : d.field === 'pad' ? 'trophy' : 'pad', 0, 2, 2, 'blue'); box(0, 4, 1, 1, 'soft'); box(1, 4, 1, 1, 'deep'); box(0, 5, 1, 1, 'blue'); box(1, 5, 1, 1, 'pale'); mark(d.field === 'spark' ? 'horn' : 'spark', 0, 5, 1, 'pale', .68);
    if (p && p.cut) { const at = place(p, 'squares', d.adj); c.save(); c.beginPath(); c.rect(at.behind ? 2 * u : 0, 0, W, 6 * u); c.clip(); person(c, p, at, C.navy, S); c.restore(); if (!at.behind && reaches(p, at)) box(0, 0, 2, 2, 'navy') } else if (p) framed(c, p, d.adj, 2 * u, 0, 6 * u, 6 * u); else icon(c, d.field, 6 * u * .72, C.pale, 5 * u, 3 * u);
    const X = R ? 1032 : 48, a = fit(c, d.line, 400, 42, 984, 'Readex'), n = fit(c, d.name, 600, 168, 984, face(d.name)), r = fit(c, d.role, 600, 54, 850, 'Readex'); say(c, a, X, 6 * u + 84, C.pale, R);
    box(0, 7, 8, 2, 'blue'); say(c, n, X, 7 * u + (2 * u + n.up - n.down) / 2, d.dim ? C.pale : C.white, R); box(R ? 1 : 0, 9, 7, 1, 'pale'); box(R ? 0 : 7, 9, 1, 1, 'deep'); mark('palm', R ? 0 : 7, 9, 1, 'pale'); say(c, r, X, 9 * u + 85, C.navy, R); logo(c, 47, 135 - 88 * A.logo.height / A.logo.width, 176); return n.size;
  }
  const DESIGNS = { palm, blocks, squares };
  // the part of the picture where the person can be dragged: x, y, width, height
  const AREA = { palm: [0, 0, 1080, 907], blocks: [0, 0, 1080, 907], squares: [0, 0, 1080, 810] };
  function draw(cv, S, d) { const w = Math.round(W * S), h = Math.round(H * S); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h } const c = cv.getContext('2d'); c.setTransform(S, 0, 0, S, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; return DESIGNS[d.design](c, d, S) }
  return { prepare, draw, W, H, AREA, C, canvas, clamp, place, best, iconURL: (n, dark) => dark ? A.icon[n] || (A.icon[n] = A.drawing(n, C.blue, 'none', C.white)) : A.icon[n + C.blue].i.src, designs: Object.keys(DESIGNS) };
})();
