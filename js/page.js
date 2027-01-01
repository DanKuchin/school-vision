/* The page. Scrolling moves one camera through one school. Wherever the camera stands still, a finished picture from exactly the same place lies over the live view.
   Without this file, without WebGL and for readers who asked for less motion the page is complete all the same: the same words, the same pictures. */
(() => {
'use strict'
const SV = window.SV = window.SV || {}, doc = document, root = doc.documentElement
const $ = (s, e = doc) => e.querySelector(s), $$ = (s, e = doc) => [...e.querySelectorAll(s)]
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = t => (t = cl(t), t * t * (3 - 2 * t)), part = (t, a, b) => cl((t - a) / (b - a)), mix = (a, b, t) => a + (b - a) * t, m3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), log = (a, b, t) => Math.exp(mix(Math.log(a), Math.log(b), t))
const WIDE = matchMedia('(min-width:900px) and (min-aspect-ratio:1/1),(orientation:landscape) and (max-height:500px)')      // the same words as in css/site.css
let wide = WIDE.matches

/* ---------- the stops of the page and where they lie ---------- */
const stops = $$('.stop').map((el, i) => ({ i, el, name: el.id, kind: el.dataset.kind, pic: $('.pic', el), text: $('.text', el), col: $('.wall>.col', el), then: $('.then', el), live: false, stays: el.id === 'plan', S: 0, H: 0, P: 0, R: 0, T: 0, L: 0 }))
const byName = Object.fromEntries(stops.map(s => [s.name, s])), num = (el, n) => parseFloat(getComputedStyle(el).getPropertyValue(n)) || 0
let V = innerHeight, y = scrollY, Y = y, moved = 0

const fit = () => {                                               // a text that does not fit beside its picture must not stand still: this stop gets no way to scroll
  wide = WIDE.matches; const q = doc.createElement('div'); q.style.cssText = 'position:absolute;visibility:hidden;height:100svh'; doc.body.append(q); const small = q.offsetHeight || innerHeight; q.remove()
  const b = $('.label'), h = b && $('.col', b.closest('.stop')); if (h) { b.hidden = false; b.hidden = h.getBoundingClientRect().bottom > b.getBoundingClientRect().top && h.getBoundingClientRect().left < b.getBoundingClientRect().right }      // very large text: the words of the first screen need the place
  for (const s of stops) if (s.text) { s.tight = !wide && s.col.offsetHeight + 20 > small - s.pic.offsetHeight; if (wide) { if (s.then) { s.then.style.marginTop = 0; if (s.stays || (root.classList.contains('live') && !s.el.classList.contains('still'))) s.then.style.marginTop = Math.max(0, innerHeight - s.then.offsetTop) + 'px' } s.el.style.setProperty('--t', (s.then ? s.then.offsetTop : s.text.offsetHeight) + 'px') } else if (s.then) s.then.style.marginTop = '' }      // then = the last part of the text. On a laptop it waits below the screen while the picture moves, so the title stays beside the picture, and comes when the reader scrolls on
}
const measure = () => {
  V = innerHeight
  for (const s of stops) { s.S = s.el.getBoundingClientRect().top + scrollY; s.H = s.el.offsetHeight; s.P = s.pic.offsetHeight; s.T = !wide || !s.text ? 0 : s.then ? s.then.offsetTop : s.text.offsetHeight; s.R = root.classList.contains('live') && (s.text || s.name === 'declare') && !s.el.classList.contains('still') ? num(s.el, wide ? '--hold' : '--run') : 0; const p = stops[s.i - 1]; s.L = !wide && s.R && p ? cl(p.H - p.R - p.P - 8, 0, num(s.el, '--lead')) : 0 }      // L: so much earlier the movement may begin on a phone, while the picture still slides in
}

/* ---------- the way of the camera. Metres, z up, north is +y ---------- */
const PLACE = SV.PLACES || { rooms: {}, views: {} }, FULL = { cubes: 0, merge: 1, reveal: 99, garden: 1, trees: 1, lift: 0, ink: 0, year: -1 }, PACK = { street: 'stair' }
const polar = v => { if (v.D) return v; const at = v.at, d = v.eye.map((q, i) => q - at[i]), D = Math.hypot(...d); return { shift: [0, 0], ratio: 1.25, focus: [.5, .5], contain: 0, ...v, to: at, D, el: Math.asin(d[2] / D), az: Math.atan2(d[0], d[1]) } }
const cart = p => ({ ...p, at: p.to, eye: [p.to[0] + p.D * Math.cos(p.el) * Math.sin(p.az), p.to[1] + p.D * Math.cos(p.el) * Math.cos(p.az), p.to[2] + p.D * Math.sin(p.el)] })
const lensMix = (A, B, k) => ({ lens: log(A.lens, B.lens, k), shift: m3(A.shift || [0, 0], B.shift || [0, 0], k), ratio: log(A.ratio || 1.25, B.ratio || 1.25, k), focus: m3(A.focus || [.5, .5], B.focus || [.5, .5], k), contain: mix(A.contain || 0, B.contain || 0, k) })
const arc = (a, b, t) => { a = polar(a); b = polar(b); let d = b.az - a.az; d -= 2 * Math.PI * Math.round(d / 2 / Math.PI); return cart({ ...lensMix(a, b, t), to: m3(a.to, b.to, t), D: log(a.D, b.D, t), el: mix(a.el, b.el, t), az: a.az + d * t }) }      // round the school, never through it
const view = n => polar({ contain: 1, ...PLACE.views[n] })
const over = q => { const d = [q.eye[0] - q.at[0], q.eye[1] - q.at[1]], c = [mix(q.eye[0], q.at[0], .4), mix(q.eye[1], q.at[1], .4)]; return { to: [mix(c[0], 27, .55), mix(c[1], 33, .55), q.z], az: Math.atan2(d[0], d[1]), el: .74, D: 82, lens: 45, shift: [0, 0], ratio: 1.25, focus: [.5, .5], contain: 1 } }      // above the school, behind the later look of the camera, so that the picture never spins

const ROOF = { hall: [6.3, 5.5, 4.4, .25], hall37: [6.3, 5.5, 4.4, .25], mentor: [2.42, 3.35, 2.3, .02] }                         // how high the walls stand while we look in from above, where the ceiling begins, from what height things hang from it, how far from the walls that counts
const dive = (A, q, t) => {                                       // from above, through the open roof, straight down behind its own place, to where the picture was taken
  A = cart(polar(A)); const d = [q.at[0] - q.eye[0], q.at[1] - q.eye[1]], l = Math.hypot(...d), b = d.map(v => -v / l), z = q.z, k = ease(t), kl = ease(part(t, .25, 1))
  const P = [A.eye, [mix(A.eye[0], q.eye[0], .72), mix(A.eye[1], q.eye[1], .72), z + 40], [q.eye[0] + b[0], q.eye[1] + b[1], z + 9], q.eye], w = [(1 - k) ** 3, 3 * (1 - k) ** 2 * k, 3 * (1 - k) * k * k, k ** 3]
  return { ...lensMix(A, q, kl), eye: [0, 1, 2].map(i => w[0] * P[0][i] + w[1] * P[1][i] + w[2] * P[2][i] + w[3] * P[3][i]), at: m3(A.at, q.at, ease(t * 1.5)) }
}
const spline = (K, t) => {                                        // K = [time, value, value ...] in order: one smooth line through all of them
  let i = 1; while (i < K.length - 2 && t > K[i + 1][0]) i++; const p0 = K[i - 1], p1 = K[i], p2 = K[i + 1], p3 = K[Math.min(i + 2, K.length - 1)], h = p2[0] - p1[0], u = cl((t - p1[0]) / h)
  return p1.map((_, c) => { const m1 = (p2[c] - p0[c]) / (p2[0] - p0[0]) * h, m2 = p3 === p2 ? 0 : (p3[c] - p1[c]) / (p3[0] - p1[0]) * h, uu = u * u, u3 = uu * u; return (2 * u3 - 3 * uu + 1) * p1[c] + (u3 - 2 * uu + u) * m1 + (3 * uu - 2 * u3) * p2[c] + (u3 - uu) * m2 }).slice(1)
}
const DOOR = { to: [16.9, 25, 1.9], az: Math.PI, el: .06, D: 15, lens: 26, shift: [0, 0], ratio: 1.25, focus: [.5, .5], contain: 0 }      // in front of the house, at the height of the eyes
const FEET = { stair: [[.6, 16.6, 20.5, 1.66, -8], [.71, 17.0, 24.8, 1.62, -30], [.80, 18.0, 27.4, 1.57, -66], [.90, 18.9, 30.6, 1.52, -103]], street: [[.66, 16.95, 19, 1.62, 0], [.84, 17.05, 23.6, 1.57, 0]] }      // time, x, y, eye height, direction (0 = north, minus = to the left)
const enter = (A, n, t) => {                                      // on foot: down to the square, through the front door, in
  const q = PLACE.rooms[n], K = [], deg = 180 / Math.PI, key = (T, p) => { const c = cart(polar(p)), d = c.at.map((v, i) => v - c.eye[i]), l = Math.hypot(d[0], d[1]); return [T, ...c.eye, Math.atan2(d[0], d[1]) * deg, Math.atan2(d[2], l) * deg, Math.log(c.lens), ...c.shift, Math.log(c.ratio), ...c.focus, c.contain || 0] }
  A = polar(A); for (const s of [0, .3, .6, .85, 1]) K.push(key(s * .5, arc(A, DOOR, s)))
  const e = key(1, q); for (const [T, x, y, z, h] of FEET[n]) { const k = ease(part(T, .5, 1)), a = K[4]; K.push([T, x, y, z, h, ...[5, 6, 7, 8, 9, 10, 11, 12].map(i => mix(a[i], e[i], k))]) } K.push(e)
  for (let i = 1; i < K.length; i++) K[i][4] -= 360 * Math.round((K[i][4] - K[i - 1][4]) / 360)
  if (t >= 1) return { ...q, contain: 0 }
  const p = spline([K[0], ...K], mix(t, ease(t), .5)), h = p[3] / deg, v = p[4] / deg; return { eye: p.slice(0, 3), at: [p[0] + Math.sin(h) * 9, p[1] + Math.cos(h) * 9, p[2] + Math.tan(v) * 9], lens: Math.exp(p[5]), shift: [p[6], p[7]], ratio: Math.exp(p[8]), focus: [p[9], p[10]], contain: p[11] }
}

/* ---------- what is to be seen at each stop. t = 0 to 1 along its way ---------- */
const ups = (list, k, keep = []) => Object.fromEntries(list.map(p => [p, keep.includes(p) ? 1 : cl(k)]))
const inRoom = (n, t, A, keep) => {
  const q = PLACE.rooms[n], open = n === 'roof' || n === 'square', id = PACK[n] || n, [top, ceil, low, edge] = ROOF[n] || [3.62, 3.35, 2.3, .25]
  if (FEET[n]) { const pose = enter(A || (n === 'stair' ? view('years') : over(q)), n, t), at = pose.eye[1]; return { pose, state: { ...FULL, up: ups(n === 'street' ? ['S1', 'S2', 'roof'] : [], 1 - t / .3) }, room: { id, all: part(at, 20.5, 24.2), top: 99, shine: part(at, 24, 26), sky: part(at, 23.6, 25.2) } } }
  if (open) { const pose = t >= 1 ? q : arc(A || over(q), q, ease(t)); return { pose, state: { ...FULL, lift: n === 'square' ? 1 - ease(t / .5) : 0 }, room: { id, all: part(t, .52, .74), top: 99, shine: part(t, .7, .9), sky: part(t, .72, .95) } } }
  const pose = t >= 1 ? q : dive(A || over(q), q, t), z = pose.eye[2] - q.z
  return { pose, state: { ...FULL, up: ups(q.up, t / .42, keep) }, room: { id, all: part(t, .45, .62), top: q.z + (z > ceil ? Math.min(top - .05, z - .4) : z > ceil - .9 ? mix(ceil - .4, top + .5, ease((ceil - z) / .9)) : 99), clip: z > low - .45 ? { out: z > ceil, low: q.z + mix(low, top + .5, ease((low - .1 - z) / .35)), edge } : null, shine: cl((ceil - z) / 1.2), sky: cl((ceil - .2 - z) / .8) } }
}
const SEEN = {
  years: t => ({ pose: view('years'), state: { ...FULL, hop: part(t, .02, .12), cubes: 1 + 219 * part(t, .1, .56), merge: part(t, .62, .8), reveal: t < .78 ? 0 : t >= .98 ? 99 : 16.5 * part(t, .78, .96), garden: part(t, .84, .97), trees: ease(part(t, .84, 1)) } }),
  floors: t => ({ pose: arc(view('years'), view('floors'), ease(t)), state: { ...FULL, lift: ease(t) } }),
  graduates: t => ({ pose: view('graduates'), state: { ...FULL, year: mix(.45, 31.6, t) } }),
  open: t => ({ pose: view('open'), state: { ...FULL, ink: t } }),
  plan: t => SV.planner.scene(t),
  declare: t => SV.wall.scene(t)
}
const seen = (s, t, A, keep) => SEEN[s.name] ? SEEN[s.name](t) : inRoom(s.name, t, A || (s.name === 'square' ? view('floors') : null), keep)
const upwards = s => s.kind === 'room'                             // we leave every room the way we came: up through the open roof, or on foot through the door
const shared = s => { const p = stops[s.i - 1]; return wide && p?.live && upwards(p) && PLACE.rooms[s.name]?.up ? PLACE.rooms[p.name].up.filter(q => PLACE.rooms[s.name].up.includes(q)) : [] }      // from room to room on a laptop these parts stay open
const between = (p, s, a) => {                                    // laptop: from the end of one stop to the beginning of the next
  if (s.name === 'declare') return SV.wall.come(a, small())
  const B = seen(s, 0, null, shared(s)); if (!p?.live || (p.kind === 'room' && !upwards(p))) return B
  if (p.name === 'plan') { const k = ease(a), X = seen(p, 1 - part(a, 0, .72)); return { pose: arc(seen(p, 1).pose, B.pose, k), state: a < .72 ? X.state : B.state } }      // the cubes become the school again
  const A = seen(p, 1); if (p.kind !== 'room') { const k = ease(a), people = A.state.year >= 0 && B.state.year < 0; return { pose: arc(A.pose, B.pose, k), state: { ...B.state, lift: mix(A.state.lift, B.state.lift, k), ink: mix(A.state.ink, B.state.ink, k), ...(people && a < .6 ? { year: A.state.year, people: 1 - a / .6 } : {}) } } }
  const mid = arc(p.name === 'square' ? view('floors') : over(PLACE.rooms[p.name]), B.pose, ease(a)), X = inRoom(p.name, 1 - a, mid, shared(s)); if (p.name === 'square') X.state.lift = 0
  const up = FEET[p.name] || p.name === 'roof' ? Object.fromEntries(Object.entries(B.state.up || {}).map(([k, v]) => [k, v * ease(part(a, .5, .86))])) : { ...B.state.up, ...X.state.up }      // seen from the door or from the roof the house is whole. It opens when we are above it
  return { ...X, state: { ...X.state, up, year: B.state.year } }
}

/* ---------- the live view ---------- */
let E = null, M = null, dead = !root.classList.contains('live'), canvas = null, stage = dead ? null : doc.createElement('div'), holder = null, snap = null, snapOf = null, last = '', dirty = false, frames = [], grade = 0, fresh = 0
const packs = {}, PAGE = [245 / 255, 242 / 255, 234 / 255], alive = s => !dead && !!M && (s.kind === 'model' ? s.name !== 'opening' && (s.name !== 'plan' || !!SV.planner) && (s.name !== 'declare' || !!SV.wall) : s.kind === 'room' && !!packs[PACK[s.name] || s.name]?.room)
const density = rest => Math.min(devicePixelRatio || 1, rest && !grade ? 3 : [2, 1.5, 1][grade])
const size = (w, h, d) => { const W = Math.round(w * d), H = Math.round(h * d); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H } }
const paint = sc => {
  const g = E.g, W = canvas.width, H = canvas.height, cam = SV.view({ near: sc.room ? .08 : 1, far: 700, ...sc.pose }, W / H), r = sc.room, k = r && r.all > 0 ? packs[r.id]?.room : null; E.drawn = 0
  g.clearColor(...PAGE, 1); g.viewport(0, 0, W, H); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT)
  if (!(k && r.all >= 1 && r.sky >= 1)) M.draw({ ...sc.state, px: W / canvas.clientWidth || 1 }, cam, [0, 0, W, H])
  if (k) { g.clear(g.DEPTH_BUFFER_BIT); E.drawRoom(k, cam, r); if (r.sky > 0) E.drawOutside(k, cam, Math.min(r.all, r.sky)) }
}

