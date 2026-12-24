import { useEffect, useMemo, useRef, useState } from 'react'
import Stage from '../../minigames/engine/Stage'
import { LIME, label as text, pill, ring, turnArrow, useHudWidth } from '../../minigames/hud'
import { assembleScene, boltScene, magazineScene, pressScene, screwScene } from '../../minigames/scenes/armory'
import { bagScene, flaskScene, potsScene, scaleScene } from '../../minigames/scenes/grow'
import { doseScene, grindScene, stirScene } from '../../minigames/scenes/lab'
import { strikeScene } from '../../minigames/scenes/metal'
import { itemIconUrl } from '../panelApi'
import './Workbench.css'

/* =========================================
   TABLETTE — l'établi : mini-jeux de fabrication, en 3D
   Le joueur interagit à chaque étape, chaque étape donne un score (0-100) ;
   la moyenne part au serveur (qualité). Le serveur a déjà retiré les matières
   (src/illegal/craft.js) : ici on ne fait que jouer puis appeler onDone(score).
   Étapes réutilisables (le décor 3D vient de src/minigames/scenes) :
     DragStep    glisser les pièces sur leur emplacement (assemblage d'armes)
     HoldStep    maintenir appuyé sur chaque cible (visser, planter)
     TimingStep  cliquer quand le curseur passe dans la zone (culasse, sertir…)
     GaugeStep   maintenir pour remplir, relâcher dans la zone (arroser, doser)
     HeatStep    garder l'aiguille dans la zone en dosant l'appui (chauffer)
     TapStep     taper vite (broyer, remplir le chargeur)
     StirStep    tourner dans le bol (mélanger)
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

// Scène de l'étape. ready passe à vrai à la première image : les chronos
// ne démarrent pas pendant la fabrication du décor.
function useScene(make) {
  const [build] = useState(make)
  const [ready, setReady] = useState(false)
  return { build, ready, seen: () => ready || setReady(true) }
}

/* ---------- Étape : glisser les pièces ---------- */
function DragStep({ craft, onDone }) {
  const w = useHudWidth(960, 480)
  const names = useMemo(() => Object.fromEntries(craft.inputs.map((i) => [i.itemId, i.name])), [craft])
  // Ordre des pièces dans le bac, mélangé
  const { build, seen } = useScene(() => {
    const n = { pistol: 3, shotgun: 3 }[craft.kind] || 4
    const order = Array.from({ length: n }, (_, i) => i)
    for (let i = n - 1; i > 0; i--) {
      const k = Math.floor(Math.random() * (i + 1))
      ;[order[i], order[k]] = [order[k], order[i]]
    }
    return assembleScene(craft.kind, order)
  })
  const drag = useRef(-1)
  const pointer = useRef(null)
  const [misses, setMisses] = useState(0)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!done) return undefined
    const t = setTimeout(() => onDone(clamp(100 - misses * 12, 0, 100)), 1100)
    return () => clearTimeout(t)
  }, [done, misses, onDone])

  const frame = (ctx, now, dt, scene) => {
    seen()
    scene.update({ drag: drag.current, pointer: pointer.current, done }, dt)
    scene.pieces.forEach((p, i) => {
      if (p.placed || drag.current === i) return
      const q = scene.label(i)
      pill(ctx, names[p.item] || p.item, q.x, q.y, { size: w < 600 ? 10.5 : 13, max: (w * 0.86) / scene.pieces.length })
    })
  }
  return (
    <Stage
      build={build}
      frame={frame}
      w={w}
      cursor="grab"
      onDown={(pos, scene) => {
        pointer.current = pos
        if (!done) drag.current = scene.grab(pos.x, pos.y)
      }}
      onMove={(pos) => {
        pointer.current = pos
      }}
      onUp={(pos, scene) => {
        if (drag.current < 0) return
        const r = scene.drop(drag.current, pos.x, pos.y)
        drag.current = -1
        if (r === 0) setMisses((m) => m + 1)
        if (r === 1 && scene.pieces.every((p) => p.placed)) setDone(true)
      }}
    />
  )
}

