import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Cells, MoveDialog } from '../common/StorageBoard'
import { Icon } from '../icons'
import { DragGhost, useItemDrag } from '../pages/useItemDrag'
import { formatCount, formatKg, loadPanelInventory, tradeWork } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import { jobStyle } from './jobStyles'
import './StockRoom.css'

/* =========================================
   STOCK D'UNE ENTREPRISE (onglet Stock)
   Les étagères de l'entreprise, rangées par catégorie, face à ce que j'ai sur moi.
   Glisser un objet d'un côté à l'autre déplace toute la pile ; le toucher : choisir combien.
   Sur téléphone, un seul côté à la fois (les deux boutons du haut).
     run  (action, corps) => jobsAction de CompanySpace : met la fiche à jour, ou lève l'erreur
   ========================================= */

const SORTS = { name: 'Nom', quantity: 'Quantité', weight: 'Poids' }
const OTHER = 'Autres'
const plain = (text) => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const bySort = {
  name: (a, b) => a.name.localeCompare(b.name, 'fr'),
  quantity: (a, b) => b.quantity - a.quantity,
  weight: (a, b) => b.weight - a.weight,
}

export default function StockRoom({ c, run, onToast }) {
  const boss = c.role === 'boss'
  const canTake = boss || c.withdrawOpen
  const { stock } = c
  const [mine, setMine] = useState(null) // mon inventaire
  const [error, setError] = useState('')
  const [known, setKnown] = useState({}) // objet -> sa catégorie
  const [side, setSide] = useState('stock') // téléphone : le côté affiché
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('name')
  const [asked, setAsked] = useState(null) // { item, from } : choisir la quantité
  const [busy, setBusy] = useState(false)
  const working = useRef(false)

  const loadMine = useCallback(
    () =>
      loadPanelInventory()
        .then((d) => {
          setMine(d)
          setError('')
        })
        .catch((e) => setError(e.message)),
    [],
  )
  useEffect(() => {
    loadMine()
  }, [loadMine])
  useEffect(() => {
    let gone = false
    tradeWork(c.id)
      .then((d) => !gone && setKnown(Object.fromEntries(d.stock.slots.map((s) => [s.itemId, s.categoryName]))))
      .catch(() => {}) // sans catégories, tout reste sur une seule étagère
    return () => { gone = true }
  }, [c.id])

  const carried = useMemo(() => (mine?.items || []).filter((i) => !i.document), [mine])
  const act = async (action, body) => {
    if (working.current) return false
    working.current = true
    setBusy(true)
    try {
      await run(action, body)
      if (action !== 'withdraw-lock') await loadMine()
      return true
    } catch (e) {
      onToast(e.message)
      return false
    } finally {
      working.current = false
      setBusy(false)
    }
  }
  const move = (from, item, quantity) => {
    if (from === 'stock') return act('withdraw', { stockId: item.id, quantity })
    setKnown((k) => ({ ...k, [item.itemId]: item.category }))
    return act('deposit', { slotId: item.id, quantity })
  }
  const pick = (from, item) => {
    if (busy) return
    if (item.stackable && item.quantity > 1) setAsked({ from, item })
    else move(from, item, 1)
  }
  const accepts = ({ from }, zone) => (zone === 'stock' && from === 'me') || (zone === 'me' && from === 'stock')
  const onDrop = (payload, zone) =>
    accepts(payload, zone) ? { land: zone, vanish: true, done: move(payload.from, payload.item, payload.item.quantity) } : null
  const { drag, dragProps, dropProps, ghostRef } = useItemDrag({ accepts, zoneOfArea: () => null, onDrop, disabled: busy })

  const categoryOf = (s) => known[s.itemId] || OTHER
  const categories = [...new Set(stock.slots.map(categoryOf))].sort((a, b) => (a === OTHER) - (b === OTHER) || a.localeCompare(b, 'fr'))
  const chosen = categories.includes(category) ? category : '' // la catégorie vient de se vider
  const words = plain(query.trim())
  const shown = stock.slots
    .filter((s) => (!chosen || categoryOf(s) === chosen) && (!words || plain(`${s.name} ${categoryOf(s)}`).includes(words)))
    .sort(bySort[sort])
  const shelves = categories.map((name) => ({ name, slots: shown.filter((s) => categoryOf(s) === name) })).filter((s) => s.slots.length)

  const fill = Math.min(100, (stock.weight / stock.maxWeight) * 100)
  const moves = c.logs.filter((l) => l.action === 'deposit' || l.action === 'withdraw').slice(0, 4)

  return (
    <div className="pn-stock" data-side={side}>
      <section className={`pn-staff-card pn-stock-head ${fill >= 90 ? 'is-full' : ''}`}>
        <div className="pn-stock-title">
          <h3>{jobStyle(c.sector).stock}</h3>
          {boss ? (
            <button type="button" role="switch" aria-checked={c.withdrawOpen} className={`pn-jobswitch ${c.withdrawOpen ? 'is-on' : ''}`} disabled={busy} onClick={() => act('withdraw-lock', { open: !c.withdrawOpen })}>
              <i aria-hidden="true" />
              <span>Retraits de l’équipe</span>
            </button>
          ) : (
            !canTake && <span className="pn-badge is-dim"><Icon name="lock" size={14} /> Dépôt seulement</span>
          )}
        </div>
        <div className="pn-stock-bar" aria-hidden="true"><i style={{ width: `${fill}%` }} /></div>
        <p>
          <strong>{formatKg(stock.weight)}</strong> sur {formatKg(stock.maxWeight)}
          <span>{formatKg(Math.max(0, stock.maxWeight - stock.weight))} libres</span>
        </p>
      </section>

      <div className="pn-trunk-sides pn-stock-sides">
        {[['stock', `Stock (${stock.slots.length})`], ['me', `Sur moi (${carried.length})`]].map(([key, label]) => (
          <button key={key} type="button" className={side === key ? 'is-on' : ''} aria-pressed={side === key} onClick={() => setSide(key)}>{label}</button>
        ))}
      </div>

      <div className="pn-stock-board" aria-busy={busy}>
        <section className="pn-staff-card pn-stock-shelves" {...dropProps('stock')} aria-label="Stock de l’entreprise">
          {stock.slots.length > 0 && (
            <div className="pn-stock-tools">
              <label className="pn-search">
                <Icon name="search" size={18} />
                <input className="pn-input" type="search" value={query} placeholder="Chercher dans le stock" aria-label="Chercher dans le stock" onChange={(e) => setQuery(e.target.value)} />
              </label>
              <select className="pn-input" value={sort} aria-label="Trier par" onChange={(e) => setSort(e.target.value)}>
                {Object.entries(SORTS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </div>
          )}
          {categories.length > 1 && (
            <div className="pn-stock-chips">
              {['', ...categories].map((name) => (
                <button key={name || 'all'} type="button" aria-pressed={chosen === name} onClick={() => setCategory(name)}>{name || 'Tout'}</button>
              ))}
            </div>
          )}
          {!stock.slots.length && <Blank title="Les étagères sont vides" text="Glisse ici ce que tu as sur toi, ou commande chez un fournisseur depuis la tablette." />}
          {stock.slots.length > 0 && !shown.length && <Blank title="Rien à ce nom" text="Essaie un autre mot ou une autre catégorie." />}
          <div className="pn-stock-racks">
            {shelves.map((shelf) => (
              <div key={shelf.name} className="pn-stock-shelf" data-span={Math.min(5, shelf.slots.length)}>
                {categories.length > 1 && <h4 title={shelf.name}><span>{shelf.name}</span> <small>{shelf.slots.length}</small></h4>}
                <Cells slots={shelf.slots} from="stock" dragProps={dragProps} onPick={pick} disabled={!canTake} />
              </div>
            ))}
          </div>
          {!canTake && <p className="pn-muted">Le patron a bloqué les retraits : tu peux déposer, pas prendre.</p>}
        </section>

        <div className="pn-stock-mine">
          <section className="pn-staff-card" {...dropProps('me')} aria-label="Sur moi">
            <header>
              <h3><Icon name="bag" size={20} /> Sur moi</h3>
              {mine && <span className="pn-badge is-dim">{formatKg(mine.weight)} / {formatKg(mine.maxWeight)}</span>}
            </header>
            {error && <p className="pn-dialog-error">{error}</p>}
            {!mine && !error && <p className="pn-muted">Chargement…</p>}
            {mine && !carried.length && <Blank title="Rien à ranger" text="Tes papiers restent toujours sur toi." />}
            <Cells slots={carried} from="me" dragProps={dragProps} onPick={pick} />
          </section>
          {moves.length > 0 && (
            <section className="pn-staff-card pn-stock-moves">
              <header><h3><Icon name="history" size={20} /> Derniers mouvements</h3></header>
              <ul>
                {moves.map((l) => (
                  <li key={l.id} className={l.action === 'deposit' ? 'is-in' : ''}>
                    <b>{l.action === 'deposit' ? '+' : '−'}{formatCount(l.quantity || 1)}</b>
                    <span><strong>{l.item}</strong><small>{[l.actor, formatWhen(l.at)].filter(Boolean).join(', ')}</small></span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
      <p className="pn-footnote pn-stock-help">Touche un objet pour choisir combien en déplacer<span>, ou glisse toute la pile de l’autre côté</span>.</p>

      {asked && <MoveDialog item={asked.item} label={asked.from === 'me' ? 'Ranger' : 'Prendre'} onClose={() => setAsked(null)} onMove={(n) => move(asked.from, asked.item, n)} />}
      <DragGhost drag={drag} ghostRef={ghostRef} accepted={drag?.over && accepts(drag.payload, drag.over)} />
    </div>
  )
}

const Blank = ({ title, text }) => (
  <div className="pn-stock-blank">
    <strong>{title}</strong>
    <p>{text}</p>
  </div>
)
