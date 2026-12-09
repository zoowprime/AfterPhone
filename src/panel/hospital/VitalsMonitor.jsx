import { useEffect, useRef } from 'react'

/* =========================================
   MONITEUR DE CONSTANTES (scope de réanimation)
   Tracé ECG qui défile en temps réel au rythme du pouls mesuré,
   courbe de saturation (pléthysmographie) en dessous, et les valeurs
   à droite comme sur un vrai moniteur. Patient décédé : ligne plate.
   ========================================= */

// Forme d'un battement (complexe P-QRS-T), t de 0 à 1
function ecgShape(t) {
  const g = (c, w, h) => h * Math.exp(-((t - c) ** 2) / (2 * w * w))
  return g(0.12, 0.025, 0.12) - g(0.25, 0.008, 0.1) + g(0.28, 0.01, 1) - g(0.31, 0.01, 0.28) + g(0.55, 0.05, 0.25)
}
// Onde de pouls dans le doigt (saturation)
function plethShape(t) {
  const rise = Math.exp(-((t - 0.22) ** 2) / (2 * 0.06 * 0.06))
  const notch = 0.35 * Math.exp(-((t - 0.48) ** 2) / (2 * 0.05 * 0.05))
  return rise + notch
}

export default function VitalsMonitor({ vitals, dead }) {
  const canvasRef = useRef(null)
  const hr = dead ? 0 : vitals?.hr || 0

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    let frame = 0
    let last = performance.now()
    let x = 0
    let phase = 0
    let prevEcg = null
    let prevPleth = null
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    const resize = () => {
      const r = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.round(r.width * dpr))
      canvas.height = Math.max(1, Math.round(r.height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#03120f'
      ctx.fillRect(0, 0, r.width, r.height)
      x = 0
      prevEcg = prevPleth = null
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const draw = (now) => {
      const r = canvas.getBoundingClientRect()
      const W = r.width
      const H = r.height
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const speed = 110 // px par seconde
      const beat = hr > 0 ? 60 / hr : Infinity
      const steps = Math.max(1, Math.round(dt * speed))
      for (let i = 0; i < steps; i++) {
        phase += dt / steps / beat
        if (phase >= 1) phase -= 1
        const ecgY = H * 0.36 - (hr > 0 ? ecgShape(phase) * H * 0.26 : 0)
        const plY = H * 0.86 - (hr > 0 ? plethShape((phase + 0.85) % 1) * H * 0.16 : 0)
        // Effacement juste devant le balayage
        ctx.fillStyle = '#03120f'
        ctx.fillRect(x + 1, 0, 14, H)
        ctx.lineWidth = 2
        ctx.lineCap = 'round'
        ctx.shadowBlur = 6
        ctx.strokeStyle = hr > 0 ? '#38ff9c' : dead ? '#ff4d5e' : '#2b5c4f'
        ctx.shadowColor = ctx.strokeStyle
        if (prevEcg !== null) {
          ctx.beginPath()
          ctx.moveTo(x - 1, prevEcg)
          ctx.lineTo(x, ecgY)
          ctx.stroke()
        }
        ctx.strokeStyle = hr > 0 ? '#3fd8ff' : '#1f4a55'
        ctx.shadowColor = ctx.strokeStyle
        if (prevPleth !== null) {
          ctx.beginPath()
          ctx.moveTo(x - 1, prevPleth)
          ctx.lineTo(x, plY)
          ctx.stroke()
        }
        ctx.shadowBlur = 0
        prevEcg = ecgY
        prevPleth = plY
        x += 1
        if (x > W) {
          x = 0
          prevEcg = prevPleth = null
        }
      }
      if (!reduce) frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
    }
  }, [hr, dead])

  const v = vitals || {}
  const alarm = {
    hr: v.hr && (v.hr > 120 || v.hr < 50),
    spo2: v.spo2 && v.spo2 < 92,
    bp: v.sys && v.sys < 90,
    temp: v.temp && (v.temp >= 39 || v.temp < 35.5),
  }
  const val = (n, d = '--') => (vitals && !dead ? n : d)

  return (
    <div className={`pn-monitor ${dead ? 'is-dead' : ''}`}>
      <canvas ref={canvasRef} className="pn-monitor-trace" aria-label="Tracé du moniteur cardiaque" />
      <div className="pn-monitor-values">
        <div className={`pn-mv is-hr ${alarm.hr ? 'is-alarm' : ''}`}>
          <small>FC /min</small>
          <strong>{val(v.hr)}</strong>
        </div>
        <div className={`pn-mv is-spo2 ${alarm.spo2 ? 'is-alarm' : ''}`}>
          <small>SpO₂ %</small>
          <strong>{val(v.spo2)}</strong>
        </div>
        <div className={`pn-mv is-bp ${alarm.bp ? 'is-alarm' : ''}`}>
          <small>PNI mmHg</small>
          <strong>{vitals && !dead ? `${v.sys}/${v.dia}` : '--/--'}</strong>
        </div>
        <div className={`pn-mv is-temp ${alarm.temp ? 'is-alarm' : ''}`}>
          <small>Temp °C</small>
          <strong>{val(v.temp?.toFixed?.(1) ?? v.temp)}</strong>
        </div>
      </div>
      {!vitals && !dead && <p className="pn-monitor-empty">Aucune mesure : relève les constantes.</p>}
    </div>
  )
}
