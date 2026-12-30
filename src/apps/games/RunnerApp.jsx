/* =========================================
   ÉCRAN COMMUN DES JEUX DE COURSE
   -----------------------------------------
   Accueil, partie, pause et fin de partie, par-dessus la 3D.
   Glisser : gauche, droite, haut (sauter), bas (se baisser).
   Clavier : flèches ou ZQSD / WASD, Espace pour jouer, Échap pour la pause.
   create(canvas, events) fabrique le jeu (voir madoGame.js, livreurGame.js).
   ========================================= */

import { useCallback, useEffect, useRef, useState } from 'react'
import './RunnerApp.css'
import { loadBest, saveBest } from './useGameCanvas'
import { isMuted, setMuted } from './sfx'

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
}
const SWIPE = 22 // pixels avant qu'un glissement compte

const ICONS = {
  close: 'M6 6l12 12M18 6L6 18',
  pause: 'M9 6v12M15 6v12',
  sound: 'M4 10v4h3l5 4V6l-5 4zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
  muted: 'M4 10v4h3l5 4V6l-5 4zM16 9.5l5 5M21 9.5l-5 5',
}
const Round = ({ icon, label, onClick }) => (
  <button type="button" className="rn-round" onClick={onClick} aria-label={label}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[icon]} /></svg>
  </button>
)

