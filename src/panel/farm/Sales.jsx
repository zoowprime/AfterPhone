import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Dialog } from '../common/Dialog'
import PlayerPicker from '../common/PlayerPicker'
import { Icon } from '../icons'
import { farmInvoiceCancel, farmInvoiceCreate, farmPayout, farmSales, metalInvoiceCancel, metalInvoiceCreate, metalPayout, metalSales, searchPlayers } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import { InvoicePaper } from '../viewer/Invoices'

/* =========================================
   VENTES (ferme et métallurgie : prop « trade »)
   La marchandise passe de main en main (stockage → inventaire → Donner),
   puis le vendeur fait la facture papier : elle s'affiche sur l'écran de
   l'acheteur qui paie en liquide ou par Buckme. L'argent entre dans la
   caisse de l'entreprise ; le patron le reprend sur son Buckme.
   Prix pré-remplis : conseillés par le staff, ou fixés par la direction (métallurgie).
   ========================================= */

const TRADES = {
  farm: { load: farmSales, create: farmInvoiceCreate, cancel: farmInvoiceCancel, payout: farmPayout, name: 'Ta ferme', job: 'Exploitation agricole', till: 'la caisse de la ferme', note: 'Ex. livraison du restaurant', hint: 'Les prix sont pré-remplis avec les prix conseillés ; tu peux les changer.' },
  metal: { load: metalSales, create: metalInvoiceCreate, cancel: metalInvoiceCancel, payout: metalPayout, name: 'Ta métallurgie', job: 'Métallurgie', till: 'la caisse de l’entreprise', note: 'Ex. commande du garage', hint: 'Les prix sont ceux fixés par ta direction ; tu peux les changer pour cette facture.' },
}

