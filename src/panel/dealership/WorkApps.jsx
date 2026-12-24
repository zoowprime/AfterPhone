import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { dealerCash, dealerCashMove, dealerManager, dealerOrder, dealerOrderCancel, dealerRegistry, dealerSaleCancel, dealerSell } from '../panelApi'
import VehicleImage from '../vehicles/VehicleImage'
import { BuyerField, Empty, Glyph, Group, Plate, SearchField, Segments, Stepper, Switch, day, left, plain, usd } from './ui'

/* =========================================
   APPS DE L'ÉQUIPE DU CONCESSIONNAIRE
   Parc, Commandes (direction), Vente, Registre, Caisse (direction), Équipe (patron).
   Toutes les règles sont côté serveur (AfterBot src/dealership/).
   ========================================= */

const Thumb = ({ v }) => (
  <span className="dt-thumb">
    <VehicleImage id={v.modelId || v.id} category={v.category} />
  </span>
)

/* ---------- Parc : les véhicules prêts à vendre ---------- */
export function StockApp({ data, now, onSell, onOrder }) {
  const parked = data.vehicles.filter((v) => v.stock > 0)
  const coming = data.orders.filter((o) => o.status === 'pending')
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Parc</h1>
          <p>{data.parked} véhicule{data.parked > 1 ? 's' : ''} sur place, {data.coming} en route, {data.maxStock} places</p>
        </div>
      </header>
      {!parked.length && !coming.length && (
        <Empty title="Le parc est vide">{data.me.isLead ? 'Commande tes premiers véhicules depuis l’app Commandes.' : 'La direction doit commander des véhicules.'}</Empty>
      )}
      {parked.length > 0 && (
        <div className="dt-cars">
          {parked.map((v) => (
            <article key={v.id} className="dt-car is-static">
              <VehicleImage id={v.id} category={v.category} />
              <b className="dt-count">{v.stock}</b>
              <span className="dt-car-text">
                <small>{v.brand}</small>
                <strong>{v.name}</strong>
                <span className="dt-car-foot">{usd(v.price)}</span>
              </span>
              <span className="dt-car-actions">
                <button type="button" className="dt-pill" onClick={() => onSell(v.id)}>Vendre</button>
                {data.me.isLead && <button type="button" className="dt-pill is-soft" onClick={() => onOrder(v.id)}>Commander</button>}
              </span>
            </article>
          ))}
        </div>
      )}
      {coming.length > 0 && (
        <Group title="En route">
          {coming.map((o) => (
            <div key={o.id} className="dt-row">
              <Thumb v={{ ...o, category: data.vehicles.find((v) => v.id === o.modelId)?.category }} />
              <span className="dt-row-text">
                <strong>{o.quantity} × {o.label}</strong>
              </span>
              <span className="dt-eta">{left(o.eta - now)}</span>
            </div>
          ))}
        </Group>
      )}
    </>
  )
}

/* ---------- Commandes ---------- */
const ORDER = { pending: 'En route', delivered: 'Reçue', cancelled: 'Annulée' }

