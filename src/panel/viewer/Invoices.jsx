import { useCallback, useEffect, useRef, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Icon } from '../icons'
import { dismissInvoice, loadInvoices, payInvoice } from '../panelApi'
import FloatingViewer from './FloatingViewer'
import './Invoices.css'

/* =========================================
   FACTURES PAPIER REÇUES (ventes des fermes et des métallurgies)
   Un vendeur fait une facture : elle s'affiche ici en grand, comme un papier
   qu'on montre. « Payer » : liquide ou Buckme (choix du compte s'il y en a
   plusieurs). Fermer sans payer : la facture reste à payer, on la retrouve
   depuis l'objet « Facture » de l'inventaire (« Lire mes factures »).
   Le panel vérifie toutes les 5 secondes, seulement quand la page est visible.
   Règles : AfterBot src/farm/invoices.js.
   ========================================= */

const EVERY_MS = 5000

function when(ms) {
  return new Date(ms).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

// Le papier lui-même
export function InvoicePaper({ invoice }) {
  return (
    <div className={`pn-invoice-paper is-${invoice.status}`}>
      <header>
        <div>
          <strong>{invoice.company}</strong>
          {invoice.trade && <small>{invoice.trade}</small>}
        </div>
        <div className="pn-invoice-ref">
          <span>FACTURE</span>
          <small>{invoice.number}</small>
          <small>{when(invoice.createdAt)}</small>
        </div>
      </header>
      <p className="pn-invoice-to">
        Doit : <b>{invoice.buyer}</b>
      </p>
      <table>
        <thead>
          <tr>
            <th>Désignation</th>
            <th>Qté</th>
            <th>P.U.</th>
            <th>Montant</th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((l) => (
            <tr key={l.itemId}>
              <td>{l.name}</td>
              <td>{l.quantity}</td>
              <td>{formatMoney(l.price * 100)}</td>
              <td>{formatMoney(l.price * l.quantity * 100)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="pn-invoice-total">
        Total <b>{formatMoney(invoice.total)}</b>
      </p>
      {invoice.note && <p className="pn-invoice-note">« {invoice.note} »</p>}
      <footer>
        <span>Vendeur : {invoice.seller}</span>
        <span className="pn-invoice-sign">{invoice.seller}</span>
      </footer>
      {invoice.status !== 'unpaid' && (
        <span className="pn-invoice-stamp">
          {invoice.status === 'paid' ? 'PAYÉE' : 'ANNULÉE'}
          {invoice.status === 'paid' && invoice.methodLabel && <small>{invoice.methodLabel}</small>}
        </span>
      )}
    </div>
  )
}

function PayChoices({ invoice, options, busy, onPay }) {
  const choices = [
    { key: 'cash', label: 'Liquide', sub: `${formatMoney(options.cash)} sur toi`, icon: 'cash', ok: options.cash >= invoice.total },
    ...options.accounts.map((a) => ({
      key: a.key,
      label: a.label,
      sub: a.frozen ? 'Compte gelé' : `Solde : ${formatMoney(a.balance)}`,
      icon: 'card',
      ok: !a.frozen && a.balance >= invoice.total,
    })),
  ]
  return (
    <div className="pn-invoice-pay">
      <p>Payer {formatMoney(invoice.total)} avec :</p>
      {choices.map((c) => (
        <button key={c.key} type="button" disabled={busy || !c.ok} onClick={() => onPay(c.key)}>
          <Icon name={c.icon} size={20} />
          <span>
            <strong>{c.label}</strong>
            <small>{c.ok ? c.sub : `${c.sub} · pas assez`}</small>
          </span>
        </button>
      ))}
      {options.accounts.length === 0 && <small className="pn-muted">Pas de compte Buckme ouvert : paiement en liquide seulement.</small>}
    </div>
  )
}

function Invoices() {
  const [data, setData] = useState(null)
  const [openId, setOpenId] = useState(null) // facture ouverte
  const [list, setList] = useState(false) // liste « mes factures »
  const [paying, setPaying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const closed = useRef(new Set()) // fermées ici (le serveur peut répondre avant d'avoir noté)

  const refresh = useCallback(() => {
    if (document.visibilityState !== 'visible') return Promise.resolve()
    return loadInvoices()
      .then((d) => {
        setData(d)
        // Nouvelle facture à payer : elle s'ouvre toute seule
        setOpenId((cur) => cur ?? d.popup.find((i) => !closed.current.has(i.id))?.id ?? null)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    refresh()
    const timer = setInterval(refresh, EVERY_MS)
    const open = () => {
      setList(true)
      refresh()
    }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('pn-invoices-open', open)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('pn-invoices-open', open)
    }
  }, [refresh])

  const invoice = data?.invoices.find((i) => i.id === openId)

  const close = () => {
    if (invoice?.status === 'unpaid') {
      closed.current.add(invoice.id)
      dismissInvoice(invoice.id).catch(() => {})
    }
    setOpenId(null)
    setPaying(false)
    setMessage('')
  }

  const pay = async (method) => {
    setBusy(true)
    setMessage('')
    try {
      const out = await payInvoice(invoice.id, method)
      setMessage(out.message)
      setPaying(false)
      await refresh()
    } catch (e) {
      setMessage(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (invoice) {
    const others = data.popup.filter((i) => i.id !== invoice.id && !closed.current.has(i.id)).length
    return (
      <FloatingViewer key={invoice.id} wide visual={<InvoicePaper invoice={invoice} />} title={`Facture ${invoice.company}`} subtitle={invoice.statusLabel} onClose={close}>
        {message && <p className="pn-viewer-desc">{message}</p>}
        {invoice.status === 'unpaid' &&
          (paying ? (
            <PayChoices invoice={invoice} options={data.options} busy={busy} onPay={pay} />
          ) : (
            <div className="pn-viewer-actions">
              <button type="button" className="pn-action" onClick={() => setPaying(true)}>
                <Icon name="cash" size={20} />
                Payer {formatMoney(invoice.total)}
              </button>
            </div>
          ))}
        <p className="pn-viewer-note">
          Faite par <strong>{invoice.seller}</strong>
          {others > 0 && <> · encore {others} facture{others > 1 ? 's' : ''} à voir</>}
        </p>
      </FloatingViewer>
    )
  }

  if (list && data) {
    return (
      <FloatingViewer visual={<span className="pn-invoice-icon">🧾</span>} title="Mes factures" subtitle="Achats dans les entreprises" onClose={() => setList(false)}>
        {data.invoices.length === 0 && <p className="pn-viewer-desc">Aucune facture.</p>}
        <ul className="pn-invoice-list">
          {data.invoices.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                onClick={() => {
                  setList(false)
                  setOpenId(i.id)
                }}
              >
                <span>
                  <strong>{i.company}</strong>
                  <small>
                    {i.number} · {when(i.createdAt)}
                  </small>
                </span>
                <b>{formatMoney(i.total)}</b>
                <em className={`pn-badge ${i.status === 'paid' ? 'is-good' : 'is-warn'}`}>{i.statusLabel}</em>
              </button>
            </li>
          ))}
        </ul>
      </FloatingViewer>
    )
  }

  return null
}

export default Invoices
