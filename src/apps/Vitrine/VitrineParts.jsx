import { useState } from 'react'
import { Icon } from '../../panel/icons'
import ItemImage from '../../panel/items/ItemImage'
import PropertyImage from '../../panel/realestate/PropertyImage'
import VehicleImage from '../../panel/vehicles/VehicleImage'

/* =========================================
   VITRINE — PETITES PIÈCES D'INTERFACE
   ========================================= */

const PATHS = {
  shops: <path d="M4 10v9.5h16V10M3 9l1.8-4.5h14.4L21 9a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM9.5 19.5V14h5v5.5" />,
  orders: <path d="M5.5 8h13l1 12.5h-15L5.5 8zM8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5" />,
  work: <path d="M3.5 8h17v11.5h-17V8zM8.5 8V5h7v3M3.5 13h17M12 12v2.5" />,
  back: <path d="M15 4.5 7.5 12l7.5 7.5" />,
  chevron: <path d="m9.5 6 6 6-6 6" />,
  search: <path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20" />,
  close: <path d="m7 7 10 10M17 7 7 17" />,
  plus: <path d="M12 5.5v13M5.5 12h13" />,
}
export const Glyph = ({ name }) => (
  <svg className="vt-glyph" viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>
)

export const SectorIcon = ({ company, size = 44 }) => <Icon name={company.icon || 'briefcase'} size={size} app />

export const Picture = ({ item, vehicle, eager }) =>
  item.area ? <PropertyImage p={item} eager={eager} /> : vehicle ? <VehicleImage id={item.id} category={item.category} eager={eager} /> : <ItemImage id={item.id} category={item.category} eager={eager} />

export function Search({ value, onChange, placeholder }) {
  return (
    <label className="vt-search">
      <Glyph name="search" />
      <input type="search" value={value} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

// Quantité, qu'on peut aussi taper
export function Stepper({ value, min = 0, max, label, onChange }) {
  const set = (n) => onChange(Math.max(min, Math.min(max, n)))
  return (
    <span className="vt-stepper">
      <button type="button" disabled={value <= min} onClick={() => set(value - 1)} aria-label={`Moins de ${label}`}>−</button>
      <input inputMode="numeric" value={value} aria-label={`Quantité : ${label}`} onFocus={(e) => e.target.select()}
        onChange={(e) => set(Number(e.target.value.replace(/\D/g, '').slice(0, 4)))} />
      <button type="button" disabled={value >= max} onClick={() => set(value + 1)} aria-label={`Plus de ${label}`}>+</button>
    </span>
  )
}

export const Empty = ({ title, children }) => (
  <div className="vt-empty">
    <strong>{title}</strong>
    {children && <p>{children}</p>}
  </div>
)

// Page qui glisse depuis la droite, et y repart avant d’appeler onBack
export function Page({ label, back = 'Retour', onBack, children, foot }) {
  const [leaving, setLeaving] = useState(false)
  return (
    <section aria-label={label} className={`vt-page ${leaving ? 'is-leaving' : ''}`} onAnimationEnd={(e) => e.target === e.currentTarget && leaving && onBack()}>
      <header className="vt-nav">
        <button type="button" onClick={() => setLeaving(true)}><Glyph name="back" />{back}</button>
      </header>
      <div className="vt-page-scroll">{children}</div>
      {foot}
    </section>
  )
}

// Feuille qui monte du bas ; toucher le fond la referme
export function Sheet({ label, onClose, children }) {
  return (
    <div className="vt-sheet-layer" onClick={onClose}>
      <div className="vt-sheet" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="vt-round vt-sheet-x" onClick={onClose} aria-label="Fermer"><Glyph name="close" /></button>
        <div className="vt-sheet-scroll">{children}</div>
      </div>
    </div>
  )
}
