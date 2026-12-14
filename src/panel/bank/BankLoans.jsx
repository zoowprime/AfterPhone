import { useEffect, useState } from 'react'
import { ConfirmDialog, Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { bankBlacklist, bankSendStatement, bankCreateLoan, bankLoan, bankLoanAction, bankLoans, bankSimulate } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import { LOAN_FILTERS, LOAN_HEALTH, dayText, formatMoney, pctText, spacedAccount } from './bankText'

/* =========================================
   CRÉDITS (catégorie Banque)
   - Onglet « Crédits » : une ligne par crédit (client, garantie, reste dû,
     prochaine échéance, statut OK / Retard) + la liste noire
   - Section « Crédits » de la fiche client : nouveau contrat, liste noire
   - Fenêtre d'un crédit : le contrat, l'échéancier et les actions
   Le bot calcule tout (échéancier, pénalités, date de saisie) ; le banquier
   décide. Un Conseiller prépare, un Banquier senior verse et gère les retards.
   ========================================= */

const health = (l) => LOAN_HEALTH[l.status === 'active' ? l.health : l.status] || LOAN_HEALTH.ok

function HealthPill({ loan }) {
  const h = health(loan)
  return <span className={`pn-plan-pill ${h.tone}`}>{h.label}</span>
}

function LoanRow({ loan, onOpen, showClient = false }) {
  return (
    <li>
      <button type="button" className="pn-bank-loan-row" onClick={() => onOpen(loan.id)}>
        <span className="pn-bank-loan-main">
          <strong>
            {showClient ? `${loan.clientName} · ` : ''}
            {loan.title}
          </strong>
          <small>
            n°{loan.id} · {loan.productLabel} · {formatMoney(loan.principal)} prêtés
            {loan.collateral ? ` · gage : ${loan.collateral}` : ''}
          </small>
        </span>
        <span className="pn-bank-loan-side">
          <strong>{loan.status === 'active' || loan.status === 'draft' ? formatMoney(loan.remaining) : '—'}</strong>
          <small>
            {loan.status === 'active' && loan.next
              ? `Échéance ${dayText(loan.next.dueAt)}`
              : loan.status === 'draft'
                ? 'Pas encore versé'
                : loan.closedAt
                  ? formatWhen(loan.closedAt)
                  : ''}
          </small>
        </span>
        <HealthPill loan={loan} />
      </button>
    </li>
  )
}

/* ---------- Onglet Crédits ---------- */
export default function BankLoansTab({ access, onOpenClient, onToast }) {
  const [filter, setFilter] = useState('current')
  const [data, setData] = useState(null)
  const [black, setBlack] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    setError('')
    const call = filter === 'blacklist' ? bankBlacklist().then((d) => !cancelled && setBlack(d.entries)) : bankLoans(filter).then((d) => !cancelled && setData(d))
    call.catch((e) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [filter, version])

  const s = data?.summary
  return (
    <div className="pn-bank-overview">
      {s && (
        <div className="pn-bank-stats">
          <Stat label="Crédits en cours" value={s.active} />
          <Stat label="Reste à encaisser" value={formatMoney(s.outstanding)} />
          <Stat
            label="Prêté / dépôts (règle : 60 %)"
            value={s.deposits ? `${Math.round((s.outstanding / s.deposits) * 100)} %` : '—'}
            alert={s.deposits > 0 && s.outstanding / s.deposits > 0.6}
          />
          <Stat label="En retard" value={s.late} alert={s.late > 0} />
          <Stat label="Délai de grâce" value={s.grace} />
          <Stat label="Saisies possibles" value={s.seizable} alert={s.seizable > 0} />
          <Stat label="À valider" value={s.drafts} alert={s.drafts > 0} />
          <Stat label="Liste noire" value={s.blacklist} />
        </div>
      )}
      <div className="pn-segment-row pn-bank-filters">
        {LOAN_FILTERS.map((f) => (
          <button key={f.id} type="button" className={`pn-chip ${filter === f.id ? 'is-active' : ''}`} onClick={() => setFilter(f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      {error && <p className="pn-dialog-error">{error}</p>}

      {filter === 'blacklist' ? (
        !black ? (
          <p className="pn-muted">Chargement…</p>
        ) : black.length === 0 ? (
          <p className="pn-muted pn-empty-line">Personne sur la liste noire.</p>
        ) : (
          <ul className="pn-bank-loans">
            {black.map((b) => (
              <li key={b.id}>
                <button type="button" className="pn-bank-loan-row" onClick={() => onOpenClient(b.id)}>
                  <span className="pn-bank-loan-main">
                    <strong>{b.name}</strong>
                    <small>
                      {b.reason} · par {b.by || '—'}
                    </small>
                  </span>
                  <span className="pn-bank-loan-side">
                    <small>{formatWhen(b.at)}</small>
                  </span>
                  <span className="pn-plan-pill is-danger">Liste noire</span>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : !data ? (
        <p className="pn-muted">Chargement…</p>
      ) : data.loans.length === 0 ? (
        <p className="pn-muted pn-empty-line">Aucun crédit ici. Un nouveau contrat se prépare depuis la fiche du client.</p>
      ) : (
        <ul className="pn-bank-loans">
          {data.loans.map((l) => (
            <LoanRow key={l.id} loan={l} onOpen={setOpen} showClient />
          ))}
        </ul>
      )}
      <p className="pn-muted pn-bank-hint">
        Règles : {data?.rules?.graceHours ?? 24} h de grâce après une échéance, puis {data?.rules?.penaltyPctPerDay ?? 2} % par jour de
        retard (calculé par le bot, appliqué par le banquier), saisie du bien {data?.rules?.seizureHours ?? 72} h après la mise en
        demeure.
      </p>

      {open && (
        <LoanDialog
          loanId={open}
          access={access}
          onClose={() => setOpen(null)}
          onToast={onToast}
          onChanged={() => setVersion((v) => v + 1)}
          onOpenClient={(id) => {
            setOpen(null)
            onOpenClient(id)
          }}
        />
      )}
    </div>
  )
}

function Stat({ label, value, alert = false }) {
  return (
    <div className={`pn-bank-stat ${alert ? 'is-alert' : ''}`}>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  )
}

/* ---------- Section Crédits de la fiche client ---------- */
export function ClientLoans({ client, access, canOperate, onRun, onReload, onToast }) {
  const [dialog, setDialog] = useState(null)
  const [open, setOpen] = useState(null)
  const loans = client.loans || []
  const accounts = client.loanAccounts || []
  const canPrepare = access.can.view && !(client.self && !access.staff)
  const black = client.blacklist

  return (
    <section className="pn-staff-card pn-bank-card">
      <header>
        <h3>
          <Icon name="cash" size={20} />
          Crédits
        </h3>
        <div className="pn-staff-card-actions">
          {canPrepare && accounts.length > 0 && !black && (
            <button type="button" className="pn-mini" onClick={() => setDialog('new')}>
              <Icon name="plus" size={16} /> {canOperate ? 'Nouveau crédit' : 'Préparer un crédit'}
            </button>
          )}
          {accounts.length > 0 && (
            <button type="button" className="pn-mini" onClick={() => bankSendStatement(client.id).then((o) => onToast(o.message)).catch((e) => onToast(e.message))}>
              <Icon name="history" size={16} /> Envoyer le relevé
            </button>
          )}
          {canOperate && !black && (
            <button type="button" className="pn-mini is-danger" onClick={() => setDialog('black-on')}>
              <Icon name="ban" size={16} /> Liste noire
            </button>
          )}
        </div>
      </header>

      {black && (
        <div className="pn-bank-black">
          <Icon name="ban" size={18} />
          <span>
            <strong>Sur la liste noire</strong> depuis le {formatWhen(black.at)} · {black.reason}
            <br />
            <small>Plus de nouveau crédit, de nouvelle carte ni d’ouverture de compte.</small>
          </span>
          {access.can.plans && !(client.self && !access.staff) && (
            <button type="button" className="pn-mini" onClick={() => setDialog('black-off')}>
              Retirer
            </button>
          )}
        </div>
      )}

      {loans.length === 0 ? (
        <p className="pn-muted">{accounts.length ? 'Aucun crédit.' : 'Aucun crédit. Il faut d’abord un compte ouvert.'}</p>
      ) : (
        <ul className="pn-bank-loans">
          {loans.map((l) => (
            <LoanRow key={l.id} loan={l} onOpen={setOpen} />
          ))}
        </ul>
      )}

      {dialog === 'new' && (
        <NewLoanDialog
          client={client}
          access={access}
          onClose={() => setDialog(null)}
          onDone={(message, loanId) => {
            setDialog(null)
            onToast(message)
            onReload()
            setOpen(loanId)
          }}
        />
      )}
      {dialog === 'black-on' && (
        <ConfirmDialog
          title={`Mettre ${client.name} sur la liste noire`}
          icon="ban"
          tone="danger"
          confirmLabel="Inscrire sur la liste noire"
          motif="required"
          motifPlaceholder="ex : crédit n°12 jamais remboursé"
          onClose={() => setDialog(null)}
          onConfirm={(note) => onRun('blacklist', { on: true, note }).then(() => setDialog(null))}
        >
          <p>Le client ne pourra plus avoir de nouveau crédit, de nouvelle carte ni ouvrir de compte. Ses comptes actuels restent utilisables.</p>
        </ConfirmDialog>
      )}
      {dialog === 'black-off' && (
        <ConfirmDialog
          title={`Retirer ${client.name} de la liste noire`}
          icon="check"
          confirmLabel="Retirer de la liste"
          motif="required"
          motifPlaceholder="ex : dette réglée en RP"
          onClose={() => setDialog(null)}
          onConfirm={(note) => onRun('blacklist', { on: false, note }).then(() => setDialog(null))}
        />
      )}
      {open && (
        <LoanDialog
          loanId={open}
          access={access}
          onClose={() => setOpen(null)}
          onToast={onToast}
          onChanged={onReload}
        />
      )}
    </section>
  )
}

/* ---------- Nouveau contrat (avec simulation en direct) ---------- */
const num = (v) => String(v ?? '')

function NewLoanDialog({ client, access, onClose, onDone }) {
  const accounts = client.loanAccounts
  const [accountKey, setAccountKey] = useState(accounts[0].key)
  const account = accounts.find((a) => a.key === accountKey) || accounts[0]
  const [productKey, setProductKey] = useState(account.products[0].key)
  const product = account.products.find((p) => p.key === productKey) || account.products[0]

  const blank = (p) => ({
    principal: p.terms.min ? num(p.terms.min) : '',
    rate: num(p.terms.rate),
    fee: num(p.terms.fee),
    weeks: num(p.terms.weeks),
    count: num(p.terms.count),
    every: num(p.terms.every),
  })
  const [form, setForm] = useState(() => blank(product))
  const [title, setTitle] = useState('')
  const [collateral, setCollateral] = useState('')
  const [collateralValue, setCollateralValue] = useState('')
  const [payee, setPayee] = useState('')
  const [clause, setClause] = useState('')
  const [signed, setSigned] = useState(false)
  const [sim, setSim] = useState(null)
  const [simError, setSimError] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value.replace(/[^\d.,]/g, '') }))

  const chooseProduct = (p) => {
    setProductKey(p.key)
    setForm(blank(p))
  }
  const chooseAccount = (a) => {
    setAccountKey(a.key)
    setProductKey(a.products[0].key)
    setForm(blank(a.products[0]))
  }

  // Simulation par le bot à chaque changement (taux, échéancier, gain, règles de sécurité)
  useEffect(() => {
    if (!form.principal) {
      setSim(null)
      return undefined
    }
    let cancelled = false
    const timer = setTimeout(() => {
      bankSimulate({ ...form, clientId: client.id, accountKey, product: productKey })
        .then((d) => !cancelled && (setSim(d.simulation), setSimError('')))
        .catch((e) => !cancelled && (setSim(null), setSimError(e.message)))
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [form, client.id, accountKey, productKey])

  const advance = product.terms.advance
  const advised = advance && collateralValue ? Math.floor((Number(collateralValue.replace(',', '.')) * advance) / 100) : 0

  const submit = async (draft) => {
    setBusy(true)
    setError('')
    try {
      const out = await bankCreateLoan({
        clientId: client.id,
        accountKey: account.key,
        product: product.key,
        title: title.trim() || product.label,
        ...form,
        collateral,
        collateralValue,
        clause,
        payeeAccount: payee.replace(/\D/g, ''),
        signed,
        draft,
      })
      onDone(out.message, out.loan.id)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <Dialog
      title={`Nouveau crédit · ${client.name}`}
      icon="cash"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className={access.can.operate ? 'pn-ghost-button' : 'pn-button'} onClick={() => submit(true)} disabled={busy || !sim}>
            Préparer (sans verser)
          </button>
          {access.can.operate && (
            <button type="button" className="pn-button" onClick={() => submit(false)} disabled={busy || !sim || !signed}>
              {busy ? 'Un instant…' : 'Signer et verser'}
            </button>
          )}
        </>
      }
    >
      <span className="pn-input-label">Compte qui emprunte</span>
      <div className="pn-segment-row">
        {accounts.map((a) => (
          <button key={a.key} type="button" className={`pn-chip ${a.key === account.key ? 'is-active' : ''}`} onClick={() => chooseAccount(a)}>
            {a.label}
          </button>
        ))}
      </div>

      <span className="pn-input-label">Produit</span>
      <div className="pn-segment-row">
        {account.products.map((p) => (
          <button key={p.key} type="button" className={`pn-chip ${p.key === product.key ? 'is-active' : ''}`} onClick={() => chooseProduct(p)}>
            {p.label}
          </button>
        ))}
      </div>
      <p className="pn-muted">
        {product.hint}
        {product.terms.max ? ` Montant conseillé : ${formatMoney(product.terms.min * 100)} à ${formatMoney(product.terms.max * 100)}.` : ''}
      </p>

      {(product.collateral || product.collateralOptional) && (
        <div className="pn-bank-form">
          <label className="pn-input-wrap">
            <span className="pn-input-label">Bien mis en gage{product.collateral ? '' : ' (facultatif)'}</span>
            <input className="pn-input" value={collateral} maxLength={120} placeholder="ex : Villa Vinewood Hills, Pegassi Zentorno" onChange={(e) => setCollateral(e.target.value)} />
          </label>
          <label className="pn-input-wrap">
            <span className="pn-input-label">Valeur estimée du bien ($)</span>
            <input className="pn-input" inputMode="decimal" value={collateralValue} onChange={(e) => setCollateralValue(e.target.value.replace(/[^\d.,]/g, ''))} />
          </label>
        </div>
      )}
      {advised > 0 && (
        <p className="pn-muted">
          Avance conseillée : {advance} % de la valeur, soit <strong>{formatMoney(advised * 100)}</strong>.{' '}
          <button type="button" className="pn-link" onClick={() => setForm((f) => ({ ...f, principal: String(advised) }))}>
            Utiliser ce montant
          </button>
        </p>
      )}

      <div className="pn-bank-form pn-bank-form-3">
        <Field label={product.key === 'pay' ? 'Prix du bien ($)' : product.key === 'bail' ? 'Caution ou amende avancée ($)' : 'Somme prêtée ($)'} value={form.principal} onChange={set('principal')} autoFocus />
        <Field label="Intérêts par semaine (%)" value={form.rate} onChange={set('rate')} />
        <Field label="Frais de dossier (%)" value={form.fee} onChange={set('fee')} />
        <Field label="Semaines d’intérêts" value={form.weeks} onChange={set('weeks')} />
        <Field label="Nombre d’échéances" value={form.count} onChange={set('count')} />
        <Field label="Jours entre deux échéances" value={form.every} onChange={set('every')} />
      </div>

      {product.payee && (
        <label className="pn-input-wrap">
          <span className="pn-input-label">Compte du vendeur (la banque le paie directement, facultatif)</span>
          <input className="pn-input" inputMode="numeric" value={payee} placeholder="N° de compte Buckme du vendeur" onChange={(e) => setPayee(e.target.value)} />
        </label>
      )}

      {simError && <p className="pn-dialog-error">{simError}</p>}
      {sim && (
        <div className="pn-bank-sim">
          <div className="pn-bank-sim-total">
            <span>Le client rembourse</span>
            <strong>{formatMoney(sim.total)}</strong>
            <small>
              {formatMoney(sim.principal)} + frais {formatMoney(sim.feeCents)} + intérêts {formatMoney(sim.interest)} · la banque gagne{' '}
              {formatMoney(sim.gain)}
            </small>
          </div>
          <ol className="pn-bank-schedule">
            {sim.installments.map((i) => (
              <li key={i.n}>
                <span>Échéance {i.n}</span>
                <span>{dayText(i.dueAt)}</span>
                <strong>{formatMoney(i.amount)}</strong>
              </li>
            ))}
          </ol>
          {sim.risk?.warnings?.map((w) => (
            <p key={w} className="pn-bank-warning">
              <Icon name="warning" size={16} /> {w}
            </p>
          ))}
          {sim.crisis && (
            <p className="pn-bank-warning">
              <Icon name="warning" size={16} /> Mode crise : seul un Directeur peut verser ce crédit.
            </p>
          )}
          {sim.capacity && sim.principal > sim.capacity.capacity && (
            <p className="pn-bank-warning">
              <Icon name="warning" size={16} /> Au-dessus de la capacité d’emprunt conseillée ({formatMoney(sim.capacity.capacity)}).
            </p>
          )}
          {sim.suggestion && sim.suggestion.rate !== Number(String(form.rate).replace(',', '.')) && (
            <p className="pn-muted">
              Taux conseillé par le bot : <strong>{String(sim.suggestion.rate).replace('.', ',')} %</strong>
              {sim.suggestion.reasons.length ? ` (${sim.suggestion.reasons.join(' · ')})` : ''}.{' '}
              <button type="button" className="pn-link" onClick={() => setForm((f) => ({ ...f, rate: String(sim.suggestion.rate) }))}>
                Appliquer
              </button>
            </p>
          )}
        </div>
      )}

      <label className="pn-input-wrap">
        <span className="pn-input-label">Nom du contrat (facultatif)</span>
        <input className="pn-input" value={title} maxLength={60} placeholder={product.label} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="pn-input-wrap">
        <span className="pn-input-label">Clause spéciale (facultatif, écrite sur le contrat)</span>
        <textarea className="pn-input" rows={2} maxLength={600} value={clause} onChange={(e) => setClause(e.target.value)} />
      </label>
      {access.can.operate && (
        <label className="pn-check">
          <input type="checkbox" checked={signed} onChange={(e) => setSigned(e.target.checked)} />
          <span>Le contrat est signé en RP par le client et la banque (obligatoire pour verser).</span>
        </label>
      )}
      {error && (
        <p className="pn-dialog-error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  )
}

function Field({ label, value, onChange, autoFocus = false }) {
  return (
    <label className="pn-input-wrap">
      <span className="pn-input-label">{label}</span>
      <input className="pn-input" inputMode="decimal" value={value} onChange={onChange} autoFocus={autoFocus} />
    </label>
  )
}

/* ---------- Un crédit : contrat, échéancier, actions ---------- */
export function LoanDialog({ loanId, access, onClose, onToast, onChanged, onOpenClient }) {
  const [loan, setLoan] = useState(null)
  const [rules, setRules] = useState(null)
  const [error, setError] = useState('')
  const [action, setAction] = useState(null)
  const [notice, setNotice] = useState(null)

  const load = () =>
    bankLoan(loanId)
      .then((d) => {
        setLoan(d.loan)
        setRules(d.rules)
      })
      .catch((e) => setError(e.message))
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loanId])

  const run = async (name, body) => {
    const out = await bankLoanAction(loanId, name, body)
    setAction(null)
    onToast(out.message)
    if (out.notice) setNotice(out.notice)
    load()
    onChanged?.()
  }

  if (!loan) {
    return (
      <Dialog title="Crédit" icon="cash" onClose={onClose}>
        {error ? <p className="pn-dialog-error">{error}</p> : <p className="pn-muted">Chargement…</p>}
      </Dialog>
    )
  }

  // Son propre dossier : le bot refuse de toute façon (message clair)
  const canOperate = access.can.operate
  const active = loan.status === 'active'

  return (
    <Dialog title={`Crédit n°${loan.id} · ${loan.clientName}`} icon="cash" onClose={onClose}>
      <div className="pn-bank-loan-head">
        <HealthPill loan={loan} />
        {loan.penaltiesFrozen && <span className="pn-plan-pill is-frozen">Pénalités gelées</span>}
        {onOpenClient && (
          <button type="button" className="pn-link" onClick={() => onOpenClient(loan.clientId)}>
            Ouvrir la fiche du client
          </button>
        )}
      </div>

      {active && loan.health === 'late' && (
        <div className="pn-bank-black">
          <Icon name="warning" size={18} />
          <span>
            <strong>{loan.lateDays} jour(s) de retard</strong> après le délai de grâce. {loan.reminderAt ? 'Nouvelle pénalité depuis la mise en demeure' : 'Pénalité calculée par le bot'} :{' '}
            <strong>{formatMoney(loan.computedPenalty)}</strong>
            {loan.penaltiesFrozen ? ' (gelée)' : ''}.
            {loan.reminderAt && (
              <>
                <br />
                <small>
                  Mise en demeure le {formatWhen(loan.reminderAt)}.{' '}
                  {loan.collateral ? (loan.canSeize ? 'La saisie est possible.' : `Saisie possible le ${formatWhen(loan.seizableAt)}.`) : ''}
                </small>
              </>
            )}
          </span>
        </div>
      )}

      {canOperate && (
        <div className="pn-staff-buttons">
          {loan.status === 'draft' && (
            <button type="button" className="pn-mini" onClick={() => setAction('validate')}>
              <Icon name="check" size={16} /> Signer et verser
            </button>
          )}
          {active && (
            <>
              <button type="button" className="pn-mini" onClick={() => setAction('repay')}>
                <Icon name="cash" size={16} /> Prélever
              </button>
              {loan.health === 'late' && (
                <button type="button" className="pn-mini" onClick={() => setAction('penalty')}>
                  <Icon name="warning" size={16} /> Pénalité et mise en demeure
                </button>
              )}
              <button type="button" className="pn-mini" onClick={() => setAction(loan.penaltiesFrozen ? 'unfreeze' : 'freeze')}>
                {loan.penaltiesFrozen ? 'Dégeler les pénalités' : 'Geler les pénalités'}
              </button>
            </>
          )}
          {(active || loan.status === 'draft') && (
            <button type="button" className="pn-mini" onClick={() => setAction('edit')}>
              Modifier
            </button>
          )}
          {active && loan.collateral && (loan.canSeize || access.can.plans) && (
            <button type="button" className="pn-mini is-danger" onClick={() => setAction('seize')}>
              <Icon name="gavel" size={16} /> Saisir le bien
            </button>
          )}
          {(active || loan.status === 'draft') && (
            <button type="button" className="pn-mini is-danger" onClick={() => setAction('cancel')}>
              {loan.status === 'draft' ? 'Annuler le brouillon' : 'Remettre la dette'}
            </button>
          )}
        </div>
      )}
      {!canOperate && loan.status === 'draft' && (
        <div className="pn-staff-buttons">
          <button type="button" className="pn-mini is-danger" onClick={() => setAction('cancel')}>
            Annuler le brouillon
          </button>
        </div>
      )}

      <Contract loan={loan} rules={rules} />

      {loan.ops?.length > 0 && (
        <>
          <span className="pn-input-label">Historique du crédit</span>
          <ul className="pn-bank-ops">
            {loan.ops.map((o) => (
              <li key={o.id}>
                <span>
                  <strong>{o.label}</strong>
                  {o.amount ? ` · ${formatMoney(o.amount)}` : ''}
                  {o.note ? ` · ${o.note}` : ''}
                </span>
                <small>
                  {formatWhen(o.at)} · {o.by || '—'}
                </small>
              </li>
            ))}
          </ul>
        </>
      )}

      {action && <LoanAction loan={loan} action={action} access={access} onRun={run} onClose={() => setAction(null)} />}
      {notice && <NoticeDialog notice={notice} onClose={() => setNotice(null)} />}
    </Dialog>
  )
}

// Le contrat tel qu'il est signé en RP (à montrer au client ou en capture)
function Contract({ loan, rules }) {
  return (
    <article className="pn-bank-contract">
      <header>
        <span>BANQUE WINCHESTER</span>
        <strong>Contrat de crédit n°{loan.id}</strong>
        <small>{loan.productLabel}</small>
      </header>
      <dl>
        <dt>Client</dt>
        <dd>
          {loan.clientName} · <span className="pn-nowrap">compte {spacedAccount(loan.accountNumber)}</span>
        </dd>
        <dt>Objet</dt>
        <dd>{loan.title}</dd>
        <dt>Somme {loan.payeeName ? `payée à ${loan.payeeName}` : 'prêtée'}</dt>
        <dd>{formatMoney(loan.principal)}</dd>
        <dt>Conditions</dt>
        <dd>
          {pctText(loan.rate)} par semaine sur {loan.weeks} semaine(s) · frais de dossier {pctText(loan.fee)}
        </dd>
        <dt>Total à rembourser</dt>
        <dd>
          <strong>{formatMoney(loan.totalDue)}</strong>
          {loan.penalties > 0 && ` + pénalités ${formatMoney(loan.penalties)}`}
        </dd>
        {loan.collateral && (
          <>
            <dt>Garantie</dt>
            <dd>
              {loan.collateral} (valeur estimée {formatMoney(loan.collateralValue)})
            </dd>
          </>
        )}
        <dt>Déjà payé</dt>
        <dd>{formatMoney(loan.paid)}</dd>
        <dt>Reste à payer</dt>
        <dd>
          <strong>{formatMoney(loan.remaining)}</strong>
        </dd>
      </dl>
      <ol className="pn-bank-schedule">
        {loan.installments.map((i) => (
          <li key={i.id} className={`is-${i.state}`}>
            <span>Échéance {i.n}</span>
            <span>{loan.status === 'draft' ? 'à la signature' : dayText(i.dueAt)}</span>
            <strong>
              {formatMoney(i.amount)}
              {i.paid > 0 && i.paid < i.amount ? ` (payé ${formatMoney(i.paid)})` : ''}
            </strong>
            <small>{{ paid: 'Payée', late: 'En retard', grace: 'Délai de grâce', waiting: 'À venir' }[i.state]}</small>
          </li>
        ))}
      </ol>
      <p className="pn-bank-contract-clause">
        En cas de retard : {rules?.graceHours ?? 24} h de grâce, puis pénalité de {rules?.penaltyPctPerDay ?? 2} % par jour sur l’échéance
        impayée.
        {loan.collateral ? ` Saisie du bien en garantie ${rules?.seizureHours ?? 72} h après une mise en demeure écrite.` : ''} Tout mauvais
        payeur est inscrit sur la liste noire de la banque.
        {loan.clause && (
          <>
            <br />
            <strong>Clause spéciale :</strong> {loan.clause}
          </>
        )}
      </p>
      <footer>
        <span>
          Pour la banque : {loan.startedBy || loan.createdBy || '—'}
          {loan.startedAt ? ` · ${formatWhen(loan.startedAt)}` : ''}
        </span>
        <span>Le client : {loan.signed ? loan.clientName : 'pas encore signé'}</span>
      </footer>
    </article>
  )
}

function LoanAction({ loan, action, access, onRun, onClose }) {
  const [amount, setAmount] = useState(() =>
    action === 'repay'
      ? String((loan.dueNow || loan.next?.left || loan.remaining) / 100)
      : action === 'penalty'
        ? String(loan.computedPenalty / 100)
        : '',
  )
  const [signed, setSigned] = useState(false)
  const force = !loan.canSeize
  const [edit, setEdit] = useState({
    shiftDays: '',
    remaining: String((loan.remaining - loan.penaltiesDue) / 100),
    collateral: loan.collateral,
    collateralValue: String(loan.collateralValue / 100),
    clause: loan.clause,
  })
  const money = (label) => (
    <label className="pn-input-wrap">
      <span className="pn-input-label">{label} ($)</span>
      <input className="pn-input" inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))} />
    </label>
  )

  switch (action) {
    case 'validate':
      return (
        <ConfirmDialog
          title={`Verser le crédit n°${loan.id}`}
          icon="check"
          confirmLabel={`Verser ${formatMoney(loan.principal)}`}
          motif="optional"
          motifAutoFocus={false}
          onClose={onClose}
          onConfirm={(note) => onRun('validate', { signed, note })}
          extra={
            <label className="pn-check">
              <input type="checkbox" checked={signed} onChange={(e) => setSigned(e.target.checked)} />
              <span>Le contrat est signé en RP par le client et la banque.</span>
            </label>
          }
        >
          <p>
            {formatMoney(loan.principal)} partent {loan.payeeName ? `chez ${loan.payeeName}` : `sur le compte de ${loan.clientName}`}. L’échéancier démarre
            aujourd’hui.
          </p>
        </ConfirmDialog>
      )
    case 'repay':
      return (
        <ConfirmDialog
          title="Prélever un remboursement"
          icon="cash"
          confirmLabel="Prélever"
          motif="optional"
          motifAutoFocus={false}
          onClose={onClose}
          onConfirm={(note) => onRun('repay', { amount, note })}
          extra={money('Montant à prélever')}
        >
          <p className="pn-muted">
            Pris sur le compte {spacedAccount(loan.accountNumber)}. Dû maintenant : {formatMoney(loan.dueNow)} · reste total{' '}
            {formatMoney(loan.remaining)}. Les pénalités passent en premier.
          </p>
        </ConfirmDialog>
      )
    case 'penalty':
      return (
        <ConfirmDialog
          title="Pénalité et mise en demeure"
          icon="warning"
          confirmLabel="Appliquer et envoyer la mise en demeure"
          motif="optional"
          motifAutoFocus={false}
          onClose={onClose}
          onConfirm={(note) => onRun('penalty', { amount, note })}
          extra={money('Pénalité (0 = mise en demeure seule)')}
        >
          <p className="pn-muted">
            Le bot a calculé {formatMoney(loan.computedPenalty)} ({loan.lateDays} jour(s) à 2 %). Le client reçoit la mise en demeure en MP
            {loan.collateral ? ' ; la saisie devient possible 72 h après.' : '.'}
          </p>
        </ConfirmDialog>
      )
    case 'freeze':
    case 'unfreeze':
      return (
        <ConfirmDialog
          title={action === 'freeze' ? 'Geler les pénalités' : 'Dégeler les pénalités'}
          icon={action === 'freeze' ? 'lock' : 'check'}
          confirmLabel={action === 'freeze' ? 'Geler' : 'Dégeler'}
          motif={action === 'freeze' ? 'required' : 'optional'}
          motifPlaceholder="ex : arrangement RP, absence IRL"
          onClose={onClose}
          onConfirm={(note) => onRun('freeze', { frozen: action === 'freeze', note })}
        >
          <p className="pn-muted">
            {action === 'freeze' ? 'Plus aucune pénalité ne s’ajoute tant que c’est gelé.' : 'Les jours passés gelés ne sont pas rattrapés.'}
          </p>
        </ConfirmDialog>
      )
    case 'edit':
      return (
        <ConfirmDialog
          title={`Modifier le crédit n°${loan.id}`}
          icon="grid"
          confirmLabel="Enregistrer"
          motif="required"
          motifPlaceholder="ex : accord RP du 12/12, taux baissé"
          motifAutoFocus={false}
          onClose={onClose}
          onConfirm={(note) => onRun('edit', { ...edit, note })}
          extra={
            <>
              <div className="pn-bank-form">
                <label className="pn-input-wrap">
                  <span className="pn-input-label">Reste à payer hors pénalités ($)</span>
                  <input className="pn-input" inputMode="decimal" value={edit.remaining} onChange={(e) => setEdit({ ...edit, remaining: e.target.value.replace(/[^\d.,]/g, '') })} />
                </label>
                <label className="pn-input-wrap">
                  <span className="pn-input-label">Décaler les échéances (jours, −60 à 60)</span>
                  <input className="pn-input" inputMode="numeric" value={edit.shiftDays} placeholder="0" onChange={(e) => setEdit({ ...edit, shiftDays: e.target.value.replace(/[^\d-]/g, '') })} />
                </label>
                <label className="pn-input-wrap">
                  <span className="pn-input-label">Bien en garantie</span>
                  <input className="pn-input" value={edit.collateral} maxLength={120} onChange={(e) => setEdit({ ...edit, collateral: e.target.value })} />
                </label>
                <label className="pn-input-wrap">
                  <span className="pn-input-label">Valeur du bien ($)</span>
                  <input className="pn-input" inputMode="decimal" value={edit.collateralValue} onChange={(e) => setEdit({ ...edit, collateralValue: e.target.value.replace(/[^\d.,]/g, '') })} />
                </label>
              </div>
              <label className="pn-input-wrap">
                <span className="pn-input-label">Clause spéciale</span>
                <textarea className="pn-input" rows={2} maxLength={600} value={edit.clause} onChange={(e) => setEdit({ ...edit, clause: e.target.value })} />
              </label>
            </>
          }
        >
          <p className="pn-muted">Baisser le reste revient à baisser le taux ; le nouveau montant est réparti sur les échéances pas encore payées.</p>
        </ConfirmDialog>
      )
    case 'cancel':
      return loan.status === 'draft' ? (
        <ConfirmDialog title="Annuler ce brouillon" icon="trash" tone="danger" confirmLabel="Annuler le brouillon" motif="optional" onClose={onClose} onConfirm={(note) => onRun('cancel', { note })}>
          <p>Rien n’a été versé : le contrat préparé disparaît simplement.</p>
        </ConfirmDialog>
      ) : (
        <ConfirmDialog
          title="Remettre la dette"
          icon="warning"
          tone="danger"
          confirmLabel={`Remettre ${formatMoney(loan.remaining)}`}
          motif="required"
          motifPlaceholder="ex : accord RP, dette annulée par le Directeur"
          onClose={onClose}
          onConfirm={(note) => onRun('cancel', { note })}
        >
          <p>Le client ne doit plus rien sur ce crédit. Pour le ficher en plus, utilise la liste noire depuis sa fiche.</p>
        </ConfirmDialog>
      )
    case 'seize':
      return (
        <ConfirmDialog
          title={`Saisir « ${loan.collateral} »`}
          icon="gavel"
          tone="danger"
          confirmLabel="Saisir le bien"
          motif={force ? 'required' : 'optional'}
          motifPlaceholder={force ? 'Pourquoi forcer avant le délai ?' : 'Note (facultatif)'}
          onClose={onClose}
          onConfirm={(note) => onRun('seize', { force, note })}
          extra={
            !loan.canSeize &&
            access.can.plans && (
              <p className="pn-bank-warning">
                <Icon name="warning" size={16} />
                {loan.seizableAt ? `Le délai de 72 h court jusqu’au ${formatWhen(loan.seizableAt)}.` : 'Aucune mise en demeure n’a été envoyée.'} En
                tant que Directeur, tu peux forcer la saisie (motif obligatoire).
              </p>
            )
          }
        >
          <p>
            Le bien (valeur estimée {formatMoney(loan.collateralValue)}) devient la propriété de la Banque Winchester, la dette restante de{' '}
            {formatMoney(loan.remaining)} est soldée par la saisie et {loan.clientName} part sur la liste noire. Un avis officiel est préparé
            pour être publié. Le transfert du bien en jeu se fait en RP.
          </p>
        </ConfirmDialog>
      )
    default:
      return null
  }
}

function NoticeDialog({ notice, onClose }) {
  const [copied, setCopied] = useState(false)
  return (
    <Dialog
      title="Avis officiel de saisie"
      icon="gavel"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="pn-ghost-button"
            onClick={() => navigator.clipboard?.writeText(notice).then(() => setCopied(true))}
          >
            {copied ? 'Copié' : 'Copier le texte'}
          </button>
          <button type="button" className="pn-button" onClick={onClose}>
            Fermer
          </button>
        </>
      }
    >
      <pre className="pn-bank-notice">{notice}</pre>
      <p className="pn-muted">Le client le reçoit aussi en MP (si ses MP sont ouverts). Publie-le où tu veux (salon RP, journal…).</p>
    </Dialog>
  )
}
