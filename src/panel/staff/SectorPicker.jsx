import { Icon } from '../icons'
import { CLASSIC, sectorIcon } from './sectors'

/* =========================================
   SECTEUR D'ACTIVITÉ D'UNE ENTREPRISE RP
   La liste vient du bot (AfterBot src/company/sectors.js).
   Utilisé à la création (fiche joueur) et dans « Changer de secteur ».
   ========================================= */

export function SectorPicker({ sectors, value, onChange }) {
  const choices = [CLASSIC, ...sectors]
  const chosen = sectors.find((s) => s.id === value)
  return (
    <>
      <span className="pn-input-label">Secteur d’activité</span>
      <div className="pn-sector-pick is-list" role="radiogroup" aria-label="Secteur d’activité">
        {choices.map((s) => (
          <button
            key={s.id || 'classic'}
            type="button"
            role="radio"
            aria-checked={value === s.id}
            className={`pn-sector ${value === s.id ? 'is-active' : ''}`}
            onClick={() => onChange(s.id)}
          >
            <Icon name={s.icon || sectorIcon(s.id)} size={22} />
            <span>
              <strong>{s.name}</strong>
              <small>{s.description}</small>
            </span>
          </button>
        ))}
      </div>
      {chosen?.unique && <p className="pn-muted">Secteur unique : une seule entreprise « {chosen.name} » peut exister en ville.</p>}
    </>
  )
}

export default SectorPicker
