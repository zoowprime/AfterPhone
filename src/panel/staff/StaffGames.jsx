import { Suspense, useCallback, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { BakePlay, CutPlay, EggsPlay, HarvestPlay, MilkPlay, ShearPlay, Workbench } from '../../minigames/lazy'
import CompostGame from '../farm/CompostGame'
import GameShell from '../farm/GameShell'
import { HARVEST_HOW } from '../farm/gameTexts'
import KitchenGame from '../fastfood/KitchenGame'
import HeistGame from '../heist/HeistGame'
import MetalGame from '../metal/MetalGame'
import LabGame from '../hospital/LabGame'
import { MED_COLORS } from '../hospital/labRules'
import SurgeryGame from '../hospital/SurgeryGame'
import '../hospital/Hospital.css'
import { Icon } from '../icons'
import { FARM, makeCompost, makeKitchen, makeLab, makeMetal, makeSurgery, rateCompost, rateKitchen, rateLab, rateMetal, rateSurgery } from './gameSamples'
import { GAMES, GROUPS } from './gameList'
import { useStaff } from './staffContext'
import './StaffGames.css'

/* =========================================
   STAFF → ANIMATIONS
   Lance n'importe quel mini-jeu sans métier, sans objets et sans session.
   Tout se joue dans le navigateur : rien n'est envoyé au serveur.
   ========================================= */

const NOTE = 'Mode test : rien n’est consommé ni enregistré.'
const PREVIEWS = import.meta.glob('./games/*.webp', { eager: true, import: 'default' })

export default function StaffGames() {
  const { route } = useStaff()
  const [group, setGroup] = useState('')
  // Ouvert depuis la recherche : le mini-jeu demandé se lance
  const asked = GAMES.find((g) => g.id === route.game)
  const [play, setPlay] = useState(asked ? { game: asked, solo: null, key: 0 } : null) // { game, solo, key }
  const close = useCallback(() => setPlay(null), [])
  const start = (game, solo = null) => setPlay({ game, solo, key: Date.now() })

  return (
    <div className="pn-sg">
      <p className="pn-sg-note">
        <Icon name="eye" size={18} />
        Lance un mini-jeu en entier ou une seule étape. Aucun métier ni objet n’est nécessaire, et rien n’est consommé ni enregistré.
      </p>
      <div className="sx-chips">
        {['', ...GROUPS.map((g) => g.title)].map((t) => (
          <button key={t} type="button" className={`pn-chip ${group === t ? 'is-active' : ''}`} aria-pressed={group === t} onClick={() => setGroup(t)}>
            {t || 'Tous'}
          </button>
        ))}
      </div>
      {GROUPS.filter((g) => !group || g.title === group).map((g) => (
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
