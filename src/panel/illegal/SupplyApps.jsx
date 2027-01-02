import { useState } from 'react'
import ItemImage from '../items/ItemImage'
import { illegalSupplyOp, illegalSupplyRequest, illegalWallet } from '../panelApi'
import { Amount, ConfirmSheet, Empty, Group, SearchField, Segments, Track, count, day, left, plain, usd } from '../tablet/ui'
import { arrived } from './home'

/* =========================================
   TABLETTE ILLÉGALE : les commandes de pièces et de matières
   - OrderApp  (groupe) : panier, prix du gérant à payer, suivi, récupération.
   - AsksApp   (gérant) : prix avec le bénéfice calculé, refus, lancement de l'import.
   - WalletApp (gérant) : sa caisse.
   Règles côté serveur : AfterBot src/illegal/supply.js
   ========================================= */

const STEPS = ['Demandée', 'Prix reçu', 'Payée', 'En route', 'Arrivée']
const AT = { requested: 0, quoted: 1, paid: 2, shipping: 3, arrived: 4 }
const live = (o) => o.status in AT

function Order({ order: o, title, now, children }) {
  const going = live(o)
  return (
    <article className="dt-order">
      <header>
        <span><strong>{title}</strong><small>N° {o.id}, {day(o.createdAt)}, par {o.by}</small></span>
        {o.status === 'shipping' && !arrived(o, now) ? <span className="dt-eta">{left(o.eta - now)}</span> : !going && <span className={`dt-state ${o.status === 'refused' ? 'is-red' : ''}`}>{o.statusLabel}</span>}
      </header>
      {going && <Track steps={STEPS} at={arrived(o, now) ? 4 : AT[o.status]} />}
      <ul className="dt-lines">{o.items.map((i) => <li key={i.itemId}>{count(i.quantity)} × {i.name}</li>)}</ul>
      {o.note && o.status === 'refused' && <p>Motif : {o.note}</p>}
      {o.collectedBy && <p>Récupérée par {o.collectedBy} ({o.collectedTo})</p>}
      {children}
    </article>
  )
}

/* ---------- Groupe ---------- */
// preset : on arrive pour commander (sinon, sur ce qui est en cours s'il y en a)
export function OrderApp({ faction, now, run, cart, setCart, preset }) {
  const can = faction.can.manage && faction.business
  const going = faction.orders.filter(live)
  const past = faction.orders.filter((o) => !live(o))
  const [tab, setTab] = useState(can && (preset || !going.length) ? 'new' : 'list')
  const [dropping, setDropping] = useState(null)
  return (
    <>
      <div className="dt-head">
        <Segments value={tab} onChange={setTab} options={[...(can ? [{ id: 'new', label: 'Nouvelle commande' }] : []), { id: 'list', label: 'Suivi', count: going.length }]} />
      </div>
      {tab === 'new' && can && <Cart faction={faction} cart={cart} setCart={setCart} run={run} onSent={() => setTab('list')} />}
      {tab === 'list' && (
        <>
          {!faction.orders.length && <Empty title="Aucune commande">{can ? 'Envoie ta première liste au gérant.' : 'Le chef et les co-chefs commandent les pièces.'}</Empty>}
          {going.length > 0 && (
            <Group title="En cours">
              {going.map((o) => (
                <Order key={o.id} order={o} title={o.price ? usd(o.price) : 'Prix à venir'} now={now}>
                  {o.status === 'requested' && <p>Le gérant doit te donner son prix.</p>}
                  {o.status === 'paid' && <p>Payée. Le gérant doit lancer l’import.</p>}
                  {can && (
                    <span className="dt-buttons">
                      {o.status === 'quoted' && <button type="button" className="dt-button" onClick={() => run(() => illegalSupplyOp(o.id, 'pay'))}>Payer {usd(o.price)} en liquide</button>}
                      {['requested', 'quoted'].includes(o.status) && <button type="button" className="dt-button is-soft" onClick={() => setDropping(o)}>Annuler</button>}
                      {arrived(o, now) && (
                        <>
                          <button type="button" className="dt-button" onClick={() => run(() => illegalSupplyOp(o.id, 'collect', { to: 'inventory' }))}>Récupérer sur moi</button>
                          <button type="button" className="dt-button is-soft" onClick={() => run(() => illegalSupplyOp(o.id, 'collect', { to: 'company' }))}>Dans mon entreprise</button>
                        </>
                      )}
                    </span>
                  )}
                </Order>
              ))}
            </Group>
          )}
          {past.length > 0 && <Group title="Historique">{past.map((o) => <Order key={o.id} order={o} title={o.price ? usd(o.price) : 'Sans prix'} now={now} />)}</Group>}
        </>
      )}
      {dropping && <ConfirmSheet title="Annuler la commande ?" text="Rien n’est payé. Il faudra refaire la liste." label="Oui, annuler" onYes={() => run(() => illegalSupplyOp(dropping.id, 'cancel'))} onClose={() => setDropping(null)} />}
    </>
  )
}

