/* Build your three years. One cube is one lesson a week. plan.js works out the plan; this file shows it and lets the reader change it.
   Six stacks stand on the plot, the first semester on the right. A tap opens a stack: its courses lie in rows on the plot, and the free ones can be exchanged.
   What does not fit hangs in the air. What is missing is an empty dashed place, because no cube causes it. Coral is never used here.
   The cubes are drawn by model.js, or by flat() where there is no 3D. The page asks for: step (move everything on), scene (what is to be seen), lay (put the words where the cubes are). */
(() => {
'use strict'
const SV = window.SV, doc = document, stop = doc.getElementById('plan'); if (!stop || !SV.plan || !SV.view || !SV.cubes || !SV.page) return
const $ = (s, e = stop) => e.querySelector(s), $$ = (s, e = stop) => [...e.querySelectorAll(s)], el = (t, c, h) => { const e = doc.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e }
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = t => (t = cl(t), t * t * (3 - 2 * t)), part = (t, a, b) => cl((t - a) / (b - a)), mix = (a, b, t) => a + (b - a) * t, m3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), sum = L => L.reduce((a, b) => a + b, 0)
const WORD = JSON.parse($('.words').textContent), P = SV.page, S = P.stops.find(s => s.el === stop), calm = matchMedia('(prefers-reduced-motion:reduce)'), live = () => !P.dead && S.live

/* ---------- the plan ---------- */
const { PL, MAJ, SEM, DAY, SPORT, check } = SV.plan, LEVEL = { 3: 'applied', 4: 'advanced', 5: 'expert' }, KIND = { k0: 0, k1: 1, k2: 2, k3: 4, k4: 1 }, ORDER = [0, 1, 3, 9, 2]      // the colour of a cube, and its order from the bottom of a stack to the top: base, major, second major, free choice
const FREE = 'free-1 free-2 free-3 free-4 free-5 free-6 free-7 free-10 free-9 life-2 life-3 csev-1 hist-1 hist-2 hist-3 hist-4 hist-5 ex-3 sup-1'.split(' ')                               // what one can choose from, in the order of the text
const st = { m: 4, e: 3, maj: ['cs'], ten: false, add: [], pin: null, hold: null, empty: [], own: false }
const suggest = () => { const q = SV.SUGGEST[[st.m, st.e, Object.keys(MAJ).filter(k => st.maj.includes(k)).join('.') + (st.ten && st.maj.includes('cs') ? '.x' : '')].join('-')]; Object.assign(st, { add: q ? q.split(' ') : [], pin: null, hold: null, empty: [], own: false }) }
const name = c => c.n + (c.en ? WORD.english : ''), hours = n => n === 1 ? WORD.hour : `${n} ${WORD.hours}`
let T, R, rows, bad

const trouble = () => {                                           // plan.js says in words what is wrong. Here: which cubes cause it, and how many are missing. One reason at a time: when it is solved the next one shows
  const [one = '', two = ''] = R.bad, over = /^השילוב/.test(one), pair = [one, two].map(b => b.match(/^(למגמת .+?) (צריך .+)$/)), both = pair[0] && pair[1], say = both ? `${pair[0][1]} ו${pair[1][1]} ${pair[0][2]}` : one, look = over ? R.bad.filter(b => /שיעורים בשבוע|מבחנ|והמקסימום/.test(b)) : both ? [one, two] : one ? [one] : [], hang = new Map(), holes = [0, 0, 0, 0, 0, 0], ids = Object.keys(R.at)
  const lift = (id, n = 99) => hang.set(id, Math.max(hang.get(id) || 0, Math.min(n, PL[id].p))), own = id => !R.fix.has(id) ? 2 : MAJ[PL[id].k] || PL[id].k === 'swe' ? 1 : 0, last = L => [...L].sort((a, b) => own(b.id) - own(a.id))      // free choice is looked at first, then the major
  const top = (L, n) => { for (const c of last(L)) if (n > 0) { lift(c.id, n); n -= c.p } }
  let need = 0, english = false
  for (const b of look) {
    const m = b.match(/״(.+?)״/), n = (b.match(/\d+/g) || []).map(Number), s = SEM.findIndex(q => b.startsWith('ב' + q)), id = m && ids.find(i => PL[i].n === m[1]), k = Object.keys(MAJ).find(k => b.startsWith(`למגמת ${MAJ[k]} `)), tests = s < 0 ? [] : R.sem[s].L.filter(c => !c.sem && !c.show && c.id !== 'life-4')
    if (k) ids.filter(i => PL[i].k === k || (k === 'cs' && PL[i].k === 'swe')).forEach(i => lift(i))
    else if (id) lift(id)
    else if (/שיעורים בשבוע/.test(b)) top(R.sem[s].L, n[n.length - 2] - n[n.length - 1])
    else if (/מבחני סיום/.test(b)) last(tests).slice(0, R.sem[s].ex - 7).forEach(c => lift(c.id))
    else if (/באותו שבוע/.test(b)) { const w = {}; for (const c of tests) if (!c.one) (w[c.w] ||= []).push(c); last(Object.values(w).sort((a, b) => b.length - a.length)[0]).slice(0, R.sem[s].busy - 2).forEach(c => lift(c.id)) }
    else if (/והמקסימום/.test(b)) top(ids.filter(i => !R.fix.has(i)).map(i => PL[i]), R.total - 240)
    else if (/^חסרות/.test(b)) need = Math.max(need, n[0])
    else if (/לפחות 4 נקודות/.test(b)) need = Math.max(need, 4 - sum(ids.filter(i => !R.fix.has(i) && !/^(ex|sup)-/.test(i)).map(i => PL[i].p)))
    else if (/באנגלית/.test(b)) { need = Math.max(need, /שני/.test(b) ? 8 : 4); english = true }
  }
  const from = english ? Math.max(2, 5 - T.e) : 0, left = st.empty.filter(q => q.sem >= from).map(q => [q.sem, q.p]); while (need > 0 && left.some(q => q[1] > 0)) for (const q of left) if (need > 0 && q[1] > 0) { holes[q[0]]++; q[1]--; need-- }      // first the places the reader left empty, one after the other, then the lowest stack
  while (need > 0) { let i = from; for (let s = from; s < 6; s++) if (R.sem[s].p + holes[s] < R.sem[i].p + holes[i]) i = s; const n = Math.min(need, 4); holes[i] += n; need -= n }
  return { say: /^חסרות 1 /.test(say) ? WORD.one : over && look[0] ? look[0] + ' ' + one : say, hang, holes }      // too full: first why, then the way out
}
const work = () => {
  const plan = pin => ({ m: LEVEL[st.m], e: st.e, maj: [...st.maj], ten: st.ten, add: [...st.add], ...(pin ? { pin } : {}) }); T = plan(st.hold); R = check(T)
  if (st.hold && R.bad.length) { const t = plan(st.pin), r = check(t); if (r.bad.length < R.bad.length) { T = t; R = r } }      // it does not work like this: then the common courses may move too
  bad = trouble(); said.textContent = bad.say || WORD.ok
  rows = R.sem.map((s, i) => [...s.L.map(c => ({ id: c.id, n: name(c), p: c.p, k: KIND[SV.kind(c, T, R.fix)], free: !R.fix.has(c.id), of: R.fix.has(c.id) ? WORD.subject[c.k] || MAJ[c.k] : '' })), { id: 'sport' + i, n: WORD.sport, p: SPORT, k: 0 }].map((c, n) => [ORDER[c.k], n, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(q => q[2]))
}
const swap = (old, id, sem) => {                                  // the reader takes another course. All others stay where they are
  const pin = {}; for (const x of st.add) if (x !== old && x in R.at && !R.fix.has(x)) pin[x] = R.at[x]
  const hold = { ...R.at }; delete hold[old]; if (id) pin[id] = hold[id] = sem; if (old && id) st.add[st.add.indexOf(old)] = id
  else if (id) { st.add.push(id); const q = st.empty.findIndex(q => q.sem === sem); if (q >= 0) st.empty.splice(q, 1) }
  else { st.add.splice(st.add.indexOf(old), 1); st.empty.push({ sem, p: PL[old].p }) }
  st.pin = pin; st.hold = hold; st.own = true
}

/* ---------- the words on the picture ---------- */
const board = $('.board'), names = $$('.sem', board), panel = el('div', 'inside'), title = el('h3'), count = el('p', 'n'), said = el('p', 'said'), list = el('ul', 'rows'), shut = el('button', 'x', '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M2 2l16 16M18 2L2 18"/></svg>'), layer = doc.querySelector('dialog.semester'), paper = el('canvas')
title.tabIndex = -1; shut.type = 'button'; shut.setAttribute('aria-label', WORD.close); said.setAttribute('role', 'status'); paper.setAttribute('aria-hidden', 'true'); paper.hidden = panel.hidden = true; panel.append(title, count, said, list, shut); board.prepend(paper); board.append(panel)

const colours = $('.legend'), beside = doc.createComment(''); colours.before(beside)
const legend = () => { const to = P.wide && big(); if (to !== board.contains(colours)) to ? board.append(colours) : beside.after(colours) }      // what the colours mean: under the picture on a phone, in the picture on a laptop, where the text has moved on when the stacks stand

/* ---------- where every cube belongs ---------- */
const C = 3.3, STEP = 8.7, NORTH = 40, SMALL = 1.1, X = i => 28 + (2.5 - i) * STEP
const school = [1, 2, 3, 4, 5, 6].map(s => SV.cubes().filter(q => q.s === s).sort((a, b) => (a.fly || 0) - (b.fly || 0) || ORDER[a.kind % 3] - ORDER[b.kind % 3] || a.end[2] - b.end[2] || a.end[1] - b.end[1]))      // the places of the same semester in the finished school, from the bottom to the top
const spot = (i, n) => { const a = n % 4; return [X(i) + (a % 2 ? -.5 : .5) * C, NORTH + (a > 1 ? .5 : -.5) * C, (Math.floor(n / 4) + .5) * C] }, turn = n => ((n * 137 % 11) - 5) * .0022
const cubes = new Map(); let holes = [], tall = [0, 0, 0, 0, 0, 0], cur = -1, o = 0, bed = null                                                                      // cur = the open stack, o = how far it is open, bed = where its rows lie
const FRONT = [[0, -1, 0], [1, 0, 0], [0, 0, 1]], ABOVE = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]
const outline = (L, c, [d, u, v]) => {                            // L = the middles of the empty places. Each is one dashed square, on the side one looks at, so that they can be counted. An edge between two of them is drawn once
  const E = new Map(), h = c / 2, line = (a, b) => { const k = [a, b].map(p => p.map(v => Math.round(v * 20)).join()).sort().join('|'); E.set(k, [...a, ...b]) }
  for (const p of L) { const q = (s, t) => p.map((w, i) => w + (d[i] + u[i] * s + v[i] * t) * h), A = q(-1, -1), B = q(1, -1), D = q(1, 1), F = q(-1, 1); line(A, B); line(B, D); line(D, F); line(F, A) }
  return [...E.values()].flat()
}

const goals = () => {
  const G = new Map(); holes = []; bed = cur >= 0 ? spots(cur) : null; if (bed) list.classList.toggle('low', bed.row < (big() ? 46 : 38))      // low rows: only the names of the courses
  rows.forEach((L, i) => {
    let n = 0; const air = [], small = [], empty = []
    if (i === cur) {
      bed.list.forEach((q, r) => { const y = bed.y(r); for (let j = 0; j < (q.p || 0); j++) { const x = bed.axis + (j + .5) * SMALL, up = q.hang > j; if (q.gap) small.push([x, y, 0]); else G.set(q.id + ':' + j, { at: [x, y, SMALL / 2 + (up ? .3 + .14 * Math.sin(j * 1.7 + r) : 0)], r: up ? .2 * Math.sin(j * 2.6 + r) : turn(j + r) * .6, c: SMALL, k: q.k, i, n: n++ }) } }); holes.push(...outline(small, SMALL, ABOVE)); tall[i] = 0; return
    }
    for (const c of L) { const h = bad.hang.get(c.id) || 0; for (let j = 0; j < c.p; j++) j >= c.p - h ? air.push([c, j]) : G.set(c.id + ':' + j, { at: spot(i, n), r: turn(n), c: C, k: c.k, i, n: n++ }) }
    let h = n; for (; empty.length < bad.holes[i]; h++) if (h % 4 < 2) empty.push(spot(i, h)); holes.push(...outline(empty, C, FRONT)); const free = Math.ceil(h / 4) * 4, z = air.length ? 5.4 + Math.sin(i * 1.7) * 1.2 : 0
    air.forEach(([c, j], m) => { const p = spot(i, free + m); G.set(c.id + ':' + j, { at: [p[0] + Math.sin(i * 2 + m) * .22, p[1], p[2] + z], r: Math.sin(i * 3 + m) * .13, c: C, k: c.k, i, n: n++ }) }); tall[i] = Math.ceil((free + air.length) / 4) * C + z
  })
  return G
}
let flying = false
const aim = (at_once = false) => {                                // every cube gets its new place and flies there
  const G = goals(), quick = at_once || calm.matches, t = performance.now()
  for (const [key, q] of cubes) if (!G.has(key) && !q.gone) Object.assign(q, { a: where(q, t), gone: true, t0: t + (q.n % 5) * 18, d: quick ? 0 : 520 })
  for (const [key, g] of G) {
    const q = cubes.get(key); if (!q || q.gone) { cubes.set(key, { ...g, a: null, b: g, t0: t + (at_once ? 0 : 160 + g.i * 25 + (g.n % 9) * 34), d: quick ? 0 : 700, hop: 0, fall: true, gone: false }); continue }
    const a = where(q, t), far = Math.hypot(...a.at.map((v, i) => v - g.at[i])), near = g.i === cur || q.c !== g.c; Object.assign(q, g, { a, b: g, t0: far > .01 ? t + (near ? (g.n % 40) * 6 : g.i * 25 + g.n * 5) : t, d: quick || far < .01 && a.k === g.k ? 0 : 640, hop: near ? 1.5 : Math.min(7, far * .22), fall: false })
  }
  flying = true
}
const where = (q, t) => {
  const u = q.d > 0 ? cl((t - q.t0) / q.d) : 1; if (q.gone) return { at: [q.a.at[0], q.a.at[1], q.a.at[2] + u * u * 24], r: q.a.r, c: q.a.c * cl((1 - u) * 3), k: q.a.k }
  if (q.fall) return { at: [q.b.at[0], q.b.at[1], q.b.at[2] + (1 - u) * (1 - u) * (q.b.c > 2 ? 26 : 12)], r: q.b.r, c: q.b.c * cl(u * 4), k: q.b.k }
  const k = ease(u); return { at: [mix(q.a.at[0], q.b.at[0], k), mix(q.a.at[1], q.b.at[1], k), mix(q.a.at[2], q.b.at[2], k) + Math.sin(Math.PI * k) * q.hop], r: mix(q.a.r, q.b.r, k), c: mix(q.a.c, q.b.c, k), k: k < .5 ? q.a.k : q.b.k }
}

/* ---------- the camera ---------- */
let W = 0, H = 0, pic = { x: 0, y: 0, w: 0, h: 0 }, from = null, view = null, near = null, way = 1                       // the size of the canvas, the part of it where the picture of the page is, the camera before and now, the camera above the rows
const big = () => W > 600 && H > 480
const fit = (P, az, e, lens, w, h, [l, t, r, b]) => {              // the same as fit() in model/web/views.py: comes near until the points fill the frame. All of the frame in pixels
  const z = [Math.sin(az) * Math.cos(e), Math.cos(az) * Math.cos(e), Math.sin(e)], q = Math.hypot(z[0], z[1]), x = [-z[1] / q, z[0] / q, 0], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], f = lens / 36 * w, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  let at = [28, NORTH, 12], d = 120
  for (let n = 0; n < 60; n++) {
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const p of P) { const s = [p[0] - at[0] - z[0] * d, p[1] - at[1] - z[1] * d, p[2] - at[2] - z[2] * d], k = -dot(s, z), u = w / 2 + f * dot(s, x) / k, v = h / 2 - f * dot(s, y) / k; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) }
    const s = Math.max((u1 - u0) / (r - l), (v1 - v0) / (b - t)), mu = (u1 + u0 - l - r) / 2 * d / f, mv = (v1 + v0 - t - b) / 2 * d / f; at = at.map((c, i) => c + x[i] * mu - y[i] * mv); d *= 1 + (s - 1) * .7; if (Math.abs(s - 1) < 1e-5 && Math.abs(mu) + Math.abs(mv) < 1e-4) break
  }
  return { at, az, e, d, lens, shift: [0, 0] }
}
const pose = q => ({ at: q.at, eye: [q.at[0] + q.d * Math.cos(q.e) * Math.sin(q.az), q.at[1] + q.d * Math.cos(q.e) * Math.cos(q.az), q.at[2] + q.d * Math.sin(q.e)], lens: q.lens, ratio: W / H, shift: q.shift, focus: [.5, .5], contain: 0 })
const put = (q, r) => ({ ...q, lens: q.lens * r.w / W, shift: [-((2 * r.x + r.w) / W - 1) / 2, -(1 - (2 * r.y + r.h) / H) * H / W / 2] })                                                    // the same picture in a part of a larger canvas
const stacks = (w, h) => {                                        // all six stacks. On a laptop with the whole plot under them, on a phone from edge to edge
  const top = Math.max(30, ...tall.filter((_, i) => i !== cur)), Q = [], wide = w > 600 && h > 480; for (let i = 0; i < 6; i++) for (const x of [-1, 1]) Q.push([X(i) + x * C, NORTH - C, 0], [X(i) + x * C, NORTH - C, top], [X(i) + x * C, NORTH + C, top])
  if (wide) for (const x of [-2.4, 58.4]) for (const y of [-2.4, 74.4]) Q.push([x, y, 0]); return fit(Q, Math.PI + (wide ? .14 : .1), wide ? .33 : .28, wide ? 90 : 120, w, h, wide ? [.02 * w, .1 * h, .98 * w, .96 * h] : [12, P.wide ? 14 : Math.max(14, h - 50 - .75 * (w - 24)), w - 12, h - 50])
}
const spots = i => {                                              // the rows of an open stack from top to bottom, and the camera that looks down at them. Every row begins at one line: the cubes to the right of it, the name to the left
  const L = [...rows[i]].reverse().map(c => ({ ...c, hang: bad.hang.get(c.id) || 0 })), gaps = [], n0 = L.filter(c => c.free).length; for (let k = bad.holes[i]; k > 0; k -= 4) gaps.push(Math.min(4, k))
  if (gaps.length) L.splice(n0, 0, ...gaps.map((p, j) => ({ gap: true, p, id: 'gap' + j }))); else if (!demo && R.sem[i].p + 3 <= DAY[i] && R.total + 3 <= 240) L.splice(n0, 0, { more: true, p: 0, id: 'more' })
  const b = big(), low = H < 480, desk = b || P.wide && !low, t = desk ? Math.max(182, .205 * H) : demo ? 40 : Math.max(low ? 58 : 104, said.offsetTop + said.offsetHeight + 14), foot = b ? 124 : demo ? 50 : low ? 46 : 62, n = L.length, row = Math.min((H - t - foot) / n, b ? 62 : 58), px = Math.min(row * .72, b ? 46 : Math.min(31, .072 * W)), a = px / SMALL, e = b ? 1.12 : 1.2, k = a * Math.sin(e), q = row / k, right = b ? (W - 5 * px - 24 - Math.min(340, W * .42)) / 2 : 18
  const u = W - right - 5 * px, m = t + (b || demo ? 0 : 4), half = (n - 1) / 2 * q, axis = Math.min(Math.max(28, u / a + .3), 56 - (W - u) / a), yard = Math.min(Math.max(15, half + (H - m - row * (n - .5)) / k + .3), 35 - half - (m + row / 2) / k)      // so that the border of the plot and the other stacks stay outside the picture
  const y = r => yard + half - r * q, Q = [[axis, y(0), 0], [axis, y(n - 1), 0]], f = fit(Q, Math.PI, e, 170, W, H, [W / 2 - 1e6, m + row / 2, W / 2 + 1e6, m + row * (n - .5)]); f.shift = [-(u - W / 2) / W, 0]
  return { list: L, px, row, right, axis, yard, y, view: f }
}
const blend = (a, b, k) => k <= 0 ? a : k >= 1 ? b : { at: m3(a.at, b.at, k), az: mix(a.az, b.az, k), e: mix(a.e, b.e, k), lens: mix(a.lens, b.lens, k), d: Math.exp(mix(Math.log(a.d / a.lens), Math.log(b.d / b.lens), k)) * mix(a.lens, b.lens, k), shift: m3(a.shift, b.shift, k) }
const camera = () => { const f = blend(from || view, view, ease(way)); return o <= 0 || !near ? f : blend(f, near, ease(o)) }
const measure = () => {                                           // how large is the picture? The cameras follow from it
  const p = $('.pic'), w = p.clientWidth, h = p.clientHeight, [x, y] = layer.open ? [layer.clientWidth, layer.clientHeight] : [w, h]; if (!w || !h || x === W && y === H && w === pic.w && h === pic.h) return false
  W = x; H = y; legend(); board.classList.toggle('big', big()); pic = { x: 0, y: layer.open ? pic.y : 0, w, h }; from = null; way = 1; if (rows) { if (cur >= 0) { aim(true); near = bed.view } view = put(stacks(w, h), pic) } stamp++; tag++; return true
}