/* where are we? the stop, its progress, and what the canvas has to show */
const REST = s => s.name === 'declare' ? 1 : !wide ? .94 : s.stays ? .6 : .78                  // the last part of the way nothing moves. Longer where the reader has something to do
const now = at => {
  let i = 0
  if (wide) {
    while (i < stops.length - 1 && at >= stops[i + 1].S - V) i++
    const s = stops[i], p = stops[i - 1], a = cl((at - s.S + V) / V), long = Math.max(0, s.T - V), r = s.R ? (s.name === 'graduates' || s.stays ? cl((at - s.S) / (long + s.R)) : cl((at - s.S - long) / s.R)) : +(at >= s.S), t = cl(r / REST(s))
    if (s.live) return a < 1 ? { s, p, t: 0, key: s.name + 'a' + a.toFixed(4), scene: () => between(p, s, a) } : { s, t, key: s.name + t.toFixed(4), scene: () => seen(s, t, null, shared(s)), rest: t >= 1 }
    return p?.live && a < 1 ? { s: p, t: 1, key: p.name + '1.0000', scene: () => seen(p, 1), leaving: true } : { s, t }
  }
  while (i < stops.length - 1 && at >= (!i ? -1 : stops[i].stays ? stops[i].S + stops[i].H - 1 : stops[i].S + stops[i].R + stops[i].P)) i++                                    // the picture above is covered: the live view goes on to the next one
  const s = stops[i], r = s.R ? cl((at - s.S + s.L) / (s.R + s.L)) : +(at >= s.S), t = cl(r / REST(s))
  return s.live ? { s, t, key: s.name + t.toFixed(4), scene: () => seen(s, t), rest: t >= 1 } : { s, t }
}

