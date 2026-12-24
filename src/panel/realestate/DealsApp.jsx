import { useState } from 'react'
import { estateDeal, estateDealAct } from '../panelApi'
import { RefuseSheet } from '../tablet/ClientOrders'
import { BuyerField, Empty, Group, Segments, Sheet, day, usd } from '../tablet/ui'
import PropertyImage from './PropertyImage'
import { Thumb, friday } from './parts'

/* =========================================
   APP DEMANDES : ce que les clients demandent, et les factures de l'agence
   Préparer = la facture part au client ; payée, tout se fait seul (clés, bail, propriétaire).
   preset : { kind, propertyId }, une vente ou une location commencée depuis un bien.
   ========================================= */

const STATUS = { asked: 'En attente', billed: 'À payer', paid: 'Payée', refused: 'Refusée', cancelled: 'Annulée' }
const TONE = { asked: 'pending', billed: 'pending', paid: 'paid' }

export default function DealsApp({ data, companyId, run, preset }) {
  const [tab, setTab] = useState(preset ? 'new' : 'list')
  const [refusing, setRefusing] = useState(null)
  const [preparing, setPreparing] = useState(null)
  const act = (d, op, body) => run(() => estateDealAct(companyId, d.id, op, body))
  const asked = data.deals.filter((d) => d.status === 'asked')
  const billed = data.deals.filter((d) => d.status === 'billed')
  const past = data.deals.filter((d) => !['asked', 'billed'].includes(d.status))
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Demandes</h1>
          <p>Ventes, locations, clés et serrures</p>
        </div>
        <Segments value={tab} onChange={setTab} options={[{ id: 'list', label: 'Demandes', count: asked.length }, { id: 'new', label: 'Nouvelle facture' }]} />
      </header>
      {tab === 'new' && <NewDeal data={data} companyId={companyId} run={run} preset={preset} onDone={() => setTab('list')} />}
      {tab === 'list' && (
        <>
          {!data.deals.length && <Empty title="Aucune demande">Les clients voient tes biens dans l’annuaire des métiers et dans l’app Vitrine de leur téléphone, quand l’agence est ouverte.</Empty>}
          {asked.length > 0 && (
            <Group title="À traiter">
              {asked.map((d) => (
                <Deal key={d.id} d={d}>
                  <span className="dt-buttons">
                    <button type="button" className="dt-button is-soft" onClick={() => setRefusing(d)}>Refuser</button>
                    <button type="button" className="dt-button" onClick={() => setPreparing(d)}>Préparer</button>
                  </span>
                </Deal>
              ))}
            </Group>
          )}
          {billed.length > 0 && (
            <Group title="Factures à payer" note="Le bien est retenu tant que la facture n’est pas payée ou annulée.">
              {billed.map((d) => (
                <Deal key={d.id} d={d}>
                  {d.canCancel && <button type="button" className="dt-link is-red" onClick={() => act(d, 'cancel')}>Annuler</button>}
                </Deal>
              ))}
            </Group>
          )}
          {past.length > 0 && <Group title="Historique">{past.map((d) => <Deal key={d.id} d={d} />)}</Group>}
        </>
      )}
      {refusing && <RefuseSheet text={`${refusing.client} n’a rien payé.`} max={200} onClose={() => setRefusing(null)} onRefuse={(answer) => act(refusing, 'refuse', { answer })} />}
      {preparing && <PrepareSheet d={preparing} data={data} onClose={() => setPreparing(null)} onSend={(price) => act(preparing, 'prepare', { price })} />}
    </>
  )
}

const what = (d) => (d.kind === 'keys' ? `${d.quantity} double${d.quantity > 1 ? 's' : ''} de clé` : d.kindName)
const priceOf = (d) => (d.kind === 'rent' ? `${usd(d.price)} par semaine` : usd(d.amount))

function Deal({ d, children }) {
  return (
    <article className="dt-order">
      <header>
        <span>
          <strong>{d.client}</strong>
          <small>{what(d)}, {day(d.createdAt)}</small>
        </span>
        <span className={`dt-state is-${TONE[d.status] || d.status}`}>{STATUS[d.status]}</span>
      </header>
      <ul className="dt-lines">
        <li>{d.property.name}, {d.property.area}</li>
        {d.kind === 'rent' && d.until && <li>{usd(d.amount)} jusqu’au {friday(d.until)}</li>}
      </ul>
      {d.note && <p>Message : {d.note}</p>}
      {d.answer && <p>Réponse : {d.answer}</p>}
      <header>
        <strong>{priceOf(d)}</strong>
        {children}
      </header>
    </article>
  )
}

const digits = (text) => text.replace(/\D/g, '').slice(0, 8)
const firstWeek = (data, rent) => Math.max(1, Math.ceil((rent * data.firstWeek) / 7))

