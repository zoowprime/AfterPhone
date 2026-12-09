/* =========================================
   Règles du mini-jeu de production : COPIE de src/hospital/lab.js (AfterBot).
   Le panel s'en sert pour l'affichage en direct ; le score qui compte est
   recalculé par le serveur à partir des mêmes gestes.
   ========================================= */

export function clampScore(n) {
  return Math.max(0, Math.min(100, n))
}

// Broyage : retourne { score, results: [{ beat, dt } | null] }
export function scoreGrind(p, presses) {
  const list = [...presses].sort((a, b) => a - b)
  const used = new Set()
  let sum = 0
  for (let i = 0; i < p.beats; i++) {
    const at = p.lead + i * p.interval
    let best = -1
    let bestDt = Infinity
    list.forEach((t, k) => {
      const dt = Math.abs(t - at)
      if (!used.has(k) && dt < bestDt) {
        best = k
        bestDt = dt
      }
    })
    if (best >= 0 && bestDt <= p.tolerance) {
      used.add(best)
      sum += 1 - (bestDt / p.tolerance) * 0.7
    }
  }
  const extra = list.length - used.size
  return clampScore(Math.round((sum / p.beats) * 100 - extra * 6))
}

export function doseZone(p, t) {
  return 0.5 + 0.24 * Math.sin((2 * Math.PI * t) / p.period + p.phase)
}

export const holdingAt = (holds, t) => holds.some(([a, b]) => t >= a && t < b)

export function scoreDose(p, holds) {
  let g = 0
  let inside = 0
  let total = 0
  for (let t = 0; t < p.duration; t += p.step) {
    g += (holdingAt(holds, t) ? p.up : -p.down) * (p.step / 1000)
    g = Math.max(0, Math.min(1, g))
    if (t >= 1000) {
      total++
      if (Math.abs(g - doseZone(p, t)) <= p.width / 2) inside++
    }
  }
  return clampScore(Math.round((inside / total / 0.85) * 100))
}

// Angle déroulé (cumulé) d'une liste d'échantillons [t, angle], sens horaire positif
export function unwrap(p, samples) {
  const out = []
  let acc = 0
  for (let i = 0; i < samples.length; i++) {
    if (i > 0) {
      let d = samples[i][1] - samples[i - 1][1]
      while (d > Math.PI) d -= 2 * Math.PI
      while (d < -Math.PI) d += 2 * Math.PI
      acc += d
    }
    out.push([samples[i][0], p.clockwise ? acc : -acc])
  }
  return out
}

// Note d'une fenêtre de mélange : 1 (bon rythme), 0.5 (approximatif), 0
export function windowScore(p, unwrapped, start) {
  const inWin = unwrapped.filter(([t]) => t >= start && t <= start + p.window)
  if (inWin.length < 2) return 0
  const target = (2 * Math.PI) / (p.turn / 1000)
  const speed = (inWin[inWin.length - 1][1] - inWin[0][1]) / ((inWin[inWin.length - 1][0] - inWin[0][0]) / 1000 || 1)
  const ratio = speed / target
  if (ratio >= 0.65 && ratio <= 1.4) return 1
  if (ratio >= 0.4 && ratio <= 1.8) return 0.5
  return 0
}

export function scoreMix(p, samples) {
  if (samples.length < p.minSamples) return 0
  const u = unwrap(p, samples)
  let good = 0
  let windows = 0
  for (let start = 0; start + p.window <= p.duration; start += p.window) {
    windows++
    good += windowScore(p, u, start)
  }
  return clampScore(Math.round((good / windows) * 100))
}

export const QUALITY = {
  failed: { label: 'Raté', tone: 'is-failed' },
  poor: { label: 'Médiocre', tone: 'is-poor' },
  standard: { label: 'Standard', tone: 'is-standard' },
  excellent: { label: 'Excellent', tone: 'is-excellent' },
}

// Teinte du médicament (liquide, poudre)
export const MED_COLORS = {
  antalgique: ['#f4e3c1', '#d9a86c'],
  sirop_febrifuge: ['#ffb36b', '#c2571d'],
  serum: ['#d8f3ff', '#7cc8ee'],
  antibiotique: ['#e9f7c9', '#8dbb46'],
  hemostatique: ['#ffd0d0', '#c2414b'],
  morphine: ['#f1e6ff', '#9b6fd6'],
  anesthesiant: ['#d7e4ff', '#5d7fe0'],
  substitut: ['#fff3c4', '#d7a922'],
  adrenaline: ['#ffe0ea', '#e24f7d'],
}
