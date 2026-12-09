import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../icons'
import { H, W, text, toCanvas, useCanvasLoop } from './canvasKit'
import { clickResult, nearest, scoreIncision, scoreIntervention, scoreSuture } from './surgeryRules'

/* =========================================
   MINI-JEU DE CHIRURGIE (bloc opératoire)
     1. Incision     : maintiens le clic et suis le tracé au scalpel, sans te précipiter.
     2. Intervention : clique les cibles à temps (fragments, saignements, vis),
                       sans toucher l'artère ni le nerf.
     3. Suture       : appuie sur la flèche demandée pour chaque point.
   Les gestes bruts sont envoyés au serveur, qui recalcule le score.
   ========================================= */

const PHASES = [
  { id: 'incision', title: 'Incision', how: 'Maintiens le clic et suis le tracé violet au scalpel, d’un bout à l’autre. Reste sur la ligne et prends ton temps.' },
  { id: 'intervention', title: 'Intervention', how: '' },
  { id: 'suture', title: 'Suture', how: 'Appuie sur la flèche du clavier affichée pour chaque point, avant que le fil ne lâche. Une erreur coûte cher.' },
]
const ARROWS = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }

function skin(ctx) {
  ctx.fillStyle = '#0e2a2a'
  ctx.fillRect(0, 0, W, H)
  // Champ opératoire (drap vert) et fenêtre de peau
  ctx.fillStyle = '#145049'
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'
  for (let x = -H; x < W; x += 18) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + H, H)
    ctx.stroke()
  }
  const g = ctx.createRadialGradient(360, 200, 40, 360, 200, 280)
  g.addColorStop(0, '#f2c9a8')
  g.addColorStop(1, '#d9a07c')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.roundRect(130, 70, 460, 260, 40)
  ctx.fill()
  // Antiseptique (teinte orangée)
  ctx.fillStyle = 'rgba(196, 110, 40, 0.18)'
  ctx.beginPath()
  ctx.roundRect(150, 90, 420, 220, 34)
  ctx.fill()
}

function scalpel(ctx, x, y, pressed) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.75)
  ctx.fillStyle = '#d9e3e8'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(10, -26)
  ctx.lineTo(4, -30)
  ctx.lineTo(-3, -4)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = pressed ? '#3fe0c5' : '#7d8a91'
  ctx.fillRect(2, -80, 8, 52)
  ctx.restore()
}

/* ---------- Phase 1 : incision ---------- */

