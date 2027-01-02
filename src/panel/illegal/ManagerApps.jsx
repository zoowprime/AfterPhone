import { useState } from 'react'
import ItemImage from '../items/ItemImage'
import { illegalCollect, illegalOffer, illegalOfferOp, illegalOrder, illegalSetBusiness } from '../panelApi'
import { Amount, BuyerField, Group, count, day, left, usd } from '../tablet/ui'
import { landed } from './home'
import { findPeople } from './people'

/* =========================================
   TABLETTE ILLÉGALE, côté gérant : Importer, Vendre, Groupes (Demandes et Caisse : SupplyApps.jsx)
   Règles côté serveur : AfterBot src/illegal/illegal.js
   ========================================= */

const TABLET = '' // sans identifiant, le serveur comprend « des tablettes »

export function ImportApp({ data, now, run }) {
  const { shop } = data
  const cap = shop.capacity
  const [cart, setCart] = useState({})
  const room = Math.max(0, Math.min(shop.maxPerOrder, cap.free, shop.maxPerDay - shop.orderedToday))
  const goods = [{ itemId: TABLET, art: 'tablette_illegale', name: 'Tablette', price: shop.price, max: room, text: `Place pour ${count(room)} de plus aujourd’hui` }, ...(shop.goods || []).map((g) => ({ ...g, art: g.itemId, max: shop.maxPerOrder }))]
  const lines = goods.filter((g) => cart[g.itemId] > 0)
  const total = lines.reduce((t, g) => t + g.price * cart[g.itemId], 0)
  const poor = total > data.cash
  const coming = data.orders.filter((o) => o.status === 'pending')
  const done = data.orders.filter((o) => o.status !== 'pending').slice(0, 6)
  // Une commande par article : ce qui n'est pas parti reste dans le panier
  const send = async () => {
    for (const g of lines) {
      if (!(await run(() => illegalOrder(cart[g.itemId], g.itemId || undefined)))) return
      setCart((c) => ({ ...c, [g.itemId]: 0 }))
    }
  }
  return (
    <>
      {coming.length > 0 && (
        <Group title="Mes livraisons">
          {coming.map((o) => (
            <div key={o.id} className="dt-row is-wrap">
              <span className="dt-row-text"><strong>{count(o.quantity)} × {o.item}</strong><small>{day(o.orderedAt)}, {usd(o.total)}</small></span>
              {landed(o, now) ? (
                <>
                  {cap.companyName && <button type="button" className="dt-button is-soft" onClick={() => run(() => illegalCollect(o.id, 'company'))}>Dans {cap.companyName}</button>}
                  <button type="button" className="dt-button" onClick={() => run(() => illegalCollect(o.id, 'inventory'))}>Récupérer sur moi</button>
                </>
              ) : <span className="dt-eta">{left(o.eta - now)}</span>}
            </div>
          ))}
        </Group>
      )}
      <div className="dt-shop">
        <div>
          <Group title="À acheter">
            {goods.map((g) => (
              <div key={g.itemId} className="dt-row">
                <span className="dt-thumb"><ItemImage id={g.art} category={g.category} /></span>
                <span className="dt-row-text"><strong>{g.name}</strong><small>{usd(g.price)}</small>{g.text && <small>{g.text}</small>}</span>
                <Amount value={cart[g.itemId] || 0} min={0} max={g.max} label={g.name} onChange={(n) => setCart((c) => ({ ...c, [g.itemId]: n }))} />
              </div>
            ))}
          </Group>
        </div>
        <div className="dt-cart dt-ticket">
          <h2>Ma commande</h2>
          {!lines.length && <p className="dt-note">Choisis des quantités dans la liste.</p>}
          {lines.map((g) => <div key={g.itemId} className="dt-row"><span className="dt-row-text">{count(cart[g.itemId])} × {g.name}</span><span className="dt-muted">{usd(g.price * cart[g.itemId])}</span></div>)}
          <div className="dt-row"><span className="dt-row-text">Liquide sur toi</span><span className={poor ? 'is-bad' : 'dt-muted'}>{usd(data.cash)}</span></div>
          <div className="dt-total"><span>Total</span><span>{usd(total)}</span></div>
          <button type="button" className="dt-button is-full" disabled={!lines.length || poor} onClick={send}>{poor ? 'Pas assez de liquide' : 'Commander'}</button>
          <p className="dt-note">{shop.delay ? `Livré en ${shop.delay} min.` : 'Livré tout de suite.'}</p>
        </div>
      </div>
      {done.length > 0 && (
        <Group title="Historique">
          {done.map((o) => <div key={o.id} className="dt-row"><span className="dt-row-text"><strong>{count(o.quantity)} × {o.item}</strong><small>Rangé dans : {o.collectedTo}</small></span><span className="dt-muted">{usd(o.total)}</span></div>)}
        </Group>
      )}
    </>
  )
}