// Prix (négociable par la direction) et total de la facture
function PriceGroup({ data, kind, quantity = 1, base, price, onPrice }) {
  const amount = Number(price ?? base) || 0
  return (
    <Group title="Prix" note={data.me.isLead ? '' : 'Seule la direction peut changer le prix.'}>
      <label className="dt-row">
        <span className="dt-row-text">{kind === 'rent' ? 'Loyer par semaine' : kind === 'keys' ? 'Prix d’une clé' : 'Prix'}</span>
        <span className="dt-money">
          <input inputMode="numeric" value={price ?? String(base ?? '')} placeholder="0" disabled={!data.me.isLead || base === undefined} onChange={(e) => onPrice(digits(e.target.value))} />$
        </span>
      </label>
      <div className="dt-row">
        <span className="dt-row-text">{kind === 'rent' ? `Facture, ${data.firstWeek} jour${data.firstWeek > 1 ? 's' : ''} jusqu’à vendredi` : 'Facture'}</span>
        <strong>{usd(kind === 'rent' ? (amount ? firstWeek(data, amount) : 0) : amount * quantity)}</strong>
      </div>
    </Group>
  )
}

function PrepareSheet({ d, data, onClose, onSend }) {
  const [price, setPrice] = useState(null)
  const send = async () => {
    if (await onSend(Number(price ?? d.price))) onClose()
  }
  const missing = (d.kind === 'keys' || d.kind === 'lock') && data.parts[d.kind] < d.quantity
  return (
    <Sheet label="Préparer la facture" onClose={onClose}>
      <div className="dt-sheet-body">
        <div className="dt-title">
          <h2>{what(d)}</h2>
        </div>
        <p className="dt-text">{d.property.name}, pour {d.client}</p>
        <div className="dt-buttons" />
        <PriceGroup data={data} kind={d.kind} quantity={d.quantity} base={d.price} price={price} onPrice={setPrice} />
        {missing && <p className="dt-note">Il en reste {data.parts[d.kind]} dans la réserve : commande {d.kind === 'keys' ? 'des clés vierges' : 'une serrure'} à la métallurgie, app Fournisseurs.</p>}
        <button type="button" className="dt-button is-full" disabled={missing || !Number(price ?? d.price)} onClick={send}>Remettre la facture</button>
      </div>
    </Sheet>
  )
}

function NewDeal({ data, companyId, run, preset, onDone }) {
  const [kind, setKind] = useState(preset?.kind === 'rent' ? 'rent' : 'buy')
  const [propertyId, setPropertyId] = useState(preset?.propertyId || null)
  const [client, setClient] = useState(null)
  const [price, setPrice] = useState(null)
  const offers = data.properties.filter((p) => p.free && !p.hidden && (kind === 'buy' ? p.forSale : p.forRent))
  const p = offers.find((x) => x.id === propertyId)
  const base = p && (kind === 'buy' ? p.sale : p.rent)
  const send = async () => {
    if (await run(() => estateDeal(companyId, { kind, propertyId: p.id, clientId: client.id, price: Number(price ?? base) }))) onDone()
  }
  return (
    <div className="dt-sale">
      <div>
        <Group title="Opération" note="Pour une clé ou une serrure, passe par l’app Clés.">
          <div className="dt-row">
            <Segments value={kind} onChange={(k) => { setKind(k); setPrice(null) }} options={[{ id: 'buy', label: 'Vente' }, { id: 'rent', label: 'Location' }]} />
          </div>
        </Group>
        <Group title="Bien">
          {!offers.length && <p className="dt-note">Aucun bien libre {kind === 'buy' ? 'à vendre' : 'à louer'}.</p>}
          {p && (
            <div className="dt-row">
              <Thumb p={p} />
              <span className="dt-row-text">
                <strong>{p.name}</strong>
                <small>{p.typeName}, {p.area}</small>
              </span>
              <button type="button" className="dt-link" onClick={() => { setPropertyId(null); setPrice(null) }}>Changer</button>
            </div>
          )}
          {!p && offers.length > 0 && (
            <div className="dt-strip">
              {offers.map((x) => (
                <button key={x.id} type="button" className="dt-choice" onClick={() => { setPropertyId(x.id); setPrice(null) }}>
                  <PropertyImage p={x} />
                  <span>{x.name}, {x.area}</span>
                </button>
              ))}
            </div>
          )}
        </Group>
      </div>
      <div>
        <Group title="Client">
          <BuyerField picked={client} onPick={setClient} />
        </Group>
        <PriceGroup data={data} kind={kind} base={base} price={price} onPrice={setPrice} />
        <button type="button" className="dt-button is-full" disabled={!p || !client || !Number(price ?? base)} onClick={send}>Remettre la facture</button>
        <p className="dt-note">{kind === 'buy' ? 'Dès le paiement, le client est propriétaire et reçoit deux clés.' : 'Dès le paiement, le bail commence et le client reçoit deux clés. Le loyer est ensuite prélevé chaque vendredi.'}</p>
      </div>
    </div>
  )
}