function Cart({ faction, cart, setCart, run, onSent }) {
  const [query, setQuery] = useState('')
  const words = plain(query.trim())
  const lines = faction.catalogue.filter((i) => cart[i.itemId] > 0)
  const units = lines.reduce((t, i) => t + cart[i.itemId], 0)
  const set = (id, n) => setCart((c) => ({ ...c, [id]: n }))
  const send = async () => {
    if (!(await run(() => illegalSupplyRequest(lines.map((i) => ({ itemId: i.itemId, quantity: cart[i.itemId] })))))) return
    setCart({})
    onSent()
  }
  return (
    <div className="dt-shop">
      <div>
        {faction.catalogue.length > 6 && <div className="dt-tools"><SearchField value={query} onChange={setQuery} placeholder="Chercher une pièce" /></div>}
        <Group note={faction.fromFarm?.length ? `À acheter dans une ferme, pas au gérant : ${faction.fromFarm.map((i) => i.name).join(', ')}.` : ''}>
          {faction.catalogue.filter((i) => plain(i.name).includes(words)).map((i) => (
            <div key={i.itemId} className="dt-row">
              <span className="dt-thumb"><ItemImage id={i.itemId} category={i.category} /></span>
              <span className="dt-row-text"><strong>{i.name}</strong><small>Tu en as {count(faction.have?.[i.itemId] || 0)}</small></span>
              <Amount value={cart[i.itemId] || 0} min={0} max={faction.maxUnits - units + (cart[i.itemId] || 0)} label={i.name} onChange={(n) => set(i.itemId, n)} />
            </div>
          ))}
        </Group>
      </div>
      <div className="dt-cart dt-ticket">
        <h2>Ma commande</h2>
        {!lines.length && <p className="dt-note">Choisis des quantités dans la liste.</p>}
        {lines.map((i) => <div key={i.itemId} className="dt-row"><span className="dt-row-text">{i.name}</span><strong>{count(cart[i.itemId])}</strong></div>)}
        <div className="dt-total"><span>Pièces</span><span>{count(units)} sur {count(faction.maxUnits)}</span></div>
        <button type="button" className="dt-button is-full" disabled={!units} onClick={send}>Demander le prix</button>
        <p className="dt-note">Tu ne paies rien maintenant : le gérant te répond avec un prix.</p>
      </div>
    </div>
  )
}

/* ---------- Gérant ---------- */
export function AsksApp({ data, now, run }) {
  const orders = data.supply || []
  const going = orders.filter(live)
  const past = orders.filter((o) => !live(o))
  if (!orders.length) return <Empty title="Aucune demande">Confie une activité à un groupe : il te commandera ses pièces ici.</Empty>
  return (
    <>
      {going.length > 0 && (
        <Group title="En cours">
          {going.map((o) => (
            <Order key={o.id} order={o} title={o.faction} now={now}>
              {['requested', 'quoted'].includes(o.status) && <Quote key={o.price} order={o} run={run} />}
              {o.status === 'paid' && (
                <>
                  <p>Payée {usd(o.price)}. L’import coûte {usd(o.cost)}, tu as {usd(data.wallet)} en caisse.</p>
                  <span className="dt-buttons"><button type="button" className="dt-button" onClick={() => run(() => illegalSupplyOp(o.id, 'ship'))}>Lancer l’import</button></span>
                </>
              )}
              {arrived(o, now) && <p>Le groupe doit la récupérer.</p>}
            </Order>
          ))}
        </Group>
      )}
      {past.length > 0 && <Group title="Historique">{past.map((o) => <Order key={o.id} order={o} title={`${o.faction}${o.price ? `, ${usd(o.price)}` : ''}`} now={now} />)}</Group>}
    </>
  )
}

