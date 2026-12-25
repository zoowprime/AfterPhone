import { lazy } from 'react'

/* =========================================
   MINI-JEUX chargés à la demande : la 3D (three.js) ne pèse pas sur
   l'ouverture du panel. À afficher dans un <Suspense>.
   ========================================= */

const pick = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })))

const lab = () => import('../panel/hospital/LabPhases')
export const LabGrind = pick(lab, 'GrindPhase')
export const LabDose = pick(lab, 'DosePhase')
export const LabMix = pick(lab, 'MixPhase')

const surgery = () => import('../panel/hospital/SurgeryPhases')
export const SurgeryIncision = pick(surgery, 'IncisionPhase')
export const SurgeryIntervention = pick(surgery, 'InterventionPhase')
export const SurgerySuture = pick(surgery, 'SuturePhase')

const compost = () => import('../panel/farm/CompostPhases')
export const CompostMix = pick(compost, 'MixPhase')
export const CompostTurn = pick(compost, 'TurnPhase')
export const CompostBag = pick(compost, 'BagPhase')

const picking = () => import('../panel/farm/PickGame')
export const HarvestPlay = pick(picking, 'HarvestPlay')
export const EggsPlay = pick(picking, 'EggsPlay')

export const BakePlay = pick(() => import('../panel/farm/BakeGame'), 'BakePlay')

const animals = () => import('../panel/farm/AnimalGames')
export const MilkPlay = pick(animals, 'MilkPlay')
export const ShearPlay = pick(animals, 'ShearPlay')
export const CutPlay = pick(animals, 'CutPlay')

export const Workbench = pick(() => import('../panel/illegal/Workbench'), 'default')

const metal = () => import('../panel/metal/MetalPhases')
export const MetalLoad = pick(metal, 'LoadPhase')
export const MetalHeat = pick(metal, 'HeatPhase')
export const MetalPour = pick(metal, 'PourPhase')
export const MetalStrike = pick(metal, 'StrikePhase')

const kitchen = () => import('../panel/fastfood/KitchenPhases')
export const KitchenGrill = pick(kitchen, 'GrillPhase')
export const KitchenFry = pick(kitchen, 'FryPhase')
export const KitchenShake = pick(kitchen, 'ShakePhase')
export const KitchenStack = pick(kitchen, 'StackPhase')

const heist = () => import('../panel/heist/HeistPhases')
export const HeistThreat = pick(heist, 'ThreatPhase')
export const HeistPry = pick(heist, 'PryPhase')
export const HeistCode = pick(heist, 'CodePhase')
export const HeistDrill = pick(heist, 'DrillPhase')
export const HeistBlast = pick(heist, 'BlastPhase')
export const HeistHack = pick(heist, 'HackPhase')
export const HeistSmash = pick(heist, 'SmashPhase')
export const HeistGrab = pick(heist, 'GrabPhase')

const burglary = () => import('../panel/heist/BurglaryPhases')
export const BurglaryLock = pick(burglary, 'LockPhase')
export const BurglaryRummage = pick(burglary, 'RummagePhase')
export const BurglaryGlass = pick(burglary, 'GlassPhase')
export const BurglaryWires = pick(burglary, 'WiresPhase')
