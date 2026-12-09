import { useEffect, useMemo, useRef, useState } from 'react'
import './Workbench.css'

/* =========================================
   TABLETTE — l'établi : mini-jeux de fabrication
   Le joueur interagit à chaque étape, chaque étape donne un score (0-100) ;
   la moyenne part au serveur (qualité). Le serveur a déjà retiré les matières
   (src/illegal/craft.js) : ici on ne fait que jouer puis appeler onDone(score).
   Étapes réutilisables :
     DragStep    glisser les pièces sur leur emplacement (assemblage d'armes)
     HoldStep    maintenir appuyé sur chaque cible (visser, planter)
     TimingStep  cliquer quand le curseur passe dans la zone (culasse, sertir…)
     GaugeStep   maintenir pour remplir, relâcher dans la zone (arroser, doser)
     HeatStep    garder l'aiguille dans la zone en dosant l'appui (chauffer)
     TapStep     taper vite (broyer, remplir le chargeur)
     StirStep    tourner autour du bol (mélanger)
   ========================================= */

// Garder le pointeur sur l'élément même si le doigt glisse
const capture = (e) => {
  try {
    e.currentTarget.setPointerCapture(e.pointerId)
  } catch {
    /* pointeur déjà relâché */
  }
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

function useFrame(cb, on = true) {
  const ref = useRef(cb)
  ref.current = cb
  useEffect(() => {
    if (!on) return undefined
    let id
    let last = performance.now()
    const loop = (t) => {
      ref.current((t - last) / 1000, t)
      last = t
      id = requestAnimationFrame(loop)
    }
    id = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(id)
  }, [on])
}

/* ---------- Matières : dégradés, textures et ombres SVG partagés ----------
   Posés une seule fois dans l'établi ; les classes wb-* du CSS y renvoient
   (fill: url(#wbg-…)). Purement visuel. */
function WbDefs() {
  const cyl = (id, stops) => (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      {stops.map(([o, c]) => (
        <stop key={o} offset={o} stopColor={c} />
      ))}
    </linearGradient>
  )
  return (
    <svg className="wb-defs" aria-hidden="true" focusable="false">
      <defs>
        {cyl('wbg-steel', [[0, '#4b525c'], [0.22, '#aeb6c0'], [0.38, '#f4f7fa'], [0.55, '#8a939e'], [0.85, '#4a5059'], [1, '#2c3036']])}
        {cyl('wbg-gun', [[0, '#3c424b'], [0.18, '#6b737e'], [0.32, '#3f454d'], [0.75, '#24282e'], [1, '#121418']])}
        {cyl('wbg-poly', [[0, '#3a3d42'], [0.15, '#2a2c30'], [0.85, '#1b1c1f'], [1, '#0f1012']])}
        {cyl('wbg-brass', [[0, '#6b4c14'], [0.3, '#f6d98a'], [0.45, '#d8ad4c'], [0.8, '#8a6420'], [1, '#5a3f0f']])}
        {cyl('wbg-copper', [[0, '#6e3416'], [0.3, '#f3b088'], [0.5, '#c06a38'], [1, '#55260f']])}
        {cyl('wbg-chrome', [[0, '#5d6670'], [0.2, '#ffffff'], [0.35, '#b7c0c9'], [0.5, '#6f7882'], [0.7, '#e9eef2'], [1, '#4a525b']])}
        {cyl('wbg-red', [[0, '#d23a2f'], [0.3, '#ff7a6b'], [0.5, '#b8251c'], [1, '#6d120d']])}
        {cyl('wbg-terra', [[0, '#c8693f'], [0.5, '#a9532d'], [1, '#6b2d14']])}
        <linearGradient id="wbg-terra-x" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6b2d14" />
          <stop offset="0.3" stopColor="#d9804f" />
          <stop offset="0.5" stopColor="#b85c34" />
          <stop offset="1" stopColor="#5a2410" />
        </linearGradient>
        <linearGradient id="wbg-wood" x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0" stopColor="#5a3219" />
          <stop offset="0.45" stopColor="#9a6236" />
          <stop offset="1" stopColor="#4e2a13" />
        </linearGradient>
        <linearGradient id="wbg-leaf" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#1f5e24" />
          <stop offset="1" stopColor="#6fcf6a" />
        </linearGradient>
        <linearGradient id="wbg-stem" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3f7d2c" />
          <stop offset="0.5" stopColor="#9bd67a" />
          <stop offset="1" stopColor="#2f6020" />
        </linearGradient>
        <radialGradient id="wbg-soil" cx="0.5" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#5b3a22" />
          <stop offset="1" stopColor="#24150a" />
        </radialGradient>
        <radialGradient id="wbg-powder" cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#eceef2" />
          <stop offset="1" stopColor="#b9bcc6" />
        </radialGradient>
        <radialGradient id="wbg-lens" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#d6f0ff" />
          <stop offset="0.35" stopColor="#4aa3d8" />
          <stop offset="1" stopColor="#0c2340" />
        </radialGradient>
        <radialGradient id="wbg-stone" cx="0.35" cy="0.25" r="0.9">
          <stop offset="0" stopColor="#9aa0a6" />
          <stop offset="0.6" stopColor="#5b6168" />
          <stop offset="1" stopColor="#2b2f34" />
        </radialGradient>
        <linearGradient id="wbg-glass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="rgba(255,255,255,0.45)" />
          <stop offset="0.12" stopColor="rgba(190,225,255,0.10)" />
          <stop offset="0.3" stopColor="rgba(255,255,255,0.28)" />
          <stop offset="0.4" stopColor="rgba(190,225,255,0.06)" />
          <stop offset="1" stopColor="rgba(255,255,255,0.3)" />
        </linearGradient>
        <linearGradient id="wbg-flame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#2a5cff" />
          <stop offset="0.55" stopColor="#6fb6ff" />
          <stop offset="1" stopColor="rgba(160,220,255,0)" />
        </linearGradient>
        <linearGradient id="wbg-lcd" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1f12" />
          <stop offset="1" stopColor="#06130b" />
        </linearGradient>
        <pattern id="wbp-stipple" width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="4" fill="#1d1f22" />
          <circle cx="1" cy="1" r="0.8" fill="#34373c" />
          <circle cx="3" cy="3" r="0.8" fill="#0c0d0f" />
        </pattern>
        <pattern id="wbp-mat" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" fill="none" stroke="rgba(160,255,200,0.07)" strokeWidth="0.6" />
          <path d="M12 0V24M0 12H24" fill="none" stroke="rgba(160,255,200,0.03)" strokeWidth="0.5" />
        </pattern>
        <filter id="wbf-shadow" x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#000" floodOpacity="0.55" />
        </filter>
        <filter id="wbf-soft" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
        <filter id="wbf-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {/* Veinage du bois : bruit étiré, multiplié sur la teinte */}
        <filter id="wbf-wood" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.32" numOctaves="3" seed="4" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.25  0 0 0 0 0.13  0 0 0 0 0.05  0 0 0 0.9 0" result="g" />
          <feComposite in="g" in2="SourceGraphic" operator="in" result="gi" />
          <feBlend in="SourceGraphic" in2="gi" mode="multiply" />
        </filter>
        {/* Grain fin (polymère, terre, pierre) */}
        <filter id="wbf-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="9" result="n" />
          <feColorMatrix in="n" type="matrix" values="0.3 0 0 0 0.35  0.3 0 0 0 0.35  0.3 0 0 0 0.35  0 0 0 0 1" result="m" />
          <feComposite in="m" in2="SourceGraphic" operator="in" result="mi" />
          <feBlend in="mi" in2="SourceGraphic" mode="soft-light" />
        </filter>
      </defs>
    </svg>
  )
}

/* ---------- Dessins des pièces (coordonnées locales w × h) ---------- */
function PartShape({ shape, w, h }) {
  switch (shape) {
    case 'frame': {
      // Carcasse polymère : corps, rail, poignée texturée, pontet et détente
      const body = `M${w * 0.02} ${h * 0.08} H${w * 0.97} Q${w} ${h * 0.08} ${w} ${h * 0.16} V${h * 0.36} Q${w} ${h * 0.42} ${w * 0.95} ${h * 0.42} H${w * 0.62}
        Q${w * 0.6} ${h * 0.64} ${w * 0.44} ${h * 0.62} L${w * 0.4} ${h * 0.5} L${w * 0.37} ${h * 0.97} Q${w * 0.36} ${h} ${w * 0.33} ${h} H${w * 0.1}
        Q${w * 0.06} ${h} ${w * 0.07} ${h * 0.95} L${w * 0.14} ${h * 0.44} H${w * 0.03} Q0 ${h * 0.42} 0 ${h * 0.36} V${h * 0.14} Q0 ${h * 0.08} ${w * 0.02} ${h * 0.08} Z`
      const grip = `M${w * 0.17} ${h * 0.52} L${w * 0.335} ${h * 0.52} L${w * 0.31} ${h * 0.92} H${w * 0.12} Z`
      return (
        <g className="wb-part">
          <path d={body} className="wb-poly" />
          <path d={grip} className="wb-stipple" />
          {/* Pontet et détente */}
          <path d={`M${w * 0.42} ${h * 0.44} q${w * 0.02} ${h * 0.12} ${w * 0.1} ${h * 0.1}`} className="wb-edge" />
          <path d={`M${w * 0.47} ${h * 0.44} q${-w * 0.01} ${h * 0.08} ${w * 0.02} ${h * 0.12}`} className="wb-trigger" />
          {/* Rail et stries */}
          {[0.68, 0.74, 0.8, 0.86].map((f) => (
            <rect key={f} x={w * f} y={h * 0.36} width={w * 0.03} height={h * 0.05} className="wb-notch" />
          ))}
          {[0.05, 0.08, 0.11].map((f) => (
            <line key={f} x1={w * f} y1={h * 0.13} x2={w * f} y2={h * 0.33} className="wb-groove" />
          ))}
          <line x1={w * 0.03} y1={h * 0.1} x2={w * 0.97} y2={h * 0.1} className="wb-hilite" />
        </g>
      )
    }
    case 'barrel':
      // Canon : tube, bloc de chambre à gauche, couronne de bouche à droite
      return (
        <g className="wb-part">
          <rect x={w * 0.12} y={h * 0.22} width={w * 0.84} height={h * 0.56} rx={h * 0.2} className="wb-steel" />
          <rect x="0" y={h * 0.06} width={w * 0.16} height={h * 0.88} rx="3" className="wb-gun" />
          {[0.3, 0.45, 0.6].map((f) => (
            <rect key={f} x={w * f} y={h * 0.34} width={w * 0.1} height={h * 0.08} rx="1" className="wb-flute" />
          ))}
          <rect x={w - 10} y="0" width="10" height={h} rx="3" className="wb-gun" />
          <ellipse cx={w - 5} cy={h / 2} rx="2.4" ry={h * 0.16} className="wb-bore" />
          <line x1={w * 0.14} y1={h * 0.3} x2={w - 12} y2={h * 0.3} className="wb-hilite" />
        </g>
      )
    case 'smooth':
      // Canon lisse et garde-main à pompe
      return (
        <g className="wb-part">
          <rect x="0" y="0" width={w} height={h * 0.48} rx={h * 0.22} className="wb-steel" />
          <ellipse cx={w - 3} cy={h * 0.24} rx="2.4" ry={h * 0.14} className="wb-bore" />
          <rect x={w * 0.1} y={h * 0.5} width={w * 0.55} height={h * 0.48} rx={h * 0.2} className="wb-poly" />
          {[0.18, 0.26, 0.34, 0.42, 0.5].map((f) => (
            <line key={f} x1={w * f} y1={h * 0.56} x2={w * f} y2={h * 0.92} className="wb-groove" />
          ))}
          <line x1="4" y1={h * 0.1} x2={w - 6} y2={h * 0.1} className="wb-hilite" />
        </g>
      )
    case 'mech':
      // Groupe de détente : bloc usiné, ressorts, goupilles
      return (
        <g className="wb-part">
          <rect x="0" y="0" width={w} height={h} rx="3" className="wb-gun" />
          <path
            d={`M${w * 0.12} ${h * 0.5} ${Array.from({ length: 6 }, (_, i) => `L${w * (0.16 + i * 0.06)} ${i % 2 ? h * 0.3 : h * 0.7}`).join(' ')}`}
            className="wb-spring"
          />
          <circle cx={w * 0.66} cy={h * 0.35} r={Math.min(w, h) * 0.12} className="wb-pin" />
          <circle cx={w * 0.84} cy={h * 0.65} r={Math.min(w, h) * 0.12} className="wb-pin" />
          <rect x={w * 0.55} y={h * 0.62} width={w * 0.18} height={h * 0.18} rx="1" className="wb-brass" />
          <line x1="2" y1="2.5" x2={w - 2} y2="2.5" className="wb-hilite" />
        </g>
      )
    case 'scope':
      // Lunette : tube anodisé, tourelles, oculaire et objectif
      return (
        <g className="wb-part">
          {/* Colliers de montage jusqu'au rail */}
          {[0.28, 0.58].map((f) => (
            <rect key={f} x={w * f} y={h * 0.6} width={w * 0.07} height={h * 1.25} rx="2" className="wb-gun" />
          ))}
          <rect x={w * 0.14} y={h * 0.3} width={w * 0.62} height={h * 0.42} rx={h * 0.2} className="wb-gun" />
          <path d={`M${w * 0.74} ${h * 0.3} L${w * 0.86} ${h * 0.04} H${w * 0.98} V${h * 0.96} H${w * 0.86} L${w * 0.74} ${h * 0.72} Z`} className="wb-gun" />
          <path d={`M${w * 0.16} ${h * 0.3} L${w * 0.1} ${h * 0.14} H${w * 0.02} V${h * 0.86} H${w * 0.1} L${w * 0.16} ${h * 0.72} Z`} className="wb-gun" />
          <rect x={w * 0.4} y="0" width={w * 0.1} height={h * 0.32} rx="2" className="wb-gun" />
          <ellipse cx={w * 0.98} cy={h / 2} rx={w * 0.025} ry={h * 0.44} className="wb-lens" />
          <line x1={w * 0.16} y1={h * 0.38} x2={w * 0.74} y2={h * 0.38} className="wb-hilite" />
        </g>
      )
    case 'stock':
      // Crosse en bois veiné et plaque de couche en caoutchouc
      return (
        <g className="wb-part">
          <path d={`M${w * 0.06} 0 H${w} V${h * 0.42} L${w * 0.85} ${h * 0.5} Q${w * 0.55} ${h * 0.6} ${w * 0.18} ${h} H${w * 0.06} Z`} className="wb-wood" />
          <rect x="0" y="0" width={w * 0.07} height={h} rx="3" className="wb-rubber" />
          <path d={`M${w * 0.1} ${h * 0.12} H${w * 0.96}`} className="wb-hilite" />
        </g>
      )
    default:
      return <rect width={w} height={h} rx="6" className="wb-gun" />
  }
}

// Plan de chaque classe d'arme : où se pose chaque pièce (viewBox 400 × 200)
const BLUEPRINTS = {
  pistol: [
    { item: 'carcasse_pistolet', shape: 'frame', x: 110, y: 70, w: 170, h: 110 },
    { item: 'canon_court', shape: 'barrel', x: 110, y: 58, w: 190, h: 26 },
    { item: 'mecanisme_arme', shape: 'mech', x: 190, y: 80, w: 56, h: 26 },
  ],
  smg: [
    { item: 'carcasse_smg', shape: 'frame', x: 80, y: 74, w: 220, h: 112 },
    { item: 'canon_court', shape: 'barrel', x: 250, y: 60, w: 120, h: 24 },
    { item: 'mecanisme_arme', shape: 'mech', x: 120, y: 84, w: 50, h: 24 },
    { item: 'mecanisme_arme', shape: 'mech', x: 190, y: 84, w: 50, h: 24 },
  ],
  shotgun: [
    { item: 'carcasse_pompe', shape: 'stock', x: 10, y: 80, w: 150, h: 70 },
    { item: 'canon_lisse', shape: 'smooth', x: 150, y: 64, w: 240, h: 44 },
    { item: 'mecanisme_arme', shape: 'mech', x: 160, y: 110, w: 70, h: 28 },
  ],
  rifle: [
    { item: 'carcasse_fusil', shape: 'frame', x: 40, y: 70, w: 230, h: 116 },
    { item: 'canon_long', shape: 'barrel', x: 250, y: 66, w: 140, h: 24 },
    { item: 'mecanisme_arme', shape: 'mech', x: 90, y: 82, w: 54, h: 24 },
    { item: 'mecanisme_arme', shape: 'mech', x: 160, y: 82, w: 54, h: 24 },
  ],
  sniper: [
    { item: 'carcasse_fusil', shape: 'frame', x: 30, y: 80, w: 230, h: 110 },
    { item: 'canon_long', shape: 'barrel', x: 240, y: 76, w: 155, h: 22 },
    { item: 'lunette', shape: 'scope', x: 110, y: 30, w: 130, h: 32 },
    { item: 'mecanisme_arme', shape: 'mech', x: 120, y: 92, w: 60, h: 24 },
  ],
}

/* ---------- Étape : glisser les pièces ---------- */
function DragStep({ craft, onDone }) {
  const blueprint = BLUEPRINTS[craft.kind] || BLUEPRINTS.pistol
  const names = Object.fromEntries(craft.inputs.map((i) => [i.itemId, i.name]))
  const tiles = useMemo(
    () =>
      blueprint
        .map((s, i) => ({ id: i, item: s.item, shape: s.shape, name: names[s.item] || s.item }))
        .sort(() => Math.random() - 0.5),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [craft.id],
  )
  const [filled, setFilled] = useState({}) // index d'emplacement → true
  const [used, setUsed] = useState({}) // id de pièce → true
  const [drag, setDrag] = useState(null)
  const [shake, setShake] = useState(null)
  const [misses, setMisses] = useState(0)
  const svgRef = useRef(null)

  const done = Object.keys(filled).length === blueprint.length
  useEffect(() => {
    if (done) {
      const t = setTimeout(() => onDone(clamp(100 - misses * 12, 0, 100)), 700)
      return () => clearTimeout(t)
    }
    return undefined
  }, [done, misses, onDone])

  const toSvg = (e) => {
    const r = svgRef.current.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * 400, y: ((e.clientY - r.top) / r.height) * 200 }
  }

  const down = (tile, e) => {
    if (used[tile.id]) return
    capture(e)
    setDrag({ tile, x: e.clientX, y: e.clientY })
  }
  const move = (e) => drag && setDrag((d) => ({ ...d, x: e.clientX, y: e.clientY }))
  const up = (e) => {
    if (!drag) return
    const p = toSvg(e)
    const hit = blueprint.findIndex((s, i) => !filled[i] && p.x >= s.x - 12 && p.x <= s.x + s.w + 12 && p.y >= s.y - 12 && p.y <= s.y + s.h + 12)
    const ok = hit >= 0 && blueprint[hit].item === drag.tile.item
    const inside = p.x >= 0 && p.x <= 400 && p.y >= 0 && p.y <= 200
    if (ok) {
      setFilled((f) => ({ ...f, [hit]: true }))
      setUsed((u) => ({ ...u, [drag.tile.id]: true }))
    } else if (inside) {
      setMisses((m) => m + 1)
      setShake(drag.tile.id)
      setTimeout(() => setShake(null), 400)
    }
    setDrag(null)
  }

  return (
    <div className="wb-drag" onPointerMove={move} onPointerUp={up}>
      <svg ref={svgRef} viewBox="0 0 400 200" className={`wb-blueprint ${done ? 'is-done' : ''}`}>
        {/* Tapis d'armurier : quadrillage, règle et lumière de la lampe */}
        <rect width="400" height="200" fill="url(#wbp-mat)" />
        <g className="wb-ruler">
          {Array.from({ length: 40 }, (_, i) => (
            <line key={i} x1={i * 10 + 5} y1="0" x2={i * 10 + 5} y2={i % 5 ? 4 : 8} />
          ))}
        </g>
        {blueprint.map((s, i) => (
          <g key={i} transform={`translate(${s.x} ${s.y})`} className={filled[i] ? 'wb-slot is-filled' : 'wb-slot'}>
            {filled[i] ? (
              <g filter="url(#wbf-shadow)">
                <PartShape shape={s.shape} w={s.w} h={s.h} />
              </g>
            ) : (
              <g className={drag && drag.tile.item === s.item ? 'wb-ghost is-hint' : 'wb-ghost'}>
                <PartShape shape={s.shape} w={s.w} h={s.h} />
              </g>
            )}
          </g>
        ))}
        {done && <rect width="400" height="200" className="wb-shine" />}
      </svg>
      <div className="wb-tray">
        {tiles.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`wb-tile ${used[t.id] ? 'is-used' : ''} ${shake === t.id ? 'is-shake' : ''} ${drag?.tile.id === t.id ? 'is-lift' : ''}`}
            onPointerDown={(e) => down(t, e)}
          >
            <svg viewBox="0 0 80 40">
              <g transform="translate(6 6)">
                <PartShape shape={t.shape} w={68} h={28} />
              </g>
            </svg>
            <span>{t.name}</span>
          </button>
        ))}
      </div>
      {drag && (
        <div className="wb-float" style={{ left: drag.x, top: drag.y }}>
          <svg viewBox="0 0 80 40">
            <g transform="translate(6 6)">
              <PartShape shape={drag.tile.shape} w={68} h={28} />
            </g>
          </svg>
        </div>
      )}
    </div>
  )
}

