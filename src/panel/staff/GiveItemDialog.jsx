import { useEffect, useMemo, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { ConfirmDialog, Dialog, QuantityField } from '../common/Dialog'
import { Icon } from '../icons'
import { formatCount, formatKg, itemIconUrl, staffCatalogue } from '../panelApi'
import './GiveItemDialog.css'

/* =========================================
   STAFF : DONNER UN OBJET
   À gauche les catégories (rangées par famille), à droite les objets avec
   leur icône. Sur téléphone, les catégories défilent au-dessus des objets.
   La recherche cherche dans toutes les catégories (accents facultatifs).
   ========================================= */

const ALL = 'all'
const plain = (text) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/gi, 'oe')
    .toLowerCase()
const amountText = (item, qty) => (item.cash ? formatMoney(qty * 100) : `${formatCount(qty)} × ${item.name}`)

function ItemTile({ item, selected, onPick }) {
  const [broken, setBroken] = useState(false)
  return (
    <li>
      <button type="button" className={`pn-give-item ${selected ? 'is-selected' : ''}`} aria-pressed={selected} title={item.name} onClick={onPick}>
        <span className="pn-give-icon">
          {item.icon && !broken ? (
            <img src={itemIconUrl(item.icon)} alt="" loading="lazy" onError={() => setBroken(true)} />
          ) : (
            item.name.slice(0, 2).toUpperCase()
          )}
        </span>
        <strong>{item.name}</strong>
        <small>{item.cash ? 'Liquide' : formatKg(item.weight)}</small>
      </button>
    </li>
  )
}

function GiveItemDialog({ player, onRun, onClose }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(ALL)
  const [item, setItem] = useState(null)
  const [quantity, setQuantity] = useState(1)
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    staffCatalogue()
      .then((result) => {
        // Bot pas encore redémarré avec les catégories : message clair plutôt qu'un écran cassé
        if (!result.groups) throw new Error('Le serveur se met à jour. Réessaie dans une minute.')
        setData(result)
      })
      .catch((e) => setError(e.message))
  }, [])

  // Objets à afficher, regroupés par catégorie dans l'ordre du menu
  const sections = useMemo(() => {
    if (!data) return []
    const q = plain(query.trim())
    return data.groups
      .flatMap((g) => g.categories)
      .filter((c) => q || category === ALL || c.id === category)
      .map((c) => ({
        ...c,
        items: data.items.filter((i) => i.categoryId === c.id && (!q || plain(i.name).includes(q) || plain(c.name).includes(q))),
      }))
      .filter((c) => c.items.length > 0)
  }, [data, query, category])

  if (confirming && item) {
    const qty = Number(quantity) || 1
    return (
      <ConfirmDialog
        title="Donner un objet"
        icon="plus"
        confirmLabel="Donner"
        motif="required"
        onClose={() => setConfirming(false)}
        onConfirm={(motif) => onRun('inventory/add', { itemId: item.id, quantity: qty, motif })}
      >
        <p>
          Ajouter <strong>{amountText(item, qty)}</strong> dans l’inventaire de <strong>{player.rpName || player.displayName}</strong> ?
        </p>
      </ConfirmDialog>
    )
  }

  const pickCategory = (id) => {
    setCategory(id)
    setQuery('')
  }
  const categoryButton = (id, name, count) => {
    const active = !query.trim() && category === id
    return (
      <button key={id} type="button" className={`pn-give-cat ${active ? 'is-active' : ''}`} aria-pressed={active} onClick={() => pickCategory(id)}>
        <span>{name}</span>
        <small>{count}</small>
      </button>
    )
  }

  return (
    <Dialog
      title="Donner un objet"
      icon="plus"
      wide
      onClose={onClose}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose}>
            Annuler
          </button>
          <button type="button" className="pn-button" disabled={!item} onClick={() => setConfirming(true)}>
            Continuer
          </button>
        </>
      }
    >
      <label className="pn-search">
        <Icon name="search" size={18} />
        <input
          className="pn-input"
          type="search"
          value={query}
          placeholder="Chercher dans tous les objets…"
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {error && <p className="pn-dialog-error">{error}</p>}
      {!data && !error && <p className="pn-muted">Chargement du catalogue…</p>}
      {data && (
        <div className="pn-give">
          <nav className="pn-give-cats" aria-label="Catégories">
            {categoryButton(ALL, 'Tout', data.items.length)}
            {data.groups.map((g) => (
              <div key={g.id} className="pn-give-group">
                <h3>{g.name}</h3>
                {g.categories.map((c) => categoryButton(c.id, c.name, c.count))}
              </div>
            ))}
          </nav>
          {/* key : on repart en haut de la liste à chaque changement de catégorie */}
          <div className="pn-give-list" key={category}>
            {sections.map((c) => (
              <section key={c.id}>
                <h3>{c.name}</h3>
                <ul>
                  {c.items.map((i) => (
                    <ItemTile
                      key={i.id}
                      item={i}
                      selected={item?.id === i.id}
                      onPick={() => {
                        setItem(i)
                        setQuantity(1)
                      }}
                    />
                  ))}
                </ul>
              </section>
            ))}
            {sections.length === 0 && <p className="pn-muted pn-empty-line">Aucun objet trouvé.</p>}
          </div>
        </div>
      )}
      {item && (
        <div className="pn-give-choice">
          <p>
            Objet choisi : <strong>{item.name}</strong>
          </p>
          <QuantityField
            label={item.cash ? 'Montant ($)' : item.stackable ? 'Quantité' : 'Nombre (une case chacun)'}
            value={quantity}
            onChange={setQuantity}
          />
        </div>
      )}
    </Dialog>
  )
}

export default GiveItemDialog
