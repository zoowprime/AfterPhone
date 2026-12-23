import { Suspense, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { MetalHeat, MetalLoad, MetalPour, MetalStrike } from '../../minigames/lazy'
import { itemIconUrl } from '../panelApi'
import '../farm/Farm.css'
import './Metal.css'

/* =========================================
   FENÊTRE D'UNE ÉTAPE DE MÉTALLURGIE
   Récolte et traitement : un chargement avec des éclats à cliquer.
   Fonte : trois temps (chauffer, couler, frapper).
   Les gestes bruts partent au serveur, qui recalcule le score (metalRules.js).
   solo : ne jouer qu'un temps de la fonte · note : phrase du bilan (staff → Animations)
   ========================================= */

const KINDS = {
  harvest: {
    title: 'Récolte',
    phases: [{ id: 'load', title: 'Miner', how: 'La pioche travaille toute seule. Des éclats brillent un court instant dans la roche : clique-les pour ramener plus de minerai.' }],
  },
  refine: {
    title: 'Traitement',
    phases: [{ id: 'load', title: 'Traiter', how: 'Le minerai fond dans le bain. Des scories sombres remontent à la surface : clique-les pour les retirer et obtenir plus de métal propre.' }],
  },
  smelt: {
    title: 'Fonte',
    phases: [
      { id: 'heat', title: 'Chauffer', how: 'Maintiens Espace (ou le clic) pour souffler sur les braises, relâche pour laisser refroidir. Garde la température dans la zone verte, qui bouge doucement.' },
      { id: 'pour', title: 'Couler', how: 'Trois moules à remplir. Maintiens Espace (ou le clic) pour verser et relâche pile au trait blanc. Trop, et le métal déborde.' },
      { id: 'strike', title: 'Frapper', how: 'Un anneau se resserre sur la pièce. Appuie sur Espace (ou clique) quand il touche le cercle. Six coups pour finir la pièce.' },
    ],
  },
}
const PHASE = { load: MetalLoad, heat: MetalHeat, pour: MetalPour, strike: MetalStrike }

export default function MetalGame({ job, solo, note, onFinish, onAbandon, onClose }) {
  const kind = KINDS[job.kind]
  const phases = useMemo(() => (solo == null ? kind.phases : [kind.phases[solo]]), [kind, solo])
  const [step, setStep] = useState(0)
  const [stage, setStage] = useState('intro') // intro | play | between | sending | result
  const [inputs, setInputs] = useState({})
  const [local, setLocal] = useState([])
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const phase = phases[step]
  const Phase = PHASE[phase.id]
  const item = { itemId: job.itemId, name: job.itemName }

  const phaseDone = (gestures, score) => {
    const all = phase.id === 'load' ? gestures : { ...inputs, [phase.id]: gestures }
    setInputs(all)
    setLocal((l) => [...l, score])
    if (step < phases.length - 1) return setStage('between')
    setStage('sending')
    return onFinish(all)
      .then(setResult)
      .catch((e) => setError(e.message))
      .finally(() => setStage('result'))
  }

  return createPortal(
    <div className="pn-farm-overlay pn-metal-overlay" role="dialog" aria-modal="true" aria-label={`${kind.title} : ${job.itemName}`}>
      <div className="pn-farm-window">
        <header className="pn-farm-head">
          <div>
            <small>Métallurgie · {kind.title.toLowerCase()}</small>
            <h2>
              {job.kind === 'smelt' && job.quantity > 1 ? `${job.quantity} × ` : ''}
              {job.itemName}
            </h2>
          </div>
          {phases.length > 1 && (
            <ol className="pn-farm-steps">
              {phases.map((ph, i) => (
                <li key={ph.id} className={i < step || stage === 'result' ? 'is-done' : i === step ? 'is-current' : ''}>
                  <span>{i + 1}</span> {ph.title}
                </li>
              ))}
            </ol>
          )}
          {stage === 'play' && (
            <button type="button" className="pn-mini" onClick={onAbandon}>
              Abandonner
            </button>
          )}
        </header>

        <div className="pn-farm-stage">
          <Suspense fallback={null}>
            <Phase key={phase.id} p={phase.id === 'load' ? job.params : job.params[phase.id]} kind={job.kind} target={job.target} item={item} playing={stage === 'play'} onDone={phaseDone} />
          </Suspense>

          {stage === 'intro' && (
            <div className="pn-farm-card">
              <small>{phases.length > 1 ? `Étape ${step + 1} sur ${phases.length}` : 'Comment faire'}</small>
              <h3>{phase.title}</h3>
              <p>{phase.how}</p>
              <div className="pn-farm-card-actions">
                <button type="button" className="pn-button" onClick={() => setStage('play')} autoFocus>
                  Commencer
                </button>
                {step === 0 && (
                  <button type="button" className="pn-mini" onClick={onAbandon}>
                    {note ? 'Fermer' : 'Abandonner'}
                  </button>
                )}
              </div>
            </div>
          )}

          {stage === 'between' && (
            <div className="pn-farm-card">
              <small>{phase.title} : terminé</small>
              <h3 className="pn-farm-score">{local[step]} / 100</h3>
              <p>{local[step] >= 85 ? 'Du travail d’orfèvre.' : local[step] >= 60 ? 'Correct.' : 'Ça peut coûter une pièce.'}</p>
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
              <p className="pn-loading">Vérification…</p>
            </div>
          )}

          {stage === 'result' && (
            <div className="pn-farm-card pn-metal-result">
              {error ? (
                <>
                  <h3>Problème</h3>
                  <p className="pn-dialog-error">{error}</p>
                </>
              ) : (
                <Result result={result} item={item} note={note} phases={phases} />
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

function Result({ result, item, note, phases }) {
  const failed = !note && result.amount === 0
  return (
    <>
      <small>{note ? 'Résultat du test' : failed ? 'Coulée ratée' : 'Rangé dans le stockage'}</small>
      <span className={`pn-metal-prize ${failed ? 'is-failed' : ''}`}>
        <img src={itemIconUrl(item.itemId)} alt="" />
      </span>
      <h3 className="pn-farm-score">{note ? `${result.score} / 100` : failed ? 'Aucune pièce' : `${result.amount} × ${item.name}`}</h3>
      {result.detail && phases.length > 1 && (
        <div className="pn-farm-bars">
          {phases.map((ph) => (
            <div key={ph.id}>
              <span>{ph.title}</span>
              <i style={{ '--v': `${result.detail[ph.id]}%` }} />
              <b>{result.detail[ph.id]}</b>
            </div>
          ))}
        </div>
      )}
      <p>
        {note || (
          <>
            Score : <strong>{result.score} / 100</strong>
            {result.asked > result.amount && !failed ? `, ${result.asked - result.amount} pièce${result.asked - result.amount > 1 ? 's' : ''} ratée${result.asked - result.amount > 1 ? 's' : ''} sur ${result.asked}` : ''}.
            {result.extra?.map((e) => ` En plus : ${e.quantity} × ${e.name}.`)}
            {result.wait > 0 && ` Prochaine étape dans ${Math.ceil(result.wait / 60000)} min.`}
          </>
        )}
      </p>
    </>
  )
}
