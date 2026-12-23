import { Suspense, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { SurgeryIncision, SurgeryIntervention, SurgerySuture } from '../../minigames/lazy'
import { PHASES } from './SurgeryGame'
import { useTheatreReplay } from './theatreFeed'
import './Hospital.css'

/* =========================================
   REGARDER UNE OPÉRATION EN DIRECT (joueur invité par le chirurgien)
   Même bloc que le chirurgien, sans la main : ses gestes sont rejoués avec
   environ une seconde de retard. Le résultat affiché est celui du serveur.
   ========================================= */

const VIEWS = { incision: SurgeryIncision, intervention: SurgeryIntervention, suture: SurgerySuture }
const LATE_MS = 4000 // phase suivante déjà commencée : on n'attend pas plus la fin de celle-ci

function outcome(e) {
  if (e.status === 'abandoned') return 'Le chirurgien a interrompu l’opération.'
  if (e.died) return 'Le patient n’a pas survécu.'
  if (e.status === 'success') return 'L’opération est réussie.'
  if (e.status === 'complication') return 'L’opération est faite, mais il y a eu des complications.'
  if (e.status === 'useless') return 'L’opération n’a rien réglé.'
  return 'L’opération a échoué.'
}

export default function TheatreViewer({ id, onClose, onLeave }) {
  const { view, error, replayOf } = useTheatreReplay(id)
  const [step, setStep] = useState(null) // phase affichée (un peu en retard sur le chirurgien)
  const [finished, setFinished] = useState(-1) // dernière phase rejouée jusqu'au bout

  const ahead = view ? view.step : null
  const ended = view?.ended || null
  useEffect(() => {
    if (ahead === null) return undefined
    if (step === null || ahead < step || finished >= step) {
      if (step !== ahead) setStep(ahead)
      return undefined
    }
    if (ahead === step) return undefined
    const t = setTimeout(() => setStep(ahead), LATE_MS)
    return () => clearTimeout(t)
  }, [ahead, step, finished])

  // Résultat : après la fin de la dernière phase rejouée (ou un court délai)
  const [showEnd, setShowEnd] = useState(false)
  useEffect(() => {
    if (!ended) return undefined
    const t = setTimeout(() => setShowEnd(true), ended.status === 'abandoned' || finished >= PHASES.length - 1 ? 0 : LATE_MS)
    return () => clearTimeout(t)
  }, [ended, finished])

  const phase = step === null ? null : PHASES[step]
  const replay = step === null ? null : replayOf(step)
  const waiting = view && step === ahead && view.stage === 'intro' && !ended
  const between = view && !ended && finished >= step && step === ahead
  const View = phase && VIEWS[phase.id]

  return createPortal(
    <div className="pn-lab-overlay is-live" role="dialog" aria-modal="true" aria-label="Opération en direct">
      <div className="pn-lab-window is-surgery">
        <header className="pn-lab-head">
          <div className="pn-lab-title">
            <i className="pn-lab-vial is-or" aria-hidden="true" />
            <div>
              <small>
                <span className="pn-or-live">En direct</span> {view ? `${view.hospital} · ${view.patient}` : ''}
              </small>
              <h2>{view?.operation || 'Bloc opératoire'}</h2>
            </div>
          </div>
          {step !== null && (
            <ol className="pn-lab-steps">
              {PHASES.map((ph, i) => (
                <li key={ph.id} className={i < step || showEnd ? 'is-done' : i === step ? 'is-current' : ''}>
                  <span>{i < step || showEnd ? '✓' : i + 1}</span> {ph.title}
                </li>
              ))}
            </ol>
          )}
        </header>

        <div className="pn-lab-stage">
          {View && replay && !showEnd && (
            <Suspense fallback={null}>
              <View
                key={`${phase.id}-${replay.id}`}
                p={view.params[phase.id]}
                kind={view.params.target}
                playing={!waiting}
                replay={replay}
                onDone={() => setFinished(step)}
              />
            </Suspense>
          )}
          {!view && !error && <p className="pn-loading">Tu entres dans la salle d’observation…</p>}
          {(waiting || between) && !showEnd && (
            <p className="pn-or-wait">
              {waiting ? `${view.surgeon} se prépare : ${phase.title.toLowerCase()}` : `${phase.title} terminée. ${view.surgeon} passe à la suite.`}
            </p>
          )}
          {error && !showEnd && (
            <div className="pn-lab-card">
              <h3>Direct coupé</h3>
              <p>{error}</p>
              <button type="button" className="pn-button" onClick={onClose}>
                Fermer
              </button>
            </div>
          )}
          {showEnd && (
            <div className="pn-lab-card">
              <small>Fin de l’opération</small>
              <span className={`pn-lab-quality ${ended.status === 'success' ? 'is-excellent' : ended.status === 'complication' ? 'is-poor' : 'is-failed'}`}>{ended.statusLabel}</span>
              <p>{outcome(ended)}</p>
              <button type="button" className="pn-button" onClick={onClose} autoFocus>
                Fermer
              </button>
            </div>
          )}
        </div>

        <footer className="pn-lab-foot">
          <span>{view ? `Tu regardes ${view.surgeon} opérer.` : ''}</span>
          {!showEnd && !error && (
            <button type="button" className="pn-ghost-button" onClick={onLeave}>
              Arrêter de regarder
            </button>
          )}
        </footer>
      </div>
    </div>,
    document.body,
  )
}