const small = () => byName.years?.pic.offsetWidth || 0                // laptop: the width of the picture beside the words
const join = () => {                                              // the camera follows the finger softly. But where the painted wall becomes the page it must be exactly on time
  const s = byName.declare; if (!s?.live) return Y; const e = s.S + s.R, at = mix(Y, y, ease(1 - Math.abs(y - e) / (.6 * V))); return y >= e && y < s.S + s.H ? Math.max(at, e) : at
}
const settle = () => {                                            // which stops are live. A stop only changes while nobody sees it
  let changed = false
  for (const s of stops) if (s.kind === 'model' || s.kind === 'room') {
    if (s.name === 'opening') continue
    const below = s.S > y + V + 40, gone = s.S + s.H < y - 40; if (!below && !(gone && dead)) continue
    const can = !s.tight && alive(s), run = !s.tight && !dead && (can || s.S > y + 2.2 * V)
    if (can !== s.live) { s.live = can; s.el.classList.toggle('on', can); if (snapOf === s) drop() }
    if (below && run === s.el.classList.contains('still')) { s.el.classList.toggle('still', !run); changed = true }
  }
  if (changed) measure()
}
const park = () => { for (const s of stops) if (!s.live && s.R && (s.kind === 'room' || s.kind === 'model') && Math.abs(s.S - y) < 3) { s.el.classList.add('still'); measure(); last = '' } }      // reached by a jump, before it is loaded: then it must not stand still
const drop = () => { if (snapOf) { snap.remove(); snapOf = null } }
const photograph = s => {                                         // phone: the first frame of the next stop, taken with the same camera while nobody looks
  if (!snap) { snap = doc.createElement('canvas'); snap.className = 'gl snap'; snap.setAttribute('aria-hidden', 'true') }
  const w = s.pic.clientWidth, h = s.pic.clientHeight, W0 = canvas.width, H0 = canvas.height; size(w, h, density(true)); paint(seen(s, 0)); snap.width = canvas.width; snap.height = canvas.height; snap.getContext('2d', { alpha: false }).drawImage(canvas, 0, 0); $('picture', s.pic).before(snap); snapOf = s; canvas.width = W0; canvas.height = H0; last = ''
}

