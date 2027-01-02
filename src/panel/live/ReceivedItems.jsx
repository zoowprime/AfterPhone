import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../icons'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { closeReceived, formatCount, itemIconUrl } from '../panelApi'
import './ReceivedItems.css'

/* =========================================
   « UN TEL T'A DONNÉ … » : objet reçu d'un autre joueur, en grand et en direct
   - Seule la croix le ferme : ni un clic à côté, ni Échap, ni un changement de page.
     Le serveur le garde jusque-là (AfterBot src/inventory/receipts.js).
   - Le reste du panel marche toujours autour : on n'interrompt pas ce que le joueur faisait.
   - Plusieurs dons : l'un après l'autre, du plus ancien au plus récent.
   ========================================= */

// La carte vient d'apparaître sous la souris : un clic déjà parti ne la ferme pas
const ARM_MS = 700

function Received({ item, more, onClose }) {
  const [broken, setBroken] = useState(false)
  const shownAt = useRef(0)
  useEffect(() => {
    shownAt.current = performance.now()
  }, [])
  const close = () => {
    if (performance.now() - shownAt.current >= ARM_MS) onClose()
  }
  const amount = item.cash ? formatMoney(item.quantity * 100) : item.quantity > 1 ? `${formatCount(item.quantity)} × ${item.name}` : item.name

  return (
    <article className="pn-got" role="alert">
      <button type="button" className="pn-got-close" onClick={close} aria-label="Fermer le message">
        <Icon name="close" size={24} />
      </button>
      <span className="pn-got-icon">
        {item.icon && !broken ? <img src={itemIconUrl(item.icon)} alt="" onError={() => setBroken(true)} /> : <Icon name="give" size={60} />}
      </span>
      <div className="pn-got-text">
        <p className="pn-got-from">
          <b>{item.from}</b> t’a donné
        </p>
        <strong className="pn-got-what">{amount}</strong>
        <p className="pn-got-note">
          {item.cash ? 'En liquide, dans ton inventaire' : 'Dans ton inventaire'} · {new Date(item.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
          {more > 0 && <span className="pn-got-more">+ {more} {more > 1 ? 'autres' : 'autre'}</span>}
        </p>
      </div>
    </article>
  )
}

export default function ReceivedItems({ list, onToast }) {
  const [closed, setClosed] = useState([]) // fermés ici, en attendant le serveur
  const waiting = list.filter((r) => !closed.includes(r.id))
  const current = waiting[0]
  if (!current) return null

  const close = (id) => {
    setClosed((c) => [...c, id])
    closeReceived(id).catch((e) => {
      // Pas enregistré : il reviendrait au rechargement, on le remet tout de suite
      setClosed((c) => c.filter((x) => x !== id))
      onToast(e.message)
    })
  }

  return createPortal(
    <div className="pn-got-layer">
      <Received key={current.id} item={current} more={waiting.length - 1} onClose={() => close(current.id)} />
    </div>,
    document.querySelector('.pn-root') || document.body,
  )
}
