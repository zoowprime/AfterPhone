import { useEffect, useRef, useState } from 'react'
import { searchPlayers } from '../panelApi'

/* =========================================
   PIÈCES DES TABLETTES (métiers et illégal)
   Listes groupées, feuille qui monte, champ de recherche, quantité, plaque,
   choix d'un joueur, étapes d'une commande, confirmation. Servent à toutes les tablettes.
   ========================================= */

export const usd = (dollars) => `${Number(dollars || 0).toLocaleString('fr-FR')} $`
export const count = (n) => Number(n || 0).toLocaleString('fr-FR')
export const kg = (grams) => `${Math.round(grams / 1000).toLocaleString('fr-FR')} kg`
export const day = (ms) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
export const plain = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function left(ms) {
  if (ms <= 0) return 'Arrivée'
  const s = Math.ceil(ms / 1000)
  if (s < 60) return `${s} s`
  const m = Math.ceil(ms / 60000)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`
}

const GLYPHS = {
  search: <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm5 12 4.5 4.5" />,
  close: <path d="m7 7 10 10M17 7 7 17" />,
  back: <path d="m14.5 5-7 7 7 7" />,
  chevron: <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  dice: <path d="M4 8h3c5 0 5 8 10 8h3m0 0-2.5-2.5M20 16l-2.5 2.5M4 16h3c1.6 0 2.7-.8 3.5-2M13.5 10c.8-1.2 1.9-2 3.5-2h3m0 0-2.5-2.5M20 8l-2.5 2.5" />,
}
export const Glyph = ({ name }) => (
  <svg className="dt-glyph" viewBox="0 0 24 24" aria-hidden="true">
    {GLYPHS[name]}
  </svg>
)

// Icône d'une rubrique (dessins : layout.jsx et tradeApps.jsx)
export const TabIcon = ({ children }) => <svg className="dt-icon" viewBox="0 0 24 24" aria-hidden="true">{children}</svg>

export function SearchField({ value, onChange, placeholder }) {
  return (
    <label className="dt-search">
      <Glyph name="search" />
      <input type="search" value={value} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

export function Segments({ options, value, onChange }) {
  return (
    <div className="dt-segments" role="tablist">
      {options.map((o) => (
        <button key={o.id} type="button" role="tab" aria-selected={o.id === value} className={o.id === value ? 'is-on' : ''} onClick={() => onChange(o.id)}>
          {o.label}
          {o.count > 0 && <b>{o.count}</b>}
        </button>
      ))}
    </div>
  )
}

export function Group({ title, note, children }) {
  return (
    <section className="dt-group">
      {title && <h2>{title}</h2>}
      <div className="dt-list">{children}</div>
      {note && <p className="dt-note">{note}</p>}
    </section>
  )
}

export function Stepper({ value, max, onChange }) {
  return (
    <span className="dt-stepper">
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="Moins">−</button>
      <b>{value}</b>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Plus">+</button>
    </span>
  )
}

// Quantité qu'on peut aussi taper (stocks de plusieurs centaines) ; min 0 = « rien »
export function Amount({ value, min = 1, max, onChange, label }) {
  const set = (n) => onChange(Math.max(min, Math.min(max, n)))
  return (
    <span className="dt-stepper">
      <button type="button" onClick={() => set(value - 1)} disabled={value <= min} aria-label={`Moins de ${label}`}>−</button>
      <input inputMode="numeric" value={value} aria-label={`Quantité : ${label}`} onFocus={(e) => e.target.select()} onChange={(e) => set(Number(e.target.value.replace(/\D/g, '').slice(0, 5)))} />
      <button type="button" onClick={() => set(value + 1)} disabled={value >= max} aria-label={`Plus de ${label}`}>+</button>
    </span>
  )
}

export function Switch({ on, onChange, label, disabled }) {
  return (
    <button type="button" className={`dt-switch ${on ? 'is-on' : ''}`} role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}>
      <i />
    </button>
  )
}

// Feuille qui monte du bas. Échap ou un clic à côté : fermer (sans fermer la tablette)
export function Sheet({ label, onClose, children, wide = false }) {
  const ref = useRef(null)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])
  return (
    <div className="dt-sheet-layer" role="presentation" onClick={onClose}>
      <div ref={ref} tabIndex={-1} className={`dt-sheet ${wide ? 'is-wide' : ''}`} role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="dt-round dt-sheet-x" onClick={onClose} aria-label="Fermer">
          <Glyph name="close" />
        </button>
        {children}
      </div>
    </div>
  )
}

// Où en est une commande : les étapes, et celle du moment
export const Track = ({ steps, at }) => (
  <ol className="dt-stages">
    {steps.map((name, i) => (
      <li key={name} className={i < at ? 'is-past' : i === at ? 'is-now' : ''} aria-current={i === at ? 'step' : undefined}>{name}</li>
    ))}
  </ol>
)

// Avant un geste qu'on regretterait : exclure, passer la main, quitter
export function ConfirmSheet({ title, text, label = 'Oui, confirmer', onYes, onClose }) {
  return (
    <Sheet label={title} onClose={onClose}>
      <div className="dt-sheet-body">
        <div className="dt-title"><h2>{title}</h2></div>
        <p className="dt-text">{text}</p>
        <div className="dt-buttons">
          <button type="button" className="dt-button is-red" onClick={() => { onClose(); onYes() }}>{label}</button>
          <button type="button" className="dt-button is-soft" onClick={onClose}>Non</button>
        </div>
      </div>
    </Sheet>
  )
}

export const Plate = ({ children }) => (
  <span className="dt-plate">
    <small>LEONIDA</small>
    <b>{children}</b>
  </span>
)

// Saisie d'une plaque, avec le bouton « au hasard »
const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ'
const pick = (from, n) => Array.from({ length: n }, () => from[Math.floor(Math.random() * from.length)]).join('')
const randomPlate = () => `${pick(LETTERS, 3)} ${pick('0123456789', 3)}`

export function PlateField({ value, onChange, title = 'Immatriculation', note = '1 à 8 lettres, chiffres ou espaces. Chaque plaque est unique.', dice = true }) {
  return (
    <Group title={title} note={note}>
      <div className="dt-plate-edit">
        <label className="dt-plate">
          <small>LEONIDA</small>
          <input value={value} placeholder="ABC 123" maxLength={8} aria-label="Plaque" autoComplete="off" spellCheck="false"
            onChange={(e) => onChange(e.target.value.toUpperCase().replace(/[^A-Z0-9 ]/g, ''))} />
        </label>
        {dice && (
          <button type="button" className="dt-round" onClick={() => onChange(randomPlate())} aria-label="Plaque au hasard" title="Plaque au hasard">
            <Glyph name="dice" />
          </button>
        )}
      </div>
    </Group>
  )
}

export const Empty = ({ title, children }) => (
  <div className="dt-empty">
    <strong>{title}</strong>
    {children && <p>{children}</p>}
  </div>
)

// Choix de l'acheteur : recherche par nom RP ou pseudo Discord
// find(nom) : une autre recherche que celle de tous les joueurs ; min : lettres à écrire avant de chercher
export function BuyerField({ picked, onPick, placeholder = 'Nom de l’acheteur', find = searchPlayers, min = 0 }) {
  const [query, setQuery] = useState('')
  const [players, setPlayers] = useState([])
  const [error, setError] = useState('')
  const [searching, setSearching] = useState(false)
  const tooShort = query.trim().length < min
  useEffect(() => {
    if (picked || tooShort) return undefined
    let cancelled = false
    const timer = setTimeout(() => {
      setSearching(true)
      find(query.trim())
        .then((d) => {
          if (cancelled) return
          setPlayers(d.players)
          setError('')
        })
        .catch((e) => !cancelled && setError(e.message))
        .finally(() => !cancelled && setSearching(false))
    }, query ? 300 : 0)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query, picked, find, tooShort])

  const face = (p) => <span className="dt-face">{p.avatar ? <img src={p.avatar} alt="" /> : String(p.rpName || '?').slice(0, 1)}</span>
  if (picked) {
    return (
      <div className="dt-row">
        {face(picked)}
        <span className="dt-row-text">
          <strong>{picked.rpName}</strong>
          <small>{picked.displayName}</small>
        </span>
        <button type="button" className="dt-link" onClick={() => onPick(null)}>
          Changer
        </button>
      </div>
    )
  }
  return (
    <div className="dt-buyers">
      <SearchField value={query} onChange={setQuery} placeholder={placeholder} />
      {error && <p className="dt-error">{error}</p>}
      <div className="dt-buyers-list">
        {!tooShort && players.map((p) => (
          <button key={p.id} type="button" className="dt-row is-button" onClick={() => onPick(p)}>
            {face(p)}
            <span className="dt-row-text">
              <strong>{p.rpName || p.displayName}</strong>
              <small>{p.displayName}</small>
            </span>
            <Glyph name="chevron" />
          </button>
        ))}
        {tooShort && <p className="dt-note">Écris au moins {min} lettres.</p>}
        {!tooShort && !players.length && !error && <p className="dt-note">{searching ? 'Recherche…' : 'Aucun joueur trouvé.'}</p>}
      </div>
    </div>
  )
}