let raf = 0, before = 0, asked = -1, lent = false, touched = false
const kick = () => { moved = performance.now(); if (!raf) raf = requestAnimationFrame(tick) }
const tick = time => {
  raf = 0; if (lent) return; y = scrollY; const dt = Math.min(100, time - before || 16); before = time; Y = Math.abs(y - Y) > 1.6 * V ? y : mix(y, Y, Math.exp(-dt / 65)); if (Math.abs(y - Y) < .4) Y = y
  chapter(); park(); film(); fade(); leave(); if (dead || !E) { if (Y !== y) raf = requestAnimationFrame(tick); return }
  settle(); const f = now(Math.max(join(), 0)), s = f.s, home = wide ? stage : s.live ? s.pic : null, G = SV.planner, D = byName.declare?.live ? byName.declare : null, mine = !!G && s.name === 'plan' && s.live && !f.leaving, busy = !!G && !!byName.plan?.live && G.step(time), going = busy || Y !== y      // busy: also when the reader has already gone on, an open stack still closes
  if (home && holder !== home) {
    if (!wide && holder && snapOf !== holder.stop && holder.stop?.live && holder.stop.i > s.i) { drop(); photograph(holder.stop) }                                    // going up: the stop below keeps its first frame
    home.prepend(canvas); holder = home; home.stop = s; last = ''
  }
  if (!wide) { const n = stops[s.i + 1]; if (n?.live && snapOf !== n && n.S < y + 3 * V) { drop(); photograph(n) } }      // also during a quick swipe: the next picture must never come up empty
  for (const q of stops) if (q.live) { q.el.classList.toggle('rest', q.kind === 'room' && q === s && !!f.rest && !f.leaving); q.el.classList.toggle('gone', wide && (q.i < s.i || !!f.leaving)) }
  if (stage) stage.classList.toggle('full', wide && s === D && !f.leaving); if (D && s !== D) SV.wall.lay(s.i > D.i ? null : { wall: 0 })
  if (f.scene && home) {
    const rest = !going, w = home.clientWidth, h = home.clientHeight, cover = f.rest && s.kind === 'room' && s.shownAt && time - s.shownAt > 400, key = f.key + (busy || mine || stops[s.i - 1]?.name === 'plan' && G ? '#' + G.stamp : '') + w + 'x' + h + (rest && !cover ? 'r' : '')
    if (f.rest && !s.shownAt) s.shownAt = time; if (!f.rest) s.shownAt = 0
    if (key !== last && !(cover && last)) { size(w, h, density(rest)); const sc = f.scene(); paint(sc); last = key; if (s === D) SV.wall.lay(sc); if (snapOf === s) drop(); if (s.name === 'graduates') count(f.t); if (going) pace(dt, time) }
  }
  if (G && byName.plan?.live) { G.lay(mine ? f.t : 0); G.rest(mine && !!f.rest && Y === y); if (!mine || !f.rest) G.away() }
  if (going) raf = requestAnimationFrame(tick)
  if (y > 40) touched = true; if (touched && (dirty || s.i !== asked)) { dirty = false; asked = s.i; fetchNext() }              // every new stop asks for the rooms that come after it. Nobody pays for a room before the first scroll
}
const pace = (dt, time) => {                                      // too slow on this device? first fewer pixels, then finished pictures only
  if (time - fresh < 500) return; frames.push(dt); if (frames.length < 50) return
  const m = frames.slice(10).sort((a, b) => a - b)[20]; frames = []; if (m > 50) { if (++grade > 2) quit(); last = '' }
}
const quit = () => { dead = true; lent = false; leave(); for (const s of stops) { s.live = false; s.el.classList.remove('on', 'rest') } canvas?.remove(); drop(); holder = null; SV.wall?.lay(null); stage.classList.remove('full'); settle(); const w = $('button.walk'), d = $('dialog.tour'); if (w) w.hidden = true; if (d?.open) shut(d); SV.planner?.wake() }

