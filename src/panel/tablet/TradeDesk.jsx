import { useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import ItemImage from '../items/ItemImage'
import { formatKg, loadPanelInventory, tradeOrder, tradeOrderCancel, tradeRequest, tradeSaleCancel, tradeSell, tradeStock, tradeWork } from '../panelApi'
import { runningLow } from './tradeHome'
import ClientOrders, { RefuseSheet, waitingClients } from './ClientOrders'
import { Amount, BuyerField, Empty, Glyph, Group, SearchField, Segments, Sheet, Track, count, day, left, plain, usd } from './ui'

/* =========================================
   APPS DE TRAVAIL DE LA TABLETTE D'ENTREPRISE
   Stock (ajouter, retirer, recommander), Fournisseurs (un panier pour tous, suivi), Commandes
   reçues (expédier, refuser) et Vente à un joueur.
   Toutes les règles sont côté serveur (AfterBot src/trade/).
   ========================================= */

const Thumb = ({ item }) => (
  <span className="dt-thumb">
    <ItemImage id={item.itemId || item.id} category={item.category} />
  </span>
)
const sum = (lines) => lines.reduce((s, l) => s + l.quantity * l.price, 0)
const matches = (words, item) => !words || plain(`${item.name} ${item.categoryName || ''}`).includes(words)

/* ---------- Stock ---------- */
// preset 'add' : ouvre tout de suite « Ranger un objet ». onBuy(id) : en recommander
export function StockApp({ data, companyId, run, preset, onBuy }) {
  const { stock, me } = data
  const low = new Map(runningLow(data).map((i) => [i.id, i]))
  const gone = [...low.values()].filter((i) => !i.left)
  const sold = new Set(data.suppliers.flatMap((s) => s.items.map((i) => i.id)))
  const buy = onBuy && me.isLead ? onBuy : null
  const [query, setQuery] = useState('')
  const [sheet, setSheet] = useState(preset === 'add' ? 'add' : null) // 'add' ou la ligne touchée
  const words = plain(query.trim())
  const [category, setCategory] = useState('')
  const categories = [...new Map(stock.slots.map((s) => [s.category, s.categoryName])).entries()]
  const chosen = categories.some(([id]) => id === category) ? category : '' // la catégorie vient de se vider
  const shown = stock.slots.filter((s) => (!chosen || s.category === chosen) && matches(words, s))
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Stock</h1>
          <p>{formatKg(stock.weight)} sur {formatKg(stock.maxWeight)}</p>
        </div>
        <button type="button" className="dt-button" onClick={() => setSheet('add')}>
          Ranger un objet
        </button>
      </header>
      <div className="dt-gauge" aria-hidden="true">
        <i style={{ width: `${Math.min(100, (stock.weight / stock.maxWeight) * 100)}%` }} />
      </div>
      {stock.slots.length > 6 && (
        <div className="dt-tools">
          <SearchField value={query} onChange={setQuery} placeholder="Chercher dans le stock" />
        </div>
      )}
      {!stock.slots.length && <Empty title="Le stock est vide">Ajoute ce que tu as sur toi, ou commande chez un fournisseur.</Empty>}
      {categories.length > 1 && (
        <div className="dt-chips">
          {[['', 'Tout'], ...categories].map(([id, name]) => (
            <button key={id || 'all'} type="button" className={chosen === id ? 'is-on' : ''} aria-pressed={chosen === id} onClick={() => setCategory(id)}>{name}</button>
          ))}
        </div>
      )}
      {stock.slots.length > 0 && !shown.length && <p className="dt-note">Rien à ce nom dans le stock.</p>}
      {shown.length > 0 && (
        <div className="dt-stock">
          {shown.map((s) => (
            <button key={s.stockId} type="button" disabled={!me.canTake && !(buy && sold.has(s.itemId))} onClick={() => setSheet(s)}>
              <ItemImage id={s.itemId} category={s.category} />
              <b className="dt-count">{s.cash ? formatMoney(s.quantity * 100) : count(s.quantity)}</b>
              <strong>{s.name}</strong>
              {low.has(s.itemId) ? <small className="is-low">Bientôt fini</small> : !s.cash && <small>{formatKg(s.weight)}</small>}
            </button>
          ))}
        </div>
      )}
      {stock.slots.length > 0 && <p className="dt-note">{me.canTake ? 'Touche un produit pour en prendre.' : 'Le patron a bloqué les retraits du stock.'}</p>}
      {gone.length > 0 && (
        <Group title="Plus rien en stock">
          {gone.map((i) => (
            <div key={i.id} className="dt-row">
              <Thumb item={i} />
              <span className="dt-row-text"><strong>{i.name}</strong></span>
              {buy && <button type="button" className="dt-link" onClick={() => buy(i.id)}>Recommander</button>}
            </div>
          ))}
        </Group>
      )}
      {sheet === 'add' && <AddSheet onClose={() => setSheet(null)} onAdd={(slotId, quantity) => run(() => tradeStock(companyId, 'deposit', { slotId, quantity }))} />}
      {sheet && sheet !== 'add' && (
        <MoveSheet item={sheet} title={me.canTake ? 'Prendre dans le stock' : sheet.name} action={me.canTake ? 'Mettre dans mon inventaire' : ''} onClose={() => setSheet(null)}
          onBuy={buy && sold.has(sheet.itemId) ? () => buy(sheet.itemId) : null}
          onSend={(quantity) => run(() => tradeStock(companyId, 'withdraw', { stockId: sheet.stockId, quantity }))} />
      )}
    </>
  )
}

