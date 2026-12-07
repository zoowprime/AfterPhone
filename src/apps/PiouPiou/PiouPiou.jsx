/* =========================================
   PIOU PIOU — JEU D'ARCADE (After Store)
   -----------------------------------------
   Touchez l'écran (ou Espace) pour battre des ailes et passez entre
   les pylônes néon. Meilleur score gardé sur le téléphone.
   Moteur et dessin : piouGame.js. Boucle canvas : games/useGameCanvas.js.
   ========================================= */

import { useCallback, useEffect, useRef, useState } from 'react'
import './PiouPiou.css'
import { createPiouGame } from './piouGame'
import { loadBest, saveBest, useGameCanvas } from '../games/useGameCanvas'
import { isMuted, setMuted } from '../games/sfx'

const BEST_KEY = 'afterphone.piou.best'

// Badge selon le score (paliers maison)
function badgeFor(score) {
  if (score >= 50) return { name: 'Néon', tone: 'neon' }
  if (score >= 30) return { name: 'Or', tone: 'gold' }
  if (score >= 20) return { name: 'Argent', tone: 'silver' }
  if (score >= 10) return { name: 'Bronze', tone: 'bronze' }
  return null
}

function PiouPiou({ onBack, onStatusBarLight }) {
  const canvasRef = useRef(null)
  const frameRef = useRef(null)
  const gameRef = useRef(null)
  const [phase, setPhase] = useState('ready')
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(() => loadBest(BEST_KEY))
  const [newBest, setNewBest] = useState(false)
  const [muted, setMutedState] = useState(isMuted)

  if (!gameRef.current) {
    gameRef.current = createPiouGame({
      onScore: (value) => setScore(value),
      onOver: (value) => {
        setPhase('over')
        setBest((old) => {
          if (value > old) {
            saveBest(BEST_KEY, value)
            setNewBest(true)
            return value
          }
          return old
        })
      },
    })
    frameRef.current = gameRef.current.frame
  }

  useGameCanvas(canvasRef, frameRef)

  // Décor sombre : barre d'état en blanc
  useEffect(() => {
    onStatusBarLight?.(true)
    return () => onStatusBarLight?.(false)
  }, [onStatusBarLight])

  const tap = useCallback(() => {
    const game = gameRef.current
    if (game.state.phase === 'ready') setPhase('play')
    game.flap()
  }, [])

  const restart = useCallback(() => {
    gameRef.current.reset()
    setScore(0)
    setNewBest(false)
    setPhase('ready')
  }, [])

  // Clavier (ordinateur) : Espace / flèche haut
  useEffect(() => {
    const onKey = (event) => {
      if (event.code !== 'Space' && event.code !== 'ArrowUp') return
      event.preventDefault()
      if (gameRef.current.state.phase === 'over') restart()
      else tap()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tap, restart])

  const toggleSound = () => {
    setMuted(!muted)
    setMutedState(!muted)
  }

  const badge = badgeFor(score)

  return (
    <div className="pp-app">
      <canvas
        ref={canvasRef}
        className="pp-canvas"
        onPointerDown={(event) => {
          event.preventDefault()
          if (phase !== 'over') tap()
        }}
      />

      <div className="pp-topbar">
        <button type="button" className="pp-round" onClick={onBack} aria-label="Quitter">
          ✕
        </button>
        <button type="button" className="pp-round" onClick={toggleSound} aria-label="Son">
          {muted ? '🔇' : '🔊'}
        </button>
      </div>

      {phase === 'play' && (
        <div key={score} className="pp-score">
          {score}
        </div>
      )}

      {phase === 'ready' && (
        <div className="pp-ready">
          <h1 className="pp-logo">
            <span>Piou</span>
            <span>Piou</span>
          </h1>
          <p className="pp-best-line">Record : {best}</p>
          <div className="pp-hint">
            <span className="pp-finger" />
            Touchez pour voler
          </div>
        </div>
      )}

      {phase === 'over' && (
        <div className="pp-over">
          <h2>Crash !</h2>
          <div className="pp-card">
            <div className={`pp-badge ${badge ? `is-${badge.tone}` : 'is-none'}`}>
              <span>{badge ? badge.name : '—'}</span>
            </div>
            <div className="pp-stats">
              <p>Score</p>
              <strong>{score}</strong>
              <p>Record</p>
              <strong>{best}</strong>
            </div>
            {newBest && <span className="pp-new">Nouveau record !</span>}
          </div>
          <div className="pp-actions">
            <button type="button" className="pp-button is-main" onClick={restart}>
              Rejouer
            </button>
            <button type="button" className="pp-button" onClick={onBack}>
              Quitter
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default PiouPiou
