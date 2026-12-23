import { useEffect, useRef, useState } from 'react'
import { createRig } from './rig'
import './stage.css'

/* =========================================
   SCÈNE D'UN MINI-JEU
   build(rig)  → fabrique le décor 3D, renvoie l'objet passé ensuite à frame
   frame(ctx, now, dt, scene, rig) → règles du jeu, animation, interface 2D
   L'interface se dessine par-dessus dans un repère fixe w × h (si h est absent,
   elle suit la forme de l'écran). onDown / onMove / onUp reçoivent la position
   dans ce repère, la scène et le plateau.
   ========================================= */

export default function Stage({ build, frame, w = 960, h, onDown, onMove, onUp, cursor = 'none' }) {
  const host = useRef(null)
  const hud = useRef(null)
  const live = useRef(null)
  const calls = useRef({})
  calls.current = { build, frame, onDown, onMove, onUp }
  const [state, setState] = useState('loading') // loading | ready | failed

  useEffect(() => {
    let raf = 0
    let rig = null
    let dead = false
    const el = host.current
    const canvas = hud.current
    const ctx = canvas.getContext('2d')
    const start = () => {
      if (dead) return
      const H = () => h || (w * (el.clientHeight || 1)) / (el.clientWidth || 1)
      let scene
      try {
        rig = createRig(el, w, H())
        scene = calls.current.build(rig)
      } catch (e) {
        console.error('Mini-jeu 3D :', e)
        rig?.dispose()
        rig = null
        setState('failed')
        return
      }
      live.current = { rig, scene }
      let last = performance.now()
      const loop = (now) => {
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
        last = now
        rig.H = H()
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        const cw = Math.round((el.clientWidth || w) * dpr)
        const ch = Math.round((el.clientHeight || rig.H) * dpr)
        if (canvas.width !== cw || canvas.height !== ch) {
          canvas.width = cw
          canvas.height = ch
        }
        ctx.setTransform(cw / w, 0, 0, ch / rig.H, 0, 0)
        ctx.clearRect(0, 0, w, rig.H)
        calls.current.frame(ctx, now, dt, scene, rig)
        rig.render(dt)
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
      setState('ready')
    }
    // Laisse d'abord s'afficher la fenêtre, puis fabrique le décor
    const timer = setTimeout(start, 40)
    return () => {
      dead = true
      clearTimeout(timer)
      cancelAnimationFrame(raf)
      live.current = null
      rig?.dispose()
    }
  }, [w, h])

  const handle = (name) => (e) => {
    const fn = calls.current[name]
    if (!fn || !live.current || !host.current) return
    const r = host.current.getBoundingClientRect()
    const { rig, scene } = live.current
    fn({ x: ((e.clientX - r.left) / r.width) * rig.W, y: ((e.clientY - r.top) / r.height) * rig.H }, scene, rig, e)
  }
  return (
    <div
      ref={host}
      className={`mg-stage is-${state}`}
      style={{ cursor }}
      onPointerDown={(e) => {
        e.preventDefault()
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
          /* pointeur déjà relâché */
        }
        handle('onDown')(e)
      }}
      onPointerMove={handle('onMove')}
      onPointerUp={handle('onUp')}
      onPointerCancel={handle('onUp')}
    >
      <span className="mg-vignette" aria-hidden="true" />
      <canvas ref={hud} className="mg-hud" />
      {state === 'loading' && <p className="mg-wait">Préparation de la scène…</p>}
      {state === 'failed' && <p className="mg-wait">La 3D ne démarre pas sur cet appareil. Active l’accélération matérielle du navigateur ou essaie sur un autre écran.</p>}
    </div>
  )
}
