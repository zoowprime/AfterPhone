import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { tradeBill, tradeBillCancel, tradeBills } from '../panelApi'
import TabletShell from './Shell'
import { Amount, BuyerField, Empty, Group, Segments, count, day, usd } from './ui'

/* =========================================
   FACTURES LIBRES, dans la tablette de TOUS les métiers
   Le vendeur écrit ce qu'il facture (consultation, dépannage, démarche…), sans produit
   du stock. Le client paie depuis son panel (viewer/Invoices.jsx), l'argent arrive dans
   la caisse de l'entreprise. Ses données sont à part, comme la caisse (OfficeApps.jsx).
   Règles : AfterBot src/trade/billing.js.
   ========================================= */

const EVERY_MS = 10000
const STATUS = { unpaid: ['À payer', 'is-pending'], paid: ['Payée', 'is-paid'], cancelled: ['Annulée', ''] }
let nextKey = 1
const emptyLine = () => ({ key: nextKey++, name: '', quantity: 1, price: '' })
const isEmpty = (l) => !l.name.trim() && !l.price
const isReady = (l) => l.name.trim().length > 1 && Number(l.price) > 0

export default function BillingApp({ companyId, run }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('new')
  const load = useCallback(() => {
    tradeBills(companyId)
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [companyId])
  // Relues régulièrement : une facture devient « Payée » sous les yeux du vendeur
  useEffect(() => {
    load()
    const t = setInterval(() => document.visibilityState === 'visible' && load(), EVERY_MS)
    return () => clearInterval(t)
  }, [load])
  const send = async (fn) => {
    const out = await run(fn)
    if (out) setData(out.billing)
    return out
  }

  if (!data) return error ? <Empty title={error} /> : <p className="dt-note">Chargement…</p>
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Factures</h1>
          <p>{data.taxRate > 0 ? `L’État prend ${data.taxRate} % de chaque facture payée, dans ta caisse. ` : ''}Un service, une prestation, un déplacement : écris-le, le client paie sur son panel</p>
        </div>
        <Segments value={tab} onChange={setTab} options={[{ id: 'new', label: 'Nouvelle' }, { id: 'list', label: 'Envoyées', count: data.invoices.filter((i) => i.status === 'unpaid').length }]} />
      </header>
      {tab === 'new' ? (
        <NewBill limits={data.limits} onSend={(body) => send(() => tradeBill(companyId, body))} onSent={() => setTab('list')} />
      ) : (
        <Group>
          {!data.invoices.length && <p className="dt-note">Aucune facture pour l’instant.</p>}
          {data.invoices.map((i) => (
            <div key={i.id} className="dt-row">
              <span className="dt-row-text">
                <strong>{i.buyer || 'Inconnu'}, {formatMoney(i.total)}</strong>
                <small>{i.lines.map((l) => (l.quantity > 1 ? `${count(l.quantity)} × ${l.name}` : l.name)).join(', ')}</small>
                <small>{day(i.createdAt)}, par {i.seller || 'Inconnu'}{i.methodLabel ? `, payée : ${i.methodLabel}` : ''}</small>
              </span>
              <span className={`dt-state ${STATUS[i.status][1]}`}>{STATUS[i.status][0]}</span>
              {i.canCancel && (
                <button type="button" className="dt-link is-red" onClick={() => send(() => tradeBillCancel(companyId, i.id))}>Annuler</button>
              )}
            </div>
          ))}
        </Group>
      )}
    </>
  )
}

function NewBill({ limits, onSend, onSent }) {
  const [buyer, setBuyer] = useState(null)
  const [lines, setLines] = useState(() => [emptyLine()])
  const [note, setNote] = useState('')
  const edit = (key, change) => setLines((all) => all.map((l) => (l.key === key ? { ...l, ...change } : l)))
  const used = lines.filter((l) => !isEmpty(l))
  const total = used.reduce((s, l) => s + l.quantity * Number(l.price), 0)
  const ready = used.length > 0 && used.every(isReady) && total <= limits.total
  const send = async () => {
    const body = { buyerId: buyer.id, lines: used.map((l) => ({ name: l.name.trim(), quantity: l.quantity, price: Number(l.price) })), note }
    if (await onSend(body)) onSent()
  }
  return (
    <div className="dt-shop">
      <div>
        <Group title="Ce que tu factures">
          {lines.map((l, i) => (
            <div key={l.key} className="dt-bill-line">
              <input className="dt-input" value={l.name} maxLength={limits.name} placeholder={i ? 'Autre ligne' : 'Exemple : déplacement'} aria-label={`Ligne ${i + 1}, ce que tu factures`} onChange={(e) => edit(l.key, { name: e.target.value })} />
              <div>
                <Amount value={l.quantity} max={limits.quantity} label={l.name || `ligne ${i + 1}`} onChange={(quantity) => edit(l.key, { quantity })} />
                <span className="dt-money">
                  <input inputMode="numeric" value={l.price} placeholder="Prix" aria-label={`Ligne ${i + 1}, prix à l’unité`} onChange={(e) => edit(l.key, { price: e.target.value.replace(/\D/g, '').slice(0, 6) })} />$
                </span>
                {lines.length > 1 && (
                  <button type="button" className="dt-link is-red" onClick={() => setLines((all) => all.filter((x) => x.key !== l.key))}>Retirer</button>
                )}
              </div>
            </div>
          ))}
          {lines.length < limits.lines && (
            <div className="dt-row">
              <button type="button" className="dt-link" onClick={() => setLines((all) => [...all, emptyLine()])}>Ajouter une ligne</button>
            </div>
          )}
        </Group>
      </div>
      <div className="dt-cart">
        <Group title="Client">
          <BuyerField picked={buyer} onPick={setBuyer} placeholder="Nom du client" />
        </Group>
        <Group title="Facture">
          <label className="dt-row is-column">
            <span>Mot pour le client</span>
            <textarea rows={2} maxLength={limits.note} value={note} placeholder="Facultatif" onChange={(e) => setNote(e.target.value)} />
          </label>
          <div className="dt-row">
            <span className="dt-row-text"><strong>Total</strong></span>
            <strong>{usd(total)}</strong>
          </div>
          {total > limits.total && <p className="dt-error">Une facture ne peut pas dépasser {usd(limits.total)}.</p>}
        </Group>
        <button type="button" className="dt-button is-full" disabled={!buyer || !ready} onClick={send}>Remettre la facture</button>
      </div>
    </div>
  )
}

// Tablette réduite à cette seule app : les banquiers, qui travaillent dans l'espace Banque
export function BillingTablet({ companyId, onClose }) {
  const load = useCallback(() => tradeBills(companyId), [companyId])
  return (
    <TabletShell label="Factures de la banque" load={load} client="billing" onClose={onClose}>
      {({ run }) => <BillingApp companyId={companyId} run={run} />}
    </TabletShell>
  )
}
