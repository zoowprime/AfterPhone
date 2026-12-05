/* =========================================
   BUCK ME IMPERIAL — PETITS ÉLÉMENTS PARTAGÉS
   Icônes fines, ligne d'opération, montant masquable, graphique.
   ========================================= */

import { describe, formatUSD } from './imperialService'

// Icônes au trait fin (style banque privée)
const PATHS = {
  home: 'M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z',
  accounts: 'M3 9l9-5 9 5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18',
  transfer: 'M4 8h13l-3-3M20 16H7l3 3',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff: 'M3 3l18 18M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17.4 17.4 0 0 0 2 12s3.5 7 10 7a9.8 9.8 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  lock: 'M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  back: 'M15 5l-7 7 7 7',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  doc: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
  copy: 'M8 8h11v13H8zM5 16V3h11',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  in: 'M17 7L7 17M7 9v8h8',
  out: 'M7 17L17 7M9 7h8v8',
  bank: 'M3 9l9-5 9 5M5 10v8M19 10v8M3 20h18M12 10v8',
  card: 'M3 6h18v12H3zM3 10h18M7 15h4',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4.5-6.5',
  inbox: 'M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5',
  list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.5M3.5 12h.5M3.5 18h.5',
  plus: 'M12 5v14M5 12h14',
  chart: 'M3 20h18M6 16l4-5 3 3 6-8M15 6h4v4',
  vault: 'M4 5h16v14H4zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM7 19v2M17 19v2M12 9V8',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
  shield: 'M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z',
}

export function Icon({ name, size = 20 }) {
  return (
    <svg className="bi-svg" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

export function PageHeader({ title, onBack, right = null }) {
  return (
    <header className="bi-page-header">
      {onBack ? (
        <button type="button" className="bi-icon-button" onClick={onBack} aria-label="Retour">
          <Icon name="back" size={18} />
        </button>
      ) : (
        <span className="bi-header-spacer" />
      )}
      <h2>{title}</h2>
      {right || <span className="bi-header-spacer" />}
    </header>
  )
}

// Montant masqué par des points quand l'utilisateur cache ses soldes
export function Money({ cents, hidden, sign = false, className = '' }) {
  return (
    <span className={`bi-money ${className}`}>
      {hidden ? '••••••' : formatUSD(cents, { sign })}
    </span>
  )
}

const timeFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function TxRow({ tx, hidden, onOpen, cards }) {
  const info = describe(tx, cards)
  const incoming = tx.amount > 0
  return (
    <button type="button" className="bi-tx" onClick={() => onOpen?.(tx)}>
      <span className={`bi-tx-icon ${incoming ? 'is-in' : 'is-out'}`}>
        <Icon name={tx.type.startsWith('staff') || tx.type.startsWith('atm') ? 'bank' : tx.type.startsWith('card') ? 'card' : incoming ? 'in' : 'out'} size={16} />
      </span>
      <span className="bi-tx-text">
        <strong>{info.title}</strong>
        <small>
          {info.kind} · {timeFormat.format(tx.at)}
        </small>
      </span>
      <Money cents={tx.amount} hidden={hidden} sign className={incoming ? 'is-in' : ''} />
    </button>
  )
}

// Courbe du solde (points = { at, balance }) en SVG, sans bibliothèque
export function BalanceChart({ points, hidden }) {
  const width = 300
  const height = 96
  const values = points.map((p) => p.balance)
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const range = max - min || 1
  const x = (i) => (i / Math.max(points.length - 1, 1)) * width
  const y = (v) => height - 8 - ((v - min) / range) * (height - 20)
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.balance).toFixed(1)}`).join(' ')
  const area = `${line} L${width},${height} L0,${height} Z`
  return (
    <svg className={`bi-chart ${hidden ? 'is-hidden' : ''}`} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="bi-chart-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d9bf85" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#d9bf85" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#bi-chart-fill)" />
      <path d={line} fill="none" stroke="#d9bf85" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function Empty({ children }) {
  return <p className="bi-empty">{children}</p>
}
