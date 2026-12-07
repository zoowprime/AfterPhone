/* =========================================
   TOUR BANCALE — JEU D'EMPILEMENT (After Store)
   -----------------------------------------
   Commandes :
   - glisser le doigt : déplacer la pièce ; toucher : la tourner ;
   - boutons en bas : ◀ ▶, tourner, descente rapide (maintenir) ;
   - clavier : flèches gauche/droite, haut = tourner, bas = descendre.
   Moteur : tourGame.js (+ physics.js). Meilleur score gardé sur le téléphone.
   ========================================= */

import { useCallback, useEffect, useRef, useState } from 'react'
import './TourBancale.css'
import { createTourGame } from './tourGame'
import { loadBest, saveBest, useGameCanvas } from '../games/useGameCanvas'
import { isMuted, setMuted } from '../games/sfx'

const BEST_KEY = 'afterphone.tour.best'
const LIVES = 3

const formatM = (value) => `${value.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`

function TourBancale({ onBack, onStatusBarLight }) {
  const canvasRef = useRef(null)
  const frameRef = useRef(null)
  const gameRef = useRef(null)
  const dragRef = useRef(null)
  const repeatRef = useRef(null)
  const [phase, setPhase] = useState('ready')
  const [height, setHeight] = useState(0)
  const [lives, setLives] = useState(LIVES)
  const [best, setBest] = useState(() => loadBest(BEST_KEY))
  const [newBest, setNewBest] = useState(false)
  const [banner, setBanner] = useState(null)
  const [muted, setMutedState] = useState(isMuted)

  if (!gameRef.current) {
    gameRef.current = createTourGame({
      onHeight: setHeight,
      onLives: setLives,
      onMilestone: (m) => setBanner({ m, id: Date.now() }),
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

  useEffect(() => {
    onStatusBarLight?.(true)
    return () => onStatusBarLight?.(false)
  }, [onStatusBarLight])

  // Bannière « 10 m ! » qui disparaît toute seule
  useEffect(() => {
    if (!banner) return undefined
    const t = setTimeout(() => setBanner(null), 1400)
    return () => clearTimeout(t)
  }, [banner])

  const play = useCallback(() => {
    gameRef.current.start()
    setPhase('play')
  }, [])

  const restart = useCallback(() => {
    gameRef.current.reset()
    setHeight(0)
    setLives(LIVES)
    setNewBest(false)
    setBanner(null)
    gameRef.current.start()
    setPhase('play')
  }, [])

  // Clavier (ordinateur)
  useEffect(() => {
    const game = gameRef.current
    const down = (event) => {
      const map = {
        ArrowLeft: () => game.move(-1),
        ArrowRight: () => game.move(1),
        ArrowUp: () => game.rotate(),
        Space: () => game.rotate(),
        ArrowDown: () => game.setFast(true),
      }
      if (!map[event.code]) return
      event.preventDefault()
      if (game.state.phase === 'ready') play()
      map[event.code]()
    }
    const up = (event) => {
      if (event.code === 'ArrowDown') game.setFast(false)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [play])

  /* ---------- Doigt sur le canvas : glisser = déplacer, toucher = tourner ---------- */

  const onPointerDown = (event) => {
    if (phase !== 'play') return
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId)
    } catch {
      // pointeur déjà relâché : sans importance
    }
    dragRef.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      startX: gameRef.current.activeX(),
      moved: false,
      t: performance.now(),
    }
  }

  const onPointerMove = (event) => {
    const d = dragRef.current
    if (!d || d.id !== event.pointerId) return
    const dx = event.clientX - d.x
    const dy = event.clientY - d.y
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) d.moved = true
    const game = gameRef.current
    // Glisser vers le bas : descente rapide
    if (dy > 40 && dy > Math.abs(dx) * 1.5) game.setFast(true)
    if (d.startX === null) d.startX = game.activeX()
    if (d.startX !== null && Math.abs(dx) > 4) {
      const rect = event.currentTarget.getBoundingClientRect()
      const ratio = event.currentTarget.clientWidth / rect.width
      game.dragTo(d.startX + game.screenToWorldX(dx * ratio))
    }
  }

  const onPointerUp = (event) => {
    const d = dragRef.current
    if (!d || d.id !== event.pointerId) return
    dragRef.current = null
    gameRef.current.setFast(false)
    if (!d.moved && performance.now() - d.t < 350) gameRef.current.rotate()
  }

  /* ---------- Boutons (maintenir = répéter) ---------- */

  const stopRepeat = () => {
    clearTimeout(repeatRef.current)
    clearInterval(repeatRef.current)
    repeatRef.current = null
  }

  const holdMove = (dir) => (event) => {
    event.preventDefault()
    const game = gameRef.current
    game.move(dir)
    stopRepeat()
    repeatRef.current = setTimeout(() => {
      repeatRef.current = setInterval(() => game.move(dir), 90)
    }, 260)
  }

  useEffect(() => stopRepeat, [])

  const toggleSound = () => {
    setMuted(!muted)
    setMutedState(!muted)
  }

  return (
    <div className="tb-app">
      <canvas
        ref={canvasRef}
        className="tb-canvas"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />

      <div className="tb-topbar">
        <button type="button" className="tb-round" onClick={onBack} aria-label="Quitter">
          ✕
        </button>
        {phase !== 'ready' && (
          <div className="tb-hud">
            <strong>{formatM(height)}</strong>
            <div className="tb-hearts" aria-label={`${lives} vies`}>
              {Array.from({ length: LIVES }, (_, i) => (
                <span key={i} className={i < lives ? 'is-full' : 'is-lost'}>
                  ♥
                </span>
              ))}
            </div>
          </div>
        )}
        <button type="button" className="tb-round" onClick={toggleSound} aria-label="Son">
          {muted ? '🔇' : '🔊'}
        </button>
      </div>

      {banner && (
        <div key={banner.id} className="tb-banner">
          {banner.m} m !
        </div>
      )}

      {phase === 'play' && (
        <div className="tb-controls">
          <button type="button" className="tb-ctrl" onPointerDown={holdMove(-1)} onPointerUp={stopRepeat} onPointerLeave={stopRepeat} aria-label="Gauche">
            <svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <button
            type="button"
            className="tb-ctrl is-rotate"
            onPointerDown={(e) => {
              e.preventDefault()
              gameRef.current.rotate()
            }}
            aria-label="Tourner"
          >
            <svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.05-4.95M19 4v4h-4" /></svg>
          </button>
          <button
            type="button"
            className="tb-ctrl is-drop"
            onPointerDown={(e) => {
              e.preventDefault()
              gameRef.current.setFast(true)
            }}
            onPointerUp={() => gameRef.current.setFast(false)}
            onPointerLeave={() => gameRef.current.setFast(false)}
            aria-label="Descendre vite"
          >
            <svg viewBox="0 0 24 24"><path d="M6 6l6 6 6-6M6 12l6 6 6-6" /></svg>
          </button>
          <button type="button" className="tb-ctrl" onPointerDown={holdMove(1)} onPointerUp={stopRepeat} onPointerLeave={stopRepeat} aria-label="Droite">
            <svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" /></svg>
          </button>
        </div>
      )}

      {phase === 'ready' && (
        <div className="tb-ready">
          <h1 className="tb-logo">
            <span>Tour</span>
            <span>Bancale</span>
          </h1>
          <p className="tb-tagline">Empilez sans tout faire tomber</p>
          <div className="tb-record">Record : {formatM(best)}</div>
          <ul className="tb-help">
            <li>Glissez pour déplacer</li>
            <li>Touchez pour tourner</li>
            <li>3 pièces perdues = fin</li>
          </ul>
          <button type="button" className="tb-button is-main" onClick={play}>
            Jouer
          </button>
        </div>
      )}

      {phase === 'over' && (
        <div className="tb-over">
          <h2>Écroulée !</h2>
          <div className="tb-card">
            <p>Hauteur atteinte</p>
            <strong>{formatM(height)}</strong>
            <span className="tb-card-best">Record : {formatM(best)}</span>
            {newBest && <span className="tb-new">Nouveau record !</span>}
          </div>
          <div className="tb-actions">
            <button type="button" className="tb-button is-main" onClick={restart}>
              Rejouer
            </button>
            <button type="button" className="tb-button" onClick={onBack}>
              Quitter
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default TourBancale
