import { createPortal } from 'react-dom'
import { Icon } from '../icons'

// Barre qui monte en bas de l'écran pendant qu'on tient un objet :
// on le lâche dessus pour l'utiliser, le donner, le montrer ou le jeter
function DragDock({ item, dropProps }) {
  const actions = item.document
    ? [{ id: 'show', label: 'Montrer', icon: 'eye' }]
    : [
        item.usable && { id: 'use', label: item.opens ? 'Ouvrir' : 'Utiliser', icon: 'use' },
        { id: 'give', label: 'Donner', icon: 'give' },
        { id: 'drop', label: 'Jeter', icon: 'trash' },
      ].filter(Boolean)
  return createPortal(
    <div className="pn-drag-dock" aria-hidden="true">
      {actions.map((action) => (
        <span key={action.id} className={`pn-drag-action is-${action.id}`} {...dropProps(`act:${action.id}`)}>
          <Icon name={action.icon} size={22} />
          {action.label}
        </span>
      ))}
    </div>,
    document.querySelector('.pn-root') || document.body,
  )
}

export default DragDock