const MARGINS = [20, 50, 100]
function Quote({ order: o, run }) {
  const [price, setPrice] = useState(o.price ? String(o.price) : '')
  const [refusing, setRefusing] = useState(false)
  const [reason, setReason] = useState('')
  const gain = Number(price) - o.cost
  if (refusing) {
    return (
      <>
        <div className="dt-buttons"><input className="dt-input is-wide" value={reason} maxLength={200} aria-label="Motif du refus" placeholder="Motif du refus (facultatif)" onChange={(e) => setReason(e.target.value)} /></div>
        <span className="dt-buttons">
          <button type="button" className="dt-button is-red" onClick={() => run(() => illegalSupplyOp(o.id, 'refuse', { reason }))}>Refuser la demande</button>
          <button type="button" className="dt-button is-soft" onClick={() => setRefusing(false)}>Retour</button>
        </span>
      </>
    )
  }
  return (
    <>
      <p>L’import te coûte {usd(o.cost)}.{o.status === 'quoted' ? ' Le groupe n’a pas encore payé.' : ''}</p>
      <div className="dt-buttons dt-quote">
        <span className="dt-money"><input inputMode="numeric" value={price} aria-label="Ton prix" placeholder="Ton prix" onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 8))} />$</span>
        {MARGINS.map((m) => <button key={m} type="button" className="dt-pill is-soft" onClick={() => setPrice(String(Math.ceil(o.cost * (1 + m / 100))))}>+{m} %</button>)}
        {price !== '' && <strong className={gain < 0 ? 'is-bad' : 'is-ok'}>{gain < 0 ? `Tu perds ${usd(-gain)}` : `Tu gagnes ${usd(gain)}`}</strong>}
      </div>
      <span className="dt-buttons">
        <button type="button" className="dt-button" disabled={price === ''} onClick={() => run(() => illegalSupplyOp(o.id, 'quote', { price: Number(price) }))}>{o.status === 'quoted' ? 'Changer mon prix' : 'Envoyer mon prix'}</button>
        <button type="button" className="dt-button is-soft" onClick={() => setRefusing(true)}>Refuser</button>
      </span>
    </>
  )
}

export function WalletApp({ data, run }) {
  const [way, setWay] = useState('deposit')
  const [amount, setAmount] = useState('')
  const max = way === 'deposit' ? data.cash : data.wallet
  const send = async () => {
    if (await run(() => illegalWallet(way, Number(amount)))) setAmount('')
  }
  return (
    <>
      <div className="dt-balance"><small>Dans ta caisse</small><strong>{usd(data.wallet)}</strong></div>
      <Group title="Mouvement" note={`Tu as ${usd(data.cash)} en liquide sur toi.`}>
        <div className="dt-row"><Segments value={way} onChange={setWay} options={[{ id: 'deposit', label: 'Ajouter' }, { id: 'withdraw', label: 'Reprendre' }]} /></div>
        <label className="dt-row">
          <span className="dt-row-text">Montant</span>
          <button type="button" className="dt-link" onClick={() => setAmount(String(max))}>Tout</button>
          <span className="dt-money"><input inputMode="numeric" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 8))} />$</span>
        </label>
        <div className="dt-row"><button type="button" className="dt-button is-full" disabled={!Number(amount) || Number(amount) > max} onClick={send}>{Number(amount) > max ? 'Tu n’as pas autant' : way === 'deposit' ? 'Ajouter à la caisse' : 'Reprendre en liquide'}</button></div>
      </Group>
    </>
  )
}
