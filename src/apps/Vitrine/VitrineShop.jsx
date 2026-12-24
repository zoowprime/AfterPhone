import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { formatMoney } from '../Buckme/buckmeService'
import { count, loadCatalogue, plain, plural, usd } from './vitrineService'
import { Empty, Page, Picture, Search, SectorIcon, Sheet, Stepper } from './VitrineParts'

/* =========================================
   VITRINE — LE CATALOGUE D'UNE ENTREPRISE ET LE PANIER
   Shop     le même écran pour un joueur (sans quantités) et pour une entreprise qui se
            fournit (work : stock du fournisseur et caisse, comme sur sa tablette).
   Boutique charge le catalogue d'une entreprise pour un joueur.
   Un véhicule se commande seul, avec sa couleur ; un bien immobilier aussi, à l'achat ou à la
   semaine (home) ; le reste passe par un panier.
   ========================================= */

export function Boutique({ company, cart, onCart, onSend, onBack }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let gone = false
    loadCatalogue(company.id)
      .then((d) => !gone && setData(d))
      .catch((e) => !gone && setError(e.message))
    return () => {
      gone = true
    }
  }, [company.id])
  if (!data) {
    return (
      <Page label={company.name} back="Boutiques" onBack={onBack}>
        {error ? <Empty title="Catalogue indisponible">{error}</Empty> : <p className="vt-note">Ouverture du catalogue…</p>}
      </Page>
    )
  }
  return (
    <Shop title={company.name} back="Boutiques" onBack={onBack} items={data.items} vehicle={data.kind === 'vehicle'} home={data.kind === 'property'} limits={data} cart={cart} onCart={onCart} onSend={onSend}
      locked={data.company.mine ? 'Tu travailles ici : voilà ce que voient tes clients.' : ''}
      head={(
        <div className="vt-shop-head">
          <SectorIcon company={company} size={58} />
          <div>
            <h1>{company.name}</h1>
            <p>{company.activity || company.trade}</p>
          </div>
        </div>
      )} />
  )
}

const NO_CART = {}

