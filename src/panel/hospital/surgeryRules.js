/* =========================================
   Règles du mini-jeu de chirurgie : COPIE de src/hospital/surgery.js (AfterBot).
   Le panel s'en sert pour l'affichage en direct ; le serveur recalcule tout.
   ========================================= */

const clamp = (n) => Math.max(0, Math.min(100, n))

export function nearest(line, x, y) {
  let best = { d: Infinity, s: 0 }
  let total = 0
  const lens = []
  for (let i = 1; i < line.length; i++) {
    const l = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])
    lens.push(l)
    total += l
  }
  let acc = 0
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1]
    const [bx, by] = line[i]
    const l2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1
    const k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l2))
    const d = Math.hypot(x - (ax + k * (bx - ax)), y - (ay + k * (by - ay)))
    if (d < best.d) best = { d, s: (acc + k * lens[i - 1]) / total }
    acc += lens[i - 1]
  }
  return best
}

export function scoreIncision(p, list) {
  if (list.length < 5) return 0
  let inside = 0
  let reach = 0
  let start = 1
  for (const [, x, y] of list) {
    const n = nearest(p.line, x, y)
    if (n.d <= p.tolerance) {
      inside++
      reach = Math.max(reach, n.s)
      start = Math.min(start, n.s)
    }
  }
  const coverage = Math.max(0, reach - start)
  const accuracy = inside / list.length
  const time = list[list.length - 1][0] - list[0][0]
  return clamp(Math.round(coverage * 55 + accuracy * 45 - (time < p.minTime ? 25 : 0)))
}

// Résultat d'un clic : { target: index } | { hazard: true } | { miss: true }
export function clickResult(p, hit, t, x, y) {
  const target = p.targets.findIndex((g, i) => !hit.has(i) && t >= g.at && t <= g.at + g.life && Math.hypot(g.x - x, g.y - y) <= g.r + 6)
  if (target >= 0) return { target }
  if (p.hazards.some((h) => Math.hypot(h.x - x, h.y - y) <= h.r)) return { hazard: true }
  return { miss: true }
}

export function scoreIntervention(p, clicks) {
  const hit = new Set()
  let hazards = 0
  let misses = 0
  for (const [t, x, y] of clicks) {
    if (t < 0 || t > p.duration) continue
    const r = clickResult(p, hit, t, x, y)
    if (r.target != null) hit.add(r.target)
    else if (r.hazard) hazards++
    else misses++
  }
  return clamp(Math.round((hit.size / p.targets.length) * 100 - hazards * 15 - misses * 4))
}

export function scoreSuture(p, presses) {
  let idx = 0
  let mistakes = 0
  for (const [t, k] of presses) {
    if (idx >= p.sequence.length) break
    if (t > (idx + 1) * p.slot) break
    if (k === p.sequence[idx]) idx++
    else mistakes++
  }
  return clamp(Math.round((idx / p.sequence.length) * 100 - mistakes * 8))
}