/* ---------- loading: first the model, then room by room, always the next one the reader will reach ---------- */
const quiet = SV.quiet = async (most = 2500) => { const t = performance.now(); while (performance.now() - moved < 160 && performance.now() - t < most) await new Promise(r => setTimeout(r, 50)); await new Promise(r => requestAnimationFrame(r)) }
let busy = false
const fetchNext = async () => {
  if (dead || !M) return; if (busy) { dirty = true; return }
  if (!M.full) { busy = M.full = true; try { await M.furnish(); last = ''; snapOf = null; kick() } catch (e) { SV.trouble = String(e); if (!/ 404$/.test(e.message)) setTimeout(() => { M.full = false; dirty = true; kick() }, 10000) } busy = false }      // first the furniture of the small school
  const here = now(y).s.i, names = [...new Set(stops.filter(s => s.kind === 'room').sort((a, b) => (a.i < here ? 40 + here - a.i : a.i - here) - (b.i < here ? 40 + here - b.i : b.i - here)).map(s => PACK[s.name] || s.name))]
  const next = names.slice(0, 3).find(n => !packs[n]); for (const n of names.slice(5)) if (packs[n]?.room) { const U = stops.filter(s => s.kind === 'room' && (PACK[s.name] || s.name) === n); if (U.some(s => s.S < y + 2 * V && s.S + s.H > y - V)) continue; for (const s of U) { s.live = false; s.el.classList.remove('on', 'rest'); if (snapOf === s) drop() } packs[n].room.free(); delete packs[n] }
  if (!next) return; busy = true; packs[next] = {}
  try { packs[next].room = await E.loadRoom(`3d/${next}/${next}`); fresh = performance.now(); frames = [] } catch (e) { packs[next].failed = true; SV.trouble = String(e); if (!/ 404$/.test(e.message)) setTimeout(() => { delete packs[next]; dirty = true; kick() }, 10000) }      // a lost request is tried again
  busy = false; settle(); dirty = true; kick()
}
const need = async id => {                                         // the free walk wants this room now
  while (busy) await new Promise(r => setTimeout(r, 60)); if (packs[id]?.room) return true; if (dead) return false; busy = true; packs[id] = {}
  try { packs[id].room = await E.loadRoom(`3d/${id}/${id}`) } catch (e) { packs[id].failed = true; SV.trouble = String(e) }
  busy = false; return !!packs[id].room
}
const lend = el => { lent = true; drop(); el.prepend(canvas) }, give = home => { lent = false; if (home && canvas) { home.prepend(canvas); holder = home } else { canvas?.remove(); holder = null } last = ''; kick() }
const boot = async () => {
  canvas = doc.createElement('canvas'); canvas.className = 'gl'; canvas.setAttribute('aria-hidden', 'true'); E = SV.engine(canvas); if (!E) return quit()
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); quit() })
  try {
    const [l, t, l2] = await Promise.all([SV.picture('3d/lut.png'), SV.picture('3d/tiles.webp'), SV.picture('3d/lut_model.png')]); await quiet(); await E.shared(l, t); await quiet()
    M = await SV.model(E, '3d/model/model', E.table(l2)); fresh = performance.now()
  } catch (e) { SV.trouble = String(e); return quit() }
  settle(); dirty = true; kick()
}
if (stage) { stage.className = 'stage'; doc.body.prepend(stage) }
const layout = () => { fit(); if (stage) { stage.style.width = wide ? small() + 'px' : ''; stage.hidden = !wide } SV.wall?.fit(); measure(); last = ''; if (wide) drop(); kick() }

