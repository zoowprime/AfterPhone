import { useEffect, useRef, useState } from 'react'

/* =========================================
   RECADRAGE D'UNE PHOTO EN FOND D'ÉCRAN
   -----------------------------------------
   Le joueur déplace (glisser) et zoome (pincer, molette ou curseur)
   sa photo dans un cadre au format de l'écran (368 × 822).
   « Choisir » rend l'image finale en 736 × 1644 px (×2, JPEG),
   assez net pour l'écran et assez léger pour le stockage du navigateur.
   ========================================= */

const OUT_W = 736
const OUT_H = 1644
const MAX_ZOOM = 4

function WallpaperCropper({ src, onCancel, onDone }) {
  const frameRef = useRef(null)
  const imgRef = useRef(null)
  const pointers = useRef(new Map())
  const gesture = useRef(null)
  const [frame, setFrame] = useState(null) // { w, h } du cadre à l'écran
  const [natural, setNatural] = useState(null) // { w, h } de la photo
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [saving, setSaving] = useState(false)

  // Taille du cadre (mesurée une fois affiché)
  useEffect(() => {
    const el = frameRef.current
    if (!el) return undefined
    const measure = () => setFrame({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Échelle qui fait juste remplir le cadre (zoom 1)
  const cover = frame && natural ? Math.max(frame.w / natural.w, frame.h / natural.h) : 1
  const dispW = natural ? natural.w * cover * zoom : 0
  const dispH = natural ? natural.h * cover * zoom : 0

  // La photo doit toujours couvrir tout le cadre
  const clamp = (o, z = zoom) => {
    if (!frame || !natural) return o
    const maxX = Math.max(0, (natural.w * cover * z - frame.w) / 2)
    const maxY = Math.max(0, (natural.h * cover * z - frame.h) / 2)
    return { x: Math.min(maxX, Math.max(-maxX, o.x)), y: Math.min(maxY, Math.max(-maxY, o.y)) }
  }

  const applyZoom = (next, base = offset, baseZoom = zoom) => {
    const z = Math.min(MAX_ZOOM, Math.max(1, next))
    // On garde le même point au centre du cadre
    const ratio = z / baseZoom
    setZoom(z)
    setOffset(clamp({ x: base.x * ratio, y: base.y * ratio }, z))
  }

  /* ---------- Gestes : 1 doigt = déplacer, 2 doigts = zoomer ---------- */

  const startGesture = () => {
    const pts = [...pointers.current.values()]
    if (pts.length === 1) {
      gesture.current = { kind: 'drag', x: pts[0].x, y: pts[0].y, offset }
    } else if (pts.length >= 2) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      gesture.current = { kind: 'pinch', dist, zoom, offset }
    } else {
      gesture.current = null
    }
  }

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    startGesture()
  }

  const onPointerMove = (e) => {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gesture.current
    if (!g) return
    const pts = [...pointers.current.values()]
    if (g.kind === 'drag' && pts.length === 1) {
      setOffset(clamp({ x: g.offset.x + pts[0].x - g.x, y: g.offset.y + pts[0].y - g.y }))
    } else if (g.kind === 'pinch' && pts.length >= 2) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      applyZoom(g.zoom * (dist / g.dist), g.offset, g.zoom)
    }
  }

  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId)
    startGesture()
  }

  // Molette (ordinateur) : zoom sans faire défiler la page
  useEffect(() => {
    const el = frameRef.current
    if (!el) return undefined
    const onWheel = (e) => {
      e.preventDefault()
      wheelRef.current(e.deltaY < 0 ? 1.1 : 1 / 1.1)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])
  // Toujours la version à jour (zoom et position actuels)
  const wheelRef = useRef(null)
  wheelRef.current = (factor) => applyZoom(zoom * factor)

  /* ---------- Image finale ---------- */

  const choose = () => {
    if (!frame || !natural || saving) return
    setSaving(true)
    const scale = cover * zoom // pixels écran par pixel de la photo
    const left = frame.w / 2 + offset.x - dispW / 2
    const top = frame.h / 2 + offset.y - dispH / 2
    const canvas = document.createElement('canvas')
    canvas.width = OUT_W
    canvas.height = OUT_H
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(imgRef.current, -left / scale, -top / scale, frame.w / scale, frame.h / scale, 0, 0, OUT_W, OUT_H)
    onDone(canvas.toDataURL('image/jpeg', 0.85))
  }

  return (
    <div className="st-crop">
      <div className="st-crop-bar">
        <button type="button" onClick={onCancel}>Annuler</button>
        <span>Ajuster la photo</span>
        <button type="button" className="is-bold" onClick={choose} disabled={!natural || saving}>
          Choisir
        </button>
      </div>

      <div className="st-crop-stage">
        <div
          ref={frameRef}
          className="st-crop-frame"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <img
            ref={imgRef}
            src={src}
            alt=""
            draggable={false}
            onLoad={(e) => setNatural({ w: e.target.naturalWidth, h: e.target.naturalHeight })}
            style={{
              width: dispW || undefined,
              height: dispH || undefined,
              transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px)`,
              opacity: natural ? 1 : 0,
            }}
          />
          <span className="st-crop-time">9:41</span>
        </div>
      </div>

      <div className="st-crop-tools">
        <span aria-hidden="true">−</span>
        <input
          type="range"
          min="1"
          max={MAX_ZOOM}
          step="0.01"
          value={zoom}
          onChange={(e) => applyZoom(Number(e.target.value))}
          aria-label="Zoom"
        />
        <span aria-hidden="true">+</span>
      </div>
      <p className="st-crop-hint">Glisse pour déplacer · pince ou utilise le curseur pour zoomer</p>
    </div>
  )
}

export default WallpaperCropper
