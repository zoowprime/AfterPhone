import { Icon } from '../icons'
import '../pages/StreetSale.css'

/* Rappel commun aux braquages, cambriolages et vols de véhicule : le joueur est vraiment sur place, en jeu */

export function Warning({ children = 'Tu dois être en jeu, dans le lieu que tu choisis.', risk = 'Braquer sans être sur place entraîne une sanction immédiate du staff.' }) {
  return (
    <div className="pn-street-warning" role="note">
      <Icon name="warning" size={26} />
      <p>
        <strong>{children}</strong> {risk}
      </p>
    </div>
  )
}
export function Sure({ checked, onChange, children }) {
  return (
    <label className="pn-street-sure">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  )
}
