import { Icon } from '../icons'

/* Qui regarde l'opération : nom et réponse de chaque joueur invité */
const STATUS = {
  pending: 'pas encore répondu',
  watching: 'regarde',
  declined: 'a refusé',
  left: 'est parti',
  missed: 'n’a pas répondu',
}

export default function Spectators({ guests }) {
  if (!guests?.length) return null
  return (
    <p className="pn-or-guests" aria-live="polite">
      <Icon name="eye" size={16} />
      {guests.map((g) => (
        <span key={g.id} className={`is-${g.status}`}>
          <b>{g.name}</b> {STATUS[g.status]}
        </span>
      ))}
    </p>
  )
}