export function OrdersApp({ data, companyId, now, run, preset }) {
  const { isLead } = data.me
  const [modelId, setModelId] = useState(preset || '')
  const [query, setQuery] = useState('')
  const [quantity, setQuantity] = useState(1)
  const v = data.vehicles.find((x) => x.id === modelId)
  const free = data.maxStock - data.parked - data.coming
  const max = Math.max(1, Math.min(data.maxPerOrder, free))
  const n = Math.min(quantity, max)
  const words = plain(query.trim())
  const found = words ? data.vehicles.filter((x) => plain(x.label).includes(words)).slice(0, 8) : []
  const pending = data.orders.filter((o) => o.status === 'pending')
  const past = data.orders.filter((o) => o.status !== 'pending')
  const delay = data.deliveryMinutes % 60 ? `${data.deliveryMinutes} min` : `${data.deliveryMinutes / 60} h`

  const send = async () => {
    if (await run(() => dealerOrder(companyId, v.id, n))) {
      setModelId('')
      setQuery('')
      setQuantity(1)
    }
  }

  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Commandes</h1>
          <p>Livraison en {delay}, temps réel. Payé par la caisse de l’entreprise.</p>
        </div>
      </header>
      {isLead && (
        <Group title="Nouvelle commande">
          {!v && (
            <>
              <div className="dt-row">
                <SearchField value={query} onChange={setQuery} placeholder="Quel véhicule commander ?" />
              </div>
              {found.map((x) => (
                <button key={x.id} type="button" className="dt-row is-button" onClick={() => setModelId(x.id)}>
                  <Thumb v={x} />
                  <span className="dt-row-text">
                    <strong>{x.label}</strong>
                    <small>{x.categoryName}</small>
                  </span>
                  <span className="dt-muted">{usd(x.cost)}</span>
                </button>
              ))}
              {words && !found.length && <p className="dt-note">Aucun véhicule à ce nom.</p>}
            </>
          )}
          {v && (
            <>
              <div className="dt-row">
                <Thumb v={v} />
                <span className="dt-row-text">
                  <strong>{v.label}</strong>
                  <small>{usd(v.cost)} l’unité, vendu {usd(v.price)}</small>
                </span>
                <button type="button" className="dt-link" onClick={() => setModelId('')}>Changer</button>
              </div>
              <div className="dt-row">
                <span className="dt-row-text">Quantité</span>
                <Stepper value={n} max={max} onChange={setQuantity} />
              </div>
              <div className="dt-row">
                <span className="dt-row-text">Total</span>
                <strong>{usd(v.cost * n)}</strong>
              </div>
              <div className="dt-row">
                <button type="button" className="dt-button is-full" disabled={free < 1} onClick={send}>
                  {free < 1 ? 'Le parc est plein' : 'Commander'}
                </button>
              </div>
            </>
          )}
        </Group>
      )}

      <Group title="En route">
        {!pending.length && <p className="dt-note">Aucune livraison en cours.</p>}
        {pending.map((o) => (
          <div key={o.id} className="dt-row">
            <Thumb v={{ ...o, category: data.vehicles.find((x) => x.id === o.modelId)?.category }} />
            <span className="dt-row-text">
              <strong>{o.quantity} × {o.label}</strong>
              <span className="dt-track" aria-hidden="true">
                <i style={{ width: `${Math.min(100, Math.max(2, ((now - o.orderedAt) / Math.max(1, o.eta - o.orderedAt)) * 100))}%` }} />
              </span>
              <small>{isLead ? `${usd(o.total)}, commandé par ${o.by}` : `Commandé par ${o.by}`}</small>
            </span>
            <span className="dt-eta">{left(o.eta - now)}</span>
            {isLead && (
              <button type="button" className="dt-link is-red" onClick={() => run(() => dealerOrderCancel(companyId, o.id))}>
                Annuler
              </button>
            )}
          </div>
        ))}
      </Group>
      {past.length > 0 && (
        <Group title="Historique">
          {past.map((o) => (
            <div key={o.id} className="dt-row">
              <span className="dt-row-text">
                <strong>{o.quantity} × {o.label}</strong>
                <small>{day(o.orderedAt)}</small>
              </span>
              <span className="dt-muted">{ORDER[o.status]}</span>
            </div>
          ))}
        </Group>
      )}
    </>
  )
}

/* ---------- Vente ---------- */
const COLORS = [
  ['Noir', '#15161a'], ['Blanc', '#f7f7f5'], ['Gris', '#8a8f98'], ['Rouge', '#c81e2c'], ['Bleu', '#1f55c4'], ['Vert', '#1e7a47'],
  ['Jaune', '#f2c119'], ['Orange', '#ec6a1c'], ['Rose', '#ee5fa7'], ['Violet', '#6f3cc4'], ['Turquoise', '#19b5b0'], ['Marron', '#6a4326'],
]
const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ'
const pick = (from, n) => Array.from({ length: n }, () => from[Math.floor(Math.random() * from.length)]).join('')
const randomPlate = () => `${pick(LETTERS, 3)} ${pick('0123456789', 3)}`
const SALE = { pending: 'À payer', paid: 'Vendu', cancelled: 'Annulée' }

export function SaleApp({ data, companyId, run, preset }) {
  const [tab, setTab] = useState('new')
  const waiting = data.sales.filter((s) => s.status === 'pending').length
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Vente</h1>
          <p>Plaque, facture, clés et carte grise</p>
        </div>
        <Segments value={tab} onChange={setTab} options={[{ id: 'new', label: 'Nouvelle' }, { id: 'list', label: 'Ventes', count: waiting }]} />
      </header>
      {tab === 'new' ? (
        <NewSale data={data} companyId={companyId} run={run} preset={preset} onSold={() => setTab('list')} />
      ) : (
        <Group>
          {!data.sales.length && <p className="dt-note">Aucune vente pour l’instant.</p>}
          {data.sales.map((s) => (
            <div key={s.id} className="dt-row">
              <Thumb v={{ ...s, category: data.vehicles.find((x) => x.id === s.modelId)?.category }} />
              <span className="dt-row-text">
                <strong>{s.label}</strong>
                <small>{s.buyer}, plaque {s.plate}, {usd(s.price)}</small>
              </span>
              <span className={`dt-state is-${s.status}`}>{SALE[s.status]}</span>
              {s.canCancel && (
                <button type="button" className="dt-link is-red" onClick={() => run(() => dealerSaleCancel(companyId, s.invoiceId))}>
                  Annuler
                </button>
              )}
            </div>
          ))}
        </Group>
      )}
    </>
  )
}

