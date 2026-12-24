import { useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Icon } from '../icons'
import { formatCount, formatKg, itemIconUrl } from '../panelApi'
import { DragGhost, useItemDrag } from '../pages/useItemDrag'
import { ConfirmDialog, QuantityField } from './Dialog'
import '../pages/InventoryPage.css'
import '../vehicles/VehiclesPanel.css'

/* =========================================
   RANGEMENT À DEUX CÔTÉS : un coffre ou un logement, face à mon inventaire
   ou au stockage de mon entreprise.
   Glisser un objet d'un côté à l'autre déplace toute la pile ; le toucher : choisir combien.
     box      { id, title, icon, slots, maxSlots, weight, maxWeight } ; id = nom de ce côté pour le serveur
     onMove   (from, to, item, quantité) => promesse, true si le serveur accepte
   ========================================= */

export default function StorageBoard({ box, me, company, busy, onMove }) {
  const [side, setSide] = useState('me') // me : mon inventaire ; company : stockage de mon entreprise
  const [asked, setAsked] = useState(null) // { item, from, to } : choisir la quantité
  const other = side === 'company' && company ? company : me
  const locked = side === 'company' && company && !company.canTake

  const pick = (from, item) => {
    const to = from === box.id ? side : box.id
    if (item.stackable && item.quantity > 1) setAsked({ item, from, to })
    else onMove(from, to, item, 1)
  }
  // Un côté n'accepte que ce qui vient de l'autre
  const accepts = ({ from }, zone) => (zone === box.id ? from !== box.id : zone === side && from === box.id)
  const onDrop = (payload, zone) =>
    accepts(payload, zone) ? { land: zone, vanish: true, done: onMove(payload.from, zone, payload.item, payload.item.quantity) } : null
  const { drag, dragProps, dropProps, ghostRef } = useItemDrag({ accepts, zoneOfArea: () => null, onDrop, disabled: busy })

  return (
    <>
      <div className="pn-trunk" aria-busy={busy}>
        <section className="pn-staff-card" {...dropProps(box.id)} aria-label={box.title}>
          <header>
            <h3><Icon name={box.icon} size={20} /> {box.title}</h3>
            <span className="pn-badge is-dim">{box.slots.length}/{box.maxSlots} cases</span>
          </header>
          <div className="pn-company-gauge" aria-hidden="true">
            <span style={{ width: `${Math.min(100, (box.weight / box.maxWeight) * 100)}%` }} />
          </div>
          <p className="pn-muted">{formatKg(box.weight)} sur {formatKg(box.maxWeight)}</p>
          <Cells slots={box.slots} count={box.maxSlots} from={box.id} dragProps={dragProps} onPick={pick} />
        </section>

        <section className="pn-staff-card" {...dropProps(side)} aria-label={side === 'company' ? 'Stockage' : 'Inventaire'}>
          <header>
            {company ? (
              <div className="pn-trunk-sides">
                {[['me', 'Inventaire'], ['company', company.name]].map(([key, label]) => (
                  <button key={key} type="button" className={side === key ? 'is-on' : ''} aria-pressed={side === key} onClick={() => setSide(key)}>
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <h3><Icon name="bag" size={20} /> Inventaire</h3>
            )}
            {side === 'me' && <span className="pn-badge is-dim">{formatKg(me.weight)} / {formatKg(me.maxWeight)}</span>}
          </header>
          {locked && <p className="pn-muted">Le patron a bloqué les retraits : tu peux déposer, pas prendre.</p>}
          {!other.slots.length && <p className="pn-muted">{side === 'company' ? 'Le stockage est vide.' : 'Rien à ranger sur toi.'}</p>}
          <Cells slots={other.slots} from={side} dragProps={dragProps} onPick={pick} disabled={locked} />
        </section>
      </div>
      <p className="pn-footnote">Touche un objet pour choisir combien en déplacer, ou glisse toute la pile de l’autre côté. Tes papiers restent sur toi.</p>

      {asked && <MoveDialog {...asked} label={asked.to === box.id ? 'Ranger' : 'Prendre'} onClose={() => setAsked(null)} onMove={(n) => onMove(asked.from, asked.to, asked.item, n)} />}
      <DragGhost drag={drag} ghostRef={ghostRef} accepted={drag?.over && accepts(drag.payload, drag.over)} />
    </>
  )
}

// Mêmes cases que l'inventaire. count : cases vides comprises (coffre)
export function Cells({ slots, count = 0, from, dragProps, onPick, disabled = false }) {
  return (
    <ul className="pn-inv-grid pn-trunk-grid">
      {slots.map((item) => (
        <li key={item.id}>
          <button type="button" className="pn-item" title={item.name} disabled={disabled} {...(disabled || !dragProps ? {} : dragProps({ from, item }))} onClick={() => onPick(from, item)}>
            <span className="pn-item-icon">
              <img src={itemIconUrl(item.icon)} alt="" loading="lazy" />
            </span>
            <span className="pn-item-name">{item.name}</span>
            <span className="pn-item-meta">{item.cash ? formatMoney(item.quantity * 100) : `x${formatCount(item.quantity)} · ${formatKg(item.weight)}`}</span>
          </button>
        </li>
      ))}
      {Array.from({ length: Math.max(0, count - slots.length) }, (_, i) => (
        <li key={`empty-${i}`}><span className="pn-item is-empty" /></li>
      ))}
    </ul>
  )
}

export function MoveDialog({ item, label, onMove, onClose }) {
  const [quantity, setQuantity] = useState(item.quantity)
  return (
    <ConfirmDialog
      title={`${label} : ${item.name}`}
      icon="bag"
      confirmLabel={label}
      onClose={onClose}
      onConfirm={async () => {
        onClose()
        await onMove(Number(quantity) || 1)
      }}
      extra={<QuantityField label={item.cash ? 'Montant ($)' : 'Quantité'} unit={item.cash ? ' $' : ''} value={quantity} max={item.quantity} onChange={setQuantity} />}
    />
  )
}