/* ---------- one moment of it ---------- */
const lifted = [0, 0, 0, 0, 0, 0], HOP = 760; let over = -1, when = 0, stamp = 0, tag = 1                                       // which stack the mouse is on. How long a stack takes to open
const step = t => {                                               // moves everything on. true = there is more to come
  const dt = Math.min(60, t - when || 16), to = +(cur >= 0); when = t; let on = false
  if (o !== to) { o = calm.matches ? to : cl(o + (to ? 1 : -1) * dt / HOP); on = true }
  if (way < 1) { way = calm.matches ? 1 : Math.min(1, way + dt / 760); on = true }
  for (let i = 0; i < 6; i++) { const g = +(over === i && cur < 0 && o < .02); if (Math.abs(lifted[i] - g) > .004) { lifted[i] = calm.matches ? g : mix(lifted[i], g, 1 - Math.exp(-dt / 80)); on = true } else lifted[i] = g }
  if (flying) { flying = false; const now = performance.now(); for (const [k, q] of cubes) if (now < q.t0 + q.d) flying = true; else if (q.gone) cubes.delete(k); on = true }
  if (on) { stamp++; tag++ } return on
}
const fill = t => {                                               // t = 1: as the plan is now. Below 1 the cubes come out of the school
  const now = performance.now(), out = []
  for (const q of cubes.values()) {
    const w = where(q, now); if (w.c <= .01) continue; let [x, y, z] = w.at, a = w.c, b = w.c, c = w.c, r = w.r; if (q.i !== cur) z += lifted[q.i] * 1.5
    if (t < 1) {
      const h = school[q.i][q.n], s = .34 + q.i * .02 + .2 * Math.min(1, q.n / 40), k = ease(part(t, s, s + .34)), v = 1 - k
      if (h) { x = mix(h.end[0], x, k); y = mix(h.end[1], y, k); z = mix(h.end[2], z, k) + Math.sin(Math.PI * k) * (3 + q.n * .12); a = mix(h.size[0], a, k); b = mix(h.size[1], b, k); c = mix(h.size[2], c, k); r *= k } else { z += v * v * 24; a = b = c = w.c * cl(k * 4) }
    }
    out.push(x, y, z, r, a * .975, b * .975, c * .975, w.k)
  }
  if (t < .8) rows.forEach((L, i) => { for (let k = sum(L.map(c => c.p)); k < school[i].length; k++) { const h = school[i][k], u = part(t, .36, .7); out.push(...h.end.map((v, j) => v + (j === 2 ? u * u * 20 : 0)), 0, ...h.size.map(v => v * .975 * cl((1 - u) * 3)), h.kind % 3) } })      // the school has a cube more than this plan
  return new Float32Array(out)
}
const scene = t => {
  measure(); const base = { cubes: 0, merge: 1, lift: 0, ink: 0, year: -1 }, A = P.view('years'); if (t <= 0) return { pose: A, state: { ...base, reveal: 99, garden: 1, trees: 1 } }
  const b = pose(camera()); return { pose: t >= 1 ? b : P.arc(A, b, ease(part(t, .26, 1))), state: { ...base, reveal: t > .34 ? 0 : 16.5 * (1 - part(t, .03, .34)), garden: 1 - part(t, .02, .2), trees: 1 - ease(part(t, 0, .22)), list: fill(t), noon: ease(o) * ease(part(t, .5, 1)), holes: t >= 1 && !flying && way >= 1 && holes.length ? new Float32Array(holes) : null, tag: tag + '_' + Math.min(1, t) } }
}
const onto = q => { const c = SV.view({ near: 1, far: 900, ...q }, W / H), m = c.M; return p => { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5) * W, (.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5) * H] } }      // from metres to pixels