function NewSale({ data, companyId, run, preset, onSold }) {
  const parked = data.vehicles.filter((v) => v.stock > 0)
  const [modelId, setModelId] = useState(parked.some((v) => v.id === preset) ? preset : null)
  const [buyer, setBuyer] = useState(null)
  const [plate, setPlate] = useState('')
  const [color, setColor] = useState('')
  const [price, setPrice] = useState(null) // null : prix du catalogue
  const v = parked.find((x) => x.id === modelId)
  const amount = price ?? String(v?.price ?? '')
  const ready = v && buyer && plate.trim() && color.trim() && Number(amount) > 0

  const sell = async () => {
    const body = { modelId: v.id, buyerId: buyer.id, plate, color, price: Number(amount) }
    if (await run(() => dealerSell(companyId, body))) onSold()
  }

  if (!parked.length) return <Empty title="Aucun véhicule à vendre">Il faut d’abord qu’une commande arrive sur le parc.</Empty>
  return (
    <div className="dt-sale">
      <div>
        <Group title="Véhicule">
          <div className="dt-strip">
            {parked.map((x) => (
              <button key={x.id} type="button" className={`dt-choice ${x.id === modelId ? 'is-on' : ''}`} aria-pressed={x.id === modelId}
                onClick={() => {
                  setModelId(x.id)
                  setPrice(null)
                }}>
                <VehicleImage id={x.id} category={x.category} />
                <span>{x.label}</span>
              </button>
            ))}
          </div>
        </Group>
        <Group title="Acheteur">
          <BuyerField picked={buyer} onPick={setBuyer} />
        </Group>
      </div>
      <div>
        <Group title="Immatriculation" note="1 à 8 lettres, chiffres ou espaces. Chaque plaque est unique.">
          <div className="dt-plate-edit">
            <label className="dt-plate">
              <small>LEONIDA</small>
              <input value={plate} placeholder="ABC 123" maxLength={8} aria-label="Plaque" autoComplete="off" spellCheck="false"
                onChange={(e) => setPlate(e.target.value.toUpperCase().replace(/[^A-Z0-9 ]/g, ''))} />
            </label>
            <button type="button" className="dt-round" onClick={() => setPlate(randomPlate())} aria-label="Plaque au hasard" title="Plaque au hasard">
              <Glyph name="dice" />
            </button>
          </div>
        </Group>
        <Group title="Couleur">
          <div className="dt-colors">
            {COLORS.map(([name, hex]) => (
              <button key={name} type="button" className={color === name ? 'is-on' : ''} style={{ '--paint': hex }} aria-label={name} title={name} aria-pressed={color === name} onClick={() => setColor(name)} />
            ))}
          </div>
          <label className="dt-row">
            <span className="dt-row-text">Nom de la couleur</span>
            <input className="dt-input" value={color} maxLength={data.colorMax} placeholder="Bleu nuit, chrome…" onChange={(e) => setColor(e.target.value)} />
          </label>
        </Group>
        <Group title="Prix" note={data.me.isLead ? '' : 'Seule la direction peut changer le prix.'}>
          <label className="dt-row">
            <span className="dt-row-text">Prix de vente</span>
            <span className="dt-money">
              <input inputMode="numeric" value={amount} placeholder="0" disabled={!v || !data.me.isLead} onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 8))} />$
            </span>
          </label>
        </Group>
        <button type="button" className="dt-button is-full" disabled={!ready} onClick={sell}>
          Remettre la facture
        </button>
        <p className="dt-note">L’acheteur paie en liquide ou par Buckme. Dès le paiement, il reçoit deux clés et la carte grise.</p>
      </div>
    </div>
  )
}

/* ---------- Registre des véhicules vendus ---------- */
export function RegistryApp({ companyId, sales }) {
  const [query, setQuery] = useState('')
  const [list, setList] = useState(null)
  const [error, setError] = useState('')
  const sold = sales.filter((s) => s.status === 'paid').length
  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(() => {
      dealerRegistry(companyId, query.trim())
        .then((d) => {
          if (cancelled) return
          setList(d.vehicles)
          setError('')
        })
        .catch((e) => !cancelled && setError(e.message))
    }, query ? 300 : 0)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [companyId, query, sold])
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Registre</h1>
          <p>Véhicules vendus et leurs propriétaires</p>
        </div>
      </header>
      <div className="dt-tools">
        <SearchField value={query} onChange={setQuery} placeholder="Plaque, propriétaire ou modèle" />
      </div>
      {error && <p className="dt-error">{error}</p>}
      {list?.length === 0 && <Empty title={query ? 'Aucun résultat' : 'Aucun véhicule vendu'} />}
      {list?.length > 0 && (
        <Group>
          {list.map((v) => (
            <div key={v.id} className="dt-row is-wrap">
              <Plate>{v.plate}</Plate>
              <span className="dt-row-text">
                <strong>{v.owner}</strong>
                <small>{v.label}, {v.color}</small>
              </span>
              <span className="dt-muted dt-right">
                {usd(v.price)}
                <small>{day(v.soldAt)}, par {v.seller}</small>
              </span>
            </div>
          ))}
        </Group>
      )}
    </>
  )
}

