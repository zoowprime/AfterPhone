import { Suspense, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../icons'
import Spectators from './Spectators'
import { useTheatreTape } from './theatreFeed'
import { SurgeryIncision, SurgeryIntervention, SurgerySuture } from '../../minigames/lazy'

/* =========================================
   MINI-JEU DE CHIRURGIE (bloc opératoire)
   Trois phases jouées dans des scènes 3D (SurgeryPhases.jsx) :
   incision au scalpel, intervention, suture. Les gestes bruts partent au
   serveur, qui rejoue tout et décide du résultat.
   Avec des spectateurs (live), les gestes partent aussi en direct chez eux.
   ========================================= */

export const PHASES = [
  { id: 'incision', icon: '⟋', title: 'Incision', how: 'Maintiens le clic et suis le tracé violet au scalpel, d’un bout à l’autre. Reste sur la ligne et prends ton temps.' },
  { id: 'intervention', icon: '✚', title: 'Intervention', how: '' },
  { id: 'suture', icon: '∿', title: 'Suture', how: 'Appuie sur la flèche affichée (clavier, ou croix à l’écran sur téléphone) pour chaque point, avant que le fil ne lâche. Une erreur coûte cher.' },
]
/* ---------- Déroulement ---------- */

// solo : ne jouer qu'une étape · note : phrase affichée au bilan (onglet Animations du staff)
// live : { companyId, surgeryId, guests } si des joueurs sont invités à regarder
export default function SurgeryGame({ patient, operation, params, onFinish, onAbandon, onClose, solo, note, live = null }) {
  const phases = useMemo(() => (solo == null ? PHASES : [PHASES[solo]]), [solo])
  const [step, setStep] = useState(0)
  const [stage, setStage] = useState('intro')
  const [inputs, setInputs] = useState({})
  const [local, setLocal] = useState([])
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const phase = phases[step]
  const { tape, guests } = useTheatreTape(live, step, stage)
  const how = phase.id === 'intervention' ? `${params.goal} : clique chaque cible avant que son anneau ne se vide. Évite l’artère et le nerf.` : phase.how

  const phaseDone = (data, score) => {
    const all = { ...inputs, ...data }
    setInputs(all)
    setLocal((l) => [...l, score])
    if (step === phases.length - 1) {
      setStage('sending')
      onFinish(all)
        .then((r) => {
          setResult(r)
          setStage('result')
        })
        .catch((e) => {
          setError(e.message)
          setStage('result')
        })
    } else setStage('between')
  }

  const Phase = { incision: SurgeryIncision, intervention: SurgeryIntervention, suture: SurgerySuture }[phase.id]
  const tone = result ? (result.died ? 'is-failed' : result.status === 'success' ? 'is-excellent' : result.status === 'complication' ? 'is-poor' : 'is-failed') : ''

  return createPortal(
    <div className="pn-lab-overlay" role="dialog" aria-modal="true" aria-label={`Bloc opératoire : ${operation.name}`}>
      <div className="pn-lab-window is-surgery">
        <header className="pn-lab-head">
          <div className="pn-lab-title">
            <i className="pn-lab-vial is-or" aria-hidden="true" />
            <div>
              <small>Bloc opératoire · {patient}</small>
              <h2>{operation.name}</h2>
            </div>
          </div>
          <ol className="pn-lab-steps">
            {phases.map((ph, i) => (
              <li key={ph.id} className={i < step || stage === 'result' ? 'is-done' : i === step ? 'is-current' : ''}>
                <span>{i < step || stage === 'result' ? '✓' : i + 1}</span> {ph.title}
              </li>
            ))}
          </ol>
        </header>

        <Spectators guests={guests} />
        <div className={`pn-lab-stage ${stage === 'play' ? 'is-playing' : ''}`}>
          <Suspense fallback={null}>
            <Phase key={phase.id} p={params[phase.id]} kind={params.target} playing={stage === 'play'} onDone={phaseDone} tape={tape} />
          </Suspense>
          {stage === 'intro' && (
            <div className="pn-lab-card">
              <span className="pn-lab-glyph" aria-hidden="true">{phase.icon}</span>
              <small>Phase {step + 1} sur {phases.length}</small>
              <h3>{phase.title}</h3>
              <p>{how}</p>
              <button type="button" className="pn-button" onClick={() => setStage('play')} autoFocus>
                Commencer
              </button>
            </div>
          )}
          {stage === 'between' && (
            <div className="pn-lab-card">
              <small>{phase.title} terminée</small>
              <div className="pn-lab-dial" style={{ '--v': local[step] }}>
                <b>{local[step]}</b>
                <span>/ 100</span>
              </div>
              <p>{local[step] >= 85 ? 'Geste sûr.' : local[step] >= 60 ? 'Correct.' : 'Le patient en pâtit.'}</p>
              <button
                type="button"
                className="pn-button"
                autoFocus
                onClick={() => {
                  setStep((s) => s + 1)
                  setStage('intro')
                }}
              >
                Phase suivante : {phases[step + 1].title}
              </button>
            </div>
          )}
          {stage === 'sending' && (
            <div className="pn-lab-card">
              <span className="pn-lab-spinner" aria-hidden="true" />
              <p className="pn-loading">Bilan opératoire…</p>
            </div>
          )}
          {stage === 'result' && (
            <div className="pn-lab-card">
              {error ? (
                <>
                  <h3>Problème</h3>
                  <p className="pn-dialog-error">{error}</p>
                </>
              ) : (
                <>
                  <small>{note ? 'Résultat du test' : 'Bilan vérifié'}</small>
                  <span className={`pn-lab-quality ${tone}`}>{result.statusLabel}</span>
                  <div className="pn-lab-bars">
                    {phases.map((ph) => (
                      <div key={ph.id}>
                        <span>{ph.title}</span>
                        <i style={{ '--v': `${result.detail[ph.id]}%` }} />
                        <b>{result.detail[ph.id]}</b>
                      </div>
                    ))}
                  </div>
                  <p>
                    Score : <strong>{result.score} / 100</strong>.{' '}
                    {note
                      ? note
                      : result.died
                      ? 'Le patient n’a pas survécu.'
                      : result.status === 'useless'
                        ? 'Cette opération ne correspondait pas à son mal : rien n’est réglé et son état s’aggrave. Revois le diagnostic.'
                        : result.status === 'failed'
                          ? 'L’opération a échoué : son état s’aggrave.'
                          : result.status === 'complication'
                            ? 'L’opération est faite, mais des complications aggravent son état.'
                            : 'L’opération est réussie.'}
                  </p>
                </>
              )}
              <button type="button" className="pn-button" onClick={() => onClose({ failed: Boolean(error) })} autoFocus>
                Fermer
              </button>
            </div>
          )}
        </div>

        {stage !== 'result' && stage !== 'sending' && (
          <footer className="pn-lab-foot">
            <span>
              <Icon name="warning" size={14} /> {note || 'Quitter le bloc interrompt l’opération.'}
            </span>
            <button type="button" className="pn-ghost-button" onClick={onAbandon}>
              Interrompre
            </button>
          </footer>
        )}
      </div>
    </div>,
    document.body,
  )
}
