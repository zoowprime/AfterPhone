import { useEffect, useState } from 'react'
import { Icon } from '../icons'
import { formatCount, formatKg, itemIconUrl } from '../panelApi'
import { toCells } from './inventoryCells'
import './BagPanel.css'

/* =========================================
   SAC DE SPORT (colonne de droite de l'inventaire)
   - Sans sac porté : emplacement éteint
   - Sac porté : fermé, il s'ouvre (fermeture éclair + cases qui apparaissent)
   - 6 cases et 20 kg à lui, en plus des 8 kg de l'inventaire (règles vérifiées par le bot)
   ========================================= */

function BagIcon({ item }) {
  const [broken, setBroken] = useState(false)
  if (!item.icon || broken) return <span className="pn-item-fallback">{item.name.slice(0, 2).toUpperCase()}</span>
  return <img src={itemIconUrl(item.icon)} alt="" onError={() => setBroken(true)} />
}

// Vitesse de la faim et de la soif avec le sac : « x1,4 »
const rateText = (rate) => `x${String(Math.round(rate * 100) / 100).replace('.', ',')}`

const NO_DRAG = () => ({})

const OPENING_MS = 1200 // fermeture éclair, puis les cases qui sortent une à une
const HOVER_MS = 450 // objet tenu au-dessus du sac fermé : il s'ouvre tout seul

// dragProps / dropProps : glisser-déposer (voir useItemDrag.jsx)
// hovered : on tient au-dessus du sac fermé un objet qui peut y aller
function BagPanel({ bag, rate, onPick, onEmpty, acting, hovered = false, defaultOpen = false, dragProps = NO_DRAG, dropProps = NO_DRAG }) {
  const [open, setOpen] = useState(defaultOpen)
  const [opening, setOpening] = useState(false)
  const openBag = () => {
    setOpen(true)
    setOpening(true)
  }
  useEffect(() => {
    if (!opening) return undefined
    const timer = setTimeout(() => setOpening(false), OPENING_MS)
    return () => clearTimeout(timer)
  }, [opening])
  useEffect(() => {
    if (!hovered || open) return undefined
    const timer = setTimeout(openBag, HOVER_MS)
    return () => clearTimeout(timer)
  }, [hovered, open])

  if (!bag) {
    return (
      <section className="pn-bag is-none" aria-label="Sac" data-drop-area="body">
        <header className="pn-bag-head">
          <h2>
            <Icon name="bag" size={18} />
            Sac
          </h2>
        </header>
        <div className="pn-bag-empty">
          <Icon name="bag" size={40} />
          <p>Aucun sac porté.</p>
          <small>Équipe un sac de sport : 6 cases et 20 kg de plus, mais tu as faim et soif plus vite.</small>
        </div>
      </section>
    )
  }

  const ratio = Math.min(1, bag.weight / bag.maxWeight)
  const cells = toCells(bag.items, bag.maxSlots)

  return (
    <section className={`pn-bag ${open ? 'is-open' : ''}`} aria-label={bag.name} data-drop-area="bag">
      <header className="pn-bag-head">
        <h2>
          <Icon name="bag" size={18} />
          {bag.name}
        </h2>
        <span className="pn-bag-count">
          {bag.items.length}/{bag.maxSlots}
        </span>
      </header>

      <div className="pn-bag-weight">
        <span className="pn-bag-bar">
          <span style={{ width: `${ratio * 100}%` }} />
        </span>
        <small>
          {formatKg(bag.weight)} / {formatKg(bag.maxWeight)}
        </small>
      </div>
      {rate > 1 && (
        <p className="pn-bag-rate">
          <Icon name="food" size={14} />
          Faim et soif {rateText(rate)} tant que tu le portes
        </p>
      )}

      {!open ? (
        <button type="button" className="pn-bag-closed" onClick={openBag} {...dropProps('bag')}>
          <span className="pn-bag-zip" aria-hidden="true" />
          <Icon name="bag" size={46} />
          <strong>Ouvrir le sac</strong>
          <small>{bag.items.length ? `${bag.items.length} objet${bag.items.length > 1 ? 's' : ''} dedans` : 'Vide'}</small>
        </button>
      ) : (
        <div className={`pn-bag-inside ${opening ? 'is-opening' : ''}`} data-flip-quiet={opening ? '' : undefined}>
          {opening && <span className="pn-bag-zip is-opening" aria-hidden="true" />}
          <ul className="pn-bag-grid">
            {cells.map((item, i) => (
              <li key={item ? item.id : `empty-${i}`} style={{ '--i': i }} data-flip={item ? `bag:${item.id}` : undefined} {...dropProps(`bag:${i}`)}>
                {item ? (
                  <button
                    type="button"
                    className="pn-bag-cell"
                    {...dragProps({ from: 'bag', item })}
                    onClick={() => onPick(item)}
                    aria-label={`Voir ${item.name}`}
                  >
                    <span className="pn-bag-cell-icon">
                      <BagIcon item={item} />
                    </span>
                    <span className="pn-bag-cell-name">{item.name}</span>
                    {item.stackable && <span className="pn-bag-cell-qty">x{formatCount(item.quantity)}</span>}
                  </button>
                ) : (
                  <span className="pn-bag-cell is-empty" />
                )}
              </li>
            ))}
          </ul>
          <div className="pn-bag-actions">
            {bag.hasCompany && bag.items.length > 0 && (
              <button type="button" className="pn-action" onClick={onEmpty} disabled={acting}>
                <Icon name="briefcase" size={18} />
                Tout déposer au stockage
              </button>
            )}
            <button type="button" className="pn-ghost-button" onClick={() => setOpen(false)}>
              Fermer le sac
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

export default BagPanel