/* ---------- Étape : maintenir sur chaque cible ---------- */
function HoldStep({ targets, ms = 900, art, ratio = '2 / 1', icon = 'screw', onDone }) {
  const [progress, setProgress] = useState(() => targets.map(() => 0))
  const [active, setActive] = useState(null)
  const [slips, setSlips] = useState(0)
  const all = progress.every((p) => p >= 1)

  useFrame((dt) => {
    if (active === null) return
    setProgress((p) => p.map((v, i) => (i === active ? Math.min(1, v + (dt * 1000) / ms) : v)))
  }, active !== null)

  useEffect(() => {
    if (active !== null && progress[active] >= 1) setActive(null)
  }, [progress, active])
  useEffect(() => {
    if (all) {
      const t = setTimeout(() => onDone(clamp(100 - slips * 10, 0, 100)), 500)
      return () => clearTimeout(t)
    }
    return undefined
  }, [all, slips, onDone])

  const release = (i) => {
    if (active !== i) return
    if (progress[i] < 1) {
      setSlips((s) => s + 1)
      setProgress((p) => p.map((v, k) => (k === i ? 0 : v)))
    }
    setActive(null)
  }

  return (
    <div className="wb-stage">
      <div className="wb-canvas" style={{ aspectRatio: ratio }}>
      {art}
      {targets.map((t, i) => (
        <button
          key={i}
          type="button"
          className={`wb-hold is-${icon} ${progress[i] >= 1 ? 'is-done' : ''}`}
          style={{ left: `${t.x}%`, top: `${t.y}%`, '--p': progress[i], '--turn': `${progress[i] * 540}deg` }}
          onPointerDown={(e) => {
            if (progress[i] >= 1) return
            capture(e)
            setActive(i)
          }}
          onPointerUp={() => release(i)}
          onPointerCancel={() => release(i)}
          aria-label="Maintenir"
        >
          <i />
        </button>
      ))}
      </div>
    </div>
  )
}

