import { useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import ItemImage from '../items/ItemImage'
import { formatKg, loadPanelInventory, tradeOrder, tradeOrderCancel, tradeRequest, tradeSaleCancel, tradeSell, tradeStock, tradeWork } from '../panelApi'
import ClientOrders, { RefuseSheet, waitingClients } from './ClientOrders'
import { Amount, BuyerField, Empty, Glyph, Group, SearchField, Segments, Sheet, count, day, left, plain, usd } from './ui'

/* =========================================
   APPS DE TRAVAIL DE LA TABLETTE D'ENTREPRISE
   Stock (ajouter, retirer), Fournisseurs (commander, suivre), Commandes reçues
   (expédier, refuser) et Vente à un joueur.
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
export function StockApp({ data, companyId, run }) {
  const { stock, me } = data
  const [query, setQuery] = useState('')
  const [sheet, setSheet] = useState(null) // 'add' ou la ligne à retirer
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
          Ajouter au stock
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
            <button key={s.stockId} type="button" disabled={!me.canTake} aria-label={`Retirer du stock : ${s.name}`} onClick={() => setSheet(s)}>
              <ItemImage id={s.itemId} category={s.category} />
              <b className="dt-count">{s.cash ? formatMoney(s.quantity * 100) : count(s.quantity)}</b>
              <strong>{s.name}</strong>
              {!s.cash && <small>{formatKg(s.weight)}</small>}
            </button>
          ))}
        </div>
      )}
      {stock.slots.length > 0 && <p className="dt-note">{me.canTake ? 'Touche un produit pour le retirer du stock.' : 'Le patron a bloqué les retraits du stock.'}</p>}
      {sheet === 'add' && <AddSheet onClose={() => setSheet(null)} onAdd={(slotId, quantity) => run(() => tradeStock(companyId, 'deposit', { slotId, quantity }))} />}
      {sheet && sheet !== 'add' && (
        <MoveSheet item={sheet} title="Retirer du stock" action="Mettre dans mon inventaire" onClose={() => setSheet(null)}
          onSend={(quantity) => run(() => tradeStock(companyId, 'withdraw', { stockId: sheet.stockId, quantity }))} />
      )}
    </>
  )
}

// Choix de la quantité à déplacer
function MoveSheet({ item, title, action, onClose, onSend }) {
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
          {item.quantity > 1 && (
            <div className="dt-row">
              <span className="dt-row-text">Quantité</span>
              <button type="button" className="dt-link" onClick={() => setQuantity(item.quantity)}>Tout</button>
              <Amount value={quantity} max={item.quantity} label={item.name} onChange={setQuantity} />
            </div>
          )}
        </Group>
        <button type="button" className="dt-button is-full" onClick={send}>{action}</button>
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
  if (pick) return <MoveSheet item={{ ...pick, id: pick.itemId || pick.icon }} title="Ajouter au stock" action="Mettre dans le stock" onClose={onClose} onSend={(n) => onAdd(pick.id, n)} />
  return (
    <Sheet label="Ajouter au stock" onClose={onClose}>
      <div className="dt-sheet-body">
        <div className="dt-title">
          <h2>Ajouter au stock</h2>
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

export function SuppliersApp({ data, companyId, run, now }) {
  const [tab, setTab] = useState('buy')
  const [supplierId, setSupplierId] = useState(null)
  const supplier = data.suppliers.find((s) => s.id === supplierId)
  const running = data.orders.filter(live)
  const past = data.orders.filter((o) => !live(o))
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>{tab === 'buy' && supplier ? supplier.name : 'Fournisseurs'}</h1>
          <p>
            {tab === 'buy' && supplier ? (
              <button type="button" className="dt-link" onClick={() => setSupplierId(null)}>Tous les fournisseurs</button>
            ) : `Livraison en ${data.deliveryMinutes} min dès l’expédition. Payé par la caisse de l’entreprise.`}
          </p>
        </div>
        <Segments value={tab} onChange={setTab} options={[{ id: 'buy', label: 'Commander' }, { id: 'mine', label: 'Mes achats', count: running.length }]} />
      </header>
      {tab === 'buy' && !supplier && <SupplierList data={data} onPick={setSupplierId} />}
      {tab === 'buy' && supplier && (
        <Shop key={supplier.id} data={data} supplier={supplier}
          onSend={(body) => run(() => tradeOrder(companyId, { ...body, supplierId: supplier.id }))}
          onSent={() => {
            setSupplierId(null)
            setTab('mine')
          }} />
      )}
      {tab === 'mine' && (
        <>
          {!data.orders.length && <Empty title="Aucune commande">Choisis un fournisseur pour passer la première.</Empty>}
          {running.length > 0 && (
            <Group title="En cours">
              {running.map((o) => (
                <OrderCard key={o.id} order={o} now={now}>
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

function SupplierList({ data, onPick }) {
  if (!data.suppliers.length) return <Empty title="Aucun fournisseur">Personne ne vend encore à ton secteur.</Empty>
  return (
    <div className="dt-suppliers">
      {data.suppliers.map((s) => (
        <button key={s.id} type="button" className="dt-supplier" onClick={() => onPick(s.id)}>
          <strong>{s.name}</strong>
          <small>{s.id === 0 ? 'Ce que la ville ne produit pas' : `${s.trade || 'Entreprise'}, ${s.open ? 'ouvert' : 'fermé en ce moment'}`}</small>
          <em>{s.items.length} produit{s.items.length > 1 ? 's' : ''}{s.id === 0 ? '' : `, ${s.items.filter((i) => i.stock > 0).length} en stock`}</em>
        </button>
      ))}
    </div>
  )
}

// Les produits d'un fournisseur et le panier
function Shop({ data, supplier, onSend, onSent }) {
  const [cart, setCart] = useState({})
  const [query, setQuery] = useState('')
  const [note, setNote] = useState('')
  const words = plain(query.trim())
  const { isLead } = data.me
  const imported = supplier.id === 0
  const have = new Map(data.stock.slots.map((s) => [s.itemId, s.quantity]))
  const lines = supplier.items.filter((i) => cart[i.id] > 0).map((i) => ({ itemId: i.id, name: i.name, price: i.price, quantity: cart[i.id], stock: i.stock }))
  const total = sum(lines)
  const short = !imported && lines.some((l) => l.quantity > l.stock)
  const poor = data.balance !== null && total * 100 > data.balance
  const full = lines.length >= data.maxLines
  const send = async () => {
    if (await onSend({ lines: lines.map(({ itemId, quantity }) => ({ itemId, quantity })), total, note })) onSent()
  }
  return (
    <div className="dt-shop">
      <div>
        {supplier.items.length > 6 && (
          <div className="dt-tools">
            <SearchField value={query} onChange={setQuery} placeholder="Chercher un produit" />
          </div>
        )}
        <Group note={imported ? `Livré en ${data.importMinutes} min. Un produit d’habitude vendu en ville coûte plus cher ici.` : 'Un produit épuisé peut être commandé : le fournisseur expédie quand il l’a.'}>
          {supplier.items.filter((i) => matches(words, i)).map((i) => (
            <div key={i.id} className="dt-row">
              <Thumb item={i} />
              <span className="dt-row-text">
                <strong>{i.name}</strong>
                <small>
                  {usd(i.price)}{imported ? '' : i.stock ? `, ${count(i.stock)} en stock` : ', épuisé'}
                  {have.get(i.id) ? ` (tu en as ${count(have.get(i.id))})` : ''}
                </small>
                {i.crisis && <small className="dt-error">Pénurie : {i.crisis} a fait faillite, le prix a monté.</small>}
                {i.helps && <small>En commander aide {i.helps}, en difficulté.</small>}
              </span>
              {isLead && <Amount value={cart[i.id] || 0} min={0} max={full && !cart[i.id] ? 0 : 500} label={i.name} onChange={(n) => setCart((c) => ({ ...c, [i.id]: n }))} />}
            </div>
          ))}
        </Group>
      </div>
      <div className="dt-cart">
        <Group title="Ma commande">
          {!isLead && <p className="dt-note">Seule la direction passe les commandes.</p>}
          {isLead && !lines.length && <p className="dt-note">Choisis des quantités dans la liste.</p>}
          {lines.map((l) => (
            <div key={l.itemId} className="dt-row">
              <span className="dt-row-text">{count(l.quantity)} × {l.name}</span>
              <span className="dt-muted">{usd(l.quantity * l.price)}</span>
            </div>
          ))}
          {lines.length > 0 && (
            <>
              {!imported && (
                <label className="dt-row is-column">
                  <span>Message au fournisseur</span>
                  <textarea rows={2} maxLength={data.noteMax} value={note} placeholder="Facultatif" onChange={(e) => setNote(e.target.value)} />
                </label>
              )}
              <div className="dt-row">
                <span className="dt-row-text"><strong>Total</strong></span>
                <strong>{usd(total)}</strong>
              </div>
            </>
          )}
          {isLead && data.balance !== null && (
            <div className="dt-row">
              <span className="dt-row-text">Dans la caisse</span>
              <span className={poor ? 'dt-error' : 'dt-muted'}>{formatMoney(data.balance)}</span>
            </div>
          )}
        </Group>
        {isLead && (
          <button type="button" className="dt-button is-full" disabled={!lines.length || poor} onClick={send}>
            {poor ? 'La caisse est trop juste' : 'Commander'}
          </button>
        )}
        {short && <p className="dt-note">Il n’a pas tout en stock : la commande partira quand il l’aura.</p>}
        {isLead && <p className="dt-note">La somme quitte la caisse maintenant. Elle revient si la commande est refusée ou annulée.</p>}
      </div>
    </div>
  )
}

function OrderCard({ order: o, now, stock, children }) {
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
          <h1>Commandes</h1>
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
        <Segments value={tab} onChange={setTab} options={[{ id: 'new', label: 'Nouvelle' }, { id: 'list', label: 'Ventes', count: data.sales.filter((s) => s.status === 'pending').length }]} />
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
        <Group title="Produits">
          {items.filter((i) => matches(words, i)).map((i) => (
            <div key={i.id} className="dt-row">
              <Thumb item={i} />
              <span className="dt-row-text">
                <strong>{i.name}</strong>
                <small>{usd(i.price)}, {count(i.stock)} en stock{i.only ? `. Réservé : ${i.onlyName}` : ''}</small>
              </span>
              <Amount value={cart[i.id] || 0} min={0} max={full && !cart[i.id] ? 0 : Math.min(500, i.stock)} label={i.name} onChange={(n) => setCart((c) => ({ ...c, [i.id]: n }))} />
            </div>
          ))}
        </Group>
      </div>
      <div className="dt-cart">
        <Group title="Client">
          <BuyerField picked={buyer} onPick={setBuyer} />
        </Group>
        <Group title="Facture" note={data.me.isLead ? '' : 'Seule la direction peut changer un prix.'}>
          {!lines.length && <p className="dt-note">Choisis au moins un produit.</p>}
          {lines.map((l) => (
            <label key={l.itemId} className="dt-row">
              <span className="dt-row-text">{count(l.quantity)} × {l.name}</span>
              {data.me.isLead ? (
                <span className="dt-money">
                  <input inputMode="numeric" value={prices[l.itemId] ?? l.price} aria-label={`Prix de ${l.name}`} onChange={(e) => setPrices((p) => ({ ...p, [l.itemId]: e.target.value.replace(/\D/g, '').slice(0, 6) }))} />$
                </span>
              ) : (
                <span className="dt-muted">{usd(l.quantity * l.price)}</span>
              )}
            </label>
          ))}
          {lines.length > 0 && (
            <div className="dt-row">
              <span className="dt-row-text"><strong>Total</strong></span>
              <strong>{usd(sum(lines))}</strong>
            </div>
          )}
        </Group>
        <button type="button" className="dt-button is-full" disabled={!buyer || !lines.length || lines.some((l) => !l.price)} onClick={sell}>
          Remettre la facture
        </button>
      </div>
    </div>
  )
}