/* ---------- small things that move ---------- */
const count = t => { const n = Math.floor(cl(mix(.45, 31.6, t), 1, 30)); if (n !== count.n) { count.n = n; for (const q of $$('.count .y')) q.textContent = n; for (const q of $$('.count .g')) q.textContent = (n * 100).toLocaleString('en-US') } }
const calm = dead && matchMedia('(prefers-reduced-motion:reduce)').matches
const film = () => {                                              // chapter 2: 37 of 100 chairs turn away, once, by themselves. If the film cannot play, the picture shows how it ends
  const s = byName.hall37; if (!s || calm || s.done) return
  if (!s.film && s.S < y + 3 * V && s.S > y + 60 && s.el.dataset.film) { const v = s.film = doc.createElement('video'); Object.assign(v, { muted: true, playsInline: true, preload: 'auto', src: s.el.dataset.film }); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.disableRemotePlayback = true; v.className = 'film'; v.oncanplaythrough = () => { if (!v.isConnected && s.S > scrollY + innerHeight - 60) s.pic.append(v) } }
  if (s.film?.isConnected && y > s.S - .22 * V) { s.done = true; setTimeout(() => s.film.play().catch(() => s.film.remove()), 700) } else if (s.film && !s.film.isConnected && y > s.S - V + 60) s.done = true
}
const fade = () => {                                              // the last chapter: the school is still a drawing, only two chairs, a table and one hour are real. As the reader scrolls, the place appears
  const s = byName.hour; if (!s || calm || !s.el.dataset.over) return
  if (!s.over && s.S < y + 4 * V) { const o = s.over = $('picture', s.pic).cloneNode(true), n = s.el.dataset.over, name = q => q.replaceAll('/hour-', `/${n}-`), m = $('img', o); for (const q of $$('source', o)) q.srcset = name(q.srcset); m.alt = ''; m.loading = 'eager'; m.src = name(m.getAttribute('src')); o.className = 'turn'; o.setAttribute('aria-hidden', 'true'); m.decode().then(() => { s.ready = true; kick() }).catch(() => {}) }
  if (s.ready && !s.over.isConnected && (s.S > y + V - 40 || s.S + s.H < y)) s.pic.append(s.over)                                          // only while nobody sees it
  if (s.over?.isConnected) { const r = s.R ? cl((y - s.S - (wide ? Math.max(0, s.T - V) : 0)) / s.R) : 1, k = (1 - ease(part(r, .12, .86))).toFixed(3); if (s.k !== k) s.over.style.opacity = s.k = k }
}
const leave = () => {                                             // laptop: the drawn school grows over the place of these words. So they go first
  const s = byName.open, D = byName.declare; if (!s?.text || !D) return
  const o = wide && D.live && !dead ? 1 - part(Y, D.S - .8 * V, D.S - .66 * V) : 1; if (s.o !== o) s.text.style.opacity = (s.o = o) < 1 ? o.toFixed(2) : ''
}