/* ---------- Étape : timing ---------- */
function TimingStep({ hits = 3, speed = 1.4, zone = 0.18, label = 'Maintenant !', art, onDone }) {
  const [pos, setPos] = useState(0)
  const [ok, setOk] = useState(0)
  const [miss, setMiss] = useState(0)
  const [flash, setFlash] = useState(null)
  const zoneAt = useMemo(() => 0.2 + Math.random() * 0.6, [ok]) // eslint-disable-line react-hooks/exhaustive-deps
  const t0 = useRef(performance.now())
  const finished = ok >= hits

  useFrame((dt, t) => {
    setPos((Math.sin(((t - t0.current) / 1000) * speed * (1 + ok * 0.25) * Math.PI) + 1) / 2)
  }, !finished)
  useEffect(() => {
    if (finished) {
      const tm = setTimeout(() => onDone(clamp(100 - miss * 15, 0, 100)), 450)
      return () => clearTimeout(tm)
    }
    return undefined
  }, [finished, miss, onDone])

  const hit = () => {
    if (finished) return
    const good = Math.abs(pos - zoneAt) <= zone / 2
    setFlash(good ? 'good' : 'bad')
    setTimeout(() => setFlash(null), 250)
    if (good) setOk((n) => n + 1)
    else setMiss((n) => n + 1)
  }

  return (
    <div className="wb-stage">
      <div className={`wb-kick ${flash === 'good' ? 'is-kick' : ''}`}>{art}</div>
      <div className={`wb-timing ${flash ? `is-${flash}` : ''}`}>
        <div className="wb-zone" style={{ left: `${(zoneAt - zone / 2) * 100}%`, width: `${zone * 100}%` }} />
        <div className="wb-cursor" style={{ left: `${pos * 100}%` }} />
      </div>
      <div className="wb-dots">
        {Array.from({ length: hits }, (_, i) => (
          <span key={i} className={i < ok ? 'is-on' : ''} />
        ))}
      </div>
      <button type="button" className="wb-big" onPointerDown={hit} disabled={finished}>
        {label}
      </button>
    </div>
  )
}