// Choix de la quantité à déplacer
function MoveSheet({ item, title, action, onClose, onSend, onBuy }) {
  const [quantity, setQuantity] = useState(1)
  const send = async () => {
    if (await onSend(quantity)) onClose()
  }
  return (
    <Sheet label={title} onClose={onClose}>
      <div className="dt-sheet-body">
        <div className="dt-title">
          <h2>{title}</h2>
        </div>
        <div className="dt-buttons" />
        <Group>
          <div className="dt-row">
            <Thumb item={item} />
            <span className="dt-row-text">
              <strong>{item.name}</strong>
              <small>{count(item.quantity)} disponibles</small>
            </span>
          </div>
          {action && item.quantity > 1 && (
            <div className="dt-row">
              <span className="dt-row-text">Quantité</span>
              <button type="button" className="dt-link" onClick={() => setQuantity(item.quantity)}>Tout</button>
              <Amount value={quantity} max={item.quantity} label={item.name} onChange={setQuantity} />
            </div>
          )}
        </Group>
        {action && <button type="button" className="dt-button is-full" onClick={send}>{action}</button>}
        {onBuy && <div className="dt-buttons"><button type="button" className="dt-button is-soft is-full" onClick={onBuy}>En recommander</button></div>}
      </div>
    </Sheet>
  )
}

// Mon inventaire : choisir ce qui part dans le stock de l'entreprise
function AddSheet({ onClose, onAdd }) {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [pick, setPick] = useState(null)
  useEffect(() => {
    loadPanelInventory()
      .then((d) => setItems(d.items.filter((i) => !i.document)))
      .catch((e) => setError(e.message))
  }, [])
  if (pick) return <MoveSheet item={{ ...pick, id: pick.itemId || pick.icon }} title="Ranger au stock" action="Mettre dans le stock" onClose={onClose} onSend={(n) => onAdd(pick.id, n)} />
  return (
    <Sheet label="Ranger au stock" onClose={onClose}>
      <div className="dt-sheet-body">
        <div className="dt-title">
          <h2>Ranger au stock</h2>
        </div>
        <p className="dt-note">Ce que tu as sur toi</p>
        {error && <p className="dt-error">{error}</p>}
        {!items && !error && <p className="dt-note">Chargement de ton inventaire…</p>}
        {items && (
          <Group>
            {!items.length && <p className="dt-note">Tu n’as rien à ajouter.</p>}
            {items.map((i) => (
              <button key={i.id} type="button" className="dt-row is-button" onClick={() => setPick(i)}>
                <Thumb item={{ ...i, id: i.itemId || i.icon }} />
                <span className="dt-row-text">
                  <strong>{i.name}</strong>
                  <small>{i.cash ? formatMoney(i.quantity * 100) : `${count(i.quantity)} sur toi`}</small>
                </span>
                <Glyph name="chevron" />
              </button>
            ))}
          </Group>
        )}
      </div>
    </Sheet>
  )
}

/* ---------- Fournisseurs ---------- */
const STATUS = { pending: 'En attente', shipped: 'En route', delivered: 'Reçue', refused: 'Refusée', cancelled: 'Annulée' }
const live = (o) => o.status === 'pending' || o.status === 'shipped'

