import { Suspense, useCallback, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { BurglaryGlass, BurglaryLock, BurglaryRummage, BurglaryWires, HeistBlast, HeistCode, HeistDrill, HeistGrab, HeistHack, HeistPry, HeistSmash, HeistThreat } from '../../minigames/lazy'
import { itemIconUrl } from '../panelApi'
import '../farm/Farm.css'
import './Heist.css'

/* =========================================
   FENÊTRE D'UN GESTE DE BRAQUAGE
   game : { target, kind, name, method, game, tool } donné par le bot (AfterBot src/heist/rules.js)
   onFinish({ score } ou { code }) → résultat du bot. Inventaire plein : le butin attend,
   le joueur fait de la place et recommence l'envoi.
   Sert aussi au cambriolage (game.quiet) et au vol de véhicule (kind « car »).
   note : phrase du bilan (staff → Animations)
   ========================================= */

const min = (s) => s * 1000
// min : durée que le bot exige au moins (la même que dans rules.js)
const GAMES = {
  threat: { Phase: HeistThreat, title: 'Menacer', min: min(5), how: 'Le caissier vide la caisse dans le sac. Quand sa main file vers le bouton rouge, appuie sur Espace (ou clique) avant qu’il l’atteigne.' },
  pry: { Phase: HeistPry, title: 'Forcer', min: min(3.5), how: 'Le curseur va et vient. Appuie sur Espace (ou clique) quand il passe dans la zone verte. Trois fois, et le tiroir cède.' },
  code: { Phase: HeistCode, title: 'Taper le code', min: min(1), how: 'Tape les quatre chiffres sur le clavier du coffre, à la souris, au doigt ou au clavier. Cinq codes faux bloquent la serrure.' },
  drill: { Phase: HeistDrill, title: 'Percer', min: min(10), how: 'Maintiens Espace (ou le clic) pour percer. Garde la chaleur dans la zone verte : c’est là que le foret avance le plus vite. Trop chaud, il se bloque.' },
  blast: { Phase: HeistBlast, title: 'Faire sauter', min: min(6), how: 'Pose chaque charge sur son repère, puis appuie pour déclencher. Tu te mets à couvert pendant le compte à rebours.' },
  hack: { Phase: HeistHack, title: 'Pirater', min: min(7), how: 'Une séquence de cinq blocs s’affiche en haut de l’écran. Touche ces blocs dans l’ordre, dans la grille. Une erreur fait perdre de la précision.' },
  smash: { Phase: HeistSmash, title: 'Briser', min: min(3), how: 'Frappe trois fois le point faible de la vitre, puis touche les bijoux pour les rafler.' },
  grab: { Phase: HeistGrab, title: 'Vider', min: min(5), how: 'Touche les liasses pour les jeter dans le sac. Plus tu en prends, plus tu repars riche.' },
  lock: { Phase: BurglaryLock, title: 'Crocheter', min: min(5), how: 'Maintiens Espace (ou le clic) pour lever la goupille, et relâche quand le repère est dans la zone verte. Quatre goupilles à placer.' },
  crowbar: { Phase: HeistPry, title: 'Forcer', min: min(3.5), how: 'Le curseur va et vient. Appuie sur Espace (ou clique) quand il passe dans la zone verte. Trois bonnes poussées, et la porte cède.' },
  rummage: { Phase: BurglaryRummage, title: 'Fouiller', min: min(5), how: 'Il fait noir. Promène ta lampe avec la souris ou le doigt, et touche tout ce qui a de la valeur.' },
  glass: { Phase: BurglaryGlass, title: 'Casser la vitre', min: min(2.5), how: 'Frappe trois fois le point faible de la vitre. C’est rapide, mais tout le monde l’entend.' },
  wires: { Phase: BurglaryWires, title: 'Démarrer', min: min(5), how: 'Relie chaque fil à la borne de la même couleur et de la même lettre. Ensuite, maintiens Espace (ou le clic) pour lancer le moteur.' },
}

export default function HeistGame({ game, codes, alarmAt, note, onFinish, onAbandon, onClose }) {
  const { Phase, title, how, min: least } = GAMES[game.game]
  const [stage, setStage] = useState('intro') // intro | play | sending | result
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [openedAt] = useState(() => performance.now())
  const input = useRef(null) // ce qui est parti au bot, à renvoyer si l'inventaire était plein
  const opened = useRef(null) // réponse du bot pour un code juste

  const send = useCallback(
    async (body) => {
      input.current = body
      const wait = openedAt + least + 150 - performance.now()
      if (wait > 0) await new Promise((r) => setTimeout(r, wait))
      return onFinish(body)
    },
    [onFinish, least, openedAt],
  )
  const submit = async (body) => {
    setStage('sending')
    setError('')
    try {
      setResult(await send(body))
    } catch (e) {
      setError(e.message)
    }
    setStage('result')
  }
  const check = async (code) => {
    try {
      const out = await send({ code })
      if (!out.ok && out.left === 0) setTimeout(() => {
        setResult(out)
        setStage('result')
      }, 1500)
      if (out.ok) opened.current = out
      return out
    } catch (e) {
      setError(e.message)
      setStage('result')
      return { ok: false, left: 0 }
    }
  }
  const done = (score) => {
    if (!opened.current) return submit({ score })
    setResult(opened.current)
    return setStage('result')
  }

  return createPortal(
    <div className="pn-farm-overlay pn-heist-overlay" role="dialog" aria-modal="true" aria-label={`${title} : ${game.name}`}>
      <div className="pn-farm-window">
        <header className="pn-farm-head">
          <div>
            <small>{game.kind === 'car' ? 'Vol de véhicule' : game.quiet ? 'Cambriolage' : 'Braquage'} · {title.toLowerCase()}</small>
            <h2>{game.name}</h2>
          </div>
          {stage === 'play' && (
            <button type="button" className="pn-mini" onClick={onAbandon}>
              Laisser tomber
            </button>
          )}
        </header>
        <div className="pn-farm-stage">
          <Suspense fallback={null}>
            <Phase game={game} codes={codes} alarmAt={alarmAt} playing={stage === 'play'} check={check} onDone={done} />
          </Suspense>

          {stage === 'intro' && (
            <div className="pn-farm-card">
              <small>Comment faire</small>
              <h3>{title}</h3>
              <p>{how}</p>
              <div className="pn-farm-card-actions">
                <button type="button" className="pn-button" onClick={() => setStage('play')} autoFocus>
                  C’est parti
                </button>
                <button type="button" className="pn-mini" onClick={onAbandon}>
                  {note ? 'Fermer' : 'Laisser tomber'}
                </button>
              </div>
            </div>
          )}
          {stage === 'sending' && (
            <div className="pn-farm-card">
              <p className="pn-loading">Un instant…</p>
            </div>
          )}
          {stage === 'result' && (
            <div className="pn-farm-card">
              {error ? (
                <>
                  <h3>Attends</h3>
                  <p className="pn-dialog-error">{error}</p>
                  <div className="pn-farm-card-actions">
                    <button type="button" className="pn-button" onClick={() => submit(input.current)}>
                      Réessayer
                    </button>
                    <button type="button" className="pn-mini" onClick={onAbandon}>
                      Laisser tomber
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <Loot result={result} game={game} note={note} />
                  {/* Pas de sélection automatique : la barre d'espace du mini-jeu fermerait le bilan */}
                  <button type="button" className="pn-button" onClick={onClose}>
                    {note ? 'Fermer' : 'Continuer'}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.querySelector('.pn-root') || document.body,
  )
}

const FAILED = { lock: 'La serrure a tenu bon.', crowbar: 'La porte a tenu bon.', wires: 'Le moteur n’a pas pris.', pry: 'Le tiroir a tenu bon.', drill: 'Le blindage a tenu bon.', hack: 'La serrure n’a pas cédé et le boîtier a grillé.', code: 'Le clavier est bloqué. Il faut percer ce coffre ou le faire sauter.' }

// Vol de véhicule : ce que l'étape réussie change
const CAR_DONE = {
  door: ['La portière est ouverte', 'Il reste à démarrer. Si quelqu’un a vu ou entendu, le VDPD le saura bientôt.'],
  wires: ['Le moteur tourne', 'L’adresse du garage vient d’arriver.'],
  tracker: ['Traceur grillé', 'Le VDPD ne te suit plus.'],
}

function Loot({ result, game, note }) {
  if (note) {
    return (
      <>
        <small>Résultat du test</small>
        <h3 className="pn-farm-score">{result.ok ? (result.score === undefined ? 'Ouvert' : `${result.score} / 100`) : 'Raté'}</h3>
        <p>{note}</p>
      </>
    )
  }
  return (
    <>
      <small>{game.name}</small>
      {!result.ok && <h3>Raté</h3>}
      {result.step && result.ok && <h3 className="pn-farm-score">{CAR_DONE[result.step][0]}</h3>}
      {game.kind === 'panel' && result.ok && <h3 className="pn-farm-score">{result.silenced ? 'Alarme coupée' : 'Trop tard'}</h3>}
      {result.door && <h3 className="pn-farm-score">La voie est libre</h3>}
      {(result.cash > 0 || result.jewels > 0 || result.goods > 0) && (
        <div className="pn-heist-loot">
          {result.cash > 0 && (
            <span>
              <img src={itemIconUrl('argent')} alt="" />
              <strong>+{formatMoney(result.cash * 100)}</strong>
            </span>
          )}
          {result.jewels > 0 && (
            <span>
              <img src={itemIconUrl('bijoux')} alt="" />
              <strong>
                {result.jewels} bijou{result.jewels > 1 ? 'x' : ''}
              </strong>
            </span>
          )}
          {result.goods > 0 && (
            <span>
              <img src={itemIconUrl('electronique_volee')} alt="" />
              <strong>
                {result.goods} objet{result.goods > 1 ? 's' : ''}
              </strong>
            </span>
          )}
        </div>
      )}
      <p>
        {!result.ok && (result.step === 'door' && game.game === 'hack' ? 'La portière n’a pas cédé et le boîtier a grillé.' : FAILED[game.game])}
        {result.step && result.ok && CAR_DONE[result.step][1]}
        {game.kind === 'panel' && result.ok && (result.silenced ? 'Tu as retrouvé du temps avant l’appel des voisins.' : 'Le VDPD était déjà prévenu.')}
        {result.door && (game.kind === 'entry' ? 'La porte d’entrée est ouverte. Fais vite.' : 'La salle des coffres est ouverte. Le VDPD reçoit une nouvelle alerte.')}
        {result.ok && !result.door && !result.step && game.kind !== 'panel' && 'C’est dans ton inventaire.'}
        {result.broken && ` Ton outil s’est cassé : ${result.broken}.`}
      </p>
    </>
  )
}
