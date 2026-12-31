/* The planner's rules. A plan = { m: math level, e: first English course, maj: [one or two majors], ten: 10-unit upgrade, add: [free choice courses] }.
   place() puts every course in a semester, check() says what doesn't work. The rules were tested on every combination of choices. */
(() => {
'use strict'
const SV = window.SV = window.SV || {}, PL = {}
for (const [id, n, can, p, s, w, f, need] of SV.COURSES) PL[id] = { id, n, can, p, s, w, k: id.split('-')[0], sem: f.includes('s'), one: f.includes('o'), show: f.includes('h'), proj: f.includes('p'), en: f.includes('e'), need: need ? need.split('&').map(g => g.split('|')) : [] }
const SEM = ['י׳, סמסטר א׳', 'י׳, סמסטר ב׳', 'י״א, סמסטר א׳', 'י״א, סמסטר ב׳', 'י״ב, סמסטר א׳', 'י״ב, סמסטר ב׳'], MAJ = { cs: 'מדעי המחשב', physics: 'פיזיקה', chem: 'כימיה', bio: 'ביולוגיה', eco: 'כלכלה ופסיכולוגיה', ah: 'אומנויות ורוח' }
const LIM = [36, 36, 36, 36, 37, 34], LT = [38, 38, 38, 38, 38, 35], DAY = [40, 40, 40, 40, 40, 38], SPORT = 3
const up = t => !!t.ten && t.maj.includes('cs'), tri = t => up(t) && t.maj.length > 1, two = t => up(t) || t.maj.length > 1, sci = t => t.maj.filter(k => k === 'physics' || k === 'bio' || k === 'chem').length
const lab = t => { const h = k => t.maj.includes(k); return h('eco') || h('ah') && !h('bio') && !h('physics') && !h('chem') ? h('bio') ? 3 : 7 : h('bio') ? 3 : 5 }
const required = t => {
  const L = [], p = (id, s) => L.push([id, s ?? PL[id].s]); for (let i = 1; i < 13; i++) p('hum-' + i)
  for (let i = 0; i < 6; i++) { p(t.m + '-' + (i + 1)); if (t.e < 5 || i < 4) p('en-' + (t.e + i), i) }
  p('ex-1'); if (t.m === 'expert') p('ex-2'); if (sci(t) < 2) { p('life-1'); p('everyday-1') } p('life-4'); for (const i of [1, 2, lab(t), lab(t) + 1, ...(up(t) ? [] : [9])]) p('fri-' + i); return L
}
const majors = t => { const u = {}; for (const k of t.maj) for (let i = 0; i < 6; i++) u[k + '-' + (i + 1)] ??= i; if (up(t)) for (let i = 0; i < 6; i++) u['swe-' + (i + 1)] = tri(t) ? i : PL['swe-' + (i + 1)].s; return Object.entries(u) }
const WN = { 'swe-1': [0, 2], 'swe-2': [1, 3], 'swe-3': [2, 3], 'swe-4': [2, 4], 'swe-5': [3, 4], 'free-9': [4, 5], 'free-10': [4, 5], 'csev-1': [0, 5], 'life-1': [0, 5], 'everyday-1': [0, 5], 'life-2': [0, 4], 'life-3': [1, 5], 'life-4': [1, 1], 'ex-1': [0, 5], 'ex-2': [0, 4], 'free-1': [2, 5], 'free-2': [2, 5], 'free-3': [2, 5], 'free-4': [2, 5] }
const ENG = /^(free-[123]|csx-[23])$/, memo = new Map()
const place = t => {
  const key = JSON.stringify([t.m, t.e, t.maj, up(t), t.add, t.pin || 0]); if (memo.has(key)) return memo.get(key)
  const R = required(t), M = majors(t), fix = new Set([...R, ...M].map(x => x[0])), at = {}, mov = [], lim = two(t) ? LT : LIM
  for (const [id, s] of [...R, ...M]) at[id] = t.pin?.[id] ?? s; for (const id of t.add) if (!fix.has(id)) at[id] = t.pin?.[id] ?? PL[id].s
  for (const id in at) if (t.pin?.[id] === undefined && (WN[id] || !fix.has(id))) mov.push(id)
  const free = new Set(Object.keys(at).filter(x => !fix.has(x))), P = [3, 3, 3, 3, 3, 3], ids = Object.keys(at), mean = (ids.reduce((a, x) => a + PL[x].p, 18) - lim.reduce((a, b) => a + b)) / 6, own = [...free].reduce((a, x) => a + PL[x].p, 0) / 6
  for (const id of ids) P[at[id]] += PL[id].p; const chk = ids.filter(x => PL[x].need.length || ENG.test(x))
  const cost = () => {
    let c = 0; for (let i = 0; i < 6; i++) { const o = P[i] - lim[i], h = P[i] - DAY[i]; c += (o - mean) ** 2; if (o > 0) c += o * o * 60; if (h > 0) c += h * 4e3 }
    for (const id of chk) { for (const g of PL[id].need) if (!g.some(x => at[x] < at[id])) c += 1e5; if (ENG.test(id) && at[id] < 5 - t.e) c += 1e5 }
    for (const x of ['csx-2', 'csx-3']) if (at[x] !== undefined && (at[x] < 3 || at[x] % 2 === 0)) c += 1e5; if (at['csx-2'] !== undefined && at['csx-2'] === at['csx-3']) c += 1e5
    const w = {}; for (const id of ids) { const q = PL[id]; if (q.sem || q.one || q.show) continue; const z = at[id] * 20 + q.w; w[z] = (w[z] || 0) + 1; if (w[z] > 2) c += 3e3 }
    const f = [0, 0, 0, 0, 0, 0]; for (const id of free) f[at[id]] += PL[id].p; for (const n of f) c += (n - own) ** 2 * .7 + (n ? 0 : own * 2)
    for (const id of mov) c += Math.abs(at[id] - PL[id].s) * .4; const sw = [0, 0, 0, 0, 0, 0]; for (const id of ids) if (PL[id].show && PL[id].k !== 'fri') sw[at[id]]++; for (const n of sw) if (n > 3) c += (n - 3) * 60; return c
  }
  const go = (id, s) => { P[at[id]] -= PL[id].p; at[id] = s; P[s] += PL[id].p }, win = id => WN[id] || [0, 5]
  const climb = () => {
    let best = cost(), more = 1
    for (let n = 0; more && n < 60; n++) {
      more = 0; let b = null
      for (const id of mov) { const o = at[id], [a, z] = win(id); for (let s = a; s <= z; s++) if (s !== o) { go(id, s); const c = cost(); if (c < best - 1e-6) { best = c; b = [[id, s]] } } go(id, o) }
      for (let i = 0; i < mov.length; i++) for (let j = i + 1; j < mov.length; j++) { const x = mov[i], y = mov[j], a = at[x], z = at[y], u = win(x), v = win(y); if (a === z || z < u[0] || z > u[1] || a < v[0] || a > v[1]) continue; go(x, z); go(y, a); const c = cost(); if (c < best - 1e-6) { best = c; b = [[x, z], [y, a]] } go(x, a); go(y, z) }
      if (b) { b.forEach(q => go(...q)); more = 1 }
    } return best
  }
  let top = climb(), keep = { ...at }, sd = 7; const rnd = n => { sd = (sd * 1103515245 + 12345) % 2147483648; return Math.floor(sd / 2147483648 * n) }
  for (let q = 0; q < 7; q++) { for (const id of mov) { const [a, z] = win(id); go(id, a + rnd(z - a + 1)) } const c = climb(); if (c < top - 1e-6) { top = c; keep = { ...at } } } Object.assign(at, keep)
  const o = { at, fix }; if (memo.size > 200) memo.clear(); memo.set(key, o); return o
}
const names = L => L.map(x => '״' + PL[x].n + '״').join(' או ')
const check = t => {
  const { at, fix } = place(t), ids = Object.keys(at), bad = [], note = [], N = x => '״' + PL[x].n + '״'
  const sem = SEM.map((name, i) => { const L = ids.filter(x => at[x] === i).map(x => PL[x]), w = {}; let ex = 0; for (const c of L) if (!c.sem && !c.show && c.id !== 'life-4') { ex++; if (!c.one) w[c.w] = (w[c.w] || 0) + 1 } return { name, L, p: L.reduce((a, c) => a + c.p, SPORT), ex, busy: Math.max(0, ...Object.values(w)), mine: L.filter(c => !fix.has(c.id)).reduce((a, c) => a + c.p, 0) } })
  const total = sem.reduce((a, x) => a + x.p, 0), free = sem.reduce((a, x) => a + x.mine, 0)
  if (!t.maj.length) bad.push('בחרו מגמה אחת לפחות.')
  if (t.m === 'applied' && t.maj.includes('physics')) bad.push('למגמת פיזיקה צריך 4 או 5 יחידות במתמטיקה.')
  if (t.m === 'applied' && t.maj.includes('cs')) bad.push('למגמת מדעי המחשב צריך 4 או 5 יחידות במתמטיקה.')
  if (t.maj.includes('chem') && at['free-8'] !== undefined) bad.push(N('free-8') + ' חוזר על מגמת הכימיה. בחרו קורס אחר.')
  for (const id of ids) { const q = PL[id].need.filter(g => !g.some(x => at[x] < at[id])).map(names); if (ENG.test(id) && at[id] < 5 - t.e) q.push(names(['en-4'])); if (q.length) bad.push(`לפני ${N(id)} צריך לסיים את ${q.join(' ואת ')}.`) }
  if (up(t) && at['csx-3'] !== undefined) bad.push(N('csx-3') + ' חוזר על 10 היחידות. בחרו קורס אחר.')
  sem.forEach(x => { const i = sem.indexOf(x); if (x.p > DAY[i]) bad.push(`ב${x.name} יש ${x.p} שיעורים בשבוע. אפשר עד ${DAY[i]}.`); if (x.ex > 7) bad.push(`ב${x.name} יש ${x.ex} מבחני סיום. אפשר עד 7.`); if (x.busy > 2) bad.push(`ב${x.name} יש ${x.busy} מבחנים באותו שבוע.`) })
  const gen = ids.filter(x => !fix.has(x) && /^(free|hist|ar|life|csev|csx|cs|physics|chem|bio|eco|ah|swe)-/.test(x)).reduce((a, x) => a + PL[x].p, 0); if (t.maj.length && gen < 4) bad.push('הוסיפו לפחות 4 נקודות של קורסי בחירה. הן מכסות את ההשכלה הכללית שהמשרד דורש.')
  const E = ids.filter(x => PL[x].en).length, nE = t.e === 1 ? 1 : 2; if (t.maj.length === 1 && !up(t) && E < nE) bad.push(nE - E > 1 ? 'הוסיפו שני קורסי בחירה באנגלית.' : 'הוסיפו עוד קורס בחירה אחד באנגלית.')
  if (total > 240) bad.push(`יש ${total} נקודות, והמקסימום הוא 240. הורידו קורס בחירה${t.e < 5 ? ', או התחילו אנגלית ברמה גבוהה יותר' : ''}.`)
  if (t.maj.length && total < 200) bad.push(`חסרות ${200 - total} נקודות. הוסיפו קורסי בחירה.`)
  if (up(t) && t.maj.length > 1 && t.m === 'expert' && t.e < 5) bad.unshift('השילוב הזה אפשרי רק למי שעובר קורס אחד בבחינה בלבד, בלי לשבת בשיעורים.')
  const units = 15 + { applied: 3, advanced: 4, expert: 5 }[t.m] + (up(t) ? 5 : 0) + t.maj.reduce((a, k) => a + (k === 'ah' ? 3 : 5), 0)
  if (up(t)) note.push('10 היחידות נפתחות כשיש 10 תלמידים ומורה מוסמך.'); if (t.maj.includes('ah')) note.push('אומנויות ורוח נפתחת רק בשנה שיש בה 10 נרשמים.')
  if (Math.max(...sem.map(x => x.p)) >= 39) note.push('זו תוכנית עמוסה מאוד. כדאי לדבר עליה עם החונך.')
  return { sem, total, free, units, bad, note, at, fix }
}
SV.plan = { PL, SEM, MAJ, DAY, SPORT, place, check, up }
})();
/* One semester as squares: five in a row, one square for one lesson a week. Used by the planner and by the pictures that are already in the page. */
(() => {
const SV = window.SV, { PL, MAJ } = SV.plan
const kind = (c, t, fix) => !fix.has(c.id) ? 'k2' : c.k === 'swe' ? 'k4' : t.maj[0] === c.k ? 'k1' : MAJ[c.k] ? 'k3' : 'k0'
SV.kind = kind
SV.squares = (list, max) => {                                      // list = [[kind, how many] ...]
  let n = 0, out = ''; const at = i => [(4 - i % 5) * 10 + .7, (7 - Math.floor(i / 5)) * 10 + .7]
  for (const [k, m] of list) { let d = ''; for (let i = 0; i < m; i++, n++) { const [x, y] = at(n); d += `M${x} ${y}h8.6v8.6h-8.6z` } if (d) out += `<path class="${k}" d="${d}"/>` }
  let d = ''; for (let i = n; i < max; i++) { const [x, y] = at(i); d += `M${x + 3.3} ${y + 3.3}h2v2h-2z` } return `<svg viewBox="0 0 50 80" aria-hidden="true">${out}${d ? `<path class="kx" d="${d}"/>` : ''}</svg>`
}
SV.board = (r, t, i) => { const s = r.sem[i], m = { k0: SV.plan.SPORT, k1: 0, k3: 0, k4: 0, k2: 0 }; for (const c of s.L) m[kind(c, t, r.fix)] += c.p; return SV.squares(Object.entries(m), SV.plan.DAY[i]) }
})()