/* ---------- Étape : maintenir sur chaque cible ---------- */
function HoldStep({ make, count, ms = 900, onDone }) {
  const w = useHudWidth(960, 480)
  const { build, seen } = useScene(make)
  const [progress, setProgress] = useState(() => Array(count).fill(0))
  const [active, setActive] = useState(null)
  const [slips, setSlips] = useState(0)
  const pointer = useRef(null)
  const all = progress.every((p) => p >= 1)

  useFrame((dt) => {
    setProgress((p) => p.map((v, i) => (i === active ? Math.min(1, v + (dt * 1000) / ms) : v)))
  }, active !== null)
  useEffect(() => {
    if (active !== null && progress[active] >= 1) setActive(null)
  }, [progress, active])
  useEffect(() => {
    if (!all) return undefined
    const t = setTimeout(() => onDone(clamp(100 - slips * 10, 0, 100)), 700)
    return () => clearTimeout(t)
  }, [all, slips, onDone])

  const release = () => {
    if (active === null) return
    if (progress[active] < 1) {
      setSlips((s) => s + 1)
      setProgress((p) => p.map((v, k) => (k === active ? 0 : v)))
    }
    setActive(null)
  }
  const frame = (ctx, now, dt, scene) => {
    seen()
    scene.update({ progress, active, pointer: pointer.current }, dt)
    progress.forEach((v, i) => {
      if (v >= 1) return
      const q = scene.point(i)
      const beat = active === i ? 0 : Math.sin(now / 240 + i) * 2
      ring(ctx, q.x, q.y, 30 + beat, v, LIME, 4.5, 'rgba(255,255,255,0.45)')
    })
  }
  return (
    <Stage
      build={build}
      frame={frame}
      w={w}
      cursor="pointer"
      onDown={(pos, scene) => {
        pointer.current = pos
        let best = -1
        let d = 52
        progress.forEach((v, i) => {
          const q = scene.point(i)
          const e = Math.hypot(q.x - pos.x, q.y - pos.y)
          if (v < 1 && e < d) {
            best = i
            d = e
          }
        })
        if (best >= 0) setActive(best)
      }}
      onMove={(pos) => {
        pointer.current = pos
      }}
      onUp={release}
    />
  )
}

/* ---------- Étape : timing ---------- */
function TimingStep({ make, hits = 3, speed = 0.75, zone = 0.24, label = 'Maintenant !', onDone }) {
  const w = useHudWidth(960, 480)
  const { build, seen } = useScene(make)
  const [pos, setPos] = useState(0)
  const [ok, setOk] = useState(0)
  const [miss, setMiss] = useState(0)
  const [flash, setFlash] = useState(null)
  const zoneAt = useMemo(() => 0.2 + Math.random() * 0.6, [ok]) // eslint-disable-line react-hooks/exhaustive-deps
  const t0 = useRef(performance.now())
  const acts = useRef([])
  const finished = ok >= hits

  useFrame((dt, t) => {
    setPos((Math.sin(((t - t0.current) / 1000) * speed * (1 + ok * 0.1) * Math.PI) + 1) / 2)
  }, !finished)
  useEffect(() => {
    if (!finished) return undefined
    const tm = setTimeout(() => onDone(clamp(100 - miss * 15, 0, 100)), 900)
    return () => clearTimeout(tm)
  }, [finished, miss, onDone])

  const hit = () => {
    if (finished) return
    const good = Math.abs(pos - zoneAt) <= zone / 2
    acts.current.push(good)
    setFlash(good ? 'good' : 'bad')
    setTimeout(() => setFlash(null), 250)
    if (good) setOk((n) => n + 1)
    else setMiss((n) => n + 1)
  }
  const frame = (ctx, now, dt, scene) => {
    seen()
    acts.current.splice(0).forEach((good) => scene.act(good))
    scene.update({}, dt)
  }

  return (
    <>
      <Stage build={build} frame={frame} w={w} cursor="default" />
      <div className="wb-controls">
        <div className={`wb-timing ${flash ? `is-${flash}` : ''}`}>
          <div className="wb-zone" style={{ left: `${(zoneAt - zone / 2) * 100}%`, width: `${zone * 100}%` }} />
          <div className="wb-cursor" style={{ left: `${pos * 100}%` }} />
        </div>
        <Dots n={hits} on={ok} />
        <button type="button" className="wb-big" onPointerDown={hit} disabled={finished}>
          {label}
        </button>
      </div>
    </>
  )
}

const Dots = ({ n, on }) => (
  <div className="wb-dots">
    {Array.from({ length: n }, (_, i) => (
      <span key={i} className={i < on ? 'is-on' : ''} />
    ))}
  </div>
)

