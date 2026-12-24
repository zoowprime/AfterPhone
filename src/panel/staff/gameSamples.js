import { makeCut, makeEggs, makeMilk, makeShear, scoreCut, scoreEggs, scoreMilk, scoreShear } from '../farm/animalRules'
import { makeParams as makeCompost, scoreBag, scoreMix as scoreCompostMix, scoreTurn } from '../farm/compostRules'
import { makeBake, makeHarvest, scoreBake, scoreHarvest } from '../farm/fieldRules'
import { makeFry, makeGrill, makeStack, scoreFrying, scoreGrill, scoreStack } from '../fastfood/kitchenRules'
import { scoreDose, scoreGrind, scoreMix } from '../hospital/labRules'
import { makeLoad, makeSmelt, scoreLoad, scoreSmelt } from '../metal/metalRules'
import { scoreIncision, scoreIntervention, scoreSuture } from '../hospital/surgeryRules'

/* =========================================
   PARTIES DE TEST (staff → Animations)
   En vrai, c'est le serveur qui tire les paramètres et qui note. Ici tout se
   passe dans le navigateur : rien n'est envoyé, consommé ni enregistré.
   makeLab et makeSurgery reprennent makeParams de src/hospital/lab.js et
   src/hospital/surgery.js (AfterBot) : à garder identiques.
   ========================================= */

const r = Math.random

export function makeLab() {
  return {
    grind: { beats: 8, lead: 1800, tolerance: 350, interval: Math.round(950 + r() * 250) },
    dose: { duration: 11000, step: 20, up: 0.4, down: 0.4, width: 0.24, period: Math.round(5600 + r() * 2000), phase: Math.round(r() * 628) / 100 },
    mix: { duration: 8000, window: 500, minSamples: 60, turn: Math.round(1500 + r() * 600), clockwise: r() < 0.5 },
  }
}

const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

export function makeSurgery(target, goal) {
  const amp = 18 + r() * 26
  const phase = r() * Math.PI * 2
  const tilt = (r() - 0.5) * 40
  const line = Array.from({ length: 25 }, (_, i) => {
    const s = i / 24
    return [Math.round(170 + s * 380), Math.round(200 + tilt * (s - 0.5) + Math.sin(phase + s * Math.PI * 1.6) * amp)]
  })
  const hazards = []
  while (hazards.length < 3) {
    const h = { x: Math.round(190 + r() * 340), y: Math.round(120 + r() * 170), r: 26, kind: hazards.length === 1 ? 'nerve' : 'artery' }
    if (hazards.every((o) => Math.hypot(o.x - h.x, o.y - h.y) > 90)) hazards.push(h)
  }
  const targets = []
  let guard = 0
  while (targets.length < 7 && guard++ < 500) {
    const t = { x: Math.round(190 + r() * 340), y: Math.round(115 + r() * 180), r: 22, at: 1300 + targets.length * 2100, life: 2700 }
    if (hazards.every((h) => Math.hypot(h.x - t.x, h.y - t.y) > h.r + t.r + 18)) targets.push(t)
  }
  return {
    target,
    goal,
    incision: { line, tolerance: 18, minTime: 1200 },
    intervention: { duration: 17000, hazards, targets },
    suture: { sequence: Array.from({ length: 8 }, () => KEYS[Math.floor(r() * KEYS.length)]), slot: 2100 },
  }
}

// Note les seules étapes jouées : moyenne simple et détail par étape
function rate(params, inputs, rules) {
  const detail = Object.fromEntries(Object.keys(inputs).map((id) => [id, rules[id](params[id], inputs[id])]))
  const list = Object.values(detail)
  return { detail, score: Math.round(list.reduce((s, x) => s + x, 0) / list.length) }
}

export function rateLab(params, inputs) {
  const out = rate(params, inputs, { grind: scoreGrind, dose: scoreDose, mix: scoreMix })
  return { ...out, quality: out.score < 35 ? 'failed' : out.score < 60 ? 'poor' : out.score < 85 ? 'standard' : 'excellent' }
}

export function rateSurgery(params, inputs) {
  const out = rate(params, inputs, { incision: scoreIncision, intervention: scoreIntervention, suture: scoreSuture })
  const status = out.score >= 60 ? 'success' : out.score >= 40 ? 'complication' : 'failed'
  return { ...out, status, statusLabel: { success: 'Geste réussi', complication: 'Avec complications', failed: 'Geste raté' }[status] }
}

export function rateCompost(params, inputs) {
  const out = rate(params, inputs, { mix: scoreCompostMix, turn: scoreTurn, bag: scoreBag })
  return { ...out, sacks: Math.max(1, Math.round((out.score / 100) * 6)) }
}

export { makeCompost }

// Métallurgie : la note d'une seule étape de la fonte est la sienne
export const makeMetal = (kind) => (kind === 'smelt' ? makeSmelt() : makeLoad(15))
export function rateMetal(kind, params, inputs) {
  if (kind !== 'smelt') return { score: scoreLoad(params, inputs) }
  const out = scoreSmelt(params, inputs)
  const played = Object.keys(inputs)
  return played.length === 1 ? { score: out.detail[played[0]] } : out
}

// Fast-food : couches et bacs en trop repris de AfterBot src/fastfood/recipes.js
export function makeKitchen(game) {
  if (game.kind === 'grill') return makeGrill()
  return game.kind === 'fryer' ? makeFry() : makeStack(game.layers, game.extras)
}
export function rateKitchen(kind, params, inputs) {
  if (kind === 'grill') return { score: scoreGrill(params, inputs) }
  if (kind === 'stack') return { score: scoreStack(params, inputs) }
  const out = scoreFrying(params, inputs)
  const played = Object.keys(inputs)
  return played.length === 1 ? { score: out.detail[played[0]] } : out
}

// Mini-jeux de la ferme à une seule étape
export const FARM = {
  harvest: { make: makeHarvest, score: scoreHarvest },
  bake: { make: makeBake, score: scoreBake },
  eggs: { make: makeEggs, score: scoreEggs },
  milk: { make: makeMilk, score: scoreMilk },
  shear: { make: makeShear, score: scoreShear },
  butcher: { make: makeCut, score: scoreCut },
}
