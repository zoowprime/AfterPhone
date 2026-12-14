import { useCallback, useEffect, useState } from 'react'
import { Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { hospitalBillCancel, hospitalFinance, hospitalFinanceOp } from '../panelApi'
import { formatMoney } from '../bank/bankText'
import { formatWhen } from '../staff/staffText'

/* =========================================
   GESTION DE L'HÔPITAL (directeur, ou médecin sans directeur ; secrétaire pour les factures)
   - Caisse : alimenter depuis son compte Buckme, reprendre de l'argent.
   - Approvisionnement : caisses de médicaments, fournisseurs agréés, marché noir.
   - Paie : un salaire par membre, versé d'un coup.
   - Factures : envoyées aux patients, qui paient depuis le panel.
   ========================================= */

const CHANNELS = [
  { id: 'crate', label: 'Caisses de médicaments', text: 'Cher, livré tout de suite, qualité standard. Les stupéfiants sont inscrits au registre.' },
  { id: 'supplier', label: 'Fournisseurs agréés', text: 'Ingrédients bon marché, à transformer en médicaments au labo.' },
  { id: 'black', label: 'Marché noir', text: 'Le moins cher, sans papiers. Risque d’arnaque, de produit médiocre et de signalement au Département de la Santé.' },
]

const KIND_LABELS = { fund: 'Versement', payout: 'Retrait', crate: 'Caisse', supplier: 'Fournisseur', black: 'Marché noir', payroll: 'Paie', bill: 'Facture' }

export default function Finance({ companyId, roles, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [channel, setChannel] = useState('crate')
  const [dialog, setDialog] = useState(null)

  const load = useCallback(() => {
    hospitalFinance(companyId)
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [companyId])
  useEffect(load, [load])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Ouverture des comptes…</p>

  const op = async (name, body) => {
    const out = await hospitalFinanceOp(companyId, name, body)
    setData(out)
    setDialog(null)
    onToast?.(out.message)
  }
  const cancel = async (bill) => {
    try {
      const out = await hospitalBillCancel(companyId, bill.id)
      setData(out)
      onToast?.(out.message)
    } catch (e) {
      onToast?.(e.message)
    }
  }
  const roleLabel = (id) => roles.find((r) => r.id === id)?.label || 'Sans poste'
  const payroll = data.salaries.reduce((s, x) => s + x.salary, 0)
  const items = data.catalogue[channel]

  return (
    <>
      {/* ---------- Caisse ---------- */}
      <section className="pn-staff-card pn-fi-cash">
        <div>
          <small>Caisse de l’hôpital</small>
          <strong>{formatMoney(data.balance)}</strong>
        </div>
        {data.canManage && (
          <div className="pn-staff-card-actions">
            <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'fund' })}>
              Alimenter
            </button>
            <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'payout' })} disabled={!data.balance}>
              Reprendre
            </button>
          </div>
        )}
      </section>

      {data.canManage && (
        <>
          {/* ---------- Approvisionnement ---------- */}
          <section className="pn-staff-card">
            <header>
              <h3>
                <Icon name="bag" size={20} /> Approvisionnement
              </h3>
            </header>
            <div className="pn-pt-seg">
              {CHANNELS.map((c) => (
                <button key={c.id} type="button" className={`${channel === c.id ? 'is-active' : ''} ${c.id === 'black' ? 'is-black' : ''}`} onClick={() => setChannel(c.id)}>
                  {c.label}
                </button>
              ))}
            </div>
            <p className="pn-muted">{CHANNELS.find((c) => c.id === channel).text}</p>
            <div className={`pn-fi-shop ${channel === 'black' ? 'is-black' : ''}`}>
              {items.map((it) => (
                <button key={it.id} type="button" onClick={() => setDialog({ kind: 'buy', channel, item: it })}>
                  <span>
                    <strong>{it.name}</strong>
                    {it.narcotic && <small className="pn-badge is-danger">Stupéfiant</small>}
                    {it.sensitive && <small className="pn-badge is-warn">Sensible</small>}
                  </span>
                  <b>{formatMoney(it.price)}</b>
                </button>
              ))}
            </div>
          </section>

          {/* ---------- Paie ---------- */}
          <section className="pn-staff-card">
            <header>
              <h3>
                <Icon name="cash" size={20} /> Paie
              </h3>
              <div className="pn-staff-card-actions">
                <button type="button" className="pn-mini" disabled={!payroll} onClick={() => setDialog({ kind: 'payroll', total: payroll })}>
                  Verser la paie ({formatMoney(payroll)})
                </button>
              </div>
            </header>
            <ul className="pn-fi-list">
              {data.salaries.map((m) => (
                <li key={m.id}>
                  <span className="pn-player-names">
                    <strong>{m.name}</strong>
                    <small>{roleLabel(m.role)}</small>
                  </span>
                  <b>{m.salary ? formatMoney(m.salary) : '—'}</b>
                  <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'salary', member: m })}>
                    Modifier
                  </button>
                </li>
              ))}
            </ul>
            <p className="pn-muted pn-staff-hint">La paie est versée d’un coup sur le compte Buckme de chacun. Si la caisse ne suffit pas, personne n’est payé.</p>
          </section>
        </>
      )}

      {/* ---------- Factures ---------- */}
      {data.canBill && (
        <section className="pn-staff-card">
          <header>
            <h3>
              <Icon name="card" size={20} /> Factures
            </h3>
          </header>
          {data.bills.length === 0 ? (
            <p className="pn-muted pn-empty-line">Aucune facture. On facture un patient depuis son dossier.</p>
          ) : (
            <ul className="pn-fi-list">
              {data.bills.map((b) => (
                <li key={b.id} className={`is-${b.status}`}>
                  <span className="pn-player-names">
                    <strong>
                      {b.patient} · dossier n° {b.fileId}
                    </strong>
                    <small>
                      {b.motif} · {formatWhen(b.createdAt)}
                    </small>
                  </span>
                  <b>{formatMoney(b.amount)}</b>
                  <span className={`pn-badge ${b.status === 'paid' ? 'is-good' : b.status === 'unpaid' ? 'is-warn' : 'is-dim'}`}>{b.statusLabel}</span>
                  {b.status === 'unpaid' && (
                    <button type="button" className="pn-mini" onClick={() => cancel(b)}>
                      Annuler
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* ---------- Journal ---------- */}
      {data.ledger.length > 0 && (
        <section className="pn-staff-card">
          <header>
            <h3>
              <Icon name="history" size={20} /> Journal de caisse
            </h3>
          </header>
          <ul className="pn-fi-list">
            {data.ledger.map((l) => (
              <li key={l.id}>
                <span className={`pn-fi-kind is-${l.kind}`}>{KIND_LABELS[l.kind] || l.kind}</span>
                <span className="pn-player-names">
                  <strong>{l.label}</strong>
                  <small>
                    {formatWhen(l.at)}
                    {l.actor ? ` · ${l.actor}` : ''}
                  </small>
                </span>
                <b className={l.amount < 0 ? 'is-neg' : 'is-pos'}>
                  {l.amount < 0 ? '−' : '+'} {formatMoney(Math.abs(l.amount))}
                </b>
              </li>
            ))}
          </ul>
        </section>
      )}

      {dialog && <FinanceDialog dialog={dialog} balance={data.balance} onClose={() => setDialog(null)} onOp={op} />}
    </>
  )
}

function FinanceDialog({ dialog, balance, onClose, onOp }) {
  const { kind } = dialog
  const [value, setValue] = useState(kind === 'salary' ? (dialog.member.salary || 0) / 100 : kind === 'buy' ? 5 : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const titles = {
    fund: 'Alimenter la caisse',
    payout: 'Reprendre de la caisse',
    salary: kind === 'salary' ? `Salaire · ${dialog.member.name}` : '',
    payroll: 'Verser la paie',
    buy: kind === 'buy' ? `Commander · ${dialog.item.name}` : '',
  }
  const total = kind === 'buy' ? dialog.item.price * (Number(value) || 0) : 0
  const save = async () => {
    setBusy(true)
    try {
      if (kind === 'fund' || kind === 'payout') await onOp(kind, { amount: Number(value) })
      else if (kind === 'salary') await onOp('salary', { memberId: dialog.member.id, amount: Number(value) || 0 })
      else if (kind === 'payroll') await onOp('payroll')
      else await onOp('buy', { channel: dialog.channel, itemId: dialog.item.id, quantity: Number(value) })
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={titles[kind]}
      icon={kind === 'buy' ? 'bag' : 'cash'}
      tone={kind === 'buy' && dialog.channel === 'black' ? 'danger' : ''}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={save} disabled={busy || (kind !== 'payroll' && kind !== 'salary' && !(Number(value) > 0))}>
            {busy ? 'Un instant…' : kind === 'buy' ? `Payer ${formatMoney(total)}` : kind === 'payroll' ? 'Verser' : 'Valider'}
          </button>
        </>
      }
    >
      {kind === 'payroll' ? (
        <p>
          Verser <strong>{formatMoney(dialog.total)}</strong> de salaires depuis la caisse ({formatMoney(balance)} disponibles) ?
        </p>
      ) : (
        <label className="pn-input-wrap">
          <span className="pn-input-label">{kind === 'buy' ? `Quantité (1 à 50) · ${formatMoney(dialog.item.price)} l’unité` : kind === 'salary' ? 'Salaire par paie ($, 0 pour aucun)' : 'Montant ($)'}</span>
          <input className="pn-input" type="number" min={kind === 'salary' ? 0 : 1} max={kind === 'buy' ? 50 : undefined} value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
        </label>
      )}
      {kind === 'fund' && <p className="pn-muted">L’argent part de ton compte Buckme vers la caisse de l’hôpital.</p>}
      {kind === 'payout' && <p className="pn-muted">L’argent part de la caisse ({formatMoney(balance)}) vers ton compte Buckme.</p>}
      {kind === 'buy' && dialog.channel === 'black' && (
        <p className="pn-staff-warning">
          <Icon name="warning" size={18} />
          <span>Aucune garantie : le vendeur peut disparaître avec l’argent, le produit peut être médiocre, et l’achat peut remonter au Département de la Santé.</span>
        </p>
      )}
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}