// preset : 'mine' ouvre les livraisons, un produit le cherche tout de suite
export function SuppliersApp({ data, companyId, run, now, preset }) {
  const [tab, setTab] = useState(preset === 'mine' ? 'mine' : 'buy')
  const running = data.orders.filter(live)
  const past = data.orders.filter((o) => !live(o))
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Acheter</h1>
          <p>Livraison en {data.deliveryMinutes} min dès l’expédition. La caisse paie.</p>
        </div>
        <Segments value={tab} onChange={setTab} options={[{ id: 'buy', label: 'Commander' }, { id: 'mine', label: 'Mes livraisons', count: running.length }]} />
      </header>
      {tab === 'buy' && <Market data={data} wanted={preset === 'mine' ? null : preset} onSend={(body) => run(() => tradeOrder(companyId, body))} onSent={() => setTab('mine')} />}
      {tab === 'mine' && (
        <>
          {!data.orders.length && <Empty title="Aucune livraison">Passe ta première commande : tu suivras chaque étape ici.</Empty>}
          {running.length > 0 && (
            <Group title="En cours">
              {running.map((o) => (
                <OrderCard key={o.id} order={o} now={now} follow>
                  {o.status === 'pending' && data.me.isLead && (
                    <button type="button" className="dt-link is-red" onClick={() => run(() => tradeOrderCancel(companyId, o.id))}>Annuler</button>
                  )}
                </OrderCard>
              ))}
            </Group>
          )}
          {past.length > 0 && (
            <Group title="Historique">
              {past.map((o) => <OrderCard key={o.id} order={o} now={now} />)}
            </Group>
          )}
        </>
      )}
    </>
  )
}