/* ---------- Caisse ---------- */
export function CashApp({ companyId, run }) {
  const [cash, setCash] = useState(null)
  const [error, setError] = useState('')
  const [op, setOp] = useState('in')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('cash')
  const load = useCallback(() => {
    dealerCash(companyId)
      .then(setCash)
      .catch((e) => setError(e.message))
  }, [companyId])
  useEffect(load, [load])

  if (error) return <Empty title={error} />
  if (!cash) return <p className="dt-note">Chargement…</p>
  const send = async () => {
    const out = await run(() => dealerCashMove(companyId, op, { amount: Number(amount), method }))
    if (!out) return
    setCash(out.cash)
    setAmount('')
  }
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Caisse</h1>
          <p>L’argent des ventes, qui paie les commandes</p>
        </div>
      </header>
      <div className="dt-balance">
        <small>Solde</small>
        <strong>{formatMoney(cash.balance)}</strong>
      </div>
      {cash.isBoss && (
        <Group title="Mouvement">
          <div className="dt-row">
            <Segments value={op} onChange={setOp} options={[{ id: 'in', label: 'Ajouter' }, { id: 'out', label: 'Reprendre' }]} />
          </div>
          <label className="dt-row">
            <span className="dt-row-text">Montant</span>
            <span className="dt-money">
              <input inputMode="numeric" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 7))} />$
            </span>
          </label>
          {op === 'in' ? (
            <label className="dt-row">
              <span className="dt-row-text">Depuis</span>
              <span className="dt-select">
                <select value={method} onChange={(e) => setMethod(e.target.value)}>
                  <option value="cash">Liquide sur moi ({formatMoney(cash.options.cash)})</option>
                  {cash.options.accounts.map((a) => (
                    <option key={a.key} value={a.key} disabled={a.frozen}>{a.label} ({formatMoney(a.balance)})</option>
                  ))}
                </select>
              </span>
            </label>
          ) : (
            <p className="dt-note">Versé sur ton compte Buckme courant.</p>
          )}
          <div className="dt-row">
            <button type="button" className="dt-button is-full" disabled={!Number(amount)} onClick={send}>
              {op === 'in' ? 'Ajouter à la caisse' : 'Reprendre'}
            </button>
          </div>
        </Group>
      )}
      <Group title="Derniers mouvements">
        {!cash.ledger.length && <p className="dt-note">Rien pour l’instant.</p>}
        {cash.ledger.map((l) => (
          <div key={l.id} className="dt-row">
            <span className="dt-row-text">
              <strong>{l.label}</strong>
              <small>{day(l.at)}{l.actor ? `, ${l.actor}` : ''}</small>
            </span>
            <span className={l.amount > 0 ? 'dt-plus' : 'dt-muted'}>{l.amount > 0 ? '+' : ''}{formatMoney(l.amount)}</span>
          </div>
        ))}
      </Group>
    </>
  )
}

/* ---------- Équipe : le patron choisit ses responsables ---------- */
export function TeamApp({ data, companyId, run }) {
  const chosen = data.team.filter((m) => m.manager).length
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Équipe</h1>
          <p>{chosen} responsable{chosen > 1 ? 's' : ''} sur {data.maxManagers} possibles</p>
        </div>
      </header>
      <Group note="Un responsable modifie le catalogue, commande des véhicules, négocie les prix et voit la caisse. Les autres employés vendent au prix du catalogue.">
        {!data.team.length && <p className="dt-note">Tu n’as pas encore d’employé.</p>}
        {data.team.map((m) => (
          <div key={m.id} className="dt-row">
            <span className="dt-face">{m.name.slice(0, 1)}</span>
            <span className="dt-row-text">
              <strong>{m.name}</strong>
              <small>{m.manager ? 'Responsable' : 'Vendeur'}</small>
            </span>
            <Switch on={m.manager} label={`${m.name} responsable`} onChange={(on) => run(() => dealerManager(companyId, m.id, on))} />
          </div>
        ))}
      </Group>
    </>
  )
}