/* ---------- without 3D: the same cubes from the same camera, drawn flat ---------- */
const TONE = [['#F1D6A9', '#EAC48D', '#B8935F'], ['#3C9184', '#2F8678', '#235F52'], ['#F9F0DE', '#F3E3C7', '#C6B695'], [], ['#AED6C3', '#9BC9B1', '#749E8A']]      // from above, in the sun, in the shade
const hull = P => { P = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = L => { const o = []; for (const p of L) { while (o.length > 1 && (o[o.length - 1][0] - o[o.length - 2][0]) * (p[1] - o[o.length - 2][1]) - (o[o.length - 1][1] - o[o.length - 2][1]) * (p[0] - o[o.length - 2][0]) <= 0) o.pop(); o.push(p) } o.pop(); return o }; return [...half(P), ...half(P.reverse())] }
const flat = (cv, sc) => {
  const d = Math.min(3, devicePixelRatio || 1); cv.width = Math.round(W * d); cv.height = Math.round(H * d); const g = cv.getContext('2d'), at = onto(sc.pose), eye = sc.pose.eye, trace = P => { P.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath() }, shape = (P, f) => { g.beginPath(); trace(P); g.fillStyle = f; g.fill() }
  const dash = (E, colour, gaps) => { g.setLineDash(gaps); g.lineWidth = 1.3; g.strokeStyle = colour; g.beginPath(); for (let i = 0; i < E.length; i += 6) { g.moveTo(...at(E.slice(i, i + 3))); g.lineTo(...at(E.slice(i + 3, i + 6))) } g.stroke(); g.setLineDash([]) }
  g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#F5F2EA'; g.fillRect(0, 0, W, H); shape([[-2.4, -2.4, -.9], [58.4, -2.4, -.9], [58.4, -2.4, 0], [-2.4, -2.4, 0]].map(at), '#F2E8D6'); shape([[-2.4, -2.4, -.9], [-2.4, 74.4, -.9], [-2.4, 74.4, 0], [-2.4, -2.4, 0]].map(at), '#CDC5B5'); shape([[-2.4, -2.4, 0], [58.4, -2.4, 0], [58.4, 74.4, 0], [-2.4, 74.4, 0]].map(at), '#EBE3D3')
  const L = [], q = sc.state.list, low = 1 - .83 * sc.state.noon; for (let i = 0; i < q.length; i += 8) { const [x, y, z, r, a, b, h, k] = q.subarray(i, i + 8), s = Math.sin(r), t = Math.cos(r), P = []; for (const w of [-.5, .5]) for (const [u, v] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) P.push([x + u * a * t - v * b * s, y + u * a * s + v * b * t, z + w * h]); L.push({ P, k, far: Math.hypot(x - eye[0], y - eye[1], z - eye[2]) }) }
  g.beginPath(); for (const { P } of L) trace(hull(P.map(([x, y, z]) => at([x - z * .888 * low, y + z * .92 * low, 0])))); g.fillStyle = 'rgba(110,101,82,.42)'; g.fill()
  dash([[-1.2, -1.2, 0], [57.2, -1.2, 0], [57.2, 73.2, 0], [-1.2, 73.2, 0], [-1.2, -1.2, 0]].flatMap((p, i, A) => i ? [...A[i - 1], ...p] : []), '#8A7C5F', [9, 6])
  L.sort((a, b) => b.far - a.far); for (const { P, k } of L) { const S = P.map(at); for (const [F, tone] of [[[0, 1, 5, 4], 1], [[1, 2, 6, 5], 1], [[2, 3, 7, 6], 2], [[3, 0, 4, 7], 2], [[4, 5, 6, 7], 0]]) { const A = F.map(i => S[i]), area = A.reduce((s, p, i) => { const n = A[(i + 1) % 4]; return s + p[0] * n[1] - n[0] * p[1] }, 0); if (area < 0) { shape(A, TONE[k][tone]); g.lineWidth = .7; g.strokeStyle = 'rgba(60,48,26,.22)'; g.stroke() } } }
  if (sc.state.holes) dash([...sc.state.holes], '#4A4B43', [5, 4])
}