/* ---------- Étape : remplir une jauge, relâcher dans la zone ---------- */
function GaugeStep({ rounds = 3, rate = 0.55, zone = [0.7, 0.85], label = 'Maintenir', art, unit, onDone }) {
  const [level, setLevel] = useState(0)
  const [holding, setHolding] = useState(false)
  const [round, setRound] = useState(0)
  const [score, setScore] = useState([])
  const [flash, setFlash] = useState(null)
  const finished = round >= rounds

  useFrame((dt) => setLevel((l) => Math.min(1.05, l + dt * rate)), holding)
  useEffect(() => {
    if (finished) {
      const t = setTimeout(() => onDone(score.reduce((a, b) => a + b, 0) / score.length), 450)
      return () => clearTimeout(t)
    }
    return undefined
  }, [finished, score, onDone])

  const stop = () => {
    if (!holding) return
    setHolding(false)
    const mid = (zone[0] + zone[1]) / 2
    const inZone = level >= zone[0] && level <= zone[1]
    const s = inZone ? 100 - (Math.abs(level - mid) / ((zone[1] - zone[0]) / 2)) * 25 : clamp(60 - Math.abs(level - mid) * 200, 0, 60)
    setFlash(inZone ? 'good' : 'bad')
    setScore((a) => [...a, s])
    setTimeout(() => {
      setFlash(null)
      setLevel(0)
      setRound((r) => r + 1)
    }, 500)
  }

  return (
    <div className="wb-stage wb-gauge-stage">
      {art && art(level, round)}
      <div className={`wb-gauge ${flash ? `is-${flash}` : ''}`}>
        <div className="wb-gauge-zone" style={{ bottom: `${zone[0] * 100}%`, height: `${(zone[1] - zone[0]) * 100}%` }} />
        <div className="wb-gauge-fill" style={{ height: `${Math.min(1, level) * 100}%` }} />
        {unit && <b>{Math.round(level * 100)}{unit}</b>}
      </div>
      <div className="wb-dots">
        {Array.from({ length: rounds }, (_, i) => (
          <span key={i} className={i < round ? 'is-on' : ''} />
        ))}
      </div>
      <button
        type="button"
        className={`wb-big ${holding ? 'is-held' : ''}`}
        disabled={finished || flash !== null}
        onPointerDown={(e) => {
          capture(e)
          setHolding(true)
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
      >
        {label}
      </button>
    </div>
  )
}

/* ---------- Étape : garder la température dans la zone ---------- */
function HeatStep({ seconds = 6, onDone }) {
  const [temp, setTemp] = useState(0.2)
  const [holding, setHolding] = useState(false)
  const [inside, setInside] = useState(0)
  const [total, setTotal] = useState(0)
  const zone = [0.55, 0.75]
  const finished = inside >= seconds

  useFrame((dt) => {
    setTemp((t) => clamp(t + (holding ? 0.45 : -0.3) * dt, 0, 1))
    setTotal((s) => s + dt)
    if (temp >= zone[0] && temp <= zone[1]) setInside((s) => s + dt)
  }, !finished)
  useEffect(() => {
    if (finished) {
      const t = setTimeout(() => onDone(clamp((seconds / total) * 120, 0, 100)), 400)
      return () => clearTimeout(t)
    }
    return undefined
  }, [finished, total, seconds, onDone])

  const hot = temp > zone[1]
  return (
    <div className="wb-stage">
      <svg viewBox="0 0 200 130" className="wb-art">
        <ellipse cx="102" cy="126" rx="56" ry="4" className="wb-cast" />
        {/* Trépied et brûleur à gaz */}
        <path d="M62 90 L56 124 M138 90 L144 124 M100 92 L100 112" className="wb-rod" />
        <rect x="58" y="88" width="84" height="5" rx="2.5" className="wb-chrome" />
        <rect x="88" y="112" width="24" height="13" rx="3" className="wb-gun" />
        <rect x="94" y="104" width="12" height="9" rx="1.5" className="wb-steel" />
        <g className="wb-flames" style={{ opacity: 0.15 + temp * 0.85 }}>
          {[91, 100, 109].map((x, i) => (
            <path
              key={x}
              d={`M${x - 3.5} 104 Q${x - 4} ${97 - temp * 6} ${x} ${90 - temp * 14} Q${x + 4} ${97 - temp * 6} ${x + 3.5} 104 Z`}
              className="wb-flame"
              style={{ animationDelay: `${i * 0.12}s` }}
            />
          ))}
          <ellipse cx="100" cy="92" rx={18 + temp * 10} ry={6 + temp * 4} className="wb-heatglow" />
        </g>
        {/* Ballon en verre */}
        <rect x="92" y="4" width="16" height="30" rx="3" className="wb-glass" />
        <circle cx="100" cy="58" r="30" className="wb-glass" />
        <path d={`M71 ${62 - temp * 8} A30 30 0 0 0 129 ${62 - temp * 8} Z`} className="wb-liquid" style={{ '--t': temp }} />
        {temp > 0.3 &&
          [88, 100, 112].map((x, i) => <circle key={x} cx={x} cy="78" r="2.2" className="wb-bubble" style={{ animationDelay: `${i * 0.25}s`, animationDuration: `${1.4 - temp}s` }} />)}
        {temp > 0.5 && [94, 106].map((x, i) => <circle key={x} cx={x} cy="4" r="5" className="wb-steam" style={{ animationDelay: `${i * 0.4}s` }} />)}
        <path d="M78 42 A26 26 0 0 1 96 32" className="wb-glint" />
        <rect x="90" y="2" width="20" height="4" rx="2" className="wb-glass-lip" />
      </svg>
      <div className="wb-thermo">
        <div className="wb-thermo-zone" style={{ left: `${zone[0] * 100}%`, width: `${(zone[1] - zone[0]) * 100}%` }} />
        <div className={`wb-thermo-needle ${hot ? 'is-hot' : ''}`} style={{ left: `${temp * 100}%` }} />
      </div>
      <div className="wb-progress">
        <span style={{ width: `${Math.min(1, inside / seconds) * 100}%` }} />
      </div>
      <button
        type="button"
        className={`wb-big ${holding ? 'is-held' : ''}`}
        disabled={finished}
        onPointerDown={(e) => {
          capture(e)
          setHolding(true)
        }}
        onPointerUp={() => setHolding(false)}
        onPointerCancel={() => setHolding(false)}
      >
        {hot ? 'Trop chaud !' : 'Chauffer'}
      </button>
    </div>
  )
}

/* ---------- Étape : taper vite ---------- */
function TapStep({ taps = 18, seconds = 7, label = 'Taper', art, onDone }) {
  const [n, setN] = useState(0)
  const [left, setLeft] = useState(seconds)
  const [bump, setBump] = useState(0)
  const finished = n >= taps

  useFrame((dt) => setLeft((l) => l - dt), !finished)
  useEffect(() => {
    if (finished) {
      const t = setTimeout(() => onDone(left > 0 ? 100 : clamp(100 + left * 12, 40, 100)), 400)
      return () => clearTimeout(t)
    }
    return undefined
  }, [finished, left, onDone])

  return (
    <div className="wb-stage">
      {art && art(n / taps, bump)}
      <div className="wb-progress">
        <span style={{ width: `${(n / taps) * 100}%` }} />
      </div>
      <p className="wb-hint">{left > 0 ? `${Math.ceil(left)} s` : 'Plus vite !'}</p>
      <button
        type="button"
        className="wb-big"
        disabled={finished}
        onPointerDown={() => {
          setN((v) => v + 1)
          setBump((b) => b + 1)
        }}
      >
        {label}
      </button>
    </div>
  )
}

/* ---------- Étape : mélanger en tournant ---------- */
function StirStep({ turns = 4, onDone }) {
  const ref = useRef(null)
  const last = useRef(null)
  const [angle, setAngle] = useState(0)
  const [spoon, setSpoon] = useState(0)
  const [down, setDown] = useState(false)
  const [time, setTime] = useState(0)
  const progress = Math.min(1, Math.abs(angle) / (turns * 360))
  const finished = progress >= 1

  useFrame((dt) => setTime((t) => t + dt), !finished)
  useEffect(() => {
    if (finished) {
      const t = setTimeout(() => onDone(clamp(130 - time * 6, 50, 100)), 400)
      return () => clearTimeout(t)
    }
    return undefined
  }, [finished, time, onDone])

  const at = (e) => {
    const r = ref.current.getBoundingClientRect()
    return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI
  }
  const move = (e) => {
    if (!down || finished) return
    const a = at(e)
    if (last.current !== null) {
      let d = a - last.current
      if (d > 180) d -= 360
      if (d < -180) d += 360
      setAngle((v) => v + d)
    }
    last.current = a
    setSpoon(a)
  }

  return (
    <div className="wb-stage">
      <div
        ref={ref}
        className="wb-bowl"
        style={{ '--mix': progress }}
        onPointerDown={(e) => {
          capture(e)
          setDown(true)
          last.current = at(e)
        }}
        onPointerMove={move}
        onPointerUp={() => {
          setDown(false)
          last.current = null
        }}
      >
        <div className="wb-swirl" style={{ transform: `rotate(${angle}deg)` }} />
        <div className="wb-spoon" style={{ transform: `rotate(${spoon}deg)` }}>
          <i />
        </div>
      </div>
      <div className="wb-progress">
        <span style={{ width: `${progress * 100}%` }} />
      </div>
      <p className="wb-hint">Tourne ton doigt ou ta souris autour du bol</p>
    </div>
  )
}

/* ---------- Décors ---------- */
// Cadre serré autour de l'arme, pour l'afficher en grand
function boxOf(kind) {
  const bp = BLUEPRINTS[kind] || BLUEPRINTS.pistol
  const x = Math.min(...bp.map((s) => s.x)) - 16
  const y = Math.min(...bp.map((s) => s.y)) - 16
  const w = Math.max(...bp.map((s) => s.x + s.w)) + 16 - x
  const h = Math.max(...bp.map((s) => s.y + s.h)) + 16 - y
  return { x, y, w, h }
}

const weaponArt = (kind) => {
  const bp = BLUEPRINTS[kind] || BLUEPRINTS.pistol
  const b = boxOf(kind)
  return (
    <svg viewBox={`${b.x} ${b.y} ${b.w} ${b.h}`} className="wb-art wb-weapon">
      <g filter="url(#wbf-shadow)">
      {bp.map((s, i) => (
        <g key={i} transform={`translate(${s.x} ${s.y})`}>
          <PartShape shape={s.shape} w={s.w} h={s.h} />
        </g>
      ))}
      </g>
    </svg>
  )
}

function screwTargets(kind) {
  const bp = BLUEPRINTS[kind] || BLUEPRINTS.pistol
  const b = boxOf(kind)
  const f = bp[0]
  const pt = (x, y) => ({ x: ((x - b.x) / b.w) * 100, y: ((y - b.y) / b.h) * 100 })
  return [pt(f.x + f.w * 0.12, f.y + f.h * 0.25), pt(f.x + f.w * 0.9, f.y + f.h * 0.25), pt(bp[1].x + bp[1].w * 0.8, bp[1].y + bp[1].h * 0.5)]
}

// Feuille palmée à 7 folioles (dessin original), base en (0, 0), pointe vers le haut
function FanLeaf({ x, y, size, angle = 0 }) {
  const spread = [-78, -52, -26, 0, 26, 52, 78]
  const len = [0.42, 0.68, 0.9, 1, 0.9, 0.68, 0.42]
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${size / 30})`}>
      {spread.map((a, i) => {
        const L = 30 * len[i]
        const wd = L * 0.16
        return (
          <g key={a} transform={`rotate(${a})`}>
            <path
              d={`M0 0 C${wd} ${-L * 0.2} ${wd * 1.1} ${-L * 0.7} 0 ${-L} C${-wd * 1.1} ${-L * 0.7} ${-wd} ${-L * 0.2} 0 0 Z`}
              className="wb-leaf"
            />
            <line x1="0" y1="-1" x2="0" y2={-L * 0.92} className="wb-rib" />
          </g>
        )
      })}
    </g>
  )
}

const pots = (grown = 0, planted = 3) => (
  <svg viewBox="0 0 300 140" className="wb-art">
    {[60, 150, 240].map((x, i) => (
      <g key={x}>
        <ellipse cx={x + 3} cy="134" rx="36" ry="4.5" className="wb-cast" />
        {i < planted && grown > 0 && (
          <g className="wb-plant" style={{ transform: `scale(${0.2 + grown * 0.8})`, transformOrigin: `${x}px 92px` }}>
            <path d={`M${x} 92 C${x - 2} 74 ${x + 3} 52 ${x} 30`} className="wb-stem" />
            <FanLeaf x={x - 1} y={78} size={22} angle={-62} />
            <FanLeaf x={x + 1} y={74} size={22} angle={58} />
            <FanLeaf x={x} y={58} size={17} angle={-48} />
            <FanLeaf x={x + 1} y={55} size={17} angle={44} />
            <FanLeaf x={x} y={42} size={12} angle={-24} />
            <FanLeaf x={x} y={40} size={12} angle={26} />
            {/* Tête : grappe de fleurs et pistils quand la plante est mûre */}
            <g className="wb-bud" style={{ opacity: Math.max(0, (grown - 0.55) / 0.45) }}>
              {[[0, 30, 6], [-4, 35, 5], [4, 35, 5], [0, 40, 5]].map(([dx, dy, r]) => (
                <ellipse key={`${dx}${dy}`} cx={x + dx} cy={dy} rx={r * 0.8} ry={r} className="wb-budball" />
              ))}
              {[-5, -2, 2, 5].map((d) => (
                <path key={d} d={`M${x + d * 0.6} ${32} q${d} -4 ${d * 1.4} -6`} className="wb-pistil" />
              ))}
            </g>
          </g>
        )}
        <path d={`M${x - 30} 98 h60 l-7 34 q-1 2 -3 2 h-40 q-2 0 -3 -2 z`} className="wb-pot" />
        <rect x={x - 33} y="88" width="66" height="11" rx="3" className="wb-pot-rim" />
        <ellipse cx={x} cy="90" rx="29" ry="3.6" className="wb-soil" />
        <line x1={x - 30} y1="90.5" x2={x + 30} y2="90.5" className="wb-hilite" />
      </g>
    ))}
  </svg>
)

const mortar = (p, bump) => (
  <svg viewBox="0 0 200 130" className="wb-art">
    <ellipse cx="104" cy="122" rx="70" ry="6" className="wb-cast" />
    <path d="M38 70 h124 q-4 52 -62 52 q-58 0 -62 -52z" className="wb-stone" />
    <ellipse cx="100" cy="70" rx="62" ry="11" className="wb-stone-rim" />
    <ellipse cx="100" cy="72" rx="56" ry="8.5" className="wb-stone-in" />
    <ellipse cx="100" cy="74" rx="50" ry="6.5" className="wb-powderfill" style={{ opacity: 0.15 + p * 0.85 }} />
    {p < 1 &&
      [[72, 70, -20], [92, 73, 15], [112, 69, -8], [128, 73, 25], [100, 68, 40]].map(([x, y, a]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${a})`} style={{ opacity: 1 - p }}>
          <ellipse rx={9 * (1 - p * 0.6)} ry={4.2 * (1 - p * 0.6)} className="wb-coca" />
          <line x1={-8 * (1 - p * 0.6)} x2={8 * (1 - p * 0.6)} className="wb-rib" />
        </g>
      ))}
    <g key={bump} className="wb-pestle">
      <g transform="rotate(22 120 40)">
        <rect x="112" y="0" width="17" height="70" rx="8.5" className="wb-stone" />
        <ellipse cx="120.5" cy="68" rx="11" ry="8" className="wb-stone" />
      </g>
    </g>
  </svg>
)