// Tous les fournisseurs à la fois. Un seul panier : il part en une commande par fournisseur.
const CITY = 0 // l'import : ce que la ville ne produit pas
const lineKey = (supplierId, itemId) => `${supplierId}:${itemId}`
function Market({ data, wanted, onSend, onSent }) {
  const { isLead } = data.me
  const offers = data.suppliers.flatMap((s) => s.items.map((i) => ({ ...i, key: lineKey(s.id, i.id), supplier: s })))
  const [cart, setCart] = useState({})
  const [notes, setNotes] = useState({})
  const [query, setQuery] = useState(() => offers.find((o) => o.id === wanted)?.name || '')
  const [from, setFrom] = useState(null)
  const words = plain(query.trim())
  const have = new Map(data.stock.slots.map((s) => [s.itemId, s.quantity]))
  const shown = offers.filter((o) => (from === null || o.supplier.id === from) && (matches(words, o) || plain(o.supplier.name).includes(words)))
  const parts = data.suppliers.map((s) => ({ supplier: s, lines: offers.filter((o) => o.supplier.id === s.id && cart[o.key] > 0).map((o) => ({ itemId: o.id, name: o.name, price: o.price, quantity: cart[o.key], stock: o.stock })) })).filter((p) => p.lines.length)
  const total = parts.reduce((t, p) => t + sum(p.lines), 0)
  const poor = data.balance !== null && total * 100 > data.balance
  const short = parts.some((p) => p.supplier.id !== CITY && p.lines.some((l) => l.quantity > l.stock))
  const full = (o) => !cart[o.key] && (parts.find((p) => p.supplier.id === o.supplier.id)?.lines.length || 0) >= data.maxLines

  // L'une après l'autre : ce qui n'est pas parti reste dans le panier
  const send = async () => {
    for (const { supplier, lines } of parts) {
      const body = { supplierId: supplier.id, lines: lines.map(({ itemId, quantity }) => ({ itemId, quantity })), total: sum(lines), note: notes[supplier.id] || '' }
      if (!(await onSend(body))) return
      setCart((c) => ({ ...c, ...Object.fromEntries(lines.map((l) => [lineKey(supplier.id, l.itemId), 0])) }))
    }
    onSent()
  }
  if (!data.suppliers.length) return <Empty title="Aucun fournisseur">Personne ne vend encore à ton secteur.</Empty>
  return (
    <div className="dt-shop">
      <div>
        <div className="dt-tools">
          <SearchField value={query} onChange={setQuery} placeholder="De quoi as-tu besoin ?" />
        </div>
        {data.suppliers.length > 1 && (
          <div className="dt-chips">
            <button type="button" className={from === null ? 'is-on' : ''} aria-pressed={from === null} onClick={() => setFrom(null)}>Tous</button>
            {data.suppliers.map((s) => <button key={s.id} type="button" className={from === s.id ? 'is-on' : ''} aria-pressed={from === s.id} onClick={() => setFrom(s.id)}>{s.name}</button>)}
          </div>
        )}
        <Group note={`Épuisé : tu peux commander quand même, le fournisseur expédie quand il en a. Import : livré en ${data.importMinutes} min, souvent plus cher.`}>
          {!shown.length && <p className="dt-note">Personne ne vend ça. Essaie un autre mot.</p>}
          {shown.map((o) => {
            const city = o.supplier.id === CITY
            return (
              <div key={o.key} className="dt-row">
                <Thumb item={o} />
                <span className="dt-row-text">
                  <strong>{o.name}</strong>
                  <small>{usd(o.price)}, {o.supplier.name}{city || o.supplier.open ? '' : ' (fermé)'}</small>
                  <small>{city ? '' : o.stock ? `${count(o.stock)} disponibles. ` : 'Épuisé. '}{have.get(o.id) ? `Tu en as ${count(have.get(o.id))}.` : 'Tu n’en as pas.'}</small>
                  {o.crisis && <small className="is-low">Pénurie : {o.crisis} a fait faillite, le prix a monté.</small>}
                  {o.helps && <small>En commander aide {o.helps}, en difficulté.</small>}
                </span>
                {isLead && <Amount value={cart[o.key] || 0} min={0} max={full(o) ? 0 : 500} label={o.name} onChange={(n) => setCart((c) => ({ ...c, [o.key]: n }))} />}
              </div>
            )
          })}
        </Group>
      </div>
      <div className="dt-cart dt-ticket">
        <h2>Ma commande</h2>
        {!isLead && <p className="dt-note">Seule la direction passe les commandes.</p>}
        {isLead && !parts.length && <p className="dt-note">Choisis des quantités dans la liste.</p>}
        {parts.map(({ supplier, lines }) => (
          <div key={supplier.id}>
            <h3>{supplier.name}</h3>
            {lines.map((l) => (
              <div key={l.itemId} className="dt-row">
                <span className="dt-row-text">{count(l.quantity)} × {l.name}</span>
                <span className="dt-muted">{usd(l.quantity * l.price)}</span>
              </div>
            ))}
            {supplier.id !== CITY && (
              <label className="dt-row is-column">
                <span className="dt-muted">Message (facultatif)</span>
                <textarea rows={1} maxLength={data.noteMax} value={notes[supplier.id] || ''} onChange={(e) => setNotes((n) => ({ ...n, [supplier.id]: e.target.value }))} />
              </label>
            )}
          </div>
        ))}
        {isLead && data.balance !== null && (
          <div className="dt-row">
            <span className="dt-row-text">Dans la caisse</span>
            <span className={poor ? 'is-bad' : 'dt-muted'}>{formatMoney(data.balance)}</span>
          </div>
        )}
        {isLead && (
          <>
            <div className="dt-total"><span>Total</span><span>{usd(total)}</span></div>
            <button type="button" className="dt-button is-full" disabled={!parts.length || poor} onClick={send}>
              {poor ? 'La caisse est trop juste' : 'Commander'}
            </button>
            {parts.length > 1 && <p className="dt-note">{parts.length} fournisseurs, donc {parts.length} livraisons.</p>}
            {short && <p className="dt-note">Il en manque chez le fournisseur : la commande partira quand il l’aura.</p>}
            <p className="dt-note">Refusée ou annulée, elle est remboursée.</p>
          </>
        )}
      </div>
    </div>
  )
}

const STEPS = ['Commandée', 'En route', 'Dans le stock']
function OrderCard({ order: o, now, stock, follow = false, children }) {
  const travel = o.status === 'shipped'
  return (
    <article className="dt-order">
      <header>
        <span>
          <strong>{o.company}</strong>
          <small>N° {o.id}, {day(o.createdAt)}{o.by ? `, par ${o.by}` : ''}</small>
        </span>
        {travel ? <span className="dt-eta">{o.waiting ? 'Stock plein' : left(o.eta - now)}</span> : <span className={`dt-state is-${o.status === 'delivered' ? 'paid' : o.status}`}>{STATUS[o.status]}</span>}
      </header>
      {follow && <Track steps={STEPS} at={travel ? 1 : 0} />}
      <ul className="dt-lines">
        {o.lines.map((l) => {
          const missing = stock && (stock.get(l.itemId) || 0) < l.quantity
          return (
            <li key={l.itemId} className={missing ? 'is-short' : ''}>
              {count(l.quantity)} × {l.name}{missing ? `, tu en as ${count(stock.get(l.itemId))}` : ''}
            </li>
          )
        })}
      </ul>
      {o.waiting && <p>La livraison attend devant : fais de la place dans le stock.</p>}
      {o.note && <p>Message : {o.note}</p>}
      {o.answer && <p>Réponse : {o.answer}</p>}
      <header>
        <strong>{usd(o.total)}</strong>
        {children}
      </header>
    </article>
  )
}