/* ---------- the words on the picture: six names, and the rows of the open stack ---------- */
let demo = false, laid = '', drawn = false, here = 0, early = -1    // demo: the page opened a stack by itself. drawn: flat() draws, not the finished picture. here = the last moment shown, early = a stack that was tapped before it stood
const lay = (t = 1) => {
  here = t; if (t < .7) early = -1; else if (early >= 0 && t >= .97) { const i = early; early = -1; setTimeout(() => open(i)) }
  if (live() && !paper.hidden) { paper.hidden = true; stop.classList.remove('drawn') }      // the 3D has come since: the flat drawing goes
  const still = !live() && !drawn, key = [stamp, W, H, t, still].join(); if (key === laid) return; laid = key; board.classList.toggle('off', t < .97); board.classList.toggle('go', o > 0 && o < 1); if (t < .94) return      // the names come all at once: whoever sees them can tap them
  const far = onto(still ? { contain: 1, focus: [.5, .5], shift: [0, 0], ...SV.PLACES.views.plan[P.wide || W >= 600 ? 'laptop' : 'phone'] } : pose(blend(from || view, view, ease(way)))), k = ease(part(o, .1, .9)), b = big(), bw = Math.min(b ? 116 : 90, (W - 8) / 6), nh = b ? 76 : 48
  names.forEach((e, i) => {                                       // one taps the whole column of a stack, with its name under it. When a stack is open the six names stand in a row at the bottom
    const at = far([X(i), NORTH - C, 0]), w = Math.max(44, far([X(i) + STEP / 2, NORTH - C, 0])[0] - far([X(i) - STEP / 2, NORTH - C, 0])[0]), y = Math.max(0, far([X(i), NORTH, tall[i] || 30])[1] - 14), f = [at[0] - w / 2, y, w, at[1] + (b ? 84 : 47) - y], g = [W / 2 + (2.5 - i) * bw - bw / 2, H - nh - (b ? 28 : 6), bw, nh], q = f.map((v, j) => mix(v, g[j], k))
    e.style.cssText = `left:${q[0].toFixed(1)}px;top:${q[1].toFixed(1)}px;width:${q[2].toFixed(1)}px;height:${q[3].toFixed(1)}px`; e.classList.toggle('open', i === cur)
  })
  panel.style.opacity = part(o, .6, 1); if (!bed || !near) return; const at = onto(pose(near)), edge = at([bed.axis, bed.yard, 0])[0] - (b ? 20 : 12); panel.style.setProperty('--right', Math.max(b ? 40 : 20, bed.right) + 'px')
  ;[...list.children].forEach((li, r) => { li.style.top = at([bed.axis, bed.y(r), SMALL * .55])[1].toFixed(1) + 'px'; li.style.right = (W - edge).toFixed(1) + 'px'; li.style.maxWidth = (edge - 14).toFixed(0) + 'px' })
}
const option = (v, t, on) => { const e = el('option'); e.value = v; e.textContent = t; e.selected = !!on; return e }
const word = (text, label, options, change) => {                  // a green underlined word that can be changed. The list that opens is the one of the phone or the browser itself, so it works with a finger, a keyboard and a screen reader
  const e = el('span', 'word'), s = el('select'), t = el('span'); t.textContent = text; t.setAttribute('aria-hidden', 'true'); s.setAttribute('aria-label', label); s.append(...options); s.onchange = () => change(s.value); e.append(t, s); return e
}
const inside = () => {                                            // the words of the open stack
  if (cur < 0) return; const s = R.sem[cur], sem = cur, used = new Set(st.add), others = keep => FREE.filter(i => i === keep || !used.has(i) && !R.fix.has(i))
  title.textContent = SEM[cur]; count.innerHTML = `<b>${s.p}</b> ${WORD.week}`
  list.replaceChildren(...bed.list.map(q => {
    const li = el('li', q.hang ? 'hang' : q.gap ? 'gap' : q.more ? 'plus' : ''), free = q.free || q.gap || q.more; if (demo || !free) { li.textContent = q.n || (q.gap ? WORD.choose : WORD.add); if (q.of && !q.n.includes(q.of)) li.append(el('i', 'vh', ', '), el('small', '', q.of)); if (q.p) li.append(el('i', 'vh', `, ${hours(q.p)}`)); return li }
    li.append(word(q.n || (q.gap ? WORD.choose : WORD.add), q.free ? `${WORD.swap} ${q.n}, ${hours(q.p)}` : q.gap ? WORD.choose : WORD.add, [...(q.free ? [] : [option('', q.gap ? WORD.choose : WORD.add, true)]), ...others(q.id).map(i => option(i, `${name(PL[i])} · ${hours(PL[i].p)}`, i === q.id)), ...(q.free ? [option('', WORD.leave)] : [])], v => { if (!q.free && !v) return; swap(q.free ? q.id : null, v, sem); change(); (list.children[bed.list.findIndex(q => v ? q.id === v : q.gap || q.more)]?.querySelector('select') || title).focus({ preventScroll: true }) })); return li      // the finger or the keyboard stays with the course that was chosen
  }))
}

