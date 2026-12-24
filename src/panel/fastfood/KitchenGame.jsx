import { Suspense, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { KitchenFry, KitchenGrill, KitchenShake, KitchenStack } from '../../minigames/lazy'
import { itemIconUrl } from '../panelApi'
import '../farm/Farm.css'
import './Kitchen.css'

/* =========================================
   FENÊTRE D'UNE PRÉPARATION DE FAST-FOOD
   Plaque : une étape. Friteuse : cuire, puis égoutter et saler. Burger : assemblage.
   Les gestes bruts partent au serveur, qui recalcule le score (kitchenRules.js).
   solo : ne jouer qu'une étape · note : phrase du bilan (staff → Animations)
   ========================================= */

const KINDS = {
  grill: {
    title: 'Plaque',
    phases: [{ id: 'grill', title: 'Griller', how: 'Quatre pièces cuisent, chacune à sa vitesse. Clique une pièce quand sa jauge arrive dans la zone dorée : une fois pour la retourner, une seconde fois pour la sortir. Trop tard, elle brûle.' }],
  },
  fryer: {
    title: 'Friteuse',
    phases: [
      { id: 'fry', title: 'Frire', how: 'Trois paniers plongent dans l’huile. Clique un panier pour le relever quand sa jauge arrive dans la zone dorée.' },
      { id: 'shake', title: 'Saler', how: 'Un anneau se resserre. Appuie sur Espace (ou clique) quand il touche le cercle, six fois, pour égoutter et saler.' },
    ],
  },
  stack: {
    title: 'Assemblage',
    phases: [{ id: 'stack', title: 'Assembler', how: 'Suis le ticket, de bas en haut. Clique le bon bac pour prendre l’ingrédient : il se balance au-dessus du burger. Clique encore (ou Espace) quand il est bien au centre.' }],
  },
}
const PHASE = { grill: KitchenGrill, fry: KitchenFry, shake: KitchenShake, stack: KitchenStack }

export default function KitchenGame({ job, solo, note, onFinish, onAbandon, onClose }) {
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
    const all = job.kind === 'fryer' ? { ...inputs, [phase.id]: gestures } : gestures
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
    <div className="pn-farm-overlay pn-kitchen-overlay" role="dialog" aria-modal="true" aria-label={`${kind.title} : ${job.itemName}`}>
      <div className="pn-farm-window">
        <header className="pn-farm-head">
          <div>
            <small>Cuisine · {kind.title.toLowerCase()}</small>
            <h2>
              {job.quantity > 1 ? `${job.quantity} × ` : ''}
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
            <Phase key={phase.id} p={job.kind === 'fryer' ? job.params[phase.id] : job.params} item={item} playing={stage === 'play'} onDone={phaseDone} />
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
              <p>{local[step] >= 85 ? 'Doré comme il faut.' : local[step] >= 60 ? 'Ça se mange très bien.' : 'Il y aura un peu de perte.'}</p>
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
            <div className="pn-farm-card">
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
  const lost = result.asked - result.amount
  return (
    <>
      <small>{note ? 'Résultat du test' : failed ? 'Bon pour la poubelle' : 'Rangé dans le stockage'}</small>
      <span className={`pn-kitchen-prize ${failed ? 'is-failed' : ''}`}>
        <img src={itemIconUrl(item.itemId)} alt="" />
      </span>
      <h3 className="pn-farm-score">{note ? `${result.score} / 100` : failed ? 'Rien à servir' : `${result.amount} × ${item.name}`}</h3>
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
            {lost > 0 && !failed ? `, ${lost} perdu${lost > 1 ? 's' : ''} sur ${result.asked}` : ''}.
          </>
        )}
      </p>
    </>
  )
}
