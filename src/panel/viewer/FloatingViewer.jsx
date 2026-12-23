import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useExitFade } from '../common/motion'
import { Icon } from '../icons'
import './FloatingViewer.css'

/* =========================================
   AFFICHAGE EN GRAND (objet de l'inventaire, papiers)
   Fond du panel légèrement flouté, l'objet flotte et pivote doucement.
   Fermeture : clic à côté, croix ou touche Échap.
   ========================================= */

function FloatingViewer({ visual, wide = false, title, subtitle, children, onClose }) {
  const layer = useRef(null)
  useExitFade(layer)
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    document.body.classList.add('pn-viewer-open')
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.classList.remove('pn-viewer-open')
    }
  }, [onClose])

  // Rendu à la racine du panel : le flou couvre aussi la barre de navigation
  return createPortal(
    <div ref={layer} className="pn-viewer" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="pn-viewer-box" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="pn-viewer-close" onClick={onClose} aria-label="Fermer">
          <Icon name="close" size={20} />
        </button>

        <div className={`pn-viewer-stage ${wide ? 'is-wide' : ''}`}>
          <div className="pn-float">
            <div className="pn-float-spin">{visual}</div>
          </div>
          <span className="pn-float-shadow" aria-hidden="true" />
        </div>

        <div className="pn-viewer-info">
          <h2>{title}</h2>
          {subtitle && <p className="pn-viewer-sub">{subtitle}</p>}
          {children}
        </div>
      </div>
    </div>,
    document.querySelector('.pn-root') || document.body,
  )
}

export default FloatingViewer