/* ---------- the sentence with the choices ---------- */
const picks = Object.fromEntries($$('.word[data-pick]').map(e => [e.dataset.pick, e])), nums = $$('[data-n]'), say = $('.say'), undo = $('.undo'), ten = $('.ten'), second = $('.legend .k3')
const sentence = () => {
  const [a, b] = st.maj, maj = Object.keys(MAJ), put = (k, text, options, change) => { const old = picks[k], had = old.contains(doc.activeElement), e = word(text, WORD.pick[k], options, v => { const y = picks[k].getBoundingClientRect().top; seen = true; change(v); const d = picks[k].getBoundingClientRect().top - y; if (Math.abs(d) > .5) scrollBy({ top: d, behavior: 'instant' }); const under = say.getBoundingClientRect().bottom + 16 - innerHeight; if (bad.say && !P.wide && under > 0) scrollBy({ top: under, behavior: calm.matches ? 'instant' : 'smooth' }) }); e.dataset.pick = k; if (st.maj[1]) e.className += { first: ' c1', second: ' c3' }[k] || ''; picks[k] = e; old.replaceWith(e); if (had) $('select', e).focus({ preventScroll: true }) }
  put('first', MAJ[a], maj.map(k => option(k, MAJ[k], k === a)), v => { st.maj = v === b ? [v, a] : b ? [v, b] : [v]; fresh() })
  put('second', b ? WORD.also + MAJ[b] : WORD.none, [option('', WORD.none, !b), ...maj.filter(k => k !== a).map(k => option(k, WORD.also + MAJ[k], k === b))], v => { st.maj = v ? [a, v] : [a]; fresh() })
  put('ten', WORD.units[+st.ten], WORD.units.map((t, i) => option(i, t, i === +st.ten)), v => { st.ten = !!+v; fresh() })
  put('m', WORD.math[st.m], [3, 4, 5].map(n => option(n, WORD.math[n], n === st.m)), v => { st.m = +v; fresh() }); put('e', WORD.en[st.e], [1, 3, 5].map(n => option(n, WORD.en[n], n === st.e)), v => { st.e = +v; fresh() })
  ten.hidden = !st.maj.includes('cs'); (b === 'cs' ? picks.second : picks.first).after(ten)
}
const numbers = () => {
  const Q = R.sem.map(s => s.p), lo = Math.min(...Q), hi = Math.max(...Q), v = { total: R.total, units: R.units, free: R.free, tests: R.sem.reduce((a, s) => a + s.ex, 0), week: lo === hi ? lo : `<bdi dir="ltr">${lo}–${hi}</bdi>` }; for (const e of nums) e.innerHTML = v[e.dataset.n]
  const text = bad.say || [WORD.ok, ...R.note].join(' '); if (say.textContent !== text) say.textContent = text; undo.hidden = !st.own; second.hidden = st.maj.length < 2
  names.forEach((b, i) => { $('span', b).textContent = Q[i]; b.setAttribute('aria-label', `${SEM[i]}: ${Q[i]} ${WORD.week}`) })
}
const fresh = () => { suggest(); sentence(); change() }           // another major or level: again a plan that was worked out for it
const change = () => {
  const was = camera(); if (!live()) drawn = true; work(); aim(); if (cur >= 0) near = bed.view; view = put(stacks(pic.w, pic.h), pic); from = cur < 0 ? was : null; way = cur < 0 ? 0 : 1; numbers(); inside(); wake()
}

