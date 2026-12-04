import { useEffect, useState } from 'react'

/* =========================================
   FACE ID (simulé)
   Petite animation façon iOS avant d'ouvrir une app protégée
   (Buckme, Buckme Pro, Dark Chat) ou d'installer depuis l'After Store.
   ⚠️ SIMULÉ : la reconnaissance réussit toujours.
   ========================================= */

const SCAN_TIME = 900
const SUCCESS_TIME = 650

function FaceId({ label = 'Face ID', onDone }) {
  const [phase, setPhase] = useState('scan') // 'scan' | 'ok' | 'out'

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('ok'), SCAN_TIME)
    const t2 = setTimeout(() => setPhase('out'), SCAN_TIME + SUCCESS_TIME)
    const t3 = setTimeout(() => onDone?.(), SCAN_TIME + SUCCESS_TIME + 180)
    return () => [t1, t2, t3].forEach(clearTimeout)
  }, [onDone])

  return (
    <div className={`faceid-layer is-${phase}`} role="status" aria-live="polite">
      <div className="faceid-card">
        <svg className="faceid-glyph" viewBox="0 0 64 64" aria-hidden="true">
          <g className="faceid-corners">
            <path d="M6 20V12a6 6 0 0 1 6-6h8" />
            <path d="M44 6h8a6 6 0 0 1 6 6v8" />
            <path d="M58 44v8a6 6 0 0 1-6 6h-8" />
            <path d="M20 58h-8a6 6 0 0 1-6-6v-8" />
          </g>
          <g className="faceid-face">
            <path d="M23 24v5" />
            <path d="M41 24v5" />
            <path d="M32 24v12h-3" />
            <path d="M24 43a12 12 0 0 0 16 0" />
          </g>
          <path className="faceid-check" d="M20 33l8 8 17-18" />
        </svg>
        <span className="faceid-label">{phase === 'scan' ? label : 'Reconnu'}</span>
      </div>
    </div>
  )
}

export default FaceId