/* ---------- Bouton à maintenir ---------- */
function HoldButton({ holding, onHold, onRelease, disabled, children }) {
  return (
    <button
      type="button"
      className={`wb-big ${holding ? 'is-held' : ''}`}
      disabled={disabled}
      onPointerDown={(e) => {
        capture(e)
        onHold()
      }}
      onPointerUp={onRelease}
      onPointerCancel={onRelease}
    >
      {children}
    </button>
  )
}

/* ---------- Étape : remplir une jauge, relâcher dans la zone ---------- */
function GaugeStep({ make, rounds = 3, rate = 0.32, zone = [0.7, 0.85], label = 'Maintenir', onDone }) {
  const w = useHudWidth(960, 480)
  const { build, seen } = useScene(make)
  const [level, setLevel] = useState(0)
  const [holding, setHolding] = useState(false)
  const [round, setRound] = useState(0)
  const [score, setScore] = useState([])
  const [flash, setFlash] = useState(null)
  const finished = round >= rounds

  useFrame((dt) => setLevel((l) => Math.min(1.05, l + dt * rate)), holding)
  useEffect(() => {
    if (!finished) return undefined
    const t = setTimeout(() => onDone(score.reduce((a, b) => a + b, 0) / score.length), 900)
    return () => clearTimeout(t)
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
  const frame = (ctx, now, dt, scene) => {
    seen()
    scene.update({ level, round, holding, inside: level >= zone[0] && level <= zone[1] }, dt)
  }

  return (
    <>
      <Stage build={build} frame={frame} w={w} cursor="default" />
      <div className={`wb-gauge ${flash ? `is-${flash}` : ''}`}>
        <div className="wb-gauge-zone" style={{ bottom: `${zone[0] * 100}%`, height: `${(zone[1] - zone[0]) * 100}%` }} />
        <div className="wb-gauge-fill" style={{ height: `${Math.min(1, level) * 100}%` }} />
      </div>
      <div className="wb-controls">
        <Dots n={rounds} on={round} />
        <HoldButton holding={holding} disabled={finished || flash !== null} onHold={() => setHolding(true)} onRelease={stop}>
          {label}
        </HoldButton>
      </div>
    </>
  )
}

/* ---------- Étape : garder la température dans la zone ---------- */
const HEAT_ZONE = [0.52, 0.76]
function HeatStep({ make = flaskScene, seconds = 6, onDone }) {
  const w = useHudWidth(960, 480)
  const { build, ready, seen } = useScene(make)
  const [temp, setTemp] = useState(0.2)
  const [holding, setHolding] = useState(false)
  const [inside, setInside] = useState(0)
  const [total, setTotal] = useState(0)
  const [begun, setBegun] = useState(false) // le chrono part au premier appui
  const finished = inside >= seconds

  useFrame((dt) => {
    setTemp((t) => clamp(t + (holding ? 0.3 : -0.22) * dt, 0, 1))
    setTotal((s) => s + dt)
    if (temp >= HEAT_ZONE[0] && temp <= HEAT_ZONE[1]) setInside((s) => s + dt)
  }, ready && begun && !finished)
  useEffect(() => {
    if (!finished) return undefined
    const t = setTimeout(() => onDone(clamp((seconds / total) * 120, 0, 100)), 500)
    return () => clearTimeout(t)
  }, [finished, total, seconds, onDone])

  const hot = temp > HEAT_ZONE[1]
  const frame = (ctx, now, dt, scene) => {
    seen()
    scene.update({ temp, holding, hot }, dt)
  }
  return (
    <>
      <Stage build={build} frame={frame} w={w} cursor="default" />
      <div className="wb-controls">
        <div className="wb-thermo">
          <div className="wb-thermo-zone" style={{ left: `${HEAT_ZONE[0] * 100}%`, width: `${(HEAT_ZONE[1] - HEAT_ZONE[0]) * 100}%` }} />
          <div className={`wb-thermo-needle ${hot ? 'is-hot' : ''}`} style={{ left: `${temp * 100}%` }} />
        </div>
        <Progress value={inside / seconds} />
        <HoldButton
          holding={holding}
          disabled={finished}
          onHold={() => {
            setBegun(true)
            setHolding(true)
          }}
          onRelease={() => setHolding(false)}
        >
          {hot ? 'Trop chaud !' : 'Chauffer'}
        </HoldButton>
      </div>
    </>
  )
}

const Progress = ({ value }) => (
  <div className="wb-progress">
    <span style={{ width: `${clamp(value, 0, 1) * 100}%` }} />
  </div>
)

/* ---------- Étape : taper vite ---------- */
function TapStep({ make, taps = 16, seconds = 11, label = 'Taper', onDone }) {
  const w = useHudWidth(960, 480)
  const { build, ready, seen } = useScene(make)
  const [n, setN] = useState(0)
  const [left, setLeft] = useState(seconds)
  const hits = useRef(0)
  const hitAt = useRef(-1e9)
  const finished = n >= taps

  // Le chrono part au premier appui
  useFrame((dt) => setLeft((l) => l - dt), ready && n > 0 && !finished)
  useEffect(() => {
    if (!finished) return undefined
    const t = setTimeout(() => onDone(left > 0 ? 100 : clamp(100 + left * 12, 40, 100)), 700)
    return () => clearTimeout(t)
  }, [finished, left, onDone])

  const frame = (ctx, now, dt, scene) => {
    seen()
    for (; hits.current > 0; hits.current--) scene.hit(0.8)
    scene.update({ progress: n / taps, hitAge: now - hitAt.current, idle: false, rings: [] }, dt)
  }
  return (
    <>
      <Stage build={build} frame={frame} w={w} cursor="default" />
      <div className="wb-controls">
        <p className="wb-hint">{left > 0 ? `${n} / ${taps} · ${Math.ceil(left)} s` : `${n} / ${taps} · plus vite !`}</p>
        <Progress value={n / taps} />
        <button
          type="button"
          className="wb-big"
          disabled={finished}
          onPointerDown={() => {
            hits.current++
            hitAt.current = performance.now()
            setN((v) => v + 1)
          }}
        >
          {label}
        </button>
      </div>
    </>
  )
}

/* ---------- Étape : mélanger en tournant ---------- */
const powderBowl = () => stirScene(['#fbfbf8', '#d9cfb8'], { style: 'bowl' })
function StirStep({ make = powderBowl, turns = 3, onDone }) {
  const w = useHudWidth(960, 480)
  const { build, ready, seen } = useScene(make)
  const last = useRef(null)
  const down = useRef(false)
  const pointer = useRef(null)
  const speed = useRef(0)
  const [angle, setAngle] = useState(0)
  const [time, setTime] = useState(0)
  const progress = Math.min(1, Math.abs(angle) / (turns * Math.PI * 2))
  const finished = progress >= 1

  // Le chrono part au premier mouvement
  useFrame((dt) => setTime((t) => t + dt), ready && angle !== 0 && !finished)
  useEffect(() => {
    if (!finished) return undefined
    const t = setTimeout(() => onDone(clamp(130 - time * 4, 50, 100)), 700)
    return () => clearTimeout(t)
  }, [finished, time, onDone])

  const move = (pos, scene, rig) => {
    const q = rig.ground(pos.x, pos.y, scene.height)
    pointer.current = { x: q.x, z: q.z }
    if (!down.current || finished) return
    const a = Math.atan2(q.z, q.x)
    if (last.current !== null) {
      let d = a - last.current
      if (d > Math.PI) d -= Math.PI * 2
      if (d < -Math.PI) d += Math.PI * 2
      setAngle((v) => v + d)
      speed.current += d * 1.4
    }
    last.current = a
  }
  const frame = (ctx, now, dt, scene, rig) => {
    seen()
    speed.current *= Math.exp(-5 * dt)
    scene.update({ pointer: pointer.current, speed: clamp(speed.current, -1.5, 1.5), progress }, dt)
    if (progress < 0.15) turnArrow(ctx, rig, { radius: 2, height: scene.height, clockwise: true, now, color: '#eafcff' })
    const q = rig.project(rig.camera.position.clone().set(0, scene.height, -2.1))
    text(ctx, `${Math.round(progress * 100)} %`, q.x, Math.max(70, q.y), { size: 22, weight: 800 })
  }
  return (
    <>
      <Stage
        build={build}
        frame={frame}
        w={w}
        onDown={(pos, scene, rig) => {
          down.current = true
          last.current = null
          move(pos, scene, rig)
        }}
        onMove={move}
        onUp={() => {
          down.current = false
          last.current = null
        }}
      />
      <div className="wb-controls">
        <Progress value={progress} />
      </div>
    </>
  )
}

/* ---------- Scénarios ---------- */
const WEAPONS = ['pistol', 'smg', 'shotgun', 'rifle', 'sniper']
const COCA = ['#cfd3a0', '#6f8a3e']

// Forge de la métallurgie, jouée au timing : la pièce est l'objet fabriqué
const FORGE_HITS = 5
const forgeScene = (itemId) => (rig) => {
  const scene = strikeScene(itemIconUrl(itemId))(rig)
  let ok = 0
  return {
    act(good) {
      if (good) ok++
      scene.hit(good ? 0.9 : 0)
    },
    update: (_, dt) => scene.update({ cool: ok / FORGE_HITS, over: ok >= FORGE_HITS, soon: 0 }, dt),
  }
}

// Éprouvette de dosage du laboratoire, jouée à la jauge
const DRANK = ['#d9a4ff', '#6d1fd0']
const POUR_ZONE = [0.6, 0.78]
const syrupScene = (rig) => {
  const scene = doseScene(DRANK, { name: 'Sirop' })(rig)
  const zone = (POUR_ZONE[0] + POUR_ZONE[1]) / 2
  return {
    update: ({ level, holding, inside }, dt) => scene.update({ g: Math.min(1, level), zone, width: POUR_ZONE[1] - POUR_ZONE[0], holding, inside, idle: false }, dt),
  }
}

function stepsFor(craft) {
  const k = craft.kind
  if (k === 'gear') {
    return [
      { title: 'Façonner', hint: 'Frappe quand le curseur passe dans la zone verte.', render: (done) => <TimingStep make={() => forgeScene(craft.outputs[0].itemId)} hits={FORGE_HITS} label="Frapper" onDone={done} /> },
    ]
  }
  if (k === 'brew') {
    return [
      { title: 'Chauffer', hint: 'Garde le moût à bonne température : maintiens pour chauffer, relâche pour refroidir.', render: (done) => <HeatStep onDone={done} /> },
      { title: 'Brasser', hint: 'Maintiens et tourne avec la souris ou le doigt.', render: (done) => <StirStep make={() => stirScene(['#f6e2a4', '#c98a2b'], { name: 'Levure', note: 'Brasserie' })} onDone={done} /> },
    ]
  }
  if (WEAPONS.includes(k)) {
    return [
      { title: 'Assembler', hint: 'Glisse chaque pièce sur son emplacement.', render: (done) => <DragStep craft={craft} onDone={done} /> },
      {
        title: 'Visser',
        hint: 'Maintiens chaque vis jusqu’à ce qu’elle soit serrée. Si tu lâches trop tôt, elle se desserre.',
        render: (done) => <HoldStep make={() => screwScene(k)} count={3} onDone={done} />,
      },
      {
        title: 'Tester la culasse',
        hint: 'Arme la culasse quand le curseur passe dans la zone verte.',
        render: (done) => <TimingStep make={() => boltScene(k)} hits={k === 'pistol' ? 3 : 4} label="Armer" onDone={done} />,
      },
    ]
  }
  if (k === 'ammo') {
    return [
      { title: 'Remplir', hint: 'Insère les 15 cartouches avant la fin du chrono. Il part à la première.', render: (done) => <TapStep make={() => magazineScene(15)} taps={15} seconds={10} label="Insérer" onDone={done} /> },
      { title: 'Sertir', hint: 'Sertis quand le curseur passe dans la zone.', render: (done) => <TimingStep make={() => pressScene('ammo')} hits={2} label="Sertir" onDone={done} /> },
    ]
  }
  if (k === 'weed') {
    return [
      { title: 'Planter', hint: 'Maintiens sur chaque pot pour y enfoncer une graine.', render: (done) => <HoldStep make={() => potsScene('seed')} count={3} ms={700} onDone={done} /> },
      {
        title: 'Arroser',
        hint: 'Maintiens pour arroser, relâche dans la zone verte. Trop d’eau noie la plante.',
        render: (done) => <GaugeStep make={() => potsScene('water')} rounds={3} label="Arroser" zone={[0.6, 0.8]} onDone={done} />,
      },
      { title: 'Ensacher', hint: 'Ferme les pochons au bon moment.', render: (done) => <TimingStep make={bagScene} hits={3} label="Sceller" onDone={done} /> },
    ]
  }
  if (k === 'coke_pure') {
    return [
      { title: 'Broyer', hint: 'Broie les feuilles de coca avant la fin du chrono. Il part au premier coup.', render: (done) => <TapStep make={() => grindScene(COCA, { style: 'coca' })} taps={16} seconds={11} label="Broyer" onDone={done} /> },
      { title: 'Extraire', hint: 'Garde la température dans la zone verte : maintiens pour chauffer, relâche pour refroidir.', render: (done) => <HeatStep onDone={done} /> },
      { title: 'Presser', hint: 'Presse la pâte au bon moment.', render: (done) => <TimingStep make={() => pressScene('paste')} hits={3} label="Presser" onDone={done} /> },
    ]
  }
  if (k === 'crack') {
    return [
      { title: 'Chauffer', hint: 'Garde la température dans la zone verte : maintiens pour chauffer, relâche pour refroidir.', render: (done) => <HeatStep make={() => flaskScene(['#f4f1e6', '#e3cf96'])} onDone={done} /> },
      { title: 'Casser', hint: 'Casse la plaque en cailloux avant la fin du chrono. Il part au premier coup.', render: (done) => <TapStep make={() => grindScene(['#f7eed2', '#e3cf96'], { style: 'rocks' })} taps={14} seconds={11} label="Casser" onDone={done} /> },
      { title: 'Ensacher', hint: 'Ferme les sachets au bon moment.', render: (done) => <TimingStep make={() => bagScene({ rocks: true })} hits={3} label="Sceller" onDone={done} /> },
    ]
  }
  if (k === 'ecstasy') {
    return [
      { title: 'Doser', hint: 'Verse la poudre, relâche quand la balance est dans la zone.', render: (done) => <GaugeStep make={scaleScene} rounds={2} rate={0.26} label="Verser" zone={[0.53, 0.69]} onDone={done} /> },
      { title: 'Mélanger', hint: 'Maintiens et tourne dans le bol avec la souris ou le doigt.', render: (done) => <StirStep make={() => stirScene(['#ffc2de', '#ff6fae'], { style: 'bowl' })} onDone={done} /> },
      { title: 'Presser', hint: 'Presse les comprimés au bon moment.', render: (done) => <TimingStep make={() => pressScene('pills')} hits={3} label="Presser" onDone={done} /> },
    ]
  }
  if (k === 'purple_drank') {
    return [
      { title: 'Verser', hint: 'Maintiens pour verser le sirop, relâche dans la zone.', render: (done) => <GaugeStep make={() => syrupScene} rounds={2} rate={0.26} label="Verser" zone={POUR_ZONE} onDone={done} /> },
      { title: 'Mélanger', hint: 'Maintiens et tourne avec la souris ou le doigt.', render: (done) => <StirStep make={() => stirScene(DRANK, { name: 'Sirop', note: 'Purple Drank' })} onDone={done} /> },
    ]
  }
  return [
    {
      title: 'Doser',
      hint: 'Verse le produit de coupe, relâche quand la balance est dans la zone.',
      render: (done) => <GaugeStep make={scaleScene} rounds={2} rate={0.26} label="Verser" zone={[0.53, 0.69]} onDone={done} />,
    },
    { title: 'Mélanger', hint: 'Maintiens et tourne dans le bol avec la souris ou le doigt.', render: (done) => <StirStep onDone={done} /> },
    { title: 'Presser', hint: 'Presse le mélange au bon moment.', render: (done) => <TimingStep make={() => pressScene('powder')} hits={3} label="Presser" onDone={done} /> },
  ]
}

/* ---------- L'établi ---------- */
export default function Workbench({ craft, onFinish, onCancel, busy, error, solo }) {
  // solo : ne jouer qu'une étape (onglet Animations du staff)
  const steps = useMemo(() => stepsFor(craft).filter((_, i) => solo == null || i === solo), [craft, solo])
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

  const isDrug = ['weed', 'coke_pure', 'coke_cut', 'crack', 'ecstasy', 'purple_drank'].includes(craft.kind)

  return (
    <div className={`wb ${isDrug ? 'is-lab' : 'is-shop'} is-${craft.kind}`}>
      <div className="wb-ambient" aria-hidden="true" />
      <header className="wb-head">
        <div>
          <small>{craft.kind === 'weed' ? 'Serre' : isDrug ? 'Laboratoire' : craft.kind === 'brew' ? 'Brasserie' : 'Établi'}</small>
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
          {step.render(next)}
          <p className="wb-hint wb-top">{step.hint}</p>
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