/* ---------- Commandes reçues ---------- */
// Deux côtés : les entreprises (tablettes) et les clients (app Vitrine du téléphone)
export function RequestsApp({ data, companyId, run, now }) {
  const firms = data.items.some((i) => i.pro) || data.requests.length > 0
  const clients = data.sells
  const waiting = data.requests.filter((o) => o.status === 'pending').length
  const [side, setSide] = useState(!firms || (clients && !waiting && waitingClients(data)) ? 'clients' : 'firms')
  const stock = new Map(data.stock.slots.map((s) => [s.itemId, s.quantity]))
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Commandes reçues</h1>
          <p>{side === 'firms' ? 'Ce que les autres entreprises te demandent. Tu es payé à l’expédition.' : 'Ce que les joueurs commandent depuis leur téléphone.'}</p>
        </div>
        {firms && clients && (
          <Segments value={side} onChange={setSide} options={[{ id: 'firms', label: 'Entreprises', count: waiting }, { id: 'clients', label: 'Clients', count: waitingClients(data) }]} />
        )}
      </header>
      {side === 'firms' ? (
        <FirmRequests data={data} companyId={companyId} run={run} now={now} stock={stock} />
      ) : (
        <ClientOrders orders={data.clientOrders} companyId={companyId} run={run} reload={() => tradeWork(companyId)} stockOf={(id) => stock.get(id) || 0} />
      )}
    </>
  )
}

function FirmRequests({ data, companyId, run, now, stock }) {
  const [refusing, setRefusing] = useState(null)
  const todo = data.requests.filter((o) => o.status === 'pending')
  const past = data.requests.filter((o) => o.status !== 'pending')
  return (
    <>
      {!data.requests.length && <Empty title="Aucune commande reçue">Les entreprises qui se fournissent chez toi voient ton catalogue et ton stock.</Empty>}
      {todo.length > 0 && (
        <Group title="À préparer" note={data.me.canShip ? '' : 'Le patron a bloqué les retraits du stock : seule la direction expédie.'}>
          {todo.map((o) => {
            const ready = o.lines.every((l) => (stock.get(l.itemId) || 0) >= l.quantity)
            return (
              <OrderCard key={o.id} order={o} now={now} stock={stock}>
                <span className="dt-buttons">
                  {data.me.isLead && <button type="button" className="dt-button is-soft" onClick={() => setRefusing(o)}>Refuser</button>}
                  {data.me.canShip && (
                    <button type="button" className="dt-button" disabled={!ready} onClick={() => run(() => tradeRequest(companyId, o.id, 'ship'))}>
                      {ready ? 'Expédier' : 'Stock insuffisant'}
                    </button>
                  )}
                </span>
              </OrderCard>
            )
          })}
        </Group>
      )}
      {past.length > 0 && (
        <Group title="Historique">
          {past.map((o) => <OrderCard key={o.id} order={o} now={now} />)}
        </Group>
      )}
      {refusing && (
        <RefuseSheet text={`${refusing.company} récupère ses ${usd(refusing.total)}.`} max={data.noteMax} onClose={() => setRefusing(null)}
          onRefuse={(answer) => run(() => tradeRequest(companyId, refusing.id, 'refuse', { answer }))} />
      )}
    </>
  )
}

/* ---------- Vente à un joueur ---------- */
const SALE = { pending: 'À payer', paid: 'Vendu', cancelled: 'Annulée' }