export function Shop({ title, back, onBack, head, items, vehicle = false, home = false, limits, cart = NO_CART, onCart, onSend, locked = '', work = null }) {
  const [query, setQuery] = useState('')
  const words = useDeferredValue(plain(query.trim()))
  const [category, setCategory] = useState('')
  const [openId, setOpenId] = useState(null)
  const [ordering, setOrdering] = useState(false)

  const categories = useMemo(() => [...new Map(items.map((i) => [i.category, i.categoryName])).entries()].map(([id, name]) => ({ id, name })), [items])
  const sections = useMemo(() => {
    const list = items.filter((i) => (!category || i.category === category) && (!words || plain(`${i.label || i.name} ${i.categoryName} ${i.area || ''} ${i.typeName || ''}`).includes(words)))
    return categories.map((c) => ({ ...c, list: list.filter((i) => i.category === c.id) })).filter((c) => c.list.length)
  }, [items, categories, category, words])

  const lines = items.filter((i) => cart[i.id] > 0).map((i) => ({ ...i, quantity: cart[i.id] }))
  const total = lines.reduce((s, l) => s + l.quantity * l.price, 0)
  const pieces = lines.reduce((s, l) => s + l.quantity, 0)
  const full = lines.length >= limits.maxLines
  const set = (id, n) => onCart({ ...cart, [id]: n })
  const maxOf = (id) => (full && !cart[id] ? 0 : limits.maxQuantity)
  const open = items.find((i) => i.id === openId)

  return (
    <Page label={title} back={back} onBack={onBack}
      foot={lines.length > 0 && !locked && (
        <button type="button" className="vt-cartbar" onClick={() => setOrdering(true)}>
          <b>{count(pieces)}</b>
          <span>Voir la commande</span>
          <strong>{usd(total)}</strong>
        </button>
      )}>
      {head}
      {locked && <p className="vt-banner">{locked}</p>}
      {items.length > 6 && <Search value={query} onChange={setQuery} placeholder={vehicle ? 'Marque ou modèle' : home ? 'Nom, quartier ou type' : 'Chercher un produit'} />}
      {categories.length > 1 && (
        <div className="vt-chips">
          {[{ id: '', name: 'Tout' }, ...categories].map((c) => (
            <button key={c.id} type="button" className={c.id === category ? 'is-on' : ''} aria-pressed={c.id === category} onClick={() => setCategory(c.id)}>{c.name}</button>
          ))}
        </div>
      )}
      {!sections.length && <Empty title="Rien à ce nom">Essaie un autre mot ou une autre catégorie.</Empty>}
      {sections.map((s) => (
        <section key={s.id} className="vt-section">
          <h2>{s.name}</h2>
          <div className={`vt-grid ${vehicle || home ? 'is-wide' : ''}`}>
            {s.list.map((i) => (
              <button key={i.id} type="button" className="vt-item" onClick={() => setOpenId(i.id)}>
                <Picture item={i} vehicle={vehicle} />
                {cart[i.id] > 0 && <b className="vt-item-count">{count(cart[i.id])}</b>}
                <span className="vt-item-text">
                  {(i.brand || i.area) && <small>{i.brand || `${i.typeName}, ${i.area}`}</small>}
                  <strong>{i.name}</strong>
                  <em>{usd(i.price)}{i.weekly ? ' par semaine' : ''}</em>
                  {work && i.stock !== null && <small className={i.stock ? 'is-in' : ''}>{i.stock ? `${count(i.stock)} en stock` : 'Épuisé'}</small>}
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}

      {open && (
        <Sheet label={open.label || open.name} onClose={() => setOpenId(null)}>
          <div className="vt-hero"><Picture item={open} vehicle={vehicle} eager /></div>
          <div className="vt-sheet-title">
            <span>
              <small>{open.brand || open.area || open.categoryName}</small>
              <h2>{open.name}</h2>
            </span>
            <strong>{usd(open.price)}</strong>
          </div>
          {open.onlyName && <p className="vt-banner">Réservé : {open.onlyName}</p>}
          {vehicle && (
            <dl className="vt-facts">
              <div><dt>Catégorie</dt><dd>{open.categoryName}</dd></div>
              {open.seats && <div><dt>Places</dt><dd>{open.seats}</dd></div>}
              <div><dt>Coffre</dt><dd>{open.trunkSlots} cases</dd></div>
            </dl>
          )}
          {home && (
            <dl className="vt-facts">
              <div><dt>Type</dt><dd>{open.typeName}</dd></div>
              <div><dt>Stockage</dt><dd>{open.maxSlots} cases</dd></div>
              <div><dt>{open.weekly ? 'Loyer' : 'Prix'}</dt><dd>{open.weekly ? 'par semaine' : 'une fois'}</dd></div>
            </dl>
          )}
          {open.description && <p className="vt-text">{open.description}</p>}
          {!locked && vehicle && <VehicleOrder limits={limits} onSend={async (body) => {
            if (await onSend({ ...body, lines: [{ itemId: open.id, quantity: 1 }], total: open.price })) setOpenId(null)
          }} />}
          {!locked && home && <HomeOrder rent={open.weekly} limits={limits} onSend={async (body) => {
            if (await onSend({ ...body, lines: [{ itemId: open.id, quantity: 1 }], total: open.price })) setOpenId(null)
          }} />}
          {!locked && !vehicle && !home && (
            <>
              <div className="vt-row">
                <span>Quantité</span>
                <Stepper value={cart[open.id] || 0} max={maxOf(open.id)} label={open.name} onChange={(n) => set(open.id, n)} />
              </div>
              {full && !cart[open.id] && <p className="vt-note">{limits.maxLines} produits au plus par commande.</p>}
              <button type="button" className="vt-button" disabled={full && !cart[open.id]}
                onClick={() => {
                  if (!cart[open.id]) set(open.id, 1)
                  setOpenId(null)
                }}>
                {cart[open.id] ? `Garder, ${usd(cart[open.id] * open.price)}` : 'Ajouter à la commande'}
              </button>
            </>
          )}
        </Sheet>
      )}

      {ordering && lines.length > 0 && (
        <CartSheet lines={lines} total={total} limits={limits} work={work} set={set} onClose={() => setOrdering(false)}
          onSend={async (note) => {
            if (await onSend({ lines: lines.map((l) => ({ itemId: l.id, quantity: l.quantity })), total, note })) setOrdering(false)
          }} />
      )}
    </Page>
  )
}

function useSending(send) {
  const [busy, setBusy] = useState(false)
  return [busy, async (...args) => {
    if (busy) return
    setBusy(true)
    await send(...args)
    setBusy(false)
  }]
}

const Note = ({ value, max, onChange, placeholder }) => (
  <label className="vt-field">
    <span>Message (facultatif)</span>
    <textarea rows={2} maxLength={max} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
  </label>
)

function CartSheet({ lines, total, limits, work, set, onClose, onSend }) {
  const [note, setNote] = useState('')
  const [busy, send] = useSending(onSend)
  const poor = work && work.balance !== null && total * 100 > work.balance
  return (
    <Sheet label="Ma commande" onClose={onClose}>
      <h2 className="vt-sheet-h">{work ? 'Commande de l’entreprise' : 'Ma commande'}</h2>
      <div className="vt-list">
        {lines.map((l) => (
          <div key={l.id} className="vt-row">
            <span className="vt-row-text">
              <strong>{l.name}</strong>
              <small>{usd(l.quantity * l.price)}</small>
            </span>
            <Stepper value={l.quantity} max={limits.maxQuantity} label={l.name} onChange={(n) => set(l.id, n)} />
          </div>
        ))}
        <div className="vt-row is-total"><span>Total</span><strong>{usd(total)}</strong></div>
        {work && work.balance !== null && (
          <div className="vt-row"><span>Dans la caisse</span><span className={poor ? 'vt-red' : 'vt-dim'}>{formatMoney(work.balance)}</span></div>
        )}
      </div>
      <Note value={note} max={limits.noteMax} onChange={setNote} placeholder={work ? 'Pour le fournisseur' : 'Heure de retrait, précision…'} />
      {work && !work.isLead && <p className="vt-note">Seule la direction de ton entreprise peut commander.</p>}
      <button type="button" className="vt-button" disabled={busy || poor || (work && !work.isLead)} onClick={() => send(note)}>
        {poor ? 'La caisse est trop juste' : busy ? 'Envoi…' : 'Commander'}
      </button>
      <p className="vt-note">
        {work ? 'La somme quitte la caisse maintenant. Elle revient si la commande est refusée ou annulée.' : 'Tu ne paies rien maintenant. L’entreprise prépare ta commande, puis tu la règles.'}
      </p>
    </Sheet>
  )
}

const COLORS = ['Noir', 'Blanc', 'Gris', 'Rouge', 'Bleu', 'Vert', 'Jaune', 'Orange', 'Rose', 'Violet']

function VehicleOrder({ limits, onSend }) {
  const [color, setColor] = useState('')
  const [note, setNote] = useState('')
  const [busy, send] = useSending(onSend)
  return (
    <>
      <label className="vt-field">
        <span>Couleur souhaitée</span>
        <input value={color} maxLength={limits.colorMax} placeholder="Noir mat, bleu nuit…" onChange={(e) => setColor(e.target.value)} />
      </label>
      <div className="vt-chips is-wrap">
        {COLORS.map((c) => <button key={c} type="button" className={c === color ? 'is-on' : ''} onClick={() => setColor(c)}>{c}</button>)}
      </div>
      <Note value={note} max={limits.noteMax} onChange={setNote} placeholder="Question, essai, rendez-vous…" />
      <button type="button" className="vt-button" disabled={busy || !color.trim()} onClick={() => send({ color, note })}>{busy ? 'Envoi…' : 'Commander ce véhicule'}</button>
      <p className="vt-note">Tu ne paies rien maintenant. Le vendeur prépare la plaque et les papiers, puis tu règles la facture.</p>
    </>
  )
}

function HomeOrder({ rent, limits, onSend }) {
  const [note, setNote] = useState('')
  const [busy, send] = useSending(onSend)
  return (
    <>
      <Note value={note} max={limits.noteMax} onChange={setNote} placeholder="Question, visite, rendez-vous…" />
      <button type="button" className="vt-button" disabled={busy} onClick={() => send({ note })}>{busy ? 'Envoi…' : rent ? 'Demander à louer' : 'Demander à acheter'}</button>
      <p className="vt-note">
        {rent
          ? 'Tu ne paies rien maintenant. La première facture va jusqu’à vendredi, puis le loyer est prélevé chaque vendredi sur ton compte Buckme.'
          : 'Tu ne paies rien maintenant. L’agence prépare la facture ; une fois payée, le bien est à toi et tu reçois deux clés.'}
      </p>
    </>
  )
}

// Fournisseur de mon entreprise (données de la tablette)
export function SupplierShop({ supplier, work, cart, onCart, onSend, onBack }) {
  const imported = supplier.id === 0
  return (
    <Shop title={supplier.name} back="Mon entreprise" onBack={onBack} items={supplier.items} work={work} cart={cart} onCart={onCart} onSend={onSend}
      limits={{ maxLines: work.maxLines, maxQuantity: 500, noteMax: work.noteMax }}
      head={(
        <div className="vt-shop-head">
          <div>
            <h1>{supplier.name}</h1>
            <p>{imported ? `Import, livré en ${work.importMinutes} min` : `${supplier.trade || 'Entreprise'}, livré en ${work.deliveryMinutes} min après l’envoi`}</p>
            <p>{plural(supplier.items.length, 'produit')}</p>
          </div>
        </div>
      )} />
  )
}
