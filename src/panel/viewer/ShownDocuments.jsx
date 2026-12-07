import { useEffect, useRef, useState } from 'react'
import { Icon } from '../icons'
import { dismissShown, loadShown } from '../panelApi'
import FloatingViewer from './FloatingViewer'

/* =========================================
   PAPIERS QU'ON ME MONTRE
   Un autre joueur montre sa carte d'identité ou son permis depuis son panel :
   le document s'affiche ici en grand (même animation que dans l'inventaire),
   avec « Montré par … ». Le panel vérifie toutes les 4 secondes (seulement
   quand la page est visible). Fermer = le document disparaît.
   ========================================= */

const EVERY_MS = 4000

function ShownDocuments() {
  const [queue, setQueue] = useState([])
  const seen = useRef(new Set()) // déjà fermés (évite qu'ils reviennent avant la confirmation du serveur)

  useEffect(() => {
    let stopped = false
    const check = () => {
      if (document.visibilityState !== 'visible') return
      loadShown()
        .then((data) => {
          if (stopped) return
          const fresh = data.shown.filter((s) => !seen.current.has(s.id))
          setQueue((current) => {
            const ids = new Set(current.map((s) => s.id))
            const added = fresh.filter((s) => !ids.has(s.id))
            return added.length ? [...current, ...added] : current
          })
        })
        .catch(() => {})
    }
    check()
    const timer = setInterval(check, EVERY_MS)
    document.addEventListener('visibilitychange', check)
    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])

  const current = queue[0]
  if (!current) return null

  const close = () => {
    seen.current.add(current.id)
    setQueue((q) => q.slice(1))
    dismissShown(current.id).catch(() => {})
  }

  return (
    <FloatingViewer
      key={current.id}
      wide
      visual={<img src={current.image} alt={current.title} />}
      title={current.title}
      subtitle="Document montré"
      onClose={close}
    >
      <p className="pn-viewer-desc">
        <Icon name="eye" size={16} /> Montré par <strong>{current.ownerName}</strong>
        {queue.length > 1 && <> · encore {queue.length - 1} document{queue.length > 2 ? 's' : ''}</>}
      </p>
    </FloatingViewer>
  )
}

export default ShownDocuments