function IncisionPhase({ p, onDone }) {
  const t0 = useRef(0)
  const samples = useRef([])
  const pointer = useRef(null)
  const down = useRef(false)
  const done = useRef(false)

  useEffect(() => {
    t0.current = performance.now()
  }, [])

  const finish = () => {
    if (done.current) return
    done.current = true
    onDone({ incision: samples.current }, scoreIncision(p, samples.current))
  }

  const canvasRef = useCanvasLoop((ctx, now) => {
    skin(ctx)
    const t = now - t0.current
    // Tracé au marqueur
    ctx.strokeStyle = 'rgba(120, 60, 200, 0.85)'
    ctx.lineWidth = 3
    ctx.setLineDash([9, 7])
    ctx.beginPath()
    p.line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.stroke()
    ctx.setLineDash([])
    // Début / fin
    const [sx, sy] = p.line[0]
    const [ex, ey] = p.line[p.line.length - 1]
    ctx.fillStyle = 'rgba(63, 224, 197, 0.9)'
    ctx.beginPath()
    ctx.arc(sx, sy, 7 + Math.sin(now / 200) * 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(63, 224, 197, 0.9)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(ex, ey, 9, 0, Math.PI * 2)
    ctx.stroke()
    // Entaille déjà faite
    ctx.strokeStyle = '#8c1022'
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    let prev = null
    for (const s of samples.current) {
      if (prev && s[0] - prev[0] < 120) {
        ctx.beginPath()
        ctx.moveTo(prev[1], prev[2])
        ctx.lineTo(s[1], s[2])
        ctx.stroke()
      }
      prev = s
    }
    ctx.lineCap = 'butt'
    // Gouttes le long de l'entaille
    ctx.fillStyle = 'rgba(160, 20, 40, 0.7)'
    samples.current.forEach((s, i) => {
      if (i % 9 === 0) {
        ctx.beginPath()
        ctx.ellipse(s[1] + 2, s[2] + 5, 2.4, 3.6, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    })
    // Retour en direct
    let off = null
    if (pointer.current) {
      const n = nearest(p.line, pointer.current.x, pointer.current.y)
      off = n.d > p.tolerance
      if (down.current) {
        const last = samples.current[samples.current.length - 1]
        if (!last || t - last[0] >= 30) samples.current.push([Math.round(t), Math.round(pointer.current.x), Math.round(pointer.current.y)])
        if (Math.hypot(pointer.current.x - ex, pointer.current.y - ey) < 12 && samples.current.length > 10) finish()
      }
      scalpel(ctx, pointer.current.x, pointer.current.y, down.current)
    }
    const score = scoreIncision(p, samples.current)
    text(ctx, down.current ? (off ? 'Tu t’écartes du tracé !' : 'Bien, continue') : samples.current.length ? 'Reprends où tu étais' : 'Pose le scalpel sur le point vert', 360, 36, {
      size: 17,
      color: down.current && off ? '#ff8a96' : '#e8fffb',
      weight: 700,
    })
    text(ctx, `Précision ${score}`, 360, 364, { size: 14, color: '#bfe9e1', weight: 600 })
    if (t > 20000) finish()
  })

  const move = (e) => {
    pointer.current = toCanvas(canvasRef.current, e)
  }
  return (
    <canvas
      ref={canvasRef}
      className="pn-lab-canvas is-mix"
      onPointerMove={move}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        move(e)
        down.current = true
      }}
      onPointerUp={() => {
        down.current = false
      }}
    />
  )
}

/* ---------- Phase 2 : intervention ---------- */

function InterventionPhase({ p, kind, onDone }) {
  const t0 = useRef(0)
  const clicks = useRef([])
  const hit = useRef(new Set())
  const fx = useRef([])
  const pointer = useRef(null)
  const done = useRef(false)

  useEffect(() => {
    t0.current = performance.now()
  }, [])

  const canvasRef = useCanvasLoop((ctx, now) => {
    const t = now - t0.current
    // Champ ouvert : cavité, écarteurs
    ctx.fillStyle = '#145049'
    ctx.fillRect(0, 0, W, H)
    const cav = ctx.createRadialGradient(360, 205, 20, 360, 205, 230)
    cav.addColorStop(0, '#9b2a33')
    cav.addColorStop(0.7, '#6d1720')
    cav.addColorStop(1, '#3a0b10')
    ctx.fillStyle = '#e3ae8a'
    ctx.beginPath()
    ctx.ellipse(360, 205, 220, 140, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = cav
    ctx.beginPath()
    ctx.ellipse(360, 205, 200, 122, 0, 0, Math.PI * 2)
    ctx.fill()
    // Reflets humides
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    for (let i = 0; i < 6; i++) {
      ctx.beginPath()
      ctx.ellipse(260 + i * 40, 150 + (i % 2) * 70, 18, 6, 0.4, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = '#b8c4ca'
    for (const [x, y, w, h] of [[150, 190, 34, 30], [536, 190, 34, 30], [345, 70, 30, 24], [345, 316, 30, 24]]) {
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, 6)
      ctx.fill()
    }
    // Zones interdites : artère (pulse) et nerf
    for (const h of p.hazards) {
      if (h.kind === 'artery') {
        const pulse = 1 + Math.sin(now / 140) * 0.08
        ctx.fillStyle = 'rgba(220, 30, 50, 0.85)'
        ctx.beginPath()
        ctx.ellipse(h.x, h.y, h.r * 1.3 * pulse, h.r * 0.55 * pulse, 0.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = 'rgba(255, 140, 150, 0.6)'
        ctx.lineWidth = 2
        ctx.stroke()
      } else {
        ctx.strokeStyle = '#f4e07a'
        ctx.lineWidth = 6
        ctx.beginPath()
        ctx.moveTo(h.x - h.r, h.y - 8)
        ctx.bezierCurveTo(h.x - 6, h.y + 14, h.x + 6, h.y - 14, h.x + h.r, h.y + 8)
        ctx.stroke()
      }
      text(ctx, h.kind === 'artery' ? 'artère' : 'nerf', h.x, h.y + h.r + 10, { size: 11, color: 'rgba(255,255,255,0.55)', weight: 500 })
    }
    // Cibles visibles
    p.targets.forEach((g, i) => {
      if (hit.current.has(i) || t < g.at || t > g.at + g.life) return
      const left = 1 - (t - g.at) / g.life
      if (kind === 'fragment') {
        ctx.fillStyle = '#9aa6ad'
        ctx.beginPath()
        ctx.moveTo(g.x - 10, g.y - 4)
        ctx.lineTo(g.x + 2, g.y - 11)
        ctx.lineTo(g.x + 11, g.y + 2)
        ctx.lineTo(g.x - 2, g.y + 10)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = 'rgba(255,255,255,0.6)'
        ctx.fillRect(g.x - 2, g.y - 6, 4, 3)
      } else if (kind === 'screw') {
        ctx.fillStyle = '#f2eee2'
        ctx.beginPath()
        ctx.roundRect(g.x - 22, g.y - 9, 44, 18, 9)
        ctx.fill()
        ctx.fillStyle = '#3b3b3b'
        ctx.beginPath()
        ctx.arc(g.x, g.y, 5, 0, Math.PI * 2)
        ctx.fill()
      } else {
        const s = 1 + Math.sin(now / 90 + i) * 0.2
        ctx.fillStyle = '#d0102c'
        ctx.beginPath()
        ctx.arc(g.x, g.y, 9 * s, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = 'rgba(208, 16, 44, 0.35)'
        ctx.beginPath()
        ctx.arc(g.x, g.y, 16 * s, 0, Math.PI * 2)
        ctx.fill()
      }
      // Anneau de temps restant
      ctx.strokeStyle = left < 0.3 ? '#ff8a96' : '#3fe0c5'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(g.x, g.y, g.r + 4, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2)
      ctx.stroke()
    })
    // Effets (pince, faute)
    fx.current = fx.current.filter((f) => now - f.born < 650)
    for (const f of fx.current) {
      const k = (now - f.born) / 650
      if (f.kind === 'ok') {
        ctx.strokeStyle = `rgba(63, 224, 197, ${1 - k})`
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(f.x, f.y, 14 + k * 26, 0, Math.PI * 2)
        ctx.stroke()
      }
      text(ctx, f.label, f.x, f.y - 26 - k * 20, { size: 15, color: f.kind === 'ok' ? '#3fe0c5' : f.kind === 'bad' ? '#ff5d6c' : '#ffd27a', weight: 800, alpha: 1 - k })
    }
    if (fx.current.some((f) => f.kind === 'bad' && now - f.born < 220)) {
      ctx.fillStyle = 'rgba(255, 30, 60, 0.18)'
      ctx.fillRect(0, 0, W, H)
    }
    // Pince
    if (pointer.current) {
      const { x, y } = pointer.current
      ctx.strokeStyle = '#dfe7ea'
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x - 4, y - 2)
      ctx.lineTo(x + 24, y - 44)
      ctx.moveTo(x + 4, y + 2)
      ctx.lineTo(x + 34, y - 36)
      ctx.stroke()
      ctx.lineCap = 'butt'
    }
    const got = hit.current.size
    text(ctx, `${got} / ${p.targets.length}`, 650, 30, { size: 22, color: '#e8fffb', weight: 800 })
    const left = Math.max(0, 1 - t / p.duration)
    ctx.fillStyle = 'rgba(255,255,255,0.12)'
    ctx.fillRect(40, 372, 640, 6)
    ctx.fillStyle = '#3fe0c5'
    ctx.fillRect(40, 372, 640 * left, 6)
    if (t >= p.duration && !done.current) {
      done.current = true
      onDone({ intervention: clicks.current }, scoreIntervention(p, clicks.current))
    }
  })

  const click = (e) => {
    if (done.current) return
    const pos = toCanvas(canvasRef.current, e)
    const t = Math.round(performance.now() - t0.current)
    clicks.current.push([t, Math.round(pos.x), Math.round(pos.y)])
    const r = clickResult(p, hit.current, t, pos.x, pos.y)
    const born = performance.now()
    if (r.target != null) {
      hit.current.add(r.target)
      fx.current.push({ kind: 'ok', label: kind === 'screw' ? 'Vissé' : kind === 'fragment' ? 'Retiré' : 'Clampé', x: pos.x, y: pos.y, born })
    } else if (r.hazard) fx.current.push({ kind: 'bad', label: 'Lésion !', x: pos.x, y: pos.y, born })
    else fx.current.push({ kind: 'miss', label: 'Dans le vide', x: pos.x, y: pos.y, born })
  }

  return (
    <canvas
      ref={canvasRef}
      className="pn-lab-canvas is-mix"
      onPointerMove={(e) => {
        pointer.current = toCanvas(canvasRef.current, e)
      }}
      onPointerDown={click}
    />
  )
}

/* ---------- Phase 3 : suture ---------- */

function SuturePhase({ p, onDone }) {
  const t0 = useRef(0)
  const presses = useRef([])
  const state = useRef({ idx: 0, mistakes: 0, shakeAt: -1e9, stitchedAt: [] })
  const done = useRef(false)

  useEffect(() => {
    t0.current = performance.now()
    const onKey = (e) => {
      if (!ARROWS[e.key] || e.repeat || done.current) return
      e.preventDefault()
      const now = performance.now()
      const t = Math.round(now - t0.current)
      presses.current.push([t, e.key])
      const s = state.current
      if (s.idx >= p.sequence.length || t > (s.idx + 1) * p.slot) return
      if (e.key === p.sequence[s.idx]) {
        s.stitchedAt[s.idx] = now
        s.idx++
      } else {
        s.mistakes++
        s.shakeAt = now
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [p])

  const canvasRef = useCanvasLoop((ctx, now) => {
    skin(ctx)
    const t = now - t0.current
    const s = state.current
    const n = p.sequence.length
    const timedOut = t > (s.idx + 1) * p.slot
    const over = s.idx >= n || timedOut
    if (over && !done.current) {
      done.current = true
      setTimeout(() => onDone({ suture: presses.current }, scoreSuture(p, presses.current)), 500)
    }
    // Plaie (s'ouvre moins à chaque point)
    const x0 = 200
    const x1 = 520
    const y = 200
    ctx.fillStyle = '#8c1022'
    ctx.beginPath()
    ctx.moveTo(x0, y)
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n
      const open = i < s.idx ? 1 : 7
      ctx.lineTo(x, y - open)
    }
    for (let i = n; i >= 0; i--) {
      const x = x0 + ((x1 - x0) * i) / n
      const open = i < s.idx ? 1 : 7
      ctx.lineTo(x, y + open)
    }
    ctx.closePath()
    ctx.fill()
    // Points de suture
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * (i + 0.5)) / n
      if (i < s.idx) {
        const k = Math.min(1, (now - (s.stitchedAt[i] || 0)) / 200)
        ctx.strokeStyle = '#1d2b4a'
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(x - 7, y - 14 * k)
        ctx.lineTo(x + 7, y + 14 * k)
        ctx.stroke()
      } else {
        ctx.fillStyle = i === s.idx && !over ? '#3fe0c5' : 'rgba(255,255,255,0.35)'
        ctx.beginPath()
        ctx.arc(x, y - 18, 3, 0, Math.PI * 2)
        ctx.arc(x, y + 18, 3, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    // Touche demandée
    if (!over) {
      const shake = Math.max(0, 1 - (now - s.shakeAt) / 300)
      const cx = 360 + Math.sin(now / 25) * 10 * shake
      ctx.fillStyle = shake > 0 ? 'rgba(255, 93, 108, 0.9)' : 'rgba(7, 22, 28, 0.9)'
      ctx.strokeStyle = '#3fe0c5'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.roundRect(cx - 42, 260, 84, 84, 18)
      ctx.fill()
      ctx.stroke()
      text(ctx, ARROWS[p.sequence[s.idx]], cx, 304, { size: 50, color: '#e8fffb', weight: 800 })
      // Temps pour ce point
      const slotLeft = Math.max(0, ((s.idx + 1) * p.slot - t) / p.slot)
      ctx.fillStyle = 'rgba(255,255,255,0.15)'
      ctx.fillRect(310, 352, 100, 6)
      ctx.fillStyle = slotLeft < 0.3 ? '#ff8a96' : '#3fe0c5'
      ctx.fillRect(310, 352, 100 * Math.min(1, slotLeft), 6)
    } else {
      text(ctx, s.idx >= n ? 'Suture terminée' : 'Le fil a lâché', 360, 300, { size: 22, color: s.idx >= n ? '#3fe0c5' : '#ff8a96', weight: 800 })
    }
    text(ctx, `Point ${Math.min(s.idx + 1, n)} / ${n}`, 360, 40, { size: 17, color: '#e8fffb', weight: 700 })
    // Prochaines touches
    p.sequence.slice(s.idx + 1, s.idx + 4).forEach((k, i) => {
      text(ctx, ARROWS[k], 470 + i * 36, 302, { size: 24, color: 'rgba(255,255,255,0.35)', weight: 700 })
    })
  })

  return <canvas ref={canvasRef} className="pn-lab-canvas" />
}

/* ---------- Déroulement ---------- */

export default function SurgeryGame({ patient, operation, params, onFinish, onAbandon, onClose }) {
  const [step, setStep] = useState(0)
  const [stage, setStage] = useState('intro')
  const [inputs, setInputs] = useState({})
  const [local, setLocal] = useState([])
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const phase = PHASES[step]
  const how = phase.id === 'intervention' ? `${params.goal} : clique chaque cible avant que son anneau ne se vide. Évite l’artère et le nerf.` : phase.how

  const phaseDone = (data, score) => {
    const all = { ...inputs, ...data }
    setInputs(all)
    setLocal((l) => [...l, score])
    if (step === PHASES.length - 1) {
      setStage('sending')
      onFinish(all)
        .then((r) => {
          setResult(r)
          setStage('result')
        })
        .catch((e) => {
          setError(e.message)
          setStage('result')
        })
    } else setStage('between')
  }

  const Phase = { incision: IncisionPhase, intervention: InterventionPhase, suture: SuturePhase }[phase.id]
  const tone = result ? (result.died ? 'is-failed' : result.status === 'success' ? 'is-excellent' : result.status === 'complication' ? 'is-poor' : 'is-failed') : ''

  return createPortal(
    <div className="pn-lab-overlay" role="dialog" aria-modal="true" aria-label={`Bloc opératoire : ${operation.name}`}>
      <div className="pn-lab-window is-surgery">
        <header className="pn-lab-head">
          <div>
            <small>Bloc opératoire · {patient}</small>
            <h2>{operation.name}</h2>
          </div>
          <ol className="pn-lab-steps">
            {PHASES.map((ph, i) => (
              <li key={ph.id} className={i < step || stage === 'result' ? 'is-done' : i === step ? 'is-current' : ''}>
                <span>{i + 1}</span> {ph.title}
              </li>
            ))}
          </ol>
        </header>

        <div className="pn-lab-stage">
          {stage === 'play' && <Phase key={phase.id} p={params[phase.id]} kind={params.target} onDone={phaseDone} />}
          {stage === 'intro' && (
            <div className="pn-lab-card">
              <small>Phase {step + 1} sur 3</small>
              <h3>{phase.title}</h3>
              <p>{how}</p>
              <button type="button" className="pn-button" onClick={() => setStage('play')} autoFocus>
                Commencer
              </button>
            </div>
          )}
          {stage === 'between' && (
            <div className="pn-lab-card">
              <small>{phase.title} terminée</small>
              <h3 className="pn-lab-score">{local[step]} / 100</h3>
              <p>{local[step] >= 85 ? 'Geste sûr.' : local[step] >= 60 ? 'Correct.' : 'Le patient en pâtit.'}</p>
              <button
                type="button"
                className="pn-button"
                autoFocus
                onClick={() => {
                  setStep((s) => s + 1)
                  setStage('intro')
                }}
              >
                Phase suivante : {PHASES[step + 1].title}
              </button>
            </div>
          )}
          {stage === 'sending' && (
            <div className="pn-lab-card">
              <p className="pn-loading">Bilan opératoire…</p>
            </div>
          )}
          {stage === 'result' && (
            <div className="pn-lab-card">
              {error ? (
                <>
                  <h3>Problème</h3>
                  <p className="pn-dialog-error">{error}</p>
                </>
              ) : (
                <>
                  <small>Bilan vérifié</small>
                  <span className={`pn-lab-quality ${tone}`}>{result.statusLabel}</span>
                  <div className="pn-lab-bars">
                    {PHASES.map((ph) => (
                      <div key={ph.id}>
                        <span>{ph.title}</span>
                        <i style={{ '--v': `${result.detail[ph.id]}%` }} />
                        <b>{result.detail[ph.id]}</b>
                      </div>
                    ))}
                  </div>
                  <p>
                    Score : <strong>{result.score} / 100</strong>.{' '}
                    {result.died
                      ? 'Le patient n’a pas survécu.'
                      : result.status === 'useless'
                        ? 'Cette opération ne correspondait pas à son mal : rien n’est réglé et son état s’aggrave. Revois le diagnostic.'
                        : result.status === 'failed'
                          ? 'L’opération a échoué : son état s’aggrave.'
                          : result.status === 'complication'
                            ? 'L’opération est faite, mais des complications aggravent son état.'
                            : 'L’opération est réussie.'}
                  </p>
                </>
              )}
              <button type="button" className="pn-button" onClick={onClose} autoFocus>
                Fermer
              </button>
            </div>
          )}
        </div>

        {stage !== 'result' && stage !== 'sending' && (
          <footer className="pn-lab-foot">
            <span>
              <Icon name="warning" size={14} /> Quitter le bloc interrompt l’opération.
            </span>
            <button type="button" className="pn-ghost-button" onClick={onAbandon}>
              Interrompre
            </button>
          </footer>
        )}
      </div>
    </div>,
    document.body,
  )
}