/* ---------- opening and closing ---------- */
let loop = 0, wait = 0, seen = false
const wake = () => { stamp++; if (live() && !layer.open) P.kick(); else if (!loop) loop = requestAnimationFrame(tick) }
const tick = t => {                                               // its own clock: while the layer of a phone is open, and wherever there is no 3D
  loop = 0; if (P.dead && seen) drawn = true; const on = step(t), k = ease(o); measure(); if (layer.open) board.style.clipPath = k < 1 ? `inset(${(pic.y * (1 - k)).toFixed(1)}px 0 ${((H - pic.y - pic.h) * (1 - k)).toFixed(1)}px)` : ''
  draw(on); lay(1); if (layer.open && cur < 0 && o <= 0) return home(); if (on) loop = requestAnimationFrame(tick)
}
const draw = on => {
  if (live()) { if (layer.open || !on) { P.size(W, H, Math.min(devicePixelRatio || 1, on ? 2 : 3)); P.paint(scene(1)) } } else if (drawn) flat(paper, scene(1)); const f = drawn && !live(); paper.hidden = !f; stop.classList.toggle('drawn', f)
}
const open = (i, show = false) => {                               // show = the page opens a stack by itself, once, so that one sees what is in it
  clearTimeout(wait); wait = 0; if (cur === i && demo === show) return close(); if (!live()) drawn = true; seen = true; demo = show; over = -1; panel.hidden = false; board.classList.toggle('demo', show)
  if (!show && !layer.open && (!P.wide || innerHeight < 500)) { const r = $('.pic').getBoundingClientRect(); pic.y = r.top; SV.layer.lay(layer); layer.append(board); if (live()) P.lend(board) }
  cur = i; from = null; way = 1; if (!measure()) { aim(); view = put(stacks(pic.w, pic.h), pic) } near = bed.view; names.forEach((b, j) => b.setAttribute('aria-expanded', j === i && !show)); inside(); if (!show) title.focus({ preventScroll: true }); wake()
}
const close = (back = true) => {                                  // back = the focus returns to the stack that was open
  if (cur < 0) return; const i = cur; clearTimeout(wait); wait = 0; cur = -1; aim(); view = put(stacks(pic.w, pic.h), pic); names.forEach(b => b.setAttribute('aria-expanded', false)); if (back && !demo) names[i].focus({ preventScroll: true }); setTimeout(() => { if (cur >= 0) return; panel.hidden = true; demo = false; board.classList.remove('demo') }, HOP); wake()
}
const home = () => {                                              // the layer of a phone is closed: the picture goes back into the page
  const had = board.contains(doc.activeElement) ? doc.activeElement : null; if (loop) cancelAnimationFrame(loop); loop = 0; $('.pic').append(board); board.style.clipPath = ''; if (live()) P.give($('.pic')); SV.layer.shut(layer); pic.y = 0; measure(); draw(false); lay(1); had?.focus({ preventScroll: true }); wake()      // some cubes may still be on their way
}
layer.addEventListener('close', () => { if (layer.contains(board)) { cur = -1; o = 0; panel.hidden = true; aim(true); home() } names.forEach(b => b.setAttribute('aria-expanded', false)) })      // also when the reader goes back with the phone's own key
layer.addEventListener('cancel', e => { e.preventDefault(); close() }); shut.onclick = close; undo.onclick = () => { suggest(); sentence(); change(); $('select', picks.first).focus({ preventScroll: true }) }
doc.addEventListener('keydown', e => { if (e.key === 'Escape' && cur >= 0 && !layer.open) close() }); stop.addEventListener('focusin', e => { if (!demo && e.target.tagName !== 'H2') seen = true })      // the menu puts the focus on the heading. That is not yet somebody who uses the stacks
const flies = () => board.classList.contains('off') && live() && !layer.open, stand = () => scrollTo({ top: Math.ceil(S.S + S.R + (P.wide ? Math.max(0, S.T - innerHeight) : 0)), behavior: 'instant' })
board.addEventListener('focusin', () => { if (flies()) stand() })   // somebody comes with the keyboard: first the stacks must stand
$('.pic').addEventListener('click', e => {                         // the last cubes still fly, but the stacks can be recognised already: a tap lets them land, then its stack opens
  if (!flies() || here < .7) return; const at = onto(scene(here).pose), x = e.clientX - $('.pic').getBoundingClientRect().left, Q = names.map((_, i) => at([X(i), NORTH, 15])[0]), D = Q.map(q => Math.abs(q - x)), d = Math.min(...D); early = d < .12 * Math.abs(Q[5] - Q[0]) ? D.indexOf(d) : -1; stand()
})
names.forEach((b, i) => { b.onclick = () => open(i); const on = () => { if (over !== i && (matchMedia('(hover:hover)').matches || b.matches(':focus-visible'))) { over = i; if (cur < 0) wake() } }, off = () => { if (over === i) { over = -1; wake() } }; b.onpointerenter = on; b.onfocus = on; b.onpointerleave = off; b.onblur = off })

SV.planner = {
  step, scene, lay, wake, st, change, close, open, get stamp() { return stamp }, get now() { return { T, R, bad, rows, cur, o, view, tall } }, stacks, pose,
  rest(on) { if (on && !seen && !wait && !calm.matches) wait = setTimeout(() => { wait = 0; if (seen) return; open(0, true); wait = setTimeout(() => { wait = 0; if (demo && cur >= 0) close() }, 3800) }, 1600); else if (!on && wait && cur < 0) { clearTimeout(wait); wait = 0 } },      // the reader has arrived and rests: the first stack opens by itself, once
  away() { if (cur >= 0 && !layer.open) close(false) }            // the reader scrolls on
}
suggest(); work(); sentence(); aim(true); measure(); numbers(); new ResizeObserver(() => { if (measure()) wake() }).observe($('.pic')); wake()
})()
