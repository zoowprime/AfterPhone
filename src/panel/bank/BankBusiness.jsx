import { useEffect, useState } from 'react'
import { ConfirmDialog, Dialog } from '../common/Dialog'
import PlayerPicker from '../common/PlayerPicker'
import { Icon } from '../icons'
import { bankBusiness, bankBusinessAction, bankEscrow, bankEscrowAction, bankPlayers, bankServices } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import { PLAN_SHORT, PLAN_TONES, dayText, formatMoney, spacedAccount } from './bankText'

/* =========================================
   SERVICES AUX ENTREPRISES ET SÉQUESTRE (catégorie Banque)
   - Onglet « Services » : séquestres en cours, factures à encaisser,
     lignes de trésorerie ouvertes
   - Fiche client : outils de chaque entreprise du client (paie groupée,
     factures, trésorerie) + ses séquestres et factures à payer
   ========================================= */


function Pill({ tone, children }) {
  return <span className={`pn-plan-pill ${tone}`}>{children}</span>
}

const INVOICE_STATUS = {
  open: ['En attente', 'is-warn'],
  factored: ['Affacturée', 'is-premium'],
  paid: ['Payée', 'is-ok'],
  cancelled: ['Annulée', 'is-dim'],
}

/* ---------- Onglet Services ---------- */
export default function BankServicesTab({ access, onOpenClient, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const [dialog, setDialog] = useState(null)
  useEffect(() => {
    bankServices()
      .then((d) => setData(d.services))
      .catch((e) => setError(e.message))
  }, [version])
  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>
  const refresh = () => setVersion((v) => v + 1)
  const canOperate = access.can.operate

  return (
    <div className="pn-bank-overview">
      <section className="pn-staff-card pn-bank-card">
        <header>
          <h3>
            <Icon name="lock" size={20} /> Séquestres en cours
          </h3>
          <span className="pn-badge">{data.escrows.length}</span>
        </header>
        {data.escrows.length === 0 ? (
          <p className="pn-muted pn-empty-line">Aucun séquestre en cours. Il s’ouvre depuis la fiche de l’acheteur.</p>
        ) : (
          <EscrowList list={data.escrows} canOperate={canOperate} onOpenClient={onOpenClient} onAction={(e, op) => setDialog({ kind: 'escrow', e, op })} />
        )}
      </section>

      <section className="pn-staff-card pn-bank-card">
        <header>
          <h3>
            <Icon name="history" size={20} /> Factures à encaisser
          </h3>
          <span className="pn-badge">{formatMoney(data.invoices.reduce((s, i) => s + i.amount, 0))}</span>
        </header>
        {data.invoices.length === 0 ? (
          <p className="pn-muted pn-empty-line">Aucune facture en attente.</p>
        ) : (
          <InvoiceList list={data.invoices} showIssuer canOperate={canOperate} onAction={(i, op) => setDialog({ kind: 'invoice', i, op })} />
        )}
      </section>

      <section className="pn-staff-card pn-bank-card">
        <header>
          <h3>
            <Icon name="briefcase" size={20} /> Lignes de trésorerie
          </h3>
        </header>
        {data.lines.length === 0 ? (
          <p className="pn-muted pn-empty-line">Aucune ligne ouverte. Elle s’ouvre depuis la fiche du patron, dans les outils de son entreprise.</p>
        ) : (
          <ul className="pn-bank-loans">
            {data.lines.map((l) => (
              <li key={l.key}>
                <button type="button" className="pn-bank-loan-row" onClick={() => l.ownerId && onOpenClient(l.ownerId)}>
                  <span className="pn-bank-loan-main">
                    <strong>{l.name}</strong>
                    <small>
                      {String(l.rate).replace('.', ',')} % par semaine sur l’utilisé · coût cette semaine {formatMoney(l.weeklyCost)}
                    </small>
                  </span>
                  <span className="pn-bank-loan-side">
                    <strong>{formatMoney(l.used)}</strong>
                    <small>sur {formatMoney(l.limit)}</small>
                  </span>
                  <Pill tone={l.used > l.limit ? 'is-danger' : 'is-ok'}>{l.used > l.limit ? 'Dépassée' : 'OK'}</Pill>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="pn-muted pn-bank-hint">
        Commissions : séquestre {data.rates.escrowPct} %, facture payée {data.rates.invoiceFeePct} %, affacturage {data.rates.factoringPct} %. Un séquestre
        sans suite depuis {data.rates.escrowAlertHours} h est signalé.
      </p>

      {dialog?.kind === 'escrow' && (
        <EscrowDialog e={dialog.e} op={dialog.op} onClose={() => setDialog(null)} onDone={(m) => (setDialog(null), onToast(m), refresh())} />
      )}
      {dialog?.kind === 'invoice' && (
        <InvoiceDialog i={dialog.i} op={dialog.op} onClose={() => setDialog(null)} onDone={(m) => (setDialog(null), onToast(m), refresh())} />
      )}
    </div>
  )
}

function EscrowList({ list, canOperate, onOpenClient, onAction }) {
  return (
    <ul className="pn-bank-loans">
      {list.map((e) => (
        <li key={e.id} className="pn-bank-service">
          <div className="pn-bank-loan-main">
            <strong>
              n°{e.id} · {e.object}
            </strong>
            <small>
              {onOpenClient ? (
                <button type="button" className="pn-link" onClick={() => onOpenClient(e.buyerId)}>
                  {e.buyerName}
                </button>
              ) : (
                e.buyerName
              )}{' '}
              → {e.sellerName} · ouvert le {formatWhen(e.createdAt)}
            </small>
          </div>
          <div className="pn-bank-loan-side">
            <strong>{formatMoney(e.amount)}</strong>
            <small>commission {formatMoney(e.fee)}</small>
          </div>
          {e.status === 'held' ? (
            <>
              {e.overdue && <Pill tone="is-danger">Plus de 72 h</Pill>}
              {canOperate && (
                <div className="pn-staff-buttons">
                  <button type="button" className="pn-mini" onClick={() => onAction(e, 'release')}>
                    <Icon name="check" size={16} /> Libérer
                  </button>
                  <button type="button" className="pn-mini is-danger" onClick={() => onAction(e, 'cancel')}>
                    Annuler
                  </button>
                </div>
              )}
            </>
          ) : (
            <Pill tone={e.status === 'released' ? 'is-ok' : 'is-dim'}>{e.status === 'released' ? 'Libéré' : 'Annulé'}</Pill>
          )}
        </li>
      ))}
    </ul>
  )
}

function InvoiceList({ list, showIssuer = false, canOperate, onAction }) {
  return (
    <ul className="pn-bank-loans">
      {list.map((i) => {
        const [label, tone] = INVOICE_STATUS[i.status] || ['', '']
        return (
          <li key={i.id} className="pn-bank-service">
            <div className="pn-bank-loan-main">
              <strong>
                n°{i.id} · {showIssuer ? `${i.issuerName} → ` : ''}
                {i.payerName}
              </strong>
              <small>
                {i.motif || 'Sans motif'} · échéance {dayText(i.dueAt)}
              </small>
            </div>
            <div className="pn-bank-loan-side">
              <strong>{formatMoney(i.amount)}</strong>
            </div>
            <Pill tone={i.late ? 'is-danger' : tone}>{i.late ? 'En retard' : label}</Pill>
            {canOperate && ['open', 'factored'].includes(i.status) && (
              <div className="pn-staff-buttons">
                <button type="button" className="pn-mini" onClick={() => onAction(i, 'collect')}>
                  Encaisser
                </button>
                {i.status === 'open' && (
                  <>
                    <button type="button" className="pn-mini" onClick={() => onAction(i, 'factor')}>
                      Affacturer
                    </button>
                    <button type="button" className="pn-mini is-danger" onClick={() => onAction(i, 'cancel')}>
                      Annuler
                    </button>
                  </>
                )}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function EscrowDialog({ e, op, onClose, onDone }) {
  const [keepFee, setKeepFee] = useState(false)
  const release = op === 'release'
  return (
    <ConfirmDialog
      title={release ? `Libérer le séquestre n°${e.id}` : `Annuler le séquestre n°${e.id}`}
      icon={release ? 'check' : 'undo'}
      tone={release ? '' : 'danger'}
      confirmLabel={release ? `Verser ${formatMoney(e.amount - e.fee)} au vendeur` : 'Rembourser l’acheteur'}
      motif={release ? 'optional' : 'required'}
      motifPlaceholder={release ? 'ex : livraison confirmée en RP' : 'ex : vendeur absent, litige'}
      onClose={onClose}
      onConfirm={(note) => bankEscrowAction(e.id, op, { note, keepFee }).then((o) => onDone(o.message))}
      extra={
        !release && (
          <label className="pn-check">
            <input type="checkbox" checked={keepFee} onChange={(ev) => setKeepFee(ev.target.checked)} />
            <span>L’acheteur est fautif : la banque garde sa commission ({formatMoney(e.fee)}).</span>
          </label>
        )
      }
    >
      <p>
        {e.object} · {e.buyerName} → {e.sellerName}.{' '}
        {release ? 'À faire seulement quand la livraison est confirmée en RP.' : `${formatMoney(keepFee ? e.amount - e.fee : e.amount)} reviennent à l’acheteur.`}
      </p>
    </ConfirmDialog>
  )
}

function InvoiceDialog({ i, op, onClose, onDone }) {
  const texts = {
    collect: [
      'Encaisser la facture',
      i.status === 'factored'
        ? `${formatMoney(i.amount)} sont pris chez ${i.payerName} et reviennent à la banque (facture affacturée).`
        : `${formatMoney(i.amount)} sont pris chez ${i.payerName} ; ${i.issuerName} reçoit le montant moins 1 %.`,
    ],
    factor: ['Affacturer la facture', `La banque paie tout de suite ${i.issuerName} (moins 5 %) puis se charge de relancer ${i.payerName}.`],
    cancel: ['Annuler la facture', 'La facture disparaît, rien n’est prélevé.'],
  }
  const [title, body] = texts[op]
  return (
    <ConfirmDialog
      title={`${title} n°${i.id}`}
      icon={op === 'cancel' ? 'trash' : 'cash'}
      tone={op === 'cancel' ? 'danger' : ''}
      confirmLabel={title}
      motif="optional"
      onClose={onClose}
      onConfirm={(note) => bankBusinessAction(i.issuerKey, 'invoice', { op, id: i.id, note }).then((o) => onDone(o.message))}
    >
      <p>{body}</p>
    </ConfirmDialog>
  )
}

/* ---------- Fiche client : entreprises, séquestres, factures à payer ---------- */
export function ClientBusiness({ client, access, canOperate, onToast, onReload }) {
  const [open, setOpen] = useState(null)
  const [dialog, setDialog] = useState(null)
  const businesses = client.businesses || []
  const escrows = client.escrows || []
  const toPay = client.invoicesToPay || []
  const done = (m) => {
    setDialog(null)
    onToast(m)
    onReload()
  }

  return (
    <section className="pn-staff-card pn-bank-card">
      <header>
        <h3>
          <Icon name="briefcase" size={20} /> Entreprises et séquestre
        </h3>
        {canOperate && client.opened && (
          <div className="pn-staff-card-actions">
            <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'escrow-new' })}>
              <Icon name="lock" size={16} /> Ouvrir un séquestre
            </button>
          </div>
        )}
      </header>

      {businesses.length > 0 ? (
        <ul className="pn-bank-loans">
          {businesses.map((b) => (
            <li key={b.key}>
              <button type="button" className="pn-bank-loan-row" onClick={() => setOpen(b.key)}>
                <span className="pn-bank-loan-main">
                  <strong>{b.name}</strong>
                  <small>
                    Compte {spacedAccount(b.accountNumber)} · paie groupée, factures, ligne de trésorerie
                  </small>
                </span>
                <span />
                <Pill tone={PLAN_TONES[b.plan]}>{PLAN_SHORT[b.plan]}</Pill>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="pn-muted">Ce client ne dirige aucune entreprise cliente de la banque.</p>
      )}

      {escrows.length > 0 && (
        <>
          <span className="pn-input-label">Séquestres</span>
          <EscrowList list={escrows} canOperate={canOperate} onAction={(e, op) => setDialog({ kind: 'escrow', e, op })} />
        </>
      )}
      {toPay.length > 0 && (
        <>
          <span className="pn-input-label">Factures que le client doit payer</span>
          <InvoiceList list={toPay} showIssuer canOperate={canOperate} onAction={(i, op) => setDialog({ kind: 'invoice', i, op })} />
        </>
      )}

      {open && <BusinessDialog businessKey={open} access={access} canOperate={canOperate} onClose={() => setOpen(null)} onToast={onToast} />}
      {dialog?.kind === 'escrow' && <EscrowDialog e={dialog.e} op={dialog.op} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'invoice' && <InvoiceDialog i={dialog.i} op={dialog.op} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'escrow-new' && <NewEscrowDialog client={client} onClose={() => setDialog(null)} onDone={done} />}
    </section>
  )
}

function NewEscrowDialog({ client, onClose, onDone }) {
  const [seller, setSeller] = useState(null)
  const [sellerAccount, setSellerAccount] = useState('')
  const [object, setObject] = useState('')
  const [amount, setAmount] = useState('')
  return (
    <ConfirmDialog
      title={`Séquestre · acheteur ${client.name}`}
      icon="lock"
      confirmLabel="Bloquer les fonds"
      motif="optional"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={(note) =>
        bankEscrow({ buyerId: client.id, seller: seller?.id || sellerAccount.replace(/\D/g, ''), object, amount, note }).then((o) => onDone(o.message))
      }
      extra={
        <>
          <span className="pn-input-label">Vendeur</span>
          <PlayerPicker load={bankPlayers} selectedId={seller?.id} onPick={(p) => setSeller({ id: p.id, name: p.rpName })} placeholder="Nom RP, numéro 555…" />
          {!seller && (
            <label className="pn-input-wrap">
              <span className="pn-input-label">… ou n° de compte du vendeur (entreprise)</span>
              <input className="pn-input" inputMode="numeric" value={sellerAccount} onChange={(e) => setSellerAccount(e.target.value)} />
            </label>
          )}
          <label className="pn-input-wrap">
            <span className="pn-input-label">Objet de la vente</span>
            <input className="pn-input" maxLength={120} value={object} placeholder="ex : Pegassi Zentorno, villa, parts d’entreprise" onChange={(e) => setObject(e.target.value)} />
          </label>
          <label className="pn-input-wrap">
            <span className="pn-input-label">Prix ($)</span>
            <input className="pn-input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))} />
          </label>
        </>
      }
    >
      <p className="pn-muted">
        L’argent est pris sur le compte de {client.name} ({formatMoney(client.current)}) et bloqué par la banque. Il part au vendeur (moins 2 %) quand la
        livraison est confirmée en RP.
      </p>
    </ConfirmDialog>
  )
}

/* ---------- Outils d'une entreprise ---------- */
function BusinessDialog({ businessKey, canOperate, onClose, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('payroll')
  const [dialog, setDialog] = useState(null)
  const load = () =>
    bankBusiness(businessKey)
      .then(setData)
      .catch((e) => setError(e.message))
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessKey])
  const act = (service, body) =>
    bankBusinessAction(businessKey, service, body).then((o) => {
      setDialog(null)
      onToast(o.message)
      load()
    })

  if (!data) {
    return (
      <Dialog title="Entreprise" icon="briefcase" onClose={onClose}>
        {error ? <p className="pn-dialog-error">{error}</p> : <p className="pn-muted">Chargement…</p>}
      </Dialog>
    )
  }
  const { business: b, payroll: pay, invoices, credit } = data

  return (
    <Dialog title={b.name} icon="briefcase" onClose={onClose}>
      <p className="pn-muted">
        {PLAN_SHORT[b.plan]} · compte {spacedAccount(b.accountNumber)} · trésorerie {formatMoney(pay.balance)} · chiffre d’affaires des 7 derniers jours{' '}
        {formatMoney(data.revenue)}
      </p>
      <div className="pn-segment-row">
        {[
          ['payroll', 'Paie groupée'],
          ['invoices', 'Factures'],
          ['credit', 'Trésorerie'],
        ].map(([id, label]) => (
          <button key={id} type="button" className={`pn-chip ${tab === id ? 'is-active' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'payroll' && (
        <>
          {pay.employees.length === 0 ? (
            <p className="pn-muted pn-empty-line">Aucun employé dans la paie.</p>
          ) : (
            <ul className="pn-bank-ops">
              {pay.employees.map((e) => (
                <li key={e.id} className="pn-bank-pay-row">
                  <span>
                    <strong>{e.name}</strong> {e.role && `· ${e.role}`}
                    {!e.ready && <small className="pn-bank-warn-text"> · compte Buck Me pas ouvert</small>}
                  </span>
                  <span>
                    <strong>{formatMoney(e.salary)}</strong>
                    {canOperate && (
                      <>
                        <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'employee', e })}>
                          Modifier
                        </button>
                        <button type="button" className="pn-mini is-danger" onClick={() => act('payroll', { op: 'remove', discordId: e.id })}>
                          Retirer
                        </button>
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="pn-muted">
            Masse salariale {formatMoney(pay.total)} + commission {pay.defaultPct} % ({formatMoney(pay.fee)}).
          </p>
          {canOperate && (
            <div className="pn-staff-buttons">
              <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'employee' })}>
                <Icon name="plus" size={16} /> Ajouter un employé
              </button>
              {pay.employees.length > 0 && (
                <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'run' })}>
                  <Icon name="cash" size={16} /> Lancer la paie
                </button>
              )}
            </div>
          )}
        </>
      )}

      {tab === 'invoices' && (
        <>
          {invoices.length === 0 ? <p className="pn-muted pn-empty-line">Aucune facture.</p> : <InvoiceList list={invoices} canOperate={canOperate} onAction={(i, op) => setDialog({ kind: 'invoice', i, op })} />}
          {canOperate && (
            <div className="pn-staff-buttons">
              <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'invoice-new' })}>
                <Icon name="plus" size={16} /> Nouvelle facture
              </button>
            </div>
          )}
        </>
      )}

      {tab === 'credit' && (
        <>
          {credit.line ? (
            <dl className="pn-staff-facts">
              <dt>Plafond</dt>
              <dd>{formatMoney(credit.line.limit)}</dd>
              <dt>Utilisé</dt>
              <dd>{formatMoney(credit.line.used)}</dd>
              <dt>Disponible</dt>
              <dd>{formatMoney(credit.line.available)}</dd>
              <dt>Taux</dt>
              <dd>{String(credit.line.rate).replace('.', ',')} % par semaine sur l’utilisé (prélevé au rituel du dimanche)</dd>
            </dl>
          ) : (
            <p className="pn-muted pn-empty-line">Pas de ligne de trésorerie.</p>
          )}
          <p className="pn-muted">
            Conseil du bot : plafond de {formatMoney(credit.advice.limit)} (chiffre d’affaires de la semaine {formatMoney(credit.advice.weekRevenue)}, moyenne sur 4
            semaines {formatMoney(credit.advice.avgRevenue)}), taux {credit.advice.rate} %.
          </p>
          {canOperate && (
            <div className="pn-staff-buttons">
              <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'line' })}>
                {credit.line ? 'Modifier la ligne' : 'Ouvrir une ligne'}
              </button>
              {credit.line && (
                <>
                  <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'move', op: 'draw' })}>
                    Débloquer
                  </button>
                  <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'move', op: 'repay' })}>
                    Rembourser
                  </button>
                  <button type="button" className="pn-mini is-danger" onClick={() => act('credit', { op: 'close' }).catch((e) => onToast(e.message))}>
                    Fermer
                  </button>
                </>
              )}
            </div>
          )}
        </>
      )}

      {dialog?.kind === 'employee' && <EmployeeDialog b={b} e={dialog.e} onClose={() => setDialog(null)} onSave={(body) => act('payroll', { op: 'set', ...body })} />}
      {dialog?.kind === 'run' && <RunPayrollDialog pay={pay} onClose={() => setDialog(null)} onRun={(body) => act('payroll', { op: 'run', ...body })} />}
      {dialog?.kind === 'invoice-new' && <NewInvoiceDialog b={b} onClose={() => setDialog(null)} onSave={(body) => act('invoice', { op: 'create', ...body })} />}
      {dialog?.kind === 'invoice' && (
        <InvoiceDialog i={dialog.i} op={dialog.op} onClose={() => setDialog(null)} onDone={(m) => (setDialog(null), onToast(m), load())} />
      )}
      {dialog?.kind === 'line' && <LineDialog credit={credit} onClose={() => setDialog(null)} onSave={(body) => act('credit', { op: 'set', ...body })} />}
      {dialog?.kind === 'move' && (
        <AmountDialog
          title={dialog.op === 'draw' ? 'Débloquer sur la ligne' : 'Rembourser la ligne'}
          label="Montant"
          hint={dialog.op === 'draw' ? `Disponible : ${formatMoney(credit.line.available)}` : `Utilisé : ${formatMoney(credit.line.used)}`}
          onClose={() => setDialog(null)}
          onSave={(amount, note) => act('credit', { op: dialog.op, amount, note })}
        />
      )}
    </Dialog>
  )
}

function EmployeeDialog({ b, e, onClose, onSave }) {
  const [who, setWho] = useState(e ? { id: e.id, name: e.name } : null)
  const [role, setRole] = useState(e?.role || '')
  const [salary, setSalary] = useState(e ? String(e.salary / 100) : '')
  return (
    <ConfirmDialog
      title={e ? `Salaire de ${e.name}` : `Ajouter un employé · ${b.name}`}
      icon="user"
      confirmLabel="Enregistrer"
      motif="optional"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={(note) => {
        if (!who) return Promise.reject(new Error('Choisis l’employé.'))
        return onSave({ discordId: who.id, role, salary, note })
      }}
      extra={
        <>
          {!e && (
            <>
              <span className="pn-input-label">Employé (membres de l’entreprise en premier)</span>
              <div className="pn-segment-row">
                {b.members.map((m) => (
                  <button key={m.id} type="button" className={`pn-chip ${who?.id === m.id ? 'is-active' : ''}`} onClick={() => setWho(m)}>
                    {m.name}
                  </button>
                ))}
              </div>
              <PlayerPicker load={bankPlayers} selectedId={who?.id} onPick={(p) => setWho({ id: p.id, name: p.rpName })} placeholder="Ou un autre joueur…" />
            </>
          )}
          <div className="pn-bank-form">
            <label className="pn-input-wrap">
              <span className="pn-input-label">Poste</span>
              <input className="pn-input" maxLength={40} value={role} onChange={(ev) => setRole(ev.target.value)} />
            </label>
            <label className="pn-input-wrap">
              <span className="pn-input-label">Salaire par semaine ($)</span>
              <input className="pn-input" inputMode="decimal" value={salary} onChange={(ev) => setSalary(ev.target.value.replace(/[^\d.,]/g, ''))} />
            </label>
          </div>
        </>
      }
    />
  )
}

function RunPayrollDialog({ pay, onClose, onRun }) {
  const [rate, setRate] = useState(String(pay.defaultPct))
  const fee = Math.round((pay.total * (Number(rate.replace(',', '.')) || 0)) / 100)
  return (
    <ConfirmDialog
      title={`Lancer la paie · ${pay.name}`}
      icon="cash"
      confirmLabel={`Confirmer et verser ${formatMoney(pay.total + fee)}`}
      motif="optional"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={(note) => onRun({ feePct: rate, note })}
      extra={
        <label className="pn-input-wrap">
          <span className="pn-input-label">Commission de la banque (%)</span>
          <input className="pn-input" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.,]/g, ''))} />
        </label>
      }
    >
      <p>
        {pay.employees.length} salaire(s) pour {formatMoney(pay.total)} + commission {formatMoney(fee)}. Trésorerie de l’entreprise : {formatMoney(pay.balance)}.
        Chaque employé reçoit son salaire sur son compte Buck Me et un MP.
      </p>
    </ConfirmDialog>
  )
}

function NewInvoiceDialog({ b, onClose, onSave }) {
  const [payer, setPayer] = useState(null)
  const [account, setAccount] = useState('')
  const [amount, setAmount] = useState('')
  const [days, setDays] = useState('7')
  const [motif, setMotif] = useState('')
  return (
    <ConfirmDialog
      title={`Nouvelle facture · ${b.name}`}
      icon="history"
      confirmLabel="Envoyer la facture"
      onClose={onClose}
      onConfirm={() => onSave({ payer: payer?.id || account.replace(/\D/g, ''), amount, dueDays: days, motif })}
      extra={
        <>
          <span className="pn-input-label">Client facturé</span>
          <PlayerPicker load={bankPlayers} selectedId={payer?.id} onPick={(p) => setPayer({ id: p.id, name: p.rpName })} placeholder="Nom RP, numéro 555…" />
          {!payer && (
            <label className="pn-input-wrap">
              <span className="pn-input-label">… ou n° de compte d’une entreprise</span>
              <input className="pn-input" inputMode="numeric" value={account} onChange={(e) => setAccount(e.target.value)} />
            </label>
          )}
          <div className="pn-bank-form pn-bank-form-3">
            <label className="pn-input-wrap">
              <span className="pn-input-label">Montant ($)</span>
              <input className="pn-input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))} />
            </label>
            <label className="pn-input-wrap">
              <span className="pn-input-label">À payer sous (jours)</span>
              <input className="pn-input" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ''))} />
            </label>
            <label className="pn-input-wrap">
              <span className="pn-input-label">Motif</span>
              <input className="pn-input" maxLength={120} value={motif} onChange={(e) => setMotif(e.target.value)} />
            </label>
          </div>
        </>
      }
    >
      <p className="pn-muted">Le client reçoit la facture en MP et peut la payer en un clic dans Buckme. La banque prend 1 % au paiement.</p>
    </ConfirmDialog>
  )
}

function LineDialog({ credit, onClose, onSave }) {
  const [limit, setLimit] = useState(String((credit.line?.limit ?? credit.advice.limit) / 100))
  const [rate, setRate] = useState(String(credit.line?.rate ?? credit.advice.rate))
  return (
    <ConfirmDialog
      title={credit.line ? 'Modifier la ligne de trésorerie' : 'Ouvrir une ligne de trésorerie'}
      icon="briefcase"
      confirmLabel="Enregistrer"
      motif="optional"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={(note) => onSave({ limit, rate, note })}
      extra={
        <div className="pn-bank-form">
          <label className="pn-input-wrap">
            <span className="pn-input-label">Plafond ($)</span>
            <input className="pn-input" inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value.replace(/[^\d.,]/g, ''))} />
          </label>
          <label className="pn-input-wrap">
            <span className="pn-input-label">Intérêts par semaine sur l’utilisé (%)</span>
            <input className="pn-input" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.,]/g, ''))} />
          </label>
        </div>
      }
    >
      <p className="pn-muted">Le plafond proposé suit le chiffre d’affaires de l’entreprise. L’entreprise ne paie que sur ce qu’elle utilise.</p>
    </ConfirmDialog>
  )
}

function AmountDialog({ title, label, hint, onClose, onSave }) {
  const [amount, setAmount] = useState('')
  return (
    <ConfirmDialog
      title={title}
      icon="cash"
      confirmLabel="Valider"
      motif="optional"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={(note) => onSave(amount, note)}
      extra={
        <label className="pn-input-wrap">
          <span className="pn-input-label">{label} ($)</span>
          <input className="pn-input" inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))} />
        </label>
      }
    >
      <p className="pn-muted">{hint}</p>
    </ConfirmDialog>
  )
}

