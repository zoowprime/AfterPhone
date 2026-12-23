import { Suspense, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../icons'
import { LabDose, LabGrind, LabMix } from '../../minigames/lazy'
import { MED_COLORS, QUALITY } from './labRules'

/* =========================================
   MINI-JEU DE PRODUCTION (laboratoire de l'hôpital)
   Trois phases jouées dans des scènes 3D (LabPhases.jsx) :
     1. Broyage : appuie (Espace ou clic) quand l'anneau touche le mortier.
     2. Dosage  : maintiens pour verser, garde le niveau dans la zone verte.
     3. Mélange : tourne la baguette dans le bécher, dans le bon sens, au bon rythme.
   Les gestes bruts sont envoyés au serveur, qui recalcule le score.
   ========================================= */

const PHASES = [
  { id: 'grind', icon: '◎', title: 'Broyage', how: 'Appuie sur Espace (ou clique) au moment où l’anneau se referme sur le mortier. Ni trop tôt, ni trop tard.' },
  { id: 'dose', icon: '◒', title: 'Dosage', how: 'Maintiens Espace (ou le clic) pour verser. Le niveau doit rester dans la zone verte, qui bouge.' },
  { id: 'mix', icon: '◌', title: 'Mélange', how: 'Tourne la baguette dans le bécher avec la souris, dans le sens indiqué, à un rythme régulier.' },
]

const DEFAULT_COLORS = ['#e8fffb', '#3fe0c5']

/* =========================================
   DÉROULEMENT : intro → phase → bilan, ×3, puis envoi au serveur
   ========================================= */

// solo : ne jouer qu'une étape · note : phrase affichée au bilan (onglet Animations du staff)
export default function LabGame({ med, params, onFinish, onAbandon, onClose, solo, note }) {
  const phases = useMemo(() => (solo == null ? PHASES : [PHASES[solo]]), [solo])
  const [step, setStep] = useState(0) // index de phase
  const [stage, setStage] = useState('intro') // intro | play | between | sending | result
  const [inputs, setInputs] = useState({})
  const [local, setLocal] = useState([])
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const colors = MED_COLORS[med.id] || DEFAULT_COLORS
  const phase = phases[step]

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
    } else {
      setStage('between')
    }
  }

  const Phase = { grind: LabGrind, dose: LabDose, mix: LabMix }[phase.id]

  return createPortal(
    <div className="pn-lab-overlay" role="dialog" aria-modal="true" aria-label={`Préparation : ${med.name}`}>
      <div className="pn-lab-window" style={{ '--lab-a': colors[0], '--lab-b': colors[1] }}>
        <header className="pn-lab-head">
          <div className="pn-lab-title">
            <i className="pn-lab-vial" aria-hidden="true" />
            <div>
              <small>Laboratoire · préparation</small>
              <h2>{med.name}</h2>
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

        <div className={`pn-lab-stage ${stage === 'play' ? 'is-playing' : ''}`}>
          <Suspense fallback={null}>
            <Phase key={phase.id} p={params[phase.id]} colors={colors} name={med.name} playing={stage === 'play'} onDone={phaseDone} />
          </Suspense>

          {stage === 'intro' && (
            <div className="pn-lab-card">
              <span className="pn-lab-glyph" aria-hidden="true">{phase.icon}</span>
              <small>Phase {step + 1} sur {phases.length}</small>
              <h3>{phase.title}</h3>
              <p>{phase.how}</p>
              <button type="button" className="pn-button" onClick={() => setStage('play')} autoFocus>
                Commencer
              </button>
            </div>
          )}

          {stage === 'between' && (
            <div className="pn-lab-card">
              <small>{phase.title} terminé</small>
              <div className="pn-lab-dial" style={{ '--v': local[step] }}>
                <b>{local[step]}</b>
                <span>/ 100</span>
              </div>
              <p>{local[step] >= 85 ? 'Excellent travail.' : local[step] >= 60 ? 'Correct.' : 'Ça va peser sur la qualité.'}</p>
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
              <p className="pn-loading">Analyse du lot…</p>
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
                  <small>{note ? 'Résultat du test' : 'Résultat vérifié par le labo'}</small>
                  <span className={`pn-lab-quality ${QUALITY[result.quality].tone}`}>{QUALITY[result.quality].label}</span>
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
                      : result.status === 'failed'
                      ? 'La préparation est ratée : les ingrédients sont perdus.'
                      : `Le lot de ${result.doses} doses repose ${Math.round((result.readyIn || 0) / 60000)} min, puis il pourra être rangé en pharmacie.`}
                  </p>
                </>
              )}
              <button type="button" className="pn-button" onClick={onClose} autoFocus>
                Fermer
              </button>
            </div>
          )}
        </div>

        {stage !== 'result' && stage !== 'sending' && (
          <footer className="pn-lab-foot">
            <span className="pn-muted">
              <Icon name="warning" size={14} /> {note || 'Quitter maintenant fait perdre les ingrédients.'}
            </span>
            <button type="button" className="pn-ghost-button" onClick={onAbandon}>
              Abandonner
            </button>
          </footer>
        )}
      </div>
    </div>,
    document.body,
  )
}