const magazine = (p, bump) => {
  const n = Math.round(p * 9)
  const round = (x, y, key, cls = '') => (
    <g key={key} className={cls}>
      <rect x={x} y={y} width="20" height="8" rx="1.5" className="wb-brass" />
      <path d={`M${x + 20} ${y} h3 q7 0 9 4 q-2 4 -9 4 h-3 z`} className="wb-copper" />
    </g>
  )
  return (
    <svg viewBox="0 0 200 130" className="wb-art">
      <ellipse cx="104" cy="124" rx="40" ry="4" className="wb-cast" />
      <path d="M78 22 h44 v94 q0 4 -4 4 h-36 q-4 0 -4 -4 z" className="wb-gun" />
      <rect x="74" y="114" width="52" height="9" rx="3" className="wb-poly" />
      <rect x="82" y="24" width="36" height="88" rx="2" className="wb-mag-in" />
      {Array.from({ length: n }, (_, i) => round(84 + (i % 2) * 2, 104 - i * 9.4, i))}
      <line x1="80" y1="25" x2="80" y2="112" className="wb-hilite" />
      {round(85, 0, bump, 'wb-drop')}
    </svg>
  )
}

const press = (
  <svg viewBox="0 0 200 130" className="wb-art">
    <ellipse cx="102" cy="126" rx="70" ry="4" className="wb-cast" />
    <rect x="52" y="10" width="7" height="108" rx="2" className="wb-chrome" />
    <rect x="141" y="10" width="7" height="108" rx="2" className="wb-chrome" />
    <rect x="44" y="6" width="112" height="20" rx="4" className="wb-red" />
    <circle cx="146" cy="16" r="7" className="wb-gauge-face" />
    <line x1="146" y1="16" x2="150" y2="12" className="wb-gauge-needle" />
    <rect x="88" y="24" width="24" height="12" rx="2" className="wb-gun" />
    <g className="wb-piston">
      <rect x="95" y="34" width="10" height="34" className="wb-chrome" />
      <rect x="68" y="66" width="64" height="12" rx="3" className="wb-steel" />
    </g>
    <rect x="66" y="96" width="68" height="20" rx="3" className="wb-brick" />
    <path d="M70 99 l16 14 M96 99 l20 14 M120 99 l12 10" className="wb-wrap" />
    <rect x="38" y="116" width="124" height="9" rx="3" className="wb-gun" />
  </svg>
)