function NewInvoice({ t, companyId, prices, maxTotal, onClose, onDone }) {
  const [step, setStep] = useState('buyer')
  const [buyer, setBuyer] = useState(null)
  const [lines, setLines] = useState([{ itemId: prices[0]?.itemId, quantity: 1, price: prices[0]?.price || 1 }])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const priceOf = (id) => prices.find((p) => p.itemId === id)?.price || 1
  const set = (i, patch) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const used = new Set(lines.map((l) => l.itemId))
  const free = prices.filter((p) => !used.has(p.itemId))
  const total = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.price) || 0), 0)
  const valid = buyer && lines.length > 0 && lines.every((l) => l.quantity >= 1 && l.price >= 1) && total <= maxTotal

  const send = async () => {
    setBusy(true)
    setError('')
    try {
      const out = await t.create(companyId, { buyerId: buyer.id, lines: lines.map((l) => ({ ...l, quantity: Number(l.quantity), price: Number(l.price) })), note })
      onDone(out.message)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  // Aperçu de ce que l'acheteur verra
  const preview = buyer && {
    company: t.name, trade: t.job, number: 'F-…', createdAt: Date.now(), buyer: buyer.rpName || buyer.displayName, seller: 'Toi', status: 'unpaid', note,
    lines: lines.map((l) => ({ ...l, name: prices.find((p) => p.itemId === l.itemId)?.name || l.itemId, quantity: Number(l.quantity) || 0, price: Number(l.price) || 0 })),
    total: total * 100,
  }

  return (
    <Dialog
      title={step === 'buyer' ? 'Facture · acheteur' : `Facture pour ${buyer?.rpName || buyer?.displayName}`}
      icon="cash"
      onClose={onClose}
      busy={busy}
      footer={
        step === 'lines' && (
          <>
            <button type="button" className="pn-mini" onClick={() => setStep('buyer')} disabled={busy}>
              Changer d’acheteur
            </button>
            <button type="button" className="pn-button" onClick={send} disabled={busy || !valid}>
              Remettre la facture ({formatMoney(total * 100)})
            </button>
          </>
        )
      }
    >
      {step === 'buyer' ? (
        <>
          <p className="pn-muted">À qui as-tu vendu ? Donne-lui d’abord la marchandise depuis ton inventaire.</p>
          <PlayerPicker
            load={searchPlayers}
            selectedId={buyer?.id}
            onPick={(p) => {
              setBuyer(p)
              setStep('lines')
            }}
          />
        </>
      ) : (
        <>
          <ul className="pn-farm-lines">
            {lines.map((l, i) => (
              <li key={i}>
                <select
                  className="pn-input"
                  value={l.itemId}
                  onChange={(e) => set(i, { itemId: e.target.value, price: priceOf(e.target.value) })}
                  aria-label="Produit"
                >
                  {prices
                    .filter((p) => p.itemId === l.itemId || !used.has(p.itemId))
                    .map((p) => (
                      <option key={p.itemId} value={p.itemId}>
                        {p.emoji} {p.name}
                      </option>
                    ))}
                </select>
                <label>
                  <small>Qté</small>
                  <input className="pn-input" type="number" min={1} value={l.quantity} onChange={(e) => set(i, { quantity: e.target.value })} />
                </label>
                <label>
                  <small>$ l’unité</small>
                  <input className="pn-input" type="number" min={1} value={l.price} onChange={(e) => set(i, { price: e.target.value })} />
                </label>
                <button type="button" className="pn-link" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} aria-label="Retirer la ligne">
                  <Icon name="close" size={16} />
                </button>
              </li>
            ))}
          </ul>
          {free.length > 0 && (
            <button type="button" className="pn-mini" onClick={() => setLines((ls) => [...ls, { itemId: free[0].itemId, quantity: 1, price: free[0].price }])}>
              <Icon name="plus" size={14} /> Ajouter un produit
            </button>
          )}
          <label className="pn-input-wrap">
            <span className="pn-input-label">Note (facultatif)</span>
            <input className="pn-input" maxLength={200} value={note} placeholder={t.note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <p className="pn-muted">{t.hint}</p>
          {preview && (
            <div className="pn-farm-invoice-preview">
              <InvoicePaper invoice={preview} />
            </div>
          )}
          {total > maxTotal && <p className="pn-dialog-error">Une facture ne peut pas dépasser {formatMoney(maxTotal * 100)}.</p>}
          {error && <p className="pn-dialog-error">{error}</p>}
        </>
      )}
    </Dialog>
  )
}

function PayoutDialog({ t, companyId, balance, onClose, onDone }) {
  const [amount, setAmount] = useState(Math.floor(balance / 100))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const send = async () => {
    setBusy(true)
    try {
      onDone((await t.payout(companyId, Number(amount))).message)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title="Reprendre l’argent de la caisse"
      icon="bank"
      onClose={onClose}
      busy={busy}
      footer={
        <button type="button" className="pn-button" onClick={send} disabled={busy || !(amount >= 1)}>
          Verser sur mon Buckme
        </button>
      }
    >
      <p className="pn-muted">La caisse contient {formatMoney(balance)}.</p>
      <label className="pn-input-wrap">
        <span className="pn-input-label">Montant ($)</span>
        <input className="pn-input" type="number" min={1} max={Math.floor(balance / 100)} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
      </label>
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}

export default function Sales({ companyId, isBoss, onToast, trade = 'farm' }) {
  const t = TRADES[trade]
  const [data, setData] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    t.load(companyId)
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [companyId, t])
  useEffect(load, [load])

  const done = (message) => {
    setDialog(null)
    if (message) onToast?.(message)
    load()
  }
  const cancel = async (id) => {
    try {
      done((await t.cancel(companyId, id)).message)
    } catch (e) {
      onToast?.(e.message)
    }
  }

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return null

  return (
    <section className="pn-staff-card pn-farm-sales">
      <header>
        <h3>
          <Icon name="cash" size={20} /> Ventes · factures
        </h3>
        <span className="pn-badge is-good">Caisse : {formatMoney(data.balance)}</span>
      </header>
      <p className="pn-muted">
        Sors la marchandise du stockage, donne-la à l’acheteur depuis ton inventaire, puis remets-lui sa facture : elle s’affiche sur son écran et il paie en liquide ou par Buckme. L’argent arrive dans {t.till}.
      </p>
      <div className="pn-farm-sales-actions">
        <button type="button" className="pn-button" onClick={() => setDialog('new')}>
          Faire une facture
        </button>
        {isBoss && (
          <button type="button" className="pn-mini" disabled={data.balance < 100} onClick={() => setDialog('payout')}>
            Reprendre la caisse
          </button>
        )}
      </div>
      {data.invoices.length > 0 && (
        <ul className="pn-farm-recent">
          {data.invoices.slice(0, 12).map((i) => (
            <li key={i.id}>
              <span>
                {i.number} · {i.buyer}
              </span>
              <span className="pn-muted">{formatWhen(i.createdAt)}</span>
              <b>
                {formatMoney(i.total)} · <span className={i.status === 'paid' ? 'pn-farm-ok' : i.status === 'cancelled' ? 'pn-muted' : 'pn-farm-wait'}>{i.statusLabel}</span>
                {i.status === 'unpaid' && (
                  <button type="button" className="pn-link" onClick={() => cancel(i.id)}>
                    Annuler
                  </button>
                )}
              </b>
            </li>
          ))}
        </ul>
      )}
      {isBoss && data.ledger.length > 0 && (
        <details className="pn-farm-ledger">
          <summary>Journal de la caisse</summary>
          <ul className="pn-farm-recent">
            {data.ledger.map((l) => (
              <li key={l.id}>
                <span>{l.label}</span>
                <span className="pn-muted">{formatWhen(l.at)}</span>
                <b className={l.amount > 0 ? 'pn-farm-ok' : ''}>{formatMoney(l.amount, { sign: true })}</b>
              </li>
            ))}
          </ul>
        </details>
      )}

      {dialog === 'new' && <NewInvoice t={t} companyId={companyId} prices={data.prices} maxTotal={data.maxTotal} onClose={() => setDialog(null)} onDone={done} />}
      {dialog === 'payout' && <PayoutDialog t={t} companyId={companyId} balance={data.balance} onClose={() => setDialog(null)} onDone={done} />}
    </section>
  )
}
