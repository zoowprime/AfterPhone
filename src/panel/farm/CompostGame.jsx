import { Suspense, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { CompostBag, CompostMix, CompostTurn } from '../../minigames/lazy'
import './Farm.css'

/* =========================================
   MINI-JEU « COMPOSTAGE » (ferme → sacs d'engrais)
   Trois étapes jouées dans des scènes 3D (CompostPhases.jsx) :
     1. Mélanger fumier et déchets verts en gardant l'équilibre.
     2. Retourner le tas à la fourche pour le garder entre 55 et 65 °C.
     3. Ensacher : fermer chaque sac à 25 kg.
   Les gestes bruts partent au serveur, qui recalcule le score (compostRules.js).
   ========================================= */

const PHASES = [
  { id: 'mix', title: 'Mélanger', how: 'Maintiens Espace (ou le clic) pour verser du fumier, relâche pour verser des déchets verts. L’aiguille doit rester dans la zone verte, qui bouge doucement.' },
  { id: 'turn', title: 'Retourner le tas', how: 'Fais tourner la fourche autour du tas avec la souris (ou le doigt). Le tas chauffe tout seul : plus tu tournes vite, plus il refroidit. Garde le thermomètre entre 55 et 65 °C.' },
  { id: 'bag', title: 'Ensacher', how: 'Chaque sac se remplit sous la trémie. Appuie sur Espace (ou clique) pour le fermer quand la balance arrive pile sur 25 kg. Trop tard, il déborde.' },
]

/* =========================================
   FENÊTRE DU JEU
   ========================================= */

// solo : ne jouer qu'une étape · note : phrase affichée au bilan (onglet Animations du staff)
export default function CompostGame({ params, lot, onFinish, onAbandon, onClose, solo, note }) {
  const phases = useMemo(() => (solo == null ? PHASES : [PHASES[solo]]), [solo])
  const [step, setStep] = useState(0)
  const [stage, setStage] = useState('intro') // intro | play | between | sending | result
  const [inputs, setInputs] = useState({})
  const [local, setLocal] = useState([])
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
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

  const Phase = { mix: CompostMix, turn: CompostTurn, bag: CompostBag }[phase.id]

  return createPortal(
    <div className="pn-farm-overlay" role="dialog" aria-modal="true" aria-label="Compostage">
      <div className="pn-farm-window">
        <header className="pn-farm-head">
          <div>
            <small>Ferme · compostage</small>
            <h2>Lot d’engrais</h2>
          </div>
          <ol className="pn-farm-steps">
            {phases.map((ph, i) => (
              <li key={ph.id} className={i < step || stage === 'result' ? 'is-done' : i === step ? 'is-current' : ''}>
                <span>{i + 1}</span> {ph.title}
              </li>
            ))}
          </ol>
          {stage === 'play' && (
            <button type="button" className="pn-mini" onClick={onAbandon}>
              Abandonner
            </button>
          )}
        </header>

        <div className="pn-farm-stage">
          <Suspense fallback={null}>
            <Phase key={phase.id} p={params[phase.id]} playing={stage === 'play'} onDone={phaseDone} />
          </Suspense>

          {stage === 'intro' && (
            <div className="pn-farm-card">
              <small>Étape {step + 1} sur {phases.length}</small>
              <h3>{phase.title}</h3>
              <p>{phase.how}</p>
              <div className="pn-farm-card-actions">
                <button type="button" className="pn-button" onClick={() => setStage('play')} autoFocus>
                  Commencer
                </button>
                {step === 0 && (
                  <button type="button" className="pn-mini" onClick={onAbandon}>
                    Abandonner le lot
                  </button>
                )}
              </div>
            </div>
          )}

          {stage === 'between' && (
            <div className="pn-farm-card">
              <small>{phase.title} : terminé</small>
              <h3 className="pn-farm-score">{local[step]} / 100</h3>
              <p>{local[step] >= 85 ? 'Du beau travail.' : local[step] >= 60 ? 'Correct.' : 'Ça va réduire le lot.'}</p>
              <button
                type="button"
                className="pn-button"
                autoFocus
                onClick={() => {
                  setStep((s) => s + 1)
                  setStage('intro')
                }}
              >
                Étape suivante : {phases[step + 1].title}
              </button>
            </div>
          )}

          {stage === 'sending' && (
            <div className="pn-farm-card">
              <p className="pn-loading">Pesée du lot…</p>
            </div>
          )}

          {stage === 'result' && (
            <div className="pn-farm-card">
              {error ? (
                <>
                  <h3>Problème</h3>
                  <p className="pn-dialog-error">{error}</p>
                </>
              ) : (
                <>
                  <small>{note ? 'Résultat du test' : 'Lot pesé et vérifié'}</small>
                  <h3 className="pn-farm-score">
                    {result.sacks} sac{result.sacks > 1 ? 's' : ''} d’engrais
                  </h3>
                  <div className="pn-farm-bars">
                    {phases.map((ph) => (
                      <div key={ph.id}>
                        <span>{ph.title}</span>
                        <i style={{ '--v': `${result.detail[ph.id]}%` }} />
                        <b>{result.detail[ph.id]}</b>
                      </div>
                    ))}
                  </div>
                  <p>
                    Score : <strong>{result.score} / 100</strong>
                    {lot ? ` (de ${lot.min} à ${lot.max} sacs selon le score).` : '.'}{' '}
                    {note ? note : result.capped ? `Le stock est plein : ${result.lost} sac${result.lost > 1 ? 's' : ''} perdu${result.lost > 1 ? 's' : ''}.` : 'Les sacs sont rangés dans le stockage de la ferme.'}
                  </p>
                </>
              )}
              <button type="button" className="pn-button" onClick={onClose} autoFocus>
                Fermer
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
