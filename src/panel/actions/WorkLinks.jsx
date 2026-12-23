import { Icon } from '../icons'
import { openAction } from '../panelNav'
import { WORK } from './workList'

// Dans Métiers : renvoie vers Actions, un bouton par action permise
export default function WorkLinks({ actions }) {
  if (!actions.length) return null
  return (
    <div className="pn-notice pn-work-links">
      <p>Les gestes du métier se font dans l’onglet Actions.</p>
      <span className="pn-staff-buttons">
        {actions.map((id) => (
          <button key={id} type="button" className="pn-mini" onClick={() => openAction(id)}>
            <Icon name={WORK[id].icon} size={16} /> {WORK[id].title}
          </button>
        ))}
      </span>
    </div>
  )
}
