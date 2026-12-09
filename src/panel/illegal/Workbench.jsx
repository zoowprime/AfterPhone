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

/* ---------- Dessins des pièces (coordonnées locales w × h) ---------- */
function PartShape({ shape, w, h }) {
  switch (shape) {
    case 'frame':
      return (
        <g>
          <path d={`M0 ${h * 0.05} H${w} V${h * 0.42} H${w * 0.42} L${w * 0.36} ${h} H${w * 0.08} L${w * 0.16} ${h * 0.42} H0 Z`} className="wb-metal" />
          <rect x={w * 0.2} y={h * 0.55} width={w * 0.12} height={h * 0.3} rx="3" className="wb-grip" />
          <path d={`M${w * 0.42} ${h * 0.42} q${w * 0.06} ${h * 0.3} ${w * 0.16} 0`} className="wb-line" />
        </g>
      )
    case 'barrel':
      return (
        <g>
          <rect x="0" y={h * 0.2} width={w} height={h * 0.6} rx={h * 0.25} className="wb-steel" />
          <rect x={w - 10} y="0" width="10" height={h} rx="3" className="wb-steel" />
          <line x1="8" y1={h / 2} x2={w - 14} y2={h / 2} className="wb-line" />
        </g>
      )
    case 'smooth':
      return (
        <g>
          <rect x="0" y="0" width={w} height={h * 0.5} rx={h * 0.2} className="wb-steel" />
          <rect x={w * 0.1} y={h * 0.55} width={w * 0.55} height={h * 0.45} rx={h * 0.2} className="wb-wood" />
        </g>
      )
    case 'mech':
      return (
        <g>
          <rect x="0" y="0" width={w} height={h} rx="4" className="wb-brass" />
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1={w * f} y1="4" x2={w * f} y2={h - 4} className="wb-line" />
          ))}
        </g>
      )
    case 'scope':
      return (
        <g>
          <rect x={w * 0.12} y={h * 0.2} width={w * 0.76} height={h * 0.6} rx={h * 0.3} className="wb-steel" />
          <ellipse cx={w * 0.1} cy={h / 2} rx={w * 0.1} ry={h / 2} className="wb-glass" />
          <ellipse cx={w * 0.9} cy={h / 2} rx={w * 0.1} ry={h / 2} className="wb-glass" />
        </g>
      )
    case 'stock':
      return <path d={`M0 0 H${w} L${w * 0.85} ${h} H${w * 0.1} Z`} className="wb-wood" />
    default:
      return <rect width={w} height={h} rx="6" className="wb-metal" />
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
        <defs>
          <pattern id="wb-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M20 0H0V20" className="wb-gridline" />
          </pattern>
        </defs>
        <rect width="400" height="200" fill="url(#wb-grid)" />
        {blueprint.map((s, i) => (
          <g key={i} transform={`translate(${s.x} ${s.y})`} className={filled[i] ? 'wb-slot is-filled' : 'wb-slot'}>
            {filled[i] ? (
              <PartShape shape={s.shape} w={s.w} h={s.h} />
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
        <rect x="92" y="6" width="16" height="26" rx="3" className="wb-glass" />
        <circle cx="100" cy="58" r="30" className="wb-glass" />
        <path d={`M71 ${62 - temp * 8} A30 30 0 0 0 129 ${62 - temp * 8} Z`} className="wb-liquid" />
        {temp > 0.3 &&
          [88, 100, 112].map((x, i) => <circle key={x} cx={x} cy="70" r="2.5" className="wb-bubble" style={{ animationDelay: `${i * 0.25}s`, animationDuration: `${1.4 - temp}s` }} />)}
        {temp > 0.5 && [94, 106].map((x, i) => <circle key={x} cx={x} cy="8" r="4" className="wb-steam" style={{ animationDelay: `${i * 0.4}s` }} />)}
        <path d="M60 90 L70 120 M140 90 L130 120" className="wb-line" />
        <rect x="58" y="88" width="84" height="5" rx="2" className="wb-metal" />
        {[82, 100, 118].map((x, i) => (
          <path
            key={x}
            d={`M${x - 6} 112 Q${x - 5} ${104 - temp * 8} ${x} ${98 - temp * 10} Q${x + 5} ${104 - temp * 8} ${x + 6} 112 Z`}
            className="wb-flame"
            style={{ opacity: 0.2 + temp * 0.8, animationDelay: `${i * 0.12}s` }}
          />
        ))}
        <rect x="70" y="112" width="60" height="10" rx="3" className="wb-metal" />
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
      {bp.map((s, i) => (
        <g key={i} transform={`translate(${s.x} ${s.y})`}>
          <PartShape shape={s.shape} w={s.w} h={s.h} />
        </g>
      ))}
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

const pots = (grown = 0, planted = 3) => (
  <svg viewBox="0 0 300 140" className="wb-art">
    {[60, 150, 240].map((x, i) => (
      <g key={x}>
        {i < planted && grown > 0 && (
          <g className="wb-plant" style={{ transform: `scale(${0.2 + grown * 0.8})`, transformOrigin: `${x}px 96px` }}>
            <line x1={x} y1="96" x2={x} y2="40" className="wb-stem" />
            {[-1, 1].map((d) => (
              <path key={d} d={`M${x} 70 q${d * 26} -10 ${d * 34} -26 q${d * -14} 4 ${d * -34} 26`} className="wb-leaf" />
            ))}
            <path d={`M${x} 52 q-16 -8 -18 -24 q12 6 18 24 q6 -18 18 -24 q-2 16 -18 24`} className="wb-leaf" />
          </g>
        )}
        <path d={`M${x - 30} 96 h60 l-8 36 h-44 z`} className="wb-pot" />
        <rect x={x - 32} y="90" width="64" height="8" rx="3" className="wb-soil" />
      </g>
    ))}
  </svg>
)

const mortar = (p, bump) => (
  <svg viewBox="0 0 200 130" className="wb-art">
    <g key={bump} className="wb-pestle">
      <rect x="110" y="6" width="16" height="70" rx="8" className="wb-wood" transform="rotate(20 118 40)" />
    </g>
    <path d="M40 70 h120 q-6 50 -60 50 q-54 0 -60 -50z" className="wb-metal" />
    <ellipse cx="100" cy="72" rx="58" ry="10" className="wb-mix" style={{ opacity: 0.3 + p * 0.7 }} />
    {p < 1 && [70, 95, 120].map((x) => <path key={x} d={`M${x} 68 q6 -10 14 0`} className="wb-leaf" style={{ opacity: 1 - p }} />)}
  </svg>
)

const magazine = (p, bump) => (
  <svg viewBox="0 0 200 130" className="wb-art">
    <rect x="80" y="20" width="40" height="100" rx="6" className="wb-metal" />
    {Array.from({ length: Math.round(p * 9) }, (_, i) => (
      <rect key={i} x="86" y={108 - i * 10} width="28" height="8" rx="3" className="wb-brass" />
    ))}
    <rect key={bump} x="86" y="2" width="28" height="8" rx="3" className="wb-brass wb-drop" />
  </svg>
)

const press = (
  <svg viewBox="0 0 200 130" className="wb-art">
    <rect x="50" y="10" width="100" height="16" rx="4" className="wb-metal" />
    <rect x="94" y="26" width="12" height="40" className="wb-steel wb-piston" />
    <rect x="70" y="66" width="60" height="18" rx="3" className="wb-steel wb-piston" />
    <rect x="66" y="96" width="68" height="20" rx="4" className="wb-powder" />
    <rect x="40" y="116" width="120" height="8" rx="3" className="wb-metal" />
  </svg>
)

const scale = (level) => (
  <svg viewBox="0 0 200 130" className="wb-art">
    <rect x="50" y="96" width="100" height="22" rx="6" className="wb-metal" />
    <ellipse cx="100" cy="92" rx="56" ry="8" className="wb-steel" />
    <path d={`M${100 - 10 - level * 30} 90 q${10 + level * 30} ${-10 - level * 40} ${20 + level * 60} 0z`} className="wb-powder" />
    <text x="100" y="112" textAnchor="middle" className="wb-lcd">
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
    <div className={`wb ${isDrug ? 'is-lab' : 'is-shop'}`}>
      <header className="wb-head">
        <div>
          <small>{isDrug ? 'Laboratoire' : 'Établi'}</small>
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
