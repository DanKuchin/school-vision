/* The free walk of chapter 6. The visitor picks a room, looks round by dragging and steps from ring to ring on the floor.
   It borrows the canvas and the loaded rooms of the page and gives them back when it closes. Without WebGL this file does nothing: the names of the rooms then lead to their pictures. */
(() => {
'use strict'
const SV = window.SV, P = SV.page, doc = document, box = doc.querySelector('dialog.tour'), open = doc.querySelector('button.walk')
if (!P || !box?.showModal || !open || !SV.SPOTS) return
const $ = s => box.querySelector(s), $$ = s => [...box.querySelectorAll(s)], face = $('.face'), rings = $('.rings'), name = $('.rooms span'), list = $('.list'), hint = $('.hint'), wait = $('.wait'), RAD = Math.PI / 180
const cl = (x, a, b) => Math.min(b, Math.max(a, x)), ease = t => t * t * (3 - 2 * t), PACK = { street: 'stair' }, STEP = 3.1, calm = matchMedia('(prefers-reduced-motion:reduce)')
let room = null, S = null, here = 0, x = 0, y = 0, z = 0, turn = 0, tilt = 0, path = [], leg = null, raf = 0, before = 0, spin = 0, pan = null, drag = null, from = null, last = ''

/* ---------- one picture ---------- */
const lens = a => { const v = .78, h = cl(v * a, .36, .92); return 18 / h }                       // tall screens keep their height, wide ones their width
const pose = () => { const t = turn * RAD, v = Math.tan(tilt * RAD); return { eye: [x, y, z], at: [x + Math.sin(t) * 5, y + Math.cos(t) * 5, z + v * 5], lens: lens(face.clientWidth / face.clientHeight), shift: [0, 0], ratio: 0, focus: [.5, .5], contain: 0 } }
const FULL = { cubes: 0, merge: 1, reveal: 99, garden: 1, trees: 1, lift: 0, ink: 0, year: -1 }
const show = moving => {
  const w = face.clientWidth, h = face.clientHeight, d = Math.min(devicePixelRatio || 1, moving ? 1.75 : P.grade ? 2 : 2.5), p = pose(); P.size(w, h, d); P.paint({ pose: p, state: FULL, room: { id: PACK[room] || room, all: 1, top: 99, shine: 1, sky: 1 } }); place(SV.view(p, w / h), w, h)
}
const place = (c, w, h) => {                                      // the rings: every place one can step to from here
  const list = S.way.filter(q => q.includes(here)).map(q => q[0] === here ? q[1] : q[0]); let n = 0
  for (const i of list) {
    const [px, py] = S.at[i], v = [px - x, py - y, S.z + .01 - z], a = v[0] * c.z[0] + v[1] * c.z[1] + v[2] * c.z[2], dist = Math.hypot(v[0], v[1]); if (-a < .5 || leg) continue
    const u = (v[0] * c.x[0] + v[1] * c.x[1]) / -a * c.fx - c.sx, t = (v[0] * c.y[0] + v[1] * c.y[1] + v[2] * c.y[2]) / -a * c.fy - c.sy; if (Math.abs(u) > 1.05 || Math.abs(t) > 1.02) continue
    const b = rings.children[n++] || rings.appendChild(ring()), r = .30 / -a * c.fx * w / 2; b.hidden = false; b.spot = i; b.style.transform = `translate(${((u + 1) / 2 * w).toFixed(1)}px,${((1 - t) / 2 * h).toFixed(1)}px)`; b.style.setProperty('--r', cl(r, 11, 60).toFixed(1) + 'px'); b.style.setProperty('--s', cl((z - S.z) / dist, .2, .8).toFixed(3))
  }
  for (; n < rings.children.length; n++) rings.children[n].hidden = true
}
const ring = () => { const b = doc.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); b.append(doc.createElement('i')); b.onclick = e => { e.stopPropagation(); go(b.spot) }; return b }

/* ---------- walking ---------- */
const kick = () => { if (!raf && box.open) { before = 0; raf = requestAnimationFrame(tick) } }
const tick = t => {
  raf = 0; if (!box.open || !S) return; const dt = before ? Math.min(60, t - before) : 16; before = t; let on = !!drag
  if (leg) { leg.t = Math.min(1, leg.t + dt / leg.ms); const k = ease(leg.t); x = leg.a[0] + (leg.b[0] - leg.a[0]) * k; y = leg.a[1] + (leg.b[1] - leg.a[1]) * k; if (leg.t >= 1) { here = leg.to; leg = null; next() } on = true }
  if (Math.abs(spin) > .02) { const q = spin * (1 - Math.exp(-dt / 90)); turn += q; spin -= q; on = true }
  if (pan) { pan.t = Math.min(1, pan.t + dt / 1600); const k = ease(Math.max(0, pan.t)); turn = pan.a + pan.d * k; tilt = pan.b + pan.e * k; if (pan.t >= 1) pan = null; on = true }
  show(on); if (on) raf = requestAnimationFrame(tick)
}
const find = () => {                                              // no ring in the first picture, as in the hall on a phone: the camera turns slowly to the nearest one, so nobody has to search
  const [n] = S.way.filter(q => q.includes(here)).map(q => { const p = S.at[q[0] === here ? q[1] : q[0]], v = [p[0] - x, p[1] - y], d = Math.atan2(v[0], v[1]) / RAD - turn; return { d: d - 360 * Math.round(d / 360), low: Math.atan2(z - S.z, Math.hypot(...v)) / RAD } }).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))
  const d = Math.sign(n.d) * Math.max(0, Math.abs(n.d) - 6), e = Math.min(0, 21 - n.low - tilt); if (calm.matches) { turn += d; tilt += e; show(false) } else { pan = { a: turn, d, b: tilt, e, t: -.5 }; kick() }
}
const next = () => { const i = path.shift(); if (i === undefined) return; const b = S.at[i], a = [x, y]; if (calm.matches) { [x, y] = b; here = i; return next() } leg = { a, b, to: i, t: 0, ms: Math.max(420, Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP * 1000) } }
const go = to => {                                                // the shortest way over the joined places
  if (leg || to === here) return; pan = null; const back = { [here]: -1 }, q = [here]; while (q.length) { const i = q.shift(); if (i === to) break; for (const [a, b] of S.way) { const j = a === i ? b : b === i ? a : -1; if (j >= 0 && !(j in back)) { back[j] = i; q.push(j) } } }
  if (!(to in back)) return; path = []; for (let i = to; i !== here; i = back[i]) path.unshift(i); hint.classList.add('done'); next(); kick()
}
const tap = (cx, cy) => {                                         // a tap on the floor: to the place nearest to it
  const w = face.clientWidth, h = face.clientHeight, c = SV.view(pose(), w / h), u = (cx / w * 2 - 1 + c.sx) / c.fx, v = (1 - cy / h * 2 + c.sy) / c.fy, d = [0, 1, 2].map(i => c.x[i] * u + (c.y[i] || 0) * v - c.z[i]); if (d[2] > -.03) return
  const k = (S.z - z) / d[2], q = [x + d[0] * k, y + d[1] * k]; let best = -1, m = 2.6; S.at.forEach((p, i) => { const l = Math.hypot(p[0] - q[0], p[1] - q[1]); if (l < m) { m = l; best = i } }); if (best >= 0) go(best)
}
face.addEventListener('pointerdown', e => { if (e.button) return; drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: 0 }; try { face.setPointerCapture(e.pointerId) } catch {} spin = 0; pan = null; kick() })
face.addEventListener('pointermove', e => { if (!drag) return; const k = 74 / face.clientHeight; turn -= (e.clientX - drag.x) * k; tilt = cl(tilt + (e.clientY - drag.y) * k, -48, 40); drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0)); drag.x = e.clientX; drag.y = e.clientY; if (drag.far > 30) hint.classList.add('done') })
const up = e => { if (!drag) return; const d = drag; drag = null; if (e.type === 'pointerup' && d.far < 9) { const r = face.getBoundingClientRect(); tap(e.clientX - r.left, e.clientY - r.top) } kick() }
face.addEventListener('pointerup', up); face.addEventListener('pointercancel', up)
box.addEventListener('keydown', e => {
  if (e.target.closest('.list') || !S) return; const k = e.key; if (/^Arrow/.test(k)) pan = null; if (k === 'ArrowLeft') spin -= 30; else if (k === 'ArrowRight') spin += 30
  else if (k === 'ArrowUp' || k === 'ArrowDown') { const t = (turn + (k === 'ArrowDown' ? 180 : 0)) * RAD; let best = -1, m = .5; for (const q of S.way) if (q.includes(here)) { const i = q[0] === here ? q[1] : q[0], dx = S.at[i][0] - x, dy = S.at[i][1] - y, c = (dx * Math.sin(t) + dy * Math.cos(t)) / Math.hypot(dx, dy); if (c > m) { m = c; best = i } } if (best >= 0) go(best) } else return
  e.preventDefault(); hint.classList.add('done'); kick()
})