const scale = (level) => (
  <svg viewBox="0 0 200 130" className="wb-art">
    <ellipse cx="102" cy="122" rx="62" ry="4" className="wb-cast" />
    <rect x="44" y="94" width="112" height="26" rx="7" className="wb-gun" />
    <line x1="50" y1="95.5" x2="150" y2="95.5" className="wb-hilite" />
    <rect x="72" y="101" width="56" height="14" rx="3" className="wb-lcd-bg" />
    <ellipse cx="100" cy="92" rx="58" ry="7" className="wb-chrome" />
    <ellipse cx="100" cy="90.5" rx="50" ry="4.5" className="wb-plate-top" />
    <path d={`M${100 - 10 - level * 30} 90 q${10 + level * 30} ${-10 - level * 40} ${20 + level * 60} 0z`} className="wb-powderfill" />
    <text x="100" y="111.5" textAnchor="middle" className="wb-lcd">
      {(level * 50).toFixed(1)} g
    </text>
  </svg>
)

/* ---------- Scénarios ---------- */
function stepsFor(craft) {
  const k = craft.kind
  if (['pistol', 'smg', 'shotgun', 'rifle', 'sniper'].includes(k)) {
    return [
      { title: 'Assembler', hint: 'Glisse chaque pièce sur son emplacement.', render: (done) => <DragStep craft={craft} onDone={done} /> },
      {
        title: 'Visser',
        hint: 'Maintiens chaque vis jusqu’à ce qu’elle soit serrée. Si tu lâches trop tôt, elle se desserre.',
        render: (done) => <HoldStep targets={screwTargets(k)} ratio={`${boxOf(k).w} / ${boxOf(k).h}`} art={weaponArt(k)} onDone={done} />,
      },
      {
        title: 'Tester la culasse',
        hint: 'Arme la culasse quand le curseur passe dans la zone verte.',
        render: (done) => <TimingStep hits={k === 'pistol' ? 3 : 4} label="Armer" art={weaponArt(k)} onDone={done} />,
      },
    ]
  }
  if (k === 'ammo') {
    return [
      { title: 'Remplir', hint: 'Insère les cartouches le plus vite possible.', render: (done) => <TapStep taps={15} seconds={6} label="Insérer" art={magazine} onDone={done} /> },
      { title: 'Sertir', hint: 'Sertis quand le curseur passe dans la zone.', render: (done) => <TimingStep hits={2} label="Sertir" art={press} onDone={done} /> },
    ]
  }
  if (k === 'weed') {
    return [
      {
        title: 'Planter',
        hint: 'Maintiens sur chaque pot pour y enfoncer une graine.',
        render: (done) => <HoldStep icon="seed" ms={700} targets={[20, 50, 80].map((x) => ({ x, y: 66 }))} ratio="300 / 140" art={pots(0)} onDone={done} />,
      },
      {
        title: 'Arroser',
        hint: 'Maintiens pour arroser, relâche dans la zone verte. Trop d’eau noie la plante.',
        render: (done) => <GaugeStep rounds={3} label="Arroser" zone={[0.62, 0.8]} art={(l, r) => pots(Math.min(1, (r + l) / 3))} onDone={done} />,
      },
      { title: 'Ensacher', hint: 'Ferme les pochons au bon moment.', render: (done) => <TimingStep hits={3} label="Sceller" art={pots(1)} onDone={done} /> },
    ]
  }
  if (k === 'coke_pure') {
    return [
      { title: 'Broyer', hint: 'Broie les feuilles de coca.', render: (done) => <TapStep taps={20} seconds={7} label="Broyer" art={mortar} onDone={done} /> },
      { title: 'Extraire', hint: 'Garde la température dans la zone verte : maintiens pour chauffer, relâche pour refroidir.', render: (done) => <HeatStep onDone={done} /> },
      { title: 'Presser', hint: 'Presse la pâte au bon moment.', render: (done) => <TimingStep hits={3} label="Presser" art={press} onDone={done} /> },
    ]
  }
  return [
    {
      title: 'Doser',
      hint: 'Verse le produit de coupe, relâche quand la balance est dans la zone.',
      render: (done) => <GaugeStep rounds={2} rate={0.4} label="Verser" zone={[0.55, 0.68]} art={scale} onDone={done} />,
    },
    { title: 'Mélanger', hint: 'Mélange la cocaïne et le produit de coupe.', render: (done) => <StirStep onDone={done} /> },
    { title: 'Presser', hint: 'Presse le mélange au bon moment.', render: (done) => <TimingStep hits={3} label="Presser" art={press} onDone={done} /> },
  ]
}

