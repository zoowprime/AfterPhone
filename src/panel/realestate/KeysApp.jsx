import { useState } from 'react'
import { estateDeal, estateServices } from '../panelApi'
import { Amount, Empty, Group, SearchField, Segments, Sheet, plain, usd } from '../tablet/ui'
import { Thumb } from './parts'

/* =========================================
   APP CLÉS : faire un double, changer une serrure
   Les pièces (clé vierge, serrure) viennent de la réserve, livrées par la métallurgie.
   Ici : les locataires de l'agence et tous les propriétaires de la ville.
   ========================================= */

export default function KeysApp({ data, companyId, run, onSupplies }) {
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState(null)
  const words = plain(query.trim())
  const all = [
    ...data.properties.filter((p) => p.lease).map((p) => ({ ...p, who: p.lease.tenant, whoId: p.lease.tenantId, role: 'locataire' })),
    ...data.owners.map((p) => ({ ...p, who: p.owner, whoId: p.ownerId, role: 'propriétaire' })),
  ]
  const list = all.filter((p) => !words || plain(`${p.who} ${p.name} ${p.area}`).includes(words))
  const p = all.find((x) => x.id === openId)
  const low = !data.parts.keys || !data.parts.lock
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Clés et serrures</h1>
          <p>Seul l’occupant achète une clé, puis il la donne à qui il veut</p>
        </div>
      </header>
      <Group title="Dans la réserve" note={low ? 'Sans clé vierge ni serrure, tu ne peux pas facturer. La métallurgie en fabrique.' : ''}>
        <div className="dt-row">
          <span className="dt-row-text">Clés vierges</span>
          <strong>{data.parts.keys}</strong>
        </div>
        <div className="dt-row">
          <span className="dt-row-text">Serrures</span>
          <strong>{data.parts.lock}</strong>
        </div>
        <div className="dt-row">
          <button type="button" className="dt-link" onClick={onSupplies}>Voir les fournisseurs</button>
        </div>
      </Group>
      {data.me.isLead ? <Prices key={`${data.services.keys}-${data.services.lock}`} services={data.services} onSave={(body) => run(() => estateServices(companyId, body))} /> : (
        <p className="dt-note">Double de clé : {usd(data.services.keys)}. Changement de serrure : {usd(data.services.lock)}.</p>
      )}
      <Group title="Occupants">
        <div className="dt-row">
          <SearchField value={query} onChange={setQuery} placeholder="Nom, bien ou quartier" />
        </div>
        {list.map((x) => (
          <button key={x.id} type="button" className="dt-row is-button" onClick={() => setOpenId(x.id)}>
            <Thumb p={x} />
            <span className="dt-row-text">
              <strong>{x.who}</strong>
              <small>{x.name}, {x.area}, {x.role}</small>
            </span>
          </button>
        ))}
        {!list.length && <Empty title={all.length ? 'Aucun résultat' : 'Personne n’habite encore ici'} />}
      </Group>
      {p && (
        <ServiceSheet p={p} data={data} onClose={() => setOpenId(null)}
          onSend={(body) => run(() => estateDeal(companyId, { ...body, propertyId: p.id, clientId: p.whoId }))} />
      )}
    </>
  )
}

const digits = (text) => text.replace(/\D/g, '').slice(0, 6)

function Prices({ services, onSave }) {
  const [keys, setKeys] = useState(String(services.keys))
  const [lock, setLock] = useState(String(services.lock))
  const changed = Number(keys) !== services.keys || Number(lock) !== services.lock
  return (
    <Group title="Nos prix" note="Vide : prix conseillé.">
      <label className="dt-row">
        <span className="dt-row-text">Double de clé</span>
        <span className="dt-money"><input inputMode="numeric" value={keys} onChange={(e) => setKeys(digits(e.target.value))} />$</span>
      </label>
      <label className="dt-row">
        <span className="dt-row-text">Changement de serrure</span>
        <span className="dt-money"><input inputMode="numeric" value={lock} onChange={(e) => setLock(digits(e.target.value))} />$</span>
      </label>
      {changed && (
        <div className="dt-row">
          <button type="button" className="dt-button is-full" onClick={() => onSave({ keys: keys || null, lock: lock || null })}>Enregistrer</button>
        </div>
      )}
    </Group>
  )
}

function ServiceSheet({ p, data, onClose, onSend }) {
  const [kind, setKind] = useState('keys')
  const [quantity, setQuantity] = useState(1)
  const n = kind === 'keys' ? quantity : 1
  const missing = data.parts[kind] < n
  const send = async () => {
    if (await onSend({ kind, quantity: n })) onClose()
  }
  return (
    <Sheet label={p.name} onClose={onClose}>
      <div className="dt-sheet-body">
        <div className="dt-title">
          <h2>{p.name}</h2>
        </div>
        <p className="dt-text">{p.who}, {p.role}</p>
        <div className="dt-buttons" />
        <Group note={kind === 'lock' ? 'Toutes les clés actuelles ne marcheront plus. Le client en reçoit deux neuves.' : ''}>
          <div className="dt-row">
            <Segments value={kind} onChange={setKind} options={[{ id: 'keys', label: 'Doubles de clé' }, { id: 'lock', label: 'Serrure' }]} />
          </div>
          {kind === 'keys' && (
            <div className="dt-row">
              <span className="dt-row-text">Combien ?</span>
              <Amount value={quantity} max={data.maxKeys} label="clés" onChange={setQuantity} />
            </div>
          )}
          <div className="dt-row">
            <span className="dt-row-text">Facture</span>
            <strong>{usd(data.services[kind] * n)}</strong>
          </div>
        </Group>
        <button type="button" className="dt-button is-full" disabled={missing} onClick={send}>
          {missing ? `Il en reste ${data.parts[kind]} dans la réserve` : 'Remettre la facture'}
        </button>
      </div>
    </Sheet>
  )
}
