import { Suspense, useCallback, useState } from 'react'
import { createPortal } from 'react-dom'
import { Workbench } from '../../minigames/lazy'
import { itemIconUrl } from '../panelApi'

/* =========================================
   FABRICATION : pièces communes à l'atelier d'une entreprise (WorkshopPanel)
   et à la fabrication illégale (CraftPanel)
     Item         une matière ou un produit ; have : ce qu'on a (rouge s'il en manque)
     CraftBench   le mini-jeu par-dessus la page ; finish(score) parle au serveur
   ========================================= */

export function Item({ item, have }) {
  const missing = have !== undefined && have < item.quantity
  return (
    <li className={missing ? 'is-missing' : ''}>
      <img src={itemIconUrl(item.itemId)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
      <span>
        {item.name}
        <small>{have === undefined ? `× ${item.quantity}` : `${have} / ${item.quantity}`}</small>
      </span>
    </li>
  )
}

export function CraftBench({ craft, finish, onDone, onCancel }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const send = useCallback(
    async (score) => {
      setBusy(true)
      setError('')
      try {
        const out = await finish(score)
        await new Promise((r) => setTimeout(r, 1300)) // le temps de lire le score
        onDone(out)
      } catch (e) {
        setError(e.message)
        setBusy(false)
      }
    },
    [finish, onDone],
  )
  return createPortal(
    <div className="pn-craft-overlay" role="dialog" aria-modal="true" aria-label={`Fabrication : ${craft.name}`}>
      <div className="pn-craft-bench">
        <Suspense fallback={<p className="pn-loading">Installation de l’établi…</p>}>
          <Workbench craft={craft} busy={busy} error={error} onFinish={send} onCancel={onCancel} />
        </Suspense>
      </div>
    </div>,
    document.querySelector('.pn-root') || document.body,
  )
}
