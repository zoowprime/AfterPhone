import { useEffect, useState } from 'react'
import { ConfirmDialog } from '../common/Dialog'
import { Icon } from '../icons'
import { carePayBill, careOverview } from '../panelApi'
import { formatMoney } from '../bank/bankText'
import { formatWhen } from '../staff/staffText'
import '../hospital/Hospital.css'

/* =========================================
   SOINS ET FACTURES (côté patient)
   - Factures de l'hôpital : payées depuis le compte Buckme courant.
   - Ordonnances : ce que le médecin a prescrit à la sortie.
   ========================================= */

export default function CarePanel() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [paying, setPaying] = useState(null)
  const [toast, setToast] = useState('')

  useEffect(() => {
    careOverview()
      .then(setData)
      .catch((e) => setError(e.message))
  }, [])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>
  const unpaid = data.bills.filter((b) => b.status === 'unpaid')

  return (
    <>
      <header className="pn-page-head">
        <h1 className="pn-title pn-title-sm">
          <Icon name="medical" size={28} />
          Soins et factures
        </h1>
      </header>
      {toast && <p className="pn-notice">{toast}</p>}

      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="card" size={20} /> Factures médicales {unpaid.length > 0 && <span className="pn-badge is-warn">{unpaid.length} à payer</span>}
          </h3>
        </header>
        {data.bills.length === 0 ? (
          <p className="pn-muted pn-empty-line">Aucune facture. Tant mieux pour ta santé.</p>
        ) : (
          <ul className="pn-fi-list">
            {data.bills.map((b) => (
              <li key={b.id}>
                <span className="pn-player-names">
                  <strong>
                    {b.hospital} · {b.motif}
                  </strong>
                  <small>
                    Facture n° {b.id} · {formatWhen(b.createdAt)}
                    {b.paidAt ? ` · payée ${formatWhen(b.paidAt)}` : ''}
                  </small>
                </span>
                <b>{formatMoney(b.amount)}</b>
                {b.status === 'unpaid' ? (
                  <button type="button" className="pn-mini" onClick={() => setPaying(b)}>
                    Payer
                  </button>
                ) : (
                  <span className="pn-badge is-good">{b.statusLabel}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="idcard" size={20} /> Mes ordonnances
          </h3>
        </header>
        {data.prescriptions.length === 0 ? (
          <p className="pn-muted pn-empty-line">Aucune ordonnance pour l’instant.</p>
        ) : (
          <ul className="pn-care-rx">
            {data.prescriptions.map((p) => (
              <li key={p.fileId}>
                <small>
                  {p.hospital} · Dr {p.by || '—'} · {formatWhen(p.at)}
                </small>
                <p>{p.text}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {paying && (
        <ConfirmDialog
          title="Payer la facture"
          icon="card"
          confirmLabel={`Payer ${formatMoney(paying.amount)}`}
          onClose={() => setPaying(null)}
          onConfirm={async () => {
            const out = await carePayBill(paying.id)
            setData(out)
            setPaying(null)
            setToast(out.message)
          }}
        >
          <p>
            <strong>{formatMoney(paying.amount)}</strong> à {paying.hospital} ({paying.motif}).
          </p>
          <p className="pn-muted">Prélevé sur ton compte Buckme courant.</p>
        </ConfirmDialog>
      )}
    </>
  )
}
