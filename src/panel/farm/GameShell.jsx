import { useState } from 'react'
import { createPortal } from 'react-dom'
import { drawBackdrop, motes, rgba, useFarmCanvas, vignette, W, H } from './farmCanvas'
import './Farm.css'

/* =========================================
   Fenêtre commune des mini-jeux de la ferme à UNE étape (récolte, fournil) :
   carte d'explication → partie → envoi au serveur → résultat vérifié.
   Phase : composant qui reçoit { p, onDone(gestures, scoreLocal) }.
   ========================================= */

export default function GameShell({ kicker, title, how, Phase, params, variant = 'yard', onFinish, onAbandon, onClose, describe }) {
  const [stage, setStage] = useState('intro') // intro | play | sending | result
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  const done = (gestures) => {
    setStage('sending')
    onFinish(gestures)
      .then((r) => {
        setResult(r)
        setStage('result')
      })
      .catch((e) => {
        setError(e.message)
        setStage('result')
      })
  }

  return createPortal(
    <div className="pn-farm-overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="pn-farm-window">
        <header className="pn-farm-head">
          <div>
            <small>{kicker}</small>
            <h2>{title}</h2>
          </div>
        </header>
        <div className="pn-farm-stage">
          {stage === 'play' ? <Phase p={params} onDone={done} /> : <Idle variant={variant} />}

          {stage === 'intro' && (
            <div className="pn-farm-card">
              <small>Comment faire</small>
              <h3>{title}</h3>
              <p>{how}</p>
              <div className="pn-farm-card-actions">
                <button type="button" className="pn-button" onClick={() => setStage('play')} autoFocus>
                  Commencer
                </button>
                <button type="button" className="pn-mini" onClick={onAbandon}>
                  Abandonner
                </button>
              </div>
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
                <>
                  <small>Résultat vérifié</small>
                  <h3 className="pn-farm-score">
                    {result.amount} × {result.itemName}
                  </h3>
                  <p>
                    Score : <strong>{result.score} / 100</strong>. {describe ? describe(result) : 'Rangé dans le stockage de la ferme.'}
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

function Idle({ variant }) {
  const ref = useFarmCanvas((ctx, now) => {
    drawBackdrop(ctx, variant)
    motes(ctx, now)
    vignette(ctx)
    ctx.fillStyle = rgba('#140c06', 0.35)
    ctx.fillRect(0, 0, W, H)
  })
  return <canvas ref={ref} className="pn-farm-canvas" aria-hidden="true" />
}