/* ---------- rooms ---------- */
const enter = async (n, first) => {
  shut(); wait.hidden = false; name.textContent = $(`.list [data-room=${n}]`)?.textContent || ''; box.classList.add('away'); const ok = await P.need(PACK[n] || n); if (!box.open) return
  const q = SV.SPOTS[n] || SV.SPOTS[PACK[n]]; if (!ok || !q) { wait.hidden = true; box.classList.remove('away'); if (first) leave(); return }
  const c = SV.PLACES.rooms[n] || {}; room = n; S = q; leg = null; path = []; spin = 0; pan = null; here = n === 'street' ? nearest(q, c.eye) : 0;[x, y] = n === 'street' ? q.at[here] : q.at[0]; z = q.z + (q.eye || 1.55)
  hint.lastElementChild.hidden = !q.way.length      // no rings here: only looking round
  turn = n === 'street' ? Math.atan2(c.at[0] - c.eye[0], c.at[1] - c.eye[1]) / RAD : q.look; tilt = -4; show(false); wait.hidden = true; box.classList.remove('away'); for (const b of $$('.list button')) b.dataset.room === n ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')
  if (q.way.length && ![...rings.children].some(b => !b.hidden)) find()
}
const nearest = (q, p) => q.at.reduce((m, a, i) => Math.hypot(a[0] - p[0], a[1] - p[1]) < Math.hypot(q.at[m][0] - p[0], q.at[m][1] - p[1]) ? i : m, 0)
const start = n => { from = doc.activeElement; SV.layer.lay(box); P.lend(face); hint.classList.remove('done'); box.focus(); enter(n, true) }
const leave = () => SV.layer.shut(box)
box.addEventListener('close', () => { S = null; room = null; box.classList.remove('away'); shut(); P.give(); from?.focus?.({ preventScroll: true }) }); box.addEventListener('cancel', e => { e.preventDefault(); list.hidden ? leave() : shut() })
const shut = () => { list.hidden = true; $('.rooms').setAttribute('aria-expanded', 'false') }
$('.back').onclick = leave; $('.rooms').onclick = () => { list.hidden = !list.hidden; $('.rooms').setAttribute('aria-expanded', String(!list.hidden)); if (!list.hidden) $('.list [aria-current]')?.focus() }
list.addEventListener('click', e => { const b = e.target.closest('[data-room]'); if (b) { enter(b.dataset.room); box.focus() } })
new ResizeObserver(() => { if (S) show(false) }).observe(face)
/* the button and the names appear as doors only where the live view really runs */
for (const b of $$('.list button')) b.parentElement.hidden = !(SV.SPOTS[b.dataset.room] || SV.SPOTS[PACK[b.dataset.room]])
const ready = () => { if (P.dead) { open.hidden = true; return } if (P.M) open.hidden = false; else setTimeout(ready, 400) }
open.onclick = () => start('stair'); doc.querySelector('ul.dir').addEventListener('click', e => { const a = e.target.closest('a[data-room]'); if (!a || P.dead || !P.M || !(SV.SPOTS[a.dataset.room] || SV.SPOTS[PACK[a.dataset.room]])) return; e.preventDefault(); start(a.dataset.room) }); ready()
SV.walk = { start, go, get at() { return { room, here, x, y, turn, tilt } }, look: (t, v = tilt) => { turn = t; tilt = v; show(false) } }
})()
