import { Suspense, useCallback, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { BakePlay, CutPlay, EggsPlay, HarvestPlay, MilkPlay, ShearPlay, Workbench } from '../../minigames/lazy'
import CompostGame from '../farm/CompostGame'
import GameShell from '../farm/GameShell'
import { ANIMAL_HOW, BAKE_HOW, HARVEST_HOW } from '../farm/gameTexts'
import KitchenGame from '../fastfood/KitchenGame'
import HeistGame from '../heist/HeistGame'
import MetalGame from '../metal/MetalGame'
import LabGame from '../hospital/LabGame'
import { MED_COLORS } from '../hospital/labRules'
import SurgeryGame from '../hospital/SurgeryGame'
import '../hospital/Hospital.css'
import { Icon } from '../icons'
import { FARM, makeCompost, makeKitchen, makeLab, makeMetal, makeSurgery, rateCompost, rateKitchen, rateLab, rateMetal, rateSurgery } from './gameSamples'
import './StaffGames.css'

/* =========================================
   STAFF → ANIMATIONS
   Lance n'importe quel mini-jeu sans métier, sans objets et sans session.
   Tout se joue dans le navigateur : rien n'est envoyé au serveur.
   ========================================= */

const NOTE = 'Mode test : rien n’est consommé ni enregistré.'
const PREVIEWS = import.meta.glob('./games/*.webp', { eager: true, import: 'default' })

const LAB = ['Broyage', 'Dosage', 'Mélange']
const OR = ['Incision', 'Intervention', 'Suture']
const GUN = ['Assembler', 'Visser', 'Culasse']

const parts = (list) => list.map(([itemId, name]) => ({ itemId, name }))
const MECH = ['mecanisme_arme', 'Mécanisme']
const LONG = ['canon_long', 'Canon long']
const RIFLE = ['carcasse_fusil', 'Carcasse fusil']

const GROUPS = [
  {
    title: 'Hôpital',
    icon: 'medical',
    games: [
      { id: 'lab', name: 'Production d’un médicament', text: 'Mortier, éprouvette et bécher au laboratoire.', type: 'lab', steps: LAB },
      { id: 'extraction', name: 'Extraction de projectile', text: 'Retirer les éclats de balle à la pince.', type: 'surgery', steps: OR, target: 'fragment', goal: 'Retire les fragments de balle' },
      { id: 'fracture', name: 'Fracture ouverte', text: 'Poser les vis de fixation sur l’os.', type: 'surgery', steps: OR, target: 'screw', goal: 'Pose les vis de fixation' },
      { id: 'hemostasis', name: 'Hémostase et drainage', text: 'Clamper les saignements.', type: 'surgery', steps: OR, target: 'bleed', goal: 'Clampe les saignements' },
    ],
  },
  {
    title: 'Établi (illégal et entreprises)',
    icon: 'wrench',
    games: [
      { id: 'pistol', name: 'Pistolet', type: 'bench', steps: GUN, inputs: parts([['carcasse_pistolet', 'Carcasse pistolet'], ['canon_court', 'Canon court'], MECH]) },
      { id: 'smg', name: 'Mitraillette', type: 'bench', steps: GUN, inputs: parts([['carcasse_smg', 'Carcasse mitraillette'], ['canon_court', 'Canon court'], MECH]) },
      { id: 'shotgun', name: 'Fusil à pompe', type: 'bench', steps: GUN, inputs: parts([['carcasse_pompe', 'Carcasse fusil à pompe'], ['canon_lisse', 'Canon lisse'], MECH]) },
      { id: 'rifle', name: 'Fusil d’assaut', type: 'bench', steps: GUN, inputs: parts([RIFLE, LONG, MECH]) },
      { id: 'sniper', name: 'Fusil de précision', type: 'bench', steps: GUN, inputs: parts([RIFLE, LONG, ['lunette', 'Lunette de visée'], MECH]) },
      { id: 'ammo', name: 'Munitions', type: 'bench', steps: ['Remplir', 'Sertir'], inputs: [] },
      { id: 'gear', name: 'Arme blanche', text: 'Aussi pour les gilets, chez l’armurier.', type: 'bench', steps: ['Façonner'], inputs: [], out: 'machette' },
      { id: 'brew', name: 'Bière', text: 'Atelier de la boutique d’alcool.', type: 'bench', steps: ['Chauffer', 'Brasser'], inputs: [], out: 'biere' },
      { id: 'weed', name: 'Weed', type: 'bench', steps: ['Planter', 'Arroser', 'Ensacher'], inputs: [] },
      { id: 'coke_pure', name: 'Cocaïne pure', type: 'bench', steps: ['Broyer', 'Extraire', 'Presser'], inputs: [] },
      { id: 'coke_cut', name: 'Cocaïne coupée', type: 'bench', steps: ['Doser', 'Mélanger', 'Presser'], inputs: [] },
      { id: 'crack', name: 'Crack', type: 'bench', steps: ['Chauffer', 'Casser', 'Ensacher'], inputs: [] },
      { id: 'ecstasy', name: 'Ecstasy', type: 'bench', steps: ['Doser', 'Mélanger', 'Presser'], inputs: [] },
      { id: 'purple_drank', name: 'Purple Drank', type: 'bench', steps: ['Verser', 'Mélanger'], inputs: [] },
    ],
  },
  {
    title: 'Braquage',
    icon: 'target',
    games: [
      { id: 'till_threat', name: 'Caisse : menacer', text: 'Garder l’œil sur la main du caissier.', type: 'heist', job: { kind: 'till', method: 'threat', game: 'threat', tool: 'klose_k17' } },
      { id: 'till_pry', name: 'Caisse : forcer le tiroir', text: 'Au crochet ou au tournevis.', type: 'heist', job: { kind: 'till', method: 'pry', game: 'pry', tool: 'crochet' } },
      { id: 'safe_code', name: 'Coffre : code du post-it', text: 'En test, le code est 2026.', type: 'heist', job: { kind: 'safe', method: 'code', game: 'code', tool: '' } },
      { id: 'safe_drill', name: 'Coffre : perceuse', text: 'Percer sans surchauffer.', type: 'heist', job: { kind: 'safe', method: 'drill', game: 'drill', tool: 'perceuse' } },
      { id: 'safe_blast', name: 'Coffre : bombe collante', type: 'heist', job: { kind: 'safe', method: 'blast', game: 'blast', tool: 'bombe_collante' } },
      { id: 'case_smash', name: 'Vitrine de bijoux', text: 'Briser la vitre, rafler les bijoux.', type: 'heist', job: { kind: 'case', method: 'smash', game: 'smash', tool: 'marteau' } },
      { id: 'door_hack', name: 'Porte blindée : piratage', text: 'Entrer la séquence.', type: 'heist', job: { kind: 'door', method: 'hack', game: 'hack', tool: 'boitier_piratage' } },
      { id: 'door_blast', name: 'Porte blindée : explosifs', text: 'Deux charges.', type: 'heist', job: { kind: 'door', method: 'blast', game: 'blast', tool: 'bombe_collante' } },
      { id: 'box_drill', name: 'Casiers : perceuse', type: 'heist', job: { kind: 'box', method: 'drill', game: 'drill', tool: 'perceuse' } },
      { id: 'box_blast', name: 'Casiers : grenade', type: 'heist', job: { kind: 'box', method: 'blast', game: 'blast', tool: 'grenade_frag' } },
      { id: 'cart_grab', name: 'Chariot de billets', type: 'heist', job: { kind: 'cart', method: 'grab', game: 'grab', tool: '' } },
    ],
  },
  {
    title: 'Cambriolage et vol de véhicule',
    icon: 'home',
    games: [
      { id: 'entry_pick', name: 'Porte d’entrée : crochet', text: 'Quatre goupilles à placer.', type: 'heist', job: { kind: 'entry', method: 'pick', game: 'lock', tool: 'crochet', quiet: true } },
      { id: 'entry_crowbar', name: 'Porte d’entrée : pied-de-biche', type: 'heist', job: { kind: 'entry', method: 'crowbar', game: 'crowbar', tool: 'pied_de_biche', quiet: true } },
      { id: 'panel_hack', name: 'Alarme de villa', text: 'Entrer la séquence.', type: 'heist', job: { kind: 'panel', method: 'hack', game: 'hack', tool: 'boitier_piratage', quiet: true } },
      { id: 'living_rummage', name: 'Fouiller le salon', text: 'À la lampe de poche.', type: 'heist', job: { kind: 'living', method: 'rummage', game: 'rummage', tool: '', quiet: true } },
      { id: 'bedroom_rummage', name: 'Fouiller la chambre', type: 'heist', job: { kind: 'bedroom', method: 'rummage', game: 'rummage', tool: '', quiet: true } },
      { id: 'car_pick', name: 'Portière : crochet', type: 'heist', job: { target: 'door', kind: 'car', method: 'pick', game: 'lock', tool: 'crochet', color: 'jaune' } },
      { id: 'car_glass', name: 'Portière : casser la vitre', text: 'Trois coups au point faible.', type: 'heist', job: { target: 'door', kind: 'car', method: 'glass', game: 'glass', tool: 'marteau', color: 'rouge' } },
      { id: 'car_hack', name: 'Voiture de luxe : piratage', type: 'heist', job: { target: 'door', kind: 'car', method: 'hack', game: 'hack', tool: 'boitier_piratage', color: 'violet' } },
      { id: 'car_wires', name: 'Démarrer aux fils', text: 'Relier les couleurs, puis lancer.', type: 'heist', job: { target: 'wires', kind: 'car', method: 'wires', game: 'wires', tool: 'tournevis' } },
    ],
  },
  {
    title: 'Métallurgie',
    icon: 'anvil',
    games: [
      { id: 'mine', name: 'Récolte de minerai', text: 'Chargement et éclats à cliquer dans la mine.', type: 'metal', kind: 'harvest', target: 'fer', item: ['minerai_fer', 'Minerai de fer'] },
      { id: 'bath', name: 'Traitement du minerai', text: 'Chargement et scories à retirer du bain.', type: 'metal', kind: 'refine', target: 'fer', item: ['fer_traite', 'Fer traité'] },
      { id: 'smelt', name: 'Fonte d’une pièce', text: 'Ici un jeu de clés ; en jeu, l’objet est au choix.', type: 'metal', kind: 'smelt', target: 'jeu_cles', item: ['jeu_cles', 'Jeu de clés'], steps: ['Chauffer', 'Couler', 'Frapper'] },
    ],
  },
  {
    title: 'Fast-food',
    icon: 'food',
    games: [
      { id: 'steak', name: 'Steaks à la plaque', text: 'Retourner puis sortir au bon moment.', type: 'kitchen', kind: 'grill', item: ['steak_grille', 'Steak grillé'] },
      { id: 'bacon', name: 'Bacon à la plaque', text: 'Le même geste, avec des tranches.', type: 'kitchen', kind: 'grill', item: ['bacon_grille', 'Bacon grillé'] },
      { id: 'frites', name: 'Frites', text: 'Trois paniers dans l’huile, puis le sel.', type: 'kitchen', kind: 'fryer', item: ['frites', 'Frites'], steps: ['Frire', 'Saler'] },
      { id: 'nuggets', name: 'Nuggets', type: 'kitchen', kind: 'fryer', item: ['nuggets', 'Nuggets'], steps: ['Frire', 'Saler'] },
      { id: 'croustillant', name: 'Poulet croustillant', type: 'kitchen', kind: 'fryer', item: ['poulet_croustillant', 'Poulet croustillant'], steps: ['Frire', 'Saler'] },
      { id: 'cheeseburger', name: 'Assemblage : cheeseburger', text: 'Six couches à empiler selon le ticket.', type: 'kitchen', kind: 'stack', item: ['cheeseburger', 'Cheeseburger'], layers: ['sauce', 'steak', 'cheddar', 'oignon', 'salade', 'chapeau'], extras: ['tomate'] },
      { id: 'double', name: 'Assemblage : double bacon', text: 'Le plus haut : huit couches.', type: 'kitchen', kind: 'stack', item: ['burger_bacon', 'Double bacon'], layers: ['sauce', 'steak', 'cheddar', 'bacon', 'steak', 'cheddar', 'salade', 'chapeau'], extras: ['tomate'] },
      { id: 'chicken', name: 'Assemblage : burger poulet', type: 'kitchen', kind: 'stack', item: ['burger_poulet', 'Burger poulet'], layers: ['salade', 'poulet', 'sauce', 'tomate', 'chapeau'], extras: ['cheddar', 'bacon'] },
      { id: 'oeuf', name: 'Assemblage : burger œuf bacon', type: 'kitchen', kind: 'stack', item: ['burger_oeuf', 'Burger œuf bacon'], layers: ['sauce', 'steak', 'bacon', 'oeuf', 'tomate', 'chapeau'], extras: ['cheddar'] },
    ],
  },
  {
    title: 'Ferme',
    icon: 'leaf',
    games: [
      { id: 'compost', name: 'Compostage', type: 'compost', steps: ['Mélanger', 'Retourner', 'Ensacher'] },
      { id: 'tomate', name: 'Récolte de tomates', type: 'farm', rule: 'harvest', crop: 'tomate' },
      { id: 'salade', name: 'Récolte de salades', type: 'farm', rule: 'harvest', crop: 'salade' },
      { id: 'oignon', name: 'Récolte d’oignons', type: 'farm', rule: 'harvest', crop: 'oignon' },
      { id: 'ble', name: 'Récolte de blé', type: 'farm', rule: 'harvest', crop: 'ble' },
      { id: 'chanvre', name: 'Récolte de chanvre', type: 'farm', rule: 'harvest', crop: 'chanvre' },
      { id: 'patate', name: 'Récolte de pommes de terre', type: 'farm', rule: 'harvest', crop: 'pomme_de_terre' },
      { id: 'bake', name: 'Fournée de pain', type: 'farm', rule: 'bake', how: BAKE_HOW },
      { id: 'eggs', name: 'Ramassage des œufs', type: 'farm', rule: 'eggs', how: ANIMAL_HOW.eggs },
      { id: 'milk', name: 'Traite', type: 'farm', rule: 'milk', how: ANIMAL_HOW.milk },
      { id: 'shear', name: 'Tonte', type: 'farm', rule: 'shear', how: ANIMAL_HOW.shear },
      { id: 'vache', name: 'Découpe : bœuf', type: 'farm', rule: 'butcher', how: ANIMAL_HOW.butcher, species: 'vache' },
      { id: 'cochon', name: 'Découpe : porc', type: 'farm', rule: 'butcher', how: ANIMAL_HOW.butcher, species: 'cochon' },
      { id: 'mouton', name: 'Découpe : agneau', type: 'farm', rule: 'butcher', how: ANIMAL_HOW.butcher, species: 'mouton' },
      { id: 'poule', name: 'Découpe : volaille', type: 'farm', rule: 'butcher', how: ANIMAL_HOW.butcher, species: 'poule' },
    ],
  },
]

export default function StaffGames() {
  const [play, setPlay] = useState(null) // { game, solo, key }
  const close = useCallback(() => setPlay(null), [])
  const start = (game, solo = null) => setPlay({ game, solo, key: Date.now() })

  return (
    <div className="pn-sg">
      <p className="pn-sg-note">
        <Icon name="eye" size={18} />
        Lance un mini-jeu en entier ou une seule étape. Aucun métier ni objet n’est nécessaire, et rien n’est consommé ni enregistré.
      </p>
      {GROUPS.map((g) => (
        <section key={g.title}>
          <h3>
            <Icon name={g.icon} size={18} /> {g.title}
          </h3>
          <ul>
            {g.games.map((game) => (
              <li key={game.id} className="pn-sg-card">
                <button type="button" className="pn-sg-main" onClick={() => start(game)}>
                  <span className="pn-sg-shot">
                    {PREVIEWS[`./games/${game.id}.webp`] && <img src={PREVIEWS[`./games/${game.id}.webp`]} alt="" loading="lazy" />}
                    <i>Lancer</i>
                  </span>
                  <strong>{game.name}</strong>
                  {game.text && <small>{game.text}</small>}
                </button>
                {game.steps && (
                  <div className="pn-sg-steps">
                    {game.steps.map((s, i) => (
                      <button key={s} type="button" onClick={() => start(game, i)} aria-label={`${game.name} : ${s} seulement`}>
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {play && <TestGame key={play.key} game={play.game} solo={play.solo} onClose={close} onReplay={() => start(play.game, play.solo)} />}
    </div>
  )
}

function TestGame({ game, solo, onClose, onReplay }) {
  const Game = { lab: TestLab, surgery: TestSurgery, compost: TestCompost, bench: TestBench, farm: TestFarm, metal: TestMetal, kitchen: TestKitchen, heist: TestHeist }[game.type]
  return <Game game={game} solo={solo} onClose={onClose} onReplay={onReplay} />
}

function TestLab({ solo, onClose }) {
  const [params] = useState(makeLab)
  // Une teinte de médicament au hasard à chaque lancement
  const [med] = useState(() => {
    const ids = Object.keys(MED_COLORS)
    return { id: ids[Math.floor(Math.random() * ids.length)], name: 'Médicament test' }
  })
  return <LabGame med={med} params={params} solo={solo} note={NOTE} onFinish={async (inputs) => rateLab(params, inputs)} onAbandon={onClose} onClose={onClose} />
}

function TestSurgery({ game, solo, onClose }) {
  const [params] = useState(() => makeSurgery(game.target, game.goal))
  return <SurgeryGame patient="Patient test" operation={game} params={params} solo={solo} note={NOTE} onFinish={async (inputs) => rateSurgery(params, inputs)} onAbandon={onClose} onClose={onClose} />
}

function TestCompost({ solo, onClose }) {
  const [params] = useState(() => makeCompost())
  return <CompostGame params={params} solo={solo} note={NOTE} onFinish={async (inputs) => rateCompost(params, inputs)} onAbandon={onClose} onClose={onClose} />
}

function TestMetal({ game, solo, onClose }) {
  const [job] = useState(() => ({ kind: game.kind, target: game.target, quantity: 1, params: makeMetal(game.kind), itemId: game.item[0], itemName: game.item[1] }))
  return <MetalGame job={job} solo={solo} note={NOTE} onFinish={async (inputs) => rateMetal(game.kind, job.params, inputs)} onAbandon={onClose} onClose={onClose} />
}

function TestKitchen({ game, solo, onClose }) {
  const [job] = useState(() => ({ kind: game.kind, quantity: 1, params: makeKitchen(game), itemId: game.item[0], itemName: game.item[1] }))
  return <KitchenGame job={job} solo={solo} note={NOTE} onFinish={async (inputs) => rateKitchen(game.kind, job.params, inputs)} onAbandon={onClose} onClose={onClose} />
}

const TEST_CODE = '2026'
function TestHeist({ game, onClose }) {
  const [codes] = useState(() => [{ name: 'Coffre-fort', code: TEST_CODE }])
  return (
    <HeistGame
      game={{ target: 'test', ...game.job, name: game.name }}
      codes={codes}
      note={NOTE}
      onFinish={async ({ score, code }) => (code && code !== TEST_CODE ? { ok: false, wrong: true, left: 4 } : { ok: true, score })}
      onAbandon={onClose}
      onClose={onClose}
    />
  )
}

const PLAYS = { bake: BakePlay, eggs: EggsPlay, milk: MilkPlay, shear: ShearPlay }

function TestFarm({ game, onClose }) {
  const [params] = useState(() => FARM[game.rule].make())
  // Composant stable pendant la partie (sinon le jeu redémarre)
  const Phase = useMemo(() => {
    if (game.rule === 'harvest') return function Harvest(props) {
      return <HarvestPlay {...props} crop={game.crop} />
    }
    if (game.rule === 'butcher') return function Cut(props) {
      return <CutPlay {...props} species={game.species} />
    }
    return PLAYS[game.rule]
  }, [game])
  return (
    <GameShell
      test
      kicker="Ferme · test"
      title={game.name}
      how={game.how || HARVEST_HOW[game.crop]}
      params={params}
      Phase={Phase}
      onFinish={async (gestures) => ({ score: FARM[game.rule].score(params, gestures) })}
      describe={() => NOTE}
      onAbandon={onClose}
      onClose={onClose}
    />
  )
}

function TestBench({ game, solo, onClose, onReplay }) {
  const craft = useMemo(() => ({ id: 'test', kind: game.id, name: game.name, inputs: game.inputs, outputs: [{ itemId: game.out, name: game.name, quantity: 1 }] }), [game])
  const [score, setScore] = useState(null)
  return createPortal(
    <div className="pn-sg-overlay" role="dialog" aria-modal="true" aria-label={`Test : ${game.name}`}>
      <div className="pn-sg-tablet">
        {score === null ? (
          <Suspense fallback={null}>
            <Workbench craft={craft} solo={solo} onFinish={setScore} onCancel={onClose} />
          </Suspense>
        ) : (
          <div className="pn-sg-end">
            <small>Résultat du test</small>
            <strong>{score} / 100</strong>
            <p>{NOTE}</p>
            <div>
              <button type="button" className="pn-button" onClick={onReplay} autoFocus>
                Rejouer
              </button>
              <button type="button" className="pn-ghost-button" onClick={onClose}>
                Fermer
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