/* ---------- L'établi ---------- */
export default function Workbench({ craft, onFinish, onCancel, busy, error }) {
  const steps = useMemo(() => stepsFor(craft), [craft])
  const [index, setIndex] = useState(0)
  const [scores, setScores] = useState([])
  const finished = index >= steps.length
  const total = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0
  const step = steps[index]
  const doneRef = useRef(false)

  const next = useMemo(
    () => (score) => {
      setScores((s) => [...s, score])
      setIndex((i) => i + 1)
    },
    [],
  )

  useEffect(() => {
    if (finished && !doneRef.current) {
      doneRef.current = true
      onFinish(total)
    }
  }, [finished, total, onFinish])

  const isDrug = ['weed', 'coke_pure', 'coke_cut'].includes(craft.kind)

  return (
    <div className={`wb ${isDrug ? 'is-lab' : 'is-shop'} is-${craft.kind}`}>
      <WbDefs />
      <div className="wb-ambient" aria-hidden="true" />
      <header className="wb-head">
        <div>
          <small>{craft.kind === 'weed' ? 'Serre' : isDrug ? 'Laboratoire' : 'Établi'}</small>
          <strong>{craft.name}</strong>
        </div>
        <ol className="wb-steps">
          {steps.map((s, i) => (
            <li key={s.title} className={i < index ? 'is-done' : i === index ? 'is-on' : ''}>
              {s.title}
            </li>
          ))}
        </ol>
        {!finished && (
          <button type="button" className="wb-quit" onClick={onCancel} disabled={busy}>
            Abandonner
          </button>
        )}
      </header>
      {!finished ? (
        <section key={index} className="wb-body">
          <p className="wb-hint">{step.hint}</p>
          {step.render(next)}
        </section>
      ) : (
        <section className="wb-body wb-result">
          <div className="wb-badge">{total >= 90 ? '★★★' : total >= 70 ? '★★' : total >= 45 ? '★' : '·'}</div>
          <strong>{busy ? 'Finition…' : 'Terminé'}</strong>
          <p>
            {craft.outputs.map((o) => `${o.quantity} × ${o.name}`).join(', ')} · score {total}/100
          </p>
          {error && (
            <>
              <p className="wb-error">{error}</p>
              <button type="button" className="wb-big" disabled={busy} onClick={() => onFinish(total)}>
                Réessayer
              </button>
            </>
          )}
        </section>
      )}
    </div>
  )
}
