import { Suspense, useState } from 'react'
import { createPortal } from 'react-dom'
import './Farm.css'

/* =========================================
   Fenêtre commune des mini-jeux de la ferme à UNE étape (récolte, fournil) :
   carte d'explication → partie → envoi au serveur → résultat vérifié.
   Phase : composant qui reçoit { p, playing, onDone(gestures) }. Il reste affiché
   derrière les cartes : la partie démarre quand playing passe à vrai.
   ========================================= */

export default function GameShell({ kicker, title, how, Phase, params, onFinish, onAbandon, onClose, describe, test }) {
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
          {stage === 'play' && (
            <button type="button" className="pn-mini" onClick={onAbandon}>
              Abandonner
            </button>
          )}
        </header>
        <div className="pn-farm-stage">
          <Suspense fallback={null}>
            <Phase p={params} playing={stage === 'play'} onDone={done} />
          </Suspense>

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
                  <small>{test ? 'Résultat du test' : 'Résultat vérifié'}</small>
                  <h3 className="pn-farm-score">
                    {test ? `${result.score} / 100` : `${result.amount} × ${result.itemName}`}
                  </h3>
                  <p>
                    {!test && (
                      <>
                        Score : <strong>{result.score} / 100</strong>.{' '}
                      </>
                    )}
                    {describe ? describe(result) : 'Rangé dans le stockage de la ferme.'}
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