function RunnerApp({ theme, title, tagline, rules, bestKey, format, create, Hud, onBack, onStatusBarLight }) {
  const canvasRef = useRef(null)
  const gameRef = useRef(null)
  const phaseRef = useRef('ready')
  const [phase, setPhaseState] = useState('ready') // ready | play | pause | over
  const [failed, setFailed] = useState(false)
  const [hud, setHud] = useState(null)
  const [toast, setToast] = useState(null)
  const [result, setResult] = useState(null)
  const [best, setBest] = useState(() => loadBest(bestKey))
  const [muted, setMutedState] = useState(isMuted)

  const setPhase = useCallback((next) => {
    phaseRef.current = next
    setPhaseState(next)
  }, [])

  useEffect(() => {
    let game
    let raf = 0
    let toastTimer = 0
    try {
      game = create(canvasRef.current, {
        onHud: setHud,
        onToast: (text, tone = '') => {
          clearTimeout(toastTimer)
          setToast({ text, tone, key: performance.now() })
          toastTimer = setTimeout(() => setToast(null), 1300)
        },
        onOver: (score, reason) => {
          const old = loadBest(bestKey)
          if (score > old) saveBest(bestKey, score)
          setBest(Math.max(old, score))
          setResult({ score, reason, record: score > old })
          setPhase('over')
        },
      })
    } catch (error) {
      console.error('Jeu 3D :', error)
      setFailed(true)
      return undefined
    }
    gameRef.current = game
    if (import.meta.env.DEV) window.__runner = game
    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      if (phaseRef.current !== 'pause') game.step(dt)
      game.render(dt)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(toastTimer)
      gameRef.current = null
      game.dispose()
    }
  }, [create, bestKey, setPhase])

  useEffect(() => {
    onStatusBarLight?.(true)
    return () => onStatusBarLight?.(false)
  }, [onStatusBarLight])

  const start = useCallback(() => {
    if (!gameRef.current) return
    setResult(null)
    setToast(null)
    gameRef.current.start()
    setPhase('play')
  }, [setPhase])

  const pause = useCallback(() => {
    if (phaseRef.current !== 'play') return
    gameRef.current?.hold(true)
    setPhase('pause')
  }, [setPhase])

  const resume = useCallback(() => {
    gameRef.current?.hold(false)
    setPhase('play')
  }, [setPhase])

  // Page quittée (appel, autre onglet) : le jeu attend
  useEffect(() => {
    const onHide = () => document.hidden && pause()
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [pause])

  useEffect(() => {
    const onKey = (event) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName)) return
      if (event.code === 'Escape' || event.code === 'KeyP') {
        if (phaseRef.current === 'pause') resume()
        else pause()
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        if (event.repeat) return
        if (phaseRef.current === 'play') gameRef.current?.input('up')
        else if (phaseRef.current === 'pause') resume()
        else start()
        return
      }
      const dir = KEYS[event.code]
      if (!dir) return
      event.preventDefault()
      if (!event.repeat && phaseRef.current === 'play') gameRef.current?.input(dir)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pause, resume, start])

  /* Glissements : le geste compte dès qu'il est assez long, sans lever le doigt */
  const swipe = useRef(null)
  const onDown = (event) => {
    event.preventDefault()
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* pointeur déjà relâché */
    }
    swipe.current = { x: event.clientX, y: event.clientY, last: null }
  }
  const onMove = (event) => {
    const s = swipe.current
    if (!s || phaseRef.current !== 'play') return
    const dx = event.clientX - s.x
    const dy = event.clientY - s.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
    s.x = event.clientX
    s.y = event.clientY
    if (dir === s.last) return // un seul mouvement par geste dans le même sens
    s.last = dir
    gameRef.current?.input(dir)
  }
  const onUp = () => {
    swipe.current = null
  }

  const toggleSound = () => {
    setMuted(!muted)
    setMutedState(!muted)
  }

  return (
    <div className={`rn-app rn-${theme}`}>
      <canvas
        ref={canvasRef}
        className="rn-canvas"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />

      <div className="rn-topbar">
        <Round icon="close" label="Quitter" onClick={onBack} />
        <span className="rn-topbar-right">
          <Round icon={muted ? 'muted' : 'sound'} label={muted ? 'Remettre le son' : 'Couper le son'} onClick={toggleSound} />
          {phase === 'play' && <Round icon="pause" label="Pause" onClick={pause} />}
        </span>
      </div>

      {failed && (
        <p className="rn-failed">La 3D ne démarre pas sur cet appareil. Active l’accélération matérielle du navigateur ou essaie sur un autre écran.</p>
      )}

      {(phase === 'play' || phase === 'pause') && hud && (
        <div className="rn-hud">
          <strong className="rn-score">{format(hud.score)}</strong>
          <Hud {...hud} />
        </div>
      )}
      {phase === 'play' && toast && (
        <p key={toast.key} className={`rn-toast ${toast.tone ? `is-${toast.tone}` : ''}`}>{toast.text}</p>
      )}

      {phase === 'ready' && !failed && (
        <div className="rn-sheet rn-ready">
          <div className="rn-titles">
            <h1>{title}</h1>
            <p>{tagline}</p>
          </div>
          <div className="rn-bottom">
            <ul className="rn-rules">
              {rules.map(([sign, text]) => (
                <li key={text}><span aria-hidden="true">{sign}</span>{text}</li>
              ))}
            </ul>
            <button type="button" className="rn-button is-main" onClick={start}>Jouer</button>
            <p className="rn-best">Record : {format(best)}</p>
          </div>
        </div>
      )}

      {phase === 'pause' && (
        <div className="rn-sheet rn-center">
          <h2>Pause</h2>
          <button type="button" className="rn-button is-main" onClick={resume}>Reprendre</button>
          <button type="button" className="rn-button" onClick={onBack}>Quitter</button>
        </div>
      )}

      {phase === 'over' && result && (
        <div className="rn-sheet rn-center rn-over">
          <h2>{result.reason}</h2>
          <div className="rn-card">
            {result.record && <span className="rn-new">Nouveau record !</span>}
            <span>Score<strong>{format(result.score)}</strong></span>
            <span>Record<strong>{format(best)}</strong></span>
          </div>
          <button type="button" className="rn-button is-main" onClick={start}>Rejouer</button>
          <button type="button" className="rn-button" onClick={onBack}>Quitter</button>
        </div>
      )}
    </div>
  )
}

export default RunnerApp