/* ---------- the way through the chapters ---------- */
const pill = $('.pill'), menu = $('dialog.menu'), left = pill && $('.left', pill), sections = $$('.chapter'); let at = null, down = 0, was = y
const chapter = () => {
  let c = sections[0]; for (const s of sections) if (s.offsetTop <= y + V * .4) c = s
  if (c !== at) { const first = !at; at = c; left.textContent = c.dataset.left; for (const a of $$('a', menu)) a.hash === '#' + c.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); down = 0; pill.classList.remove('away'); if (!first) try { history.replaceState(history.state, '', c === sections[0] ? location.pathname + location.search : '#' + c.id) } catch {} }
  const d = y - was; was = y; root.classList.toggle('alone', c.id === 'declaration'); if (d > 0) down += d; else if (d < -2) { down = 0; pill.classList.remove('away') } if (!wide && down > 260) pill.classList.add('away')
}
const shut = d => { if (d.open) { d.close(); if (history.state?.layer) history.back() } }, lay = d => { if (d.open) return; stood = scrollY; try { history.scrollRestoration = 'manual'; history.pushState({ layer: 1, y: stood }, '') } catch {} d.showModal() }      // the back key of the phone closes it, and the reader stands where they stood
let stood = null
addEventListener('popstate', () => { const to = stood; stood = null; for (const d of $$('dialog[open]')) d.close(); if (to !== null) { scrollTo({ top: to, behavior: 'instant' }); setTimeout(() => { try { history.scrollRestoration = 'auto' } catch {} }) } })
SV.layer = { lay, shut }
if (menu?.showModal) {
  pill.onclick = () => { lay(menu); $('[aria-current]', menu)?.focus({ preventScroll: true }) }
  $('.x', menu).onclick = () => shut(menu); menu.addEventListener('cancel', e => { e.preventDefault(); shut(menu) })
  menu.addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); menu.close(); const to = $(a.hash); if (history.state?.layer) { addEventListener('popstate', () => setTimeout(() => go(to)), { once: true }); history.back() } else go(to) })
}
const go = el => { scrollTo({ top: Math.round(el.getBoundingClientRect().top + scrollY), behavior: 'instant' }); const h = $('h1,h2', el); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }) } kick() }