const OFFER = { pending: 'En attente', accepted: 'Vendue', declined: 'Refusée', cancelled: 'Annulée', expired: 'Expirée' }
export function SellApp({ data, run }) {
  const [buyer, setBuyer] = useState(null)
  const [price, setPrice] = useState('')
  const gain = Number(price) - data.shop.price
  const send = async () => {
    if (!(await run(() => illegalOffer(buyer.id, Number(price))))) return
    setBuyer(null)
    setPrice('')
  }
  return (
    <>
      <div className="dt-sale">
        <Group title="À qui ?"><BuyerField picked={buyer} onPick={setBuyer} find={findPeople} min={2} placeholder="Nom du joueur" /></Group>
        <div>
          <Group title="Ton prix" note={`Tu as ${count(data.tablets)} tablette${data.tablets > 1 ? 's' : ''} sur toi. Une tablette te coûte ${usd(data.shop.price)}.`}>
            <label className="dt-row">
              <span className="dt-row-text">Prix de vente{price !== '' && <small className={gain < 0 ? 'is-bad' : 'is-ok'}>{gain < 0 ? `Tu perds ${usd(-gain)}` : `Tu gagnes ${usd(gain)}`}</small>}</span>
              <span className="dt-money"><input inputMode="numeric" value={price} placeholder="0" onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 7))} />$</span>
            </label>
          </Group>
          <button type="button" className="dt-button is-full" disabled={!buyer || price === '' || !data.tablets} onClick={send}>
            {!data.tablets ? 'Tu n’as pas de tablette sur toi' : !buyer ? 'Choisis le joueur' : 'Proposer la tablette'}
          </button>
          <p className="dt-note">Le joueur paie en liquide quand il accepte.</p>
        </div>
      </div>
      <Group title="Offres envoyées">
        {!data.sent.length && <p className="dt-note">Aucune offre pour l’instant.</p>}
        {data.sent.map((o) => (
          <div key={o.id} className="dt-row">
            <span className="dt-row-text"><strong>{o.buyer}</strong><small>{usd(o.price)}</small></span>
            <span className={`dt-state ${o.status === 'accepted' ? 'is-paid' : o.status === 'pending' ? 'is-pending' : ''}`}>{OFFER[o.status] || o.status}</span>
            {o.status === 'pending' && <button type="button" className="dt-link is-red" onClick={() => run(() => illegalOfferOp(o.id, 'cancel'))}>Annuler</button>}
          </div>
        ))}
      </Group>
    </>
  )
}

export function GroupsApp({ data, run }) {
  const list = data.factions || []
  return (
    <Group note="Un groupe voit les recettes de son activité, et te commande les pièces.">
      {!list.length && <p className="dt-note">Aucun groupe pour l’instant.</p>}
      {list.map((f) => (
        <div key={f.id} className="dt-row is-wrap">
          <span className="dt-face">{f.name.slice(0, 1)}</span>
          <span className="dt-row-text"><strong>{f.name}</strong><small>Chef : {f.lead || 'personne'}, {count(f.members)} membre{f.members > 1 ? 's' : ''}</small></span>
          <span className="dt-select">
            <select value={f.business || ''} aria-label={`Activité de ${f.name}`} onChange={(e) => run(() => illegalSetBusiness(f.id, e.target.value))}>
              <option value="">Aucune activité</option>
              {(data.businesses || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </span>
        </div>
      ))}
    </Group>
  )
}
