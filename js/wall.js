/* The declaration. The school is still a drawing. One of its walls is real, and the declaration is painted on it.
   The words are normal text of the page (.sheet), as large as the wall. While the camera walks up to it, the text is turned so that it lies exactly on the wall in the live view.
   At the end of the way it lies flat on the screen, and from there the page scrolls down the wall like any other text. Without 3D it is simply a piece of the page. */
(() => {
'use strict'
const SV = window.SV = window.SV || {}, P = SV.page, el = document.getElementById('declare'), sheet = el && el.querySelector('.sheet')
if (!P || !sheet) return
const print = document.querySelector('button.print'), root = document.documentElement
if (print) { print.onclick = () => { root.classList.add('solo'); window.print() }; for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => root.classList.remove('solo'), true) }      // paper: only the declaration, on one page. Until the next tap or key, not until 'afterprint': an iPhone sends that while its print window is still open, and draws the page again after it
if (!CSS.supports('overflow', 'clip')) return                       // an older browser cannot cut off the edges of a wall that is wider than the screen. It shows the picture and the text
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = t => (t = cl(t), t * t * (3 - 2 * t)), part = (t, a, b) => cl((t - a) / (b - a))
const X = 1.65, NORTH = 45.05, TOP = 13.1, THICK = .12             // the wall at the west end of the house: where its face stands, its northern edge, its height, its thickness in metres
let W = 0, H = 0, Hs = 0, Ws = 0, wide = false, m = 0, laid = ''

/* how large the text is, and so how wide the wall must be. On a phone the wall is a narrow, tall piece. On a laptop it is as wide as the solid wall in the plans */
const fit = () => {
  wide = P.wide; W = el.clientWidth; H = el.querySelector('.pic').offsetHeight; sheet.style.removeProperty('--w'); Hs = sheet.offsetHeight; m = Hs / TOP; Ws = Math.max(wide ? 0 : 4.4 * m, Math.min(9.1 * m, wide ? 9.1 * m : 0), W + 2)
  sheet.style.setProperty('--w', Ws + 'px'); laid = ''
}

/* the way of the camera: from the drawn school, round to the wall, up to it, until its upper edge is the upper edge of the screen */
const far = () => wide ? { eye: [-42, 10, 21], at: [7, 35.5, 4.6], lens: cl(79 * H / W, 34, 70) } : { eye: [-31, 22.5, 14.5], at: [3, 38.4, 5.7], lens: cl(29.4 * H / W, 48, 66) }
const near = () => { const w = Ws / m, d = 50 / 36 * W / m, y = NORTH - w / 2, z = TOP - H / 2 / m; return { eye: [X - d, y, z], at: [X, y, z], lens: 50 } }
const own = p => ({ shift: [0, 0], focus: [.5, .5], contain: 0, ...p, ratio: W / H })                  // the picture has exactly the shape of the screen
const block = h => { const w = Ws / m; return new Float32Array([X + .01 + THICK / 2, NORTH - w / 2, TOP * h / 2, 0, THICK, w, Math.max(TOP * h, .01), 5]) }
const state = (h, ink = 1) => ({ cubes: 0, merge: 1, reveal: 99, garden: 1, trees: 1, lift: 0, ink, year: -1, ...(h > 0 ? { list: block(h), real: 1, tag: 'wall' + h.toFixed(3) } : {}) })
/* arc() alone would keep the wall at the side of the screen until the last moment. So: first the wall comes to the middle, then the camera turns straight towards it, then it only walks */
const walk = k => {
  const a = own(far()), b = own(near()), d = a.eye.map((v, i) => v - a.at[i]), n = Math.max(1 - k, 1e-6), D = ((b.at[0] - b.eye[0]) / Math.hypot(...d)) ** k
  const y = b.at[1] + (a.at[1] - b.at[1]) * (1 - ease(k / .8)) * D / n, turn = Math.atan2(d[1], -d[0]) * ((1 - ease(k / .9)) / n - 1), c = Math.cos(turn), s = Math.sin(turn)
  return P.arc({ ...a, at: [a.at[0], y, a.at[2]], eye: [a.at[0] + d[0] * c + d[1] * s, y - d[0] * s + d[1] * c, a.eye[2]] }, b, k)
}
const scene = t => {
  const h = wide ? 1 : ease(part(t, .02, .28)), k = ease(part(t, wide ? 0 : .1, 1)); return { pose: walk(k), state: state(h), wall: h, flat: t >= 1 }
}
/* laptop: while the text of the chapter before moves away, the small picture grows to the whole width of the screen */
const come = (a, w0) => {
  const A = P.view('open'), c = SV.view({ ...A, near: 1, far: 700 }, w0 / H), q = { eye: A.eye || [0, 0, 0], at: A.to, lens: 18 * c.fx * w0 / W, shift: [(1 - w0 / W * (1 - c.sx)) / 2, c.sy / 2 / (W / H)], focus: [.5, .5], contain: 0, ratio: W / H }
  return { pose: P.arc(q, own(far()), ease(a)), state: state(ease(part(a, .4, 1))), wall: ease(part(a, .4, 1)) }
}

/* the same camera for the text: every point of the wall is a point of the picture */
const lay = q => {
  const flat = !q || q.flat, key = flat ? 'flat' : !q.wall ? 'none' : [...q.pose.eye, ...q.pose.at, q.pose.lens, ...q.pose.shift, q.wall, W, H].map(v => v.toFixed(4)).join(); if (key === laid) return; laid = key
  const s = sheet.style; if (flat) { s.transform = s.clipPath = s.opacity = ''; return } if (!q.wall) { s.opacity = 0; return }      // not seen, but a screen reader still finds the words
  const M = SV.view({ ...q.pose, near: 1, far: 700 }, W / H).M, z = TOP * q.wall, at = (x, y, z, w) => [0, 1, 3].map(r => M[r] * x + M[4 + r] * y + M[8 + r] * z + M[12 + r] * w), o = (W - Ws) / 2
  const col = ([x, y, w]) => [W / 2 * (x + w) - o * w, H / 2 * (w - y), 0, w], C = [col(at(0, -1 / m, 0, 0)), col(at(0, 0, -1 / m, 0)), [0, 0, 1, 0], col(at(X, NORTH, z, 1))], n = C[3][3]
  s.opacity = ''; s.transform = `matrix3d(${C.flat().map(v => +(v / n).toPrecision(9)).join()})`; s.clipPath = q.wall < 1 ? `inset(0 0 ${((1 - q.wall) * 100).toFixed(3)}% 0)` : ''      // what is still under the ground is not seen
}
SV.wall = { fit, scene, come, lay }
})()