export function SaleApp({ data, companyId, run, preset }) {
  const [tab, setTab] = useState('new')
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Vente</h1>
          <p>Le client paie sa facture, les produits arrivent dans son inventaire</p>
        </div>
        <Segments value={tab} onChange={setTab} options={[{ id: 'new', label: 'Nouvelle facture' }, { id: 'list', label: 'Déjà faites', count: data.sales.filter((s) => s.status === 'pending').length }]} />
      </header>
      {tab === 'new' ? (
        <NewSale data={data} preset={preset} onSend={(body) => run(() => tradeSell(companyId, body))} onSold={() => setTab('list')} />
      ) : (
        <Group>
          {!data.sales.length && <p className="dt-note">Aucune vente pour l’instant.</p>}
          {data.sales.map((s) => (
            <div key={s.id} className="dt-row">
              <span className="dt-row-text">
                <strong>{s.buyer}, {usd(s.total)}</strong>
                <small>{s.lines.map((l) => `${count(l.quantity)} × ${l.name}`).join(', ')}</small>
                <small>{day(s.at)}, par {s.seller}</small>
              </span>
              <span className={`dt-state is-${s.status}`}>{SALE[s.status]}</span>
              {s.canCancel && (
                <button type="button" className="dt-link is-red" onClick={() => run(() => tradeSaleCancel(companyId, s.id))}>Annuler</button>
              )}
            </div>
          ))}
        </Group>
      )}
    </>
  )
}

function NewSale({ data, preset, onSend, onSold }) {
  const items = data.items.filter((i) => i.clients && !i.hidden && i.stock > 0)
  const [cart, setCart] = useState(() => (items.some((i) => i.id === preset) ? { [preset]: 1 } : {}))
  const [prices, setPrices] = useState({}) // prix négociés par la direction
  const [buyer, setBuyer] = useState(null)
  const [query, setQuery] = useState('')
  const words = plain(query.trim())
  const lines = items.filter((i) => cart[i.id] > 0).map((i) => ({ itemId: i.id, name: i.name, quantity: Math.min(cart[i.id], i.stock), price: Number(prices[i.id] ?? i.price) }))
  const full = lines.length >= data.maxSaleLines
  const add = (i) => setCart((c) => ({ ...c, [i.id]: Math.min(500, i.stock, (c[i.id] || 0) + 1) }))
  const sell = async () => {
    const body = { buyerId: buyer.id, lines: lines.map(({ itemId, quantity, price }) => ({ itemId, quantity, price })) }
    if (await onSend(body)) onSold()
  }
  if (!items.length) return <Empty title="Rien à vendre">Ton stock n’a aucun produit du catalogue. Fabrique, ou commande chez un fournisseur.</Empty>
  return (
    <div className="dt-shop">
      <div>
        {items.length > 6 && (
          <div className="dt-tools">
            <SearchField value={query} onChange={setQuery} placeholder="Chercher un produit" />
          </div>
        )}
        <div className="dt-goods">
          {items.filter((i) => matches(words, i)).map((i) => {
            const n = cart[i.id] || 0
            return (
              <button key={i.id} type="button" className={`dt-good ${n ? 'is-on' : ''}`} disabled={full && !n} onClick={() => add(i)}>
                <ItemImage id={i.id} category={i.category} />
                {n > 0 && <b className="dt-count is-on">{count(n)}</b>}
                <span>
                  <strong>{i.name}</strong>
                  <small>{usd(i.price)}, {count(i.stock)} en stock</small>
                  {i.only && <small className="is-low">Réservé : {i.onlyName}</small>}
                </span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="dt-cart dt-ticket">
        <h2>Facture</h2>
        {!lines.length && <p className="dt-note">Touche un produit pour l’ajouter.</p>}
        {lines.map((l) => (
          <div key={l.itemId} className="dt-row is-wrap">
            <span className="dt-row-text">{l.name}</span>
            <Amount value={cart[l.itemId]} min={0} max={Math.min(500, items.find((i) => i.id === l.itemId).stock)} label={l.name} onChange={(n) => setCart((c) => ({ ...c, [l.itemId]: n }))} />
            {data.me.isLead ? (
              <label className="dt-money">
                <input inputMode="numeric" value={prices[l.itemId] ?? l.price} aria-label={`Prix d’un ${l.name}`} onChange={(e) => setPrices((p) => ({ ...p, [l.itemId]: e.target.value.replace(/\D/g, '').slice(0, 6) }))} />$
              </label>
            ) : (
              <span className="dt-muted">{usd(l.quantity * l.price)}</span>
            )}
          </div>
        ))}
        <h3>Client</h3>
        <BuyerField picked={buyer} onPick={setBuyer} />
        <div className="dt-total"><span>Total</span><span>{usd(sum(lines))}</span></div>
        <button type="button" className="dt-button is-full" disabled={!buyer || !lines.length || lines.some((l) => !l.price)} onClick={sell}>
          {!lines.length ? 'Choisis un produit' : !buyer ? 'Choisis le client' : 'Remettre la facture'}
        </button>
        {!data.me.isLead && <p className="dt-note">Seule la direction peut changer un prix.</p>}
      </div>
    </div>
  )
}
