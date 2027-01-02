import { useId } from 'react'

/* Sceau de l'État de Leonida : soleil, palmier, voilier. tone : 'ink' (gravure) ou 'gold' (cachet doré en relief) */

const points = (n, outer, inner) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (Math.PI * i) / n
  const r = i % 2 ? inner : outer
  return `${(100 + r * Math.sin(a)).toFixed(1)},${(100 - r * Math.cos(a)).toFixed(1)}`
}).join(' ')
const RAYS = Array.from({ length: 17 }, (_, i) => {
  const a = (Math.PI * (i + 1)) / 18
  const from = i % 2 ? 21 : 19
  const to = i % 2 ? 31 : 40
  return `M${(112 - from * Math.cos(a)).toFixed(1)} ${(112 - from * Math.sin(a)).toFixed(1)}L${(112 - to * Math.cos(a)).toFixed(1)} ${(112 - to * Math.sin(a)).toFixed(1)}`
}).join('')

export default function Seal({ tone = 'ink', className = '' }) {
  const id = useId()
  const gold = tone === 'gold'
  return (
    <svg className={`od-seal is-${tone} ${className}`} viewBox="0 0 200 200" role="img" aria-label="Sceau de l’État de Leonida">
      <defs>
        <path id={`${id}t`} d="M100 100m-75.5 0a75.5 75.5 0 0 1 151 0" />
        <path id={`${id}b`} d="M100 100m-84 0a84 84 0 0 0 168 0" />
        <clipPath id={`${id}c`}><circle cx="100" cy="100" r="64" /></clipPath>
        {gold && (
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f6dd95" /><stop offset="0.35" stopColor="#c8963a" /><stop offset="0.55" stopColor="#f2d588" /><stop offset="1" stopColor="#a06f1f" />
          </linearGradient>
        )}
      </defs>
      {gold && <polygon points={points(40, 99, 92)} fill={`url(#${id}g)`} />}
      <g fill="none" stroke="currentColor">
        <circle cx="100" cy="100" r={gold ? 90 : 97} strokeWidth="1.6" />
        {!gold && <circle cx="100" cy="100" r="93.5" strokeWidth="3" strokeDasharray="2.4 2" />}
        <circle cx="100" cy="100" r="68" strokeWidth="1" />
        <circle cx="100" cy="100" r="65" strokeWidth="2" />
      </g>
      <g fill="currentColor" className="od-seal-text">
        <text><textPath href={`#${id}t`} startOffset="50%" textAnchor="middle">GREAT SEAL OF THE</textPath></text>
        <text><textPath href={`#${id}b`} startOffset="50%" textAnchor="middle">STATE OF LEONIDA</textPath></text>
        <path d="M21 97l1.3 3 3.2.3-2.4 2.1.7 3.2-2.8-1.7-2.8 1.7.7-3.2-2.4-2.1 3.2-.3zM179 97l1.3 3 3.2.3-2.4 2.1.7 3.2-2.8-1.7-2.8 1.7.7-3.2-2.4-2.1 3.2-.3z" />
      </g>
      <g clipPath={`url(#${id}c)`} stroke="currentColor" fill="none" strokeLinecap="round">
        <path d={RAYS} strokeWidth="1.5" />
        <path d="M95 112a17 17 0 0 1 34 0" strokeWidth="2" />
        <path d="M30 112h140" strokeWidth="1.6" />
        {/* mer */}
        <path d="M92 119h18m8 0h30m-66 6h36m10 0h14m-58 6h16m8 0h34m-50 6h30" strokeWidth="1.2" />
        {/* voilier */}
        <path d="M133 124h27l-5 7h-17z" fill="currentColor" strokeWidth="1" />
        <path d="M145 122V90c9 8 13 18 14 29z M142 120V96c-6 7-8 15-9 23z" fill="currentColor" strokeWidth="1" />
        {/* rivage */}
        <path d="M32 138c18-9 40-9 58-2 14 5 30 8 78 6v30H32z" fill="currentColor" strokeWidth="1" />
        {/* palmier */}
        <path d="M71 139c-1-22 0-39 5-56 1 0 3 0 4 1-4 17-4 34-2 55z" fill="currentColor" strokeWidth="1" />
        <path d="M78 84c-8-13-21-17-35-10 12-1 22 2 35 10zM78 84c-15-4-28 2-34 16 11-9 20-13 34-16zM78 84c-12 5-18 16-15 31 3-13 7-22 15-31zM78 84c3-14 14-22 30-18-13 3-21 8-30 18zM78 84c13-7 27-3 34 9-12-6-21-8-34-9zM78 84c11 3 18 13 17 28-4-12-9-20-17-28zM78 84c-5-12-2-22 7-31-2 11-3 20-7 31z" fill="currentColor" strokeWidth="0.8" strokeLinejoin="round" />
      </g>
    </svg>
  )
}
