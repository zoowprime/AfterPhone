import { useRef } from 'react'
import { appInfo } from './homeApps'

/* Icônes de l'écran d'accueil (AfterPhone et AfterPad) */

const HOLD_MS = 550

// Toucher ouvre l'app (onOpen(id, event)), un appui long passe en mode suppression (onEdit).
// Renvoie (id) => propriétés à poser sur le bouton de l'icône.
export function useIconPress({ editMode, onEdit, onOpen }) {
  const timer = useRef(null)
  const long = useRef(false)
  const stop = () => clearTimeout(timer.current)
  return (id) => ({
    onPointerDown: () => {
      long.current = false
      stop()
      timer.current = setTimeout(() => {
        long.current = true
        onEdit()
      }, HOLD_MS)
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onContextMenu: (event) => event.preventDefault(),
    onClick: (event) => {
      if (long.current || editMode) {
        long.current = false
        return
      }
      if (!appInfo(id).disabled) onOpen(id, event)
    },
  })
}

// onRemove : app de l'After Store, supprimable
export function HomeIcon({ id, press, editMode, reveal, onRemove }) {
  const app = appInfo(id)
  if (!app) return null
  return (
    <div className={`app-slot ${editMode ? 'is-jiggling' : ''} ${onRemove ? 'app-icon-new' : ''} ${reveal ? 'app-icon-reveal' : ''}`}>
      <button type="button" className={`app-icon app-launcher ${app.disabled ? 'is-disabled' : ''}`} aria-label={`Ouvrir ${app.name}`} {...press}>
        <img className="app-icon-image" src={app.icon} alt="" draggable="false" />
        <span>{app.shortName || app.name}</span>
      </button>
      {editMode && onRemove && (
        <button type="button" className="app-remove-badge" onClick={onRemove} aria-label={`Supprimer ${app.name}`}>
          <span />
        </button>
      )}
    </div>
  )
}
