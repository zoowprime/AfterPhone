import { useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { illegalSupplyOp, illegalSupplyRequest, illegalWallet } from '../panelApi'

/* =========================================
   TABLETTE — commandes de pièces et matières
   - FactionOrders (app Faction, onglet Commandes) : chef et co-chefs demandent,
     paient le devis, récupèrent ; les membres voient la liste.
   - SupplyApp (gérant, app Commandes) : caisse, devis, refus, lancer l'import.
   Règles côté serveur : AfterBot src/illegal/supply.js
   ========================================= */

const usd = (dollars) => formatMoney(Number(dollars) * 100)
const clock = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const TONE = { requested: 'is-wait', quoted: 'is-info', paid: 'is-info', shipping: 'is-wait', arrived: 'is-good', collected: 'is-dim', refused: 'is-bad', cancelled: 'is-dim' }

function left(ms) {
  if (ms <= 0) return 'Arrivée'
  const m = Math.ceil(ms / 60000)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`
}

function Status({ order }) {
  return <span className={`tb-status-pill ${TONE[order.status] || ''}`}>{order.statusLabel}</span>
}

function Items({ order }) {
  return (
    <span className="tb-recipe-io">
      {order.items.map((i) => (
        <span key={i.itemId} className="tb-chip">
          {i.quantity} × {i.name}
        </span>
      ))}
    </span>
  )
}

/* ---------- Faction : nouvelle commande + liste ---------- */
export function FactionOrders({ faction, run }) {
  const [qty, setQty] = useState({})
  const can = faction.can.manage
  const units = Object.values(qty).reduce((s, q) => s + (Number(q) || 0), 0)
  const set = (id, value) => setQty((q) => ({ ...q, [id]: value.replace(/\D/g, '').slice(0, 5) }))

  const send = () =>
    run(async () => {
      const out = await illegalSupplyRequest(Object.entries(qty).map(([itemId, q]) => ({ itemId, quantity: Number(q) || 0 })).filter((l) => l.quantity > 0))
      setQty({})
      return out
    })

  return (
    <>
      {can && faction.business && (
        <>
          <h2 className="tb-section">Commander au gérant</h2>
          <div className="tb-group">
            {faction.catalogue.map((i) => (
              <label key={i.itemId} className="tb-row tb-field">
                <span>{i.name}</span>
                <input inputMode="numeric" value={qty[i.itemId] || ''} onChange={(e) => set(i.itemId, e.target.value)} placeholder="0" />
              </label>
            ))}
            <div className="tb-row is-note">
              {units} unité(s) sur {faction.maxUnits} maximum. Le gérant te répond avec un devis, tu paies en liquide, puis il lance l’import.
            </div>
            <button type="button" className="tb-cta" disabled={units < 1} onClick={send}>
              Envoyer la commande
            </button>
          </div>
        </>
      )}
      {faction.business && faction.fromFarm?.length > 0 && (
        <div className="tb-group">
          <div className="tb-row is-note">
            À acheter à une ferme (pas au gérant) : {faction.fromFarm.map((i) => i.name).join(', ')}. Le fermier te remet la marchandise et une facture à payer.
          </div>
        </div>
      )}
      {!faction.business && <div className="tb-group"><div className="tb-row is-note">Pas de business : rien à commander pour l’instant.</div></div>}

      <h2 className="tb-section">Commandes de la faction</h2>
      <div className="tb-group">
        {faction.orders.length === 0 && <div className="tb-row is-note">Aucune commande.</div>}
        {faction.orders.map((o) => (
          <div key={o.id} className="tb-order">
            <div className="tb-row">
              <span>
                <strong>Commande n° {o.id}</strong>
                <small>
                  Par {o.by} · {new Date(o.createdAt).toLocaleDateString('fr-FR')} {clock(o.createdAt)}
                  {o.price ? ` · ${usd(o.price)}` : ''}
                  {o.status === 'shipping' ? ` · arrive dans ${left(o.eta - Date.now())}` : ''}
                  {o.collectedBy ? ` · récupérée par ${o.collectedBy} (${o.collectedTo})` : ''}
                  {o.note && o.status === 'refused' ? ` · « ${o.note} »` : ''}
                </small>
              </span>
              <Status order={o} />
            </div>
            <div className="tb-row">
              <Items order={o} />
            </div>
            {can && ['requested', 'quoted', 'arrived'].includes(o.status) && (
              <div className="tb-row tb-actions-row">
                {o.status === 'quoted' && (
                  <button type="button" className="tb-pill" onClick={() => run(() => illegalSupplyOp(o.id, 'pay'))}>
                    Payer {usd(o.price)}
                  </button>
                )}
                {['requested', 'quoted'].includes(o.status) && (
                  <button type="button" className="tb-pill is-ghost" onClick={() => run(() => illegalSupplyOp(o.id, 'cancel'))}>
                    Annuler
                  </button>
                )}
                {o.status === 'arrived' && (
                  <>
                    <button type="button" className="tb-pill" onClick={() => run(() => illegalSupplyOp(o.id, 'collect', { to: 'inventory' }))}>
                      Récupérer (inventaire)
                    </button>
                    <button type="button" className="tb-pill is-ghost" onClick={() => run(() => illegalSupplyOp(o.id, 'collect', { to: 'company' }))}>
                      Stockage entreprise
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  )
}

/* ---------- Gérant : caisse + commandes reçues ---------- */
function QuoteRow({ order, run }) {
  const [price, setPrice] = useState(order.price ? String(order.price) : '')
  const [reason, setReason] = useState('')
  return (
    <>
      <div className="tb-row">
        <span>Coût à l’étranger</span>
        <strong>{usd(order.cost)}</strong>
      </div>
      <div className="tb-row">
        <span>Ton prix</span>
        <span className="tb-money">
          <input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="0" />
          <b>$</b>
        </span>
      </div>
      <label className="tb-row tb-field">
        <span>Motif du refus</span>
        <input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="Facultatif" />
      </label>
      <div className="tb-row tb-actions-row">
        <button type="button" className="tb-pill" disabled={price === ''} onClick={() => run(() => illegalSupplyOp(order.id, 'quote', { price: Number(price) }))}>
          {order.status === 'quoted' ? 'Changer le devis' : 'Envoyer le devis'}
        </button>
        <button type="button" className="tb-pill is-danger" onClick={() => run(() => illegalSupplyOp(order.id, 'refuse', { reason }))}>
          Refuser
        </button>
      </div>
    </>
  )
}

export function SupplyApp({ data, now, run }) {
  const [amount, setAmount] = useState('')
  const orders = data.supply || []
  const todo = orders.filter((o) => ['requested', 'paid'].includes(o.status)).length

  const wallet = (op) =>
    run(async () => {
      const out = await illegalWallet(op, Number(amount) || 0)
      setAmount('')
      return out
    })

  return (
    <>
      <h1 className="tb-large">Commandes</h1>
      <p className="tb-sub">
        Les factions à qui tu as confié un business te commandent leurs pièces et matières. Fais ton devis, attends le paiement, puis lance l’import (délai {data.delay} min).
      </p>

      <h2 className="tb-section">Caisse</h2>
      <div className="tb-group">
        <div className="tb-row">
          <span>Solde</span>
          <strong className="tb-big">{usd(data.wallet)}</strong>
        </div>
        <div className="tb-row">
          <span>Liquide sur toi : {usd(data.cash)}</span>
          <span className="tb-money">
            <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="Montant" />
            <b>$</b>
          </span>
        </div>
        <div className="tb-row tb-actions-row">
          <button type="button" className="tb-pill" disabled={!amount} onClick={() => wallet('deposit')}>
            Déposer
          </button>
          <button type="button" className="tb-pill is-ghost" disabled={!amount} onClick={() => wallet('withdraw')}>
            Retirer
          </button>
        </div>
      </div>

      <h2 className="tb-section">Commandes reçues {todo ? `· ${todo} à traiter` : ''}</h2>
      <div className="tb-group">
        {orders.length === 0 && <div className="tb-row is-note">Aucune commande pour l’instant.</div>}
        {orders.map((o) => (
          <div key={o.id} className="tb-order">
            <div className="tb-row">
              <span>
                <strong>{o.faction} · n° {o.id}</strong>
                <small>
                  Par {o.by} · {clock(o.createdAt)}
                  {o.price ? ` · ton prix ${usd(o.price)}` : ''}
                  {o.status === 'shipping' ? ` · arrive dans ${left(o.eta - now)}` : ''}
                  {o.cost && !['requested', 'quoted', 'paid'].includes(o.status) ? ` · import ${usd(o.cost)}` : ''}
                </small>
              </span>
              <Status order={o} />
            </div>
            <div className="tb-row">
              <Items order={o} />
            </div>
            {['requested', 'quoted'].includes(o.status) && <QuoteRow order={o} run={run} />}
            {o.status === 'paid' && (
              <div className="tb-row tb-actions-row">
                <span className="tb-muted">Payée {usd(o.price)} · l’import te coûte {usd(o.cost)}</span>
                <button type="button" className="tb-pill" onClick={() => run(() => illegalSupplyOp(o.id, 'ship'))}>
                  Lancer l’import
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  )
}