/* ---------- begin ---------- */
try { history.scrollRestoration = 'auto'; if (history.state?.layer) { stood = history.state.y ?? null; history.back() } } catch {}      // the page was loaded again while the menu was open
let W = innerWidth; layout()
Promise.all(['700 1em Karantina', '400 1em Assistant', '700 1em Assistant'].map(f => doc.fonts.load(f, 'א0'))).catch(() => 0).then(layout)
addEventListener('beforeprint', () => { for (const m of doc.images) m.loading = 'eager' })
addEventListener('scroll', kick, { passive: true }); addEventListener('resize', () => { if (innerWidth !== W || wide !== WIDE.matches || (wide && innerHeight !== V)) { const { s: q, t } = now(y), f = Math.max(0, y - q.S) / q.H; W = innerWidth; layout(); scrollTo({ top: Math.round(q.S + (q.stays && t >= 1 ? Math.max(f * q.H, wide ? (Math.max(0, q.T - V) + q.R) * .7 : q.R) : f * q.H)), behavior: 'instant' }); if (stood !== null) stood = scrollY } else { V = innerHeight; kick() } })
new ResizeObserver(() => { const h = doc.body.offsetHeight; if (h !== measure.h) { measure.h = h; fit(); SV.wall?.fit(); measure(); kick() } }).observe(doc.body)
doc.addEventListener('visibilitychange', () => { if (!doc.hidden) { last = ''; kick() } })
if (!dead) { const start = () => (window.requestIdleCallback || setTimeout)(() => boot()); doc.readyState === 'complete' ? start() : addEventListener('load', start) }
SV.page = { stops, now, seen, between, measure, kick, packs, get E() { return E }, get M() { return M }, get dead() { return dead }, get grade() { return grade }, get canvas() { return canvas }, get wide() { return wide }, paint, size, view, over, arc, quit, need, lend, give, get idle() { return !raf && !busy && (dead || !!M) } }
})()
