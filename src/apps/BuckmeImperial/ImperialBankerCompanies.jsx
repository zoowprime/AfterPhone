/* =========================================
   BUCK ME IMPERIAL — BANQUIER : ENTREPRISES
   Liste et recherche, ouverture d'une entreprise (avec son administrateur
   principal), dossier : fiche, accès, code, administrateur, dépôts,
   collaborateurs et permissions, cartes IMPERIAL SOVEREIGN, demandes,
   contrats, messagerie et journal. Tout passe par le serveur, qui écrit
   chaque intervention dans le journal d'audit.
   ========================================= */

import { useEffect, useState } from 'react'
import {
  SOVEREIGN_ACTIONS,
  STATUS_ACTIONS,
  addCompanyMember,
  createCompany,
  createSovereignCard,
  getBanker,
  getCompanyFile,
  handleCompanyRequest,
  isMyCompany,
  loadCompanyFile,
  moveCompanyMoney,
  newCompanyCode,
  removeCompanyMember,
  setCompanyAdmin,
  setCompanyStatus,
  setSovereignLimits,
  setSovereignStatus,
  updateCompanyInfo,
  updateCompanyMember,
} from './bankerService'
import { AuditRow, CodeNotice, LimitInputs, NoteField, StatusPill } from './ImperialBankerParts'
import { CardVisual, LimitBar } from './ImperialCards'
import { dollarsToCents, formatAccount, formatUSD } from './imperialService'
import { Empty, Icon, Money, PageHeader, TxRow } from './ImperialParts'
import { readLimits, useAction } from './imperialShared'
import { ContractRow } from './ImperialWealth'

const when = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const day = (ms) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

const phoneOf = (text) => {
  const digits = String(text || '').replace(/\D/g, '')
  if (digits.length !== 7) throw new Error('Numéro au format 555-XXXX.')
  return `${digits.slice(0, 3)}-${digits.slice(3)}`
}

/* ---------- Liste (dans l'onglet Clients) ---------- */

export function CompaniesList({ search, filter, push }) {
  const words = search.trim().toLowerCase()
  const digits = search.replace(/\D/g, '')
  const all = getBanker().companies || []
  const list = all.filter(
    (c) =>
      (filter === 'all' || c.status === filter) &&
      (!words || c.name.toLowerCase().includes(words) || c.admin.toLowerCase().includes(words) || (digits && c.accountNumber.includes(digits))),
  )
  return list.length ? (
    <div className="bi-tx-list">
      {list.map((c) => (
        <button key={c.id} type="button" className="bi-tx" onClick={() => push({ page: 'company', id: c.id })}>
          <span className="bi-tx-text">
            <strong>
              {c.name}
              {c.pending > 0 && <span className="bi-dot" aria-label="Demande en attente" />}
            </strong>
            <small>
              {c.admin} · {formatAccount(c.accountNumber)}
            </small>
          </span>
          <span className="bi-client-side">
            <span className="bi-money">{formatUSD(c.balance)}</span>
            <StatusPill status={c.status} />
          </span>
        </button>
      ))}
    </div>
  ) : (
    <Empty>{all.length ? 'Aucune entreprise ne correspond.' : 'Aucune entreprise Imperial pour le moment.'}</Empty>
  )
}

/* ---------- Ouverture ---------- */

export function NewCompanyPage({ onBack, onOpenCompany }) {
  const [form, setForm] = useState({ name: '', registration: '', legalRep: '', sector: '', adminPhone: '', advisor: '', note: '' })
  const [result, setResult] = useState(null)
  const { busy, error, run } = useAction()
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  if (result) {
    return (
      <div className="bi-page-body bi-done">
        <span className="bi-done-mark">
          <Icon name="check" size={34} />
        </span>
        <h2>Entreprise ouverte</h2>
        <p>Son compte professionnel est créé, séparé de tout compte personnel. L’administrateur entre avec le code de l’entreprise.</p>
        <CodeNotice result={result} who="à l’administrateur" />
        <button type="button" className="bi-button is-wide is-solid" onClick={() => onOpenCompany(result.companyId)}>
          Ouvrir le dossier
        </button>
      </div>
    )
  }

  const submit = async () => {
    if (form.name.trim().length < 2) throw new Error('Indiquez la dénomination sociale.')
    setResult(await createCompany({ ...form, adminPhone: phoneOf(form.adminPhone) }))
  }

  const field = (key, label, placeholder, props = {}) => (
    <label className="bi-field">
      <span>{label}</span>
      <input value={form[key]} onChange={set(key)} placeholder={placeholder} {...props} />
    </label>
  )

  return (
    <div className="bi-page-body">
      <PageHeader title="Nouvelle entreprise" onBack={onBack} />
      <p className="bi-text">Après validation du dossier : l’entreprise reçoit son propre compte et son accès Buck Me Imperial.</p>
      {field('name', 'Dénomination sociale', 'Ex. Croft Holdings', { maxLength: 60 })}
      {field('registration', 'Numéro d’enregistrement', 'Ex. LS-2041', { maxLength: 40 })}
      {field('legalRep', 'Propriétaire ou représentant légal', 'Par défaut : l’administrateur', { maxLength: 60 })}
      {field('sector', 'Secteur d’activité', 'Ex. Immobilier', { maxLength: 60 })}
      {field('adminPhone', 'Téléphone de l’administrateur principal', '555-0000', { inputMode: 'tel' })}
      {field('advisor', 'Conseiller attribué', `Par défaut : ${getBanker().me.name}`, { maxLength: 60 })}
      <NoteField value={form.note} onChange={(v) => setForm((f) => ({ ...f, note: v }))} />
      <p className="bi-form-error">{error || ' '}</p>
      <button type="button" className="bi-button is-wide is-solid" disabled={busy} onClick={() => run(submit)}>
        Ouvrir l’entreprise
      </button>
    </div>
  )
}

/* ---------- Dossier entreprise ---------- */

export function CompanyFilePage({ companyId, push, onBack, onOpenTx, notice, version }) {
  const [, setTick] = useState(0)
  const [error, setError] = useState('')
  const [codeResult, setCodeResult] = useState(null)
  const { busy, run } = useAction()
  const file = getCompanyFile(companyId)

  useEffect(() => {
    let cancelled = false
    loadCompanyFile(companyId)
      .then(() => !cancelled && setTick((t) => t + 1))
      .catch((err) => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [companyId, version])

  if (!file) {
    return (
      <div className="bi-page-body">
        <PageHeader title="Entreprise" onBack={onBack} />
        {error ? <p className="bi-form-error">{error}</p> : <div className="bi-loader" />}
      </div>
    )
  }

  const c = file.company
  const mine = isMyCompany(file)
  const open = c.status !== 'revoked'
  const can = open && !mine
  const pending = file.requests.filter((r) => r.status === 'pending')
  const liveCards = file.cards.filter((k) => k.status !== 'disabled')

  const newCode = () =>
    run(async () => {
      const result = await newCompanyCode(companyId, '')
      setCodeResult({ code: result.code })
    })

  return (
    <div className="bi-page-body">
      <PageHeader title="Dossier entreprise" onBack={onBack} />
      {notice && <p className="bi-notice">{notice}</p>}

      <section className="bi-file-head">
        <h2>{c.name}</h2>
        <StatusPill status={c.status} />
        <span className="bi-money bi-balance-amount">{formatUSD(c.balance)}</span>
        <small>Compte professionnel {formatAccount(c.accountNumber)}</small>
      </section>

      {mine ? (
        <p className="bi-fine">Vous faites partie de cette entreprise : un autre banquier doit intervenir.</p>
      ) : (
        open && (
          <div className="bi-banker-actions">
            <button type="button" onClick={() => push({ page: 'companyMove', companyId, credit: true })}>
              <Icon name="in" size={18} />
              <span>Dépôt</span>
            </button>
            <button type="button" onClick={() => push({ page: 'companyMove', companyId, credit: false })}>
              <Icon name="out" size={18} />
              <span>Retrait</span>
            </button>
            <button type="button" disabled={busy || c.status !== 'active'} onClick={newCode}>
              <Icon name="lock" size={18} />
              <span>Nouveau code</span>
            </button>
            <button type="button" onClick={() => push({ page: 'companyChat', id: companyId })}>
              <Icon name="mail" size={18} />
              <span>{file.unreadMessages ? `Messages (${file.unreadMessages})` : 'Messages'}</span>
            </button>
          </div>
        )
      )}
      <CodeNotice result={codeResult} who="à l’administrateur" />

      <section className="bi-panel">
        <h3 className="bi-panel-title">Fiche</h3>
        {[
          ['Enregistrement', c.registration || '—'],
          ['Représentant légal', c.legalRep],
          ['Secteur', c.sector || '—'],
          ['Administrateur principal', c.admin],
          ['Conseiller', c.advisor],
          ['Ouverte le', `${day(c.activatedAt)} par ${c.activatedBy}`],
        ].map(([label, value]) => (
          <div key={label} className="bi-panel-row">
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
        {can && (
          <div className="bi-card-actions">
            <button type="button" onClick={() => push({ page: 'companyInfo', companyId })}>
              Modifier la fiche ou le conseiller
            </button>
            <button type="button" onClick={() => push({ page: 'companyAdmin', companyId })}>
              Désigner un autre administrateur
            </button>
          </div>
        )}
      </section>

      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Collaborateurs</h3>
          {can && (
            <button type="button" onClick={() => push({ page: 'companyMember', companyId })}>
              Ajouter
            </button>
          )}
        </div>
        {file.members.length ? (
          <div className="bi-tx-list">
            {file.members.map((m) => (
              <button key={m.id} type="button" className="bi-tx" disabled={!can} onClick={() => push({ page: 'companyMember', companyId, memberId: m.id })}>
                <span className="bi-tx-text">
                  <strong>{m.name}</strong>
                  <small>
                    {m.role} · {m.perms.map((p) => file.perms[p]).join(', ') || 'aucune permission'}
                  </small>
                </span>
                {can && <span className="bi-chevron">›</span>}
              </button>
            ))}
          </div>
        ) : (
          <Empty>Aucun collaborateur. L’administrateur les ajoute depuis son app.</Empty>
        )}
      </section>

      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Contrats</h3>
          {can && c.status === 'active' && (
            <button type="button" onClick={() => push({ page: 'companyNewContract', companyId })}>
              Ouvrir
            </button>
          )}
        </div>
        {file.contracts.length ? (
          <div className="bi-tx-list">
            {file.contracts.map((k) => (
              <ContractRow key={k.id} contract={k} onOpen={(contractId) => push({ page: 'companyContract', companyId, contractId })} />
            ))}
          </div>
        ) : (
          <Empty>Aucun contrat. Épargne, placement et financement s’ouvrent ici.</Empty>
        )}
      </section>

      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Cartes IMPERIAL SOVEREIGN</h3>
          {can && (
            <button type="button" onClick={() => push({ page: 'companyNewCard', companyId })}>
              Créer
            </button>
          )}
        </div>
        {liveCards.length ? (
          <div className="bi-tx-list">
            {liveCards.map((k) => {
              const spent = file.spending.cards.find((x) => x.id === k.id)?.spent || 0
              return (
                <button key={k.id} type="button" className="bi-tx" onClick={() => push({ page: 'companyCard', companyId, cardId: k.id })}>
                  <span className="bi-tx-icon is-out">
                    <Icon name="card" size={16} />
                  </span>
                  <span className="bi-tx-text">
                    <strong>
                      •••• {k.last4} · {k.holder}
                    </strong>
                    <small>
                      {k.role} · {k.statusLabel}
                    </small>
                  </span>
                  <Money cents={-spent} />
                </button>
              )
            })}
          </div>
        ) : (
          <Empty>Aucune carte active.</Empty>
        )}
        {file.spending.total > 0 && (
          <p className="bi-fine">
            Dépenses par carte sur 30 jours : {formatUSD(file.spending.total)}
            {file.spending.unusual.length ? ` · ${file.spending.unusual.length} opération(s) inhabituelle(s)` : ''}
          </p>
        )}
      </section>

      {pending.length > 0 && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>Demandes en attente</h3>
          </div>
          <div className="bi-tx-list">
            {pending.map((r) => (
              <CompanyRequestRow key={r.id} request={r} onOpen={(id) => push({ page: 'companyRequest', id })} />
            ))}
          </div>
        </section>
      )}

      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Dernières opérations</h3>
        </div>
        {file.transactions.length ? (
          <div className="bi-tx-list">
            {file.transactions.slice(0, 10).map((tx) => (
              <TxRow key={tx.id} tx={tx} cards={file.cards} onOpen={onOpenTx} />
            ))}
          </div>
        ) : (
          <Empty>Aucune opération.</Empty>
        )}
      </section>

      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Journal du dossier</h3>
        </div>
        {file.audit.length ? (
          <div className="bi-tx-list">
            {file.audit.map((a) => (
              <AuditRow key={a.id} entry={a} showClient={false} />
            ))}
          </div>
        ) : (
          <Empty>Aucune intervention.</Empty>
        )}
      </section>

      {can && (
        <div className="bi-card-actions">
          {STATUS_ACTIONS[c.status].map((s) => (
            <button key={s.action} type="button" className={s.danger ? 'is-danger' : ''} onClick={() => push({ page: 'companyStatus', companyId, action: s.action })}>
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------- Actions sur le dossier ---------- */

export function CompanyMovePage({ companyId, credit, onBack, onDone }) {
  const file = getCompanyFile(companyId)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const { busy, error, run } = useAction()
  if (!file) return null

  const submit = async () => {
    const cents = dollarsToCents(amount)
    if (!cents || Number.isNaN(cents)) throw new Error('Montant invalide.')
    if (reason.trim().length < 3) throw new Error('Indiquez le motif de l’opération.')
    await moveCompanyMoney(companyId, { credit, amountCents: cents, reason: reason.trim() })
    onDone(`${credit ? 'Dépôt' : 'Retrait'} de ${formatUSD(cents)} enregistré.`)
  }

  return (
    <div className="bi-page-body">
      <PageHeader title={credit ? 'Dépôt' : 'Retrait'} onBack={onBack} />
      <p className="bi-available">
        {file.company.name} · Solde : <strong>{formatUSD(file.company.balance)}</strong>
      </p>
      <label className="bi-field">
        <span>Montant (USD)</span>
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))} placeholder="0.00" />
      </label>
      <NoteField value={reason} onChange={setReason} required />
      <p className="bi-form-error">{error || ' '}</p>
      <button type="button" className={`bi-button is-wide ${credit ? 'is-solid' : 'is-danger'}`} disabled={busy} onClick={() => run(submit)}>
        {credit ? 'Créditer le compte' : 'Débiter le compte'}
      </button>
      <p className="bi-fine">L’opération apparaît dans l’historique de l’entreprise et dans le journal d’audit.</p>
    </div>
  )
}

const STATUS_TEXT = {
  suspend: 'Plus personne ne peut ouvrir l’espace entreprise ni faire d’opération jusqu’à la réactivation.',
  reactivate: 'L’entreprise retrouve son accès avec son code actuel.',
  revoke: 'La révocation est définitive : l’entreprise perd l’accès et son compte ne peut plus recevoir de virement.',
}

export function CompanyStatusPage({ companyId, action, onBack, onDone }) {
  const file = getCompanyFile(companyId)
  const [note, setNote] = useState('')
  const { busy, error, run } = useAction()
  const choice = Object.values(STATUS_ACTIONS).flat().find((s) => s.action === action)
  if (!file || !choice) return null
  return (
    <div className="bi-page-body">
      <PageHeader title={choice.label} onBack={onBack} />
      <p className="bi-text">
        <strong>{file.company.name}</strong>. {STATUS_TEXT[action]}
      </p>
      <NoteField value={note} onChange={setNote} />
      <p className="bi-form-error">{error || ' '}</p>
      <button
        type="button"
        className={`bi-button is-wide ${choice.danger ? 'is-danger' : 'is-solid'}`}
        disabled={busy}
        onClick={() => run(() => setCompanyStatus(companyId, action, note), () => onDone('Accès de l’entreprise mis à jour.'))}
      >
        Confirmer
      </button>
    </div>
  )
}

export function CompanyInfoPage({ companyId, onBack, onDone }) {
  const file = getCompanyFile(companyId)
  const c = file?.company
  const [form, setForm] = useState(() => ({
    name: c?.name || '',
    registration: c?.registration || '',
    legalRep: c?.legalRep || '',
    sector: c?.sector || '',
    advisor: c?.advisor || '',
    note: '',
  }))
  const { busy, error, run } = useAction()
  if (!file) return null
  const field = (key, label) => (
    <label className="bi-field">
      <span>{label}</span>
      <input value={form[key]} maxLength={60} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} />
    </label>
  )
  return (
    <div className="bi-page-body">
      <PageHeader title="Fiche de l’entreprise" onBack={onBack} />
      {field('name', 'Dénomination sociale')}
      {field('registration', 'Numéro d’enregistrement')}
      {field('legalRep', 'Représentant légal')}
      {field('sector', 'Secteur d’activité')}
      {field('advisor', 'Conseiller attribué')}
      <NoteField value={form.note} onChange={(v) => setForm((f) => ({ ...f, note: v }))} />
      <p className="bi-form-error">{error || ' '}</p>
      <button type="button" className="bi-button is-wide is-solid" disabled={busy} onClick={() => run(() => updateCompanyInfo(companyId, form), () => onDone('Fiche mise à jour.'))}>
        Enregistrer
      </button>
    </div>
  )
}

export function CompanyAdminPage({ companyId, onBack, onDone }) {
  const file = getCompanyFile(companyId)
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const { busy, error, run } = useAction()
  if (!file) return null
  return (
    <div className="bi-page-body">
      <PageHeader title="Administrateur principal" onBack={onBack} />
      <p className="bi-text">
        Actuellement : <strong>{file.company.admin}</strong>. Le nouvel administrateur a tous les droits ; l’ancien perd son accès (il pourra être rajouté comme collaborateur).
      </p>
      <label className="bi-field">
        <span>Téléphone du nouvel administrateur</span>
        <input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="555-0000" />
      </label>
      <NoteField value={note} onChange={setNote} />
      <p className="bi-form-error">{error || ' '}</p>
      <button type="button" className="bi-button is-wide is-solid" disabled={busy} onClick={() => run(() => setCompanyAdmin(companyId, phoneOf(phone), note), () => onDone('Administrateur changé.'))}>
        Désigner
      </button>
    </div>
  )
}

export function CompanyMemberPage({ companyId, memberId, onBack, onDone }) {
  const file = getCompanyFile(companyId)
  const member = file?.members.find((m) => m.id === memberId)
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState(member?.role || 'Collaborateur autorisé')
  const [perms, setPerms] = useState(member?.perms || ['balance', 'history'])
  const [note, setNote] = useState('')
  const { busy, error, run } = useAction()
  if (!file) return null
  const toggle = (key) => setPerms((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]))

  const submit = () =>
    member
      ? updateCompanyMember(companyId, member.id, { role, perms, note })
      : addCompanyMember(companyId, { phone: phoneOf(phone), role, perms, note })

  return (
    <div className="bi-page-body">
      <PageHeader title={member ? member.name : 'Nouveau collaborateur'} onBack={onBack} />
      <p className="bi-available">{file.company.name}</p>
      {!member && (
        <label className="bi-field">
          <span>Téléphone du collaborateur</span>
          <input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="555-0000" />
        </label>
      )}
      <label className="bi-field">
        <span>Fonction</span>
        <input value={role} maxLength={40} onChange={(e) => setRole(e.target.value)} />
      </label>
      <h4 className="bi-subtitle">Permissions</h4>
      <div className="bi-perms">
        {Object.entries(file.perms).map(([key, label]) => (
          <button key={key} type="button" className={`bi-perm ${perms.includes(key) ? 'is-on' : ''}`} onClick={() => toggle(key)}>
            <span className="bi-perm-box">{perms.includes(key) && <Icon name="check" size={13} />}</span>
            <span>{label}</span>
          </button>
        ))}
      </div>
      <NoteField value={note} onChange={setNote} />
      <p className="bi-form-error">{error || ' '}</p>
      <button type="button" className="bi-button is-wide is-solid" disabled={busy} onClick={() => run(submit, () => onDone(member ? 'Permissions modifiées.' : 'Collaborateur ajouté.'))}>
        {member ? 'Enregistrer' : 'Ajouter'}
      </button>
      {member && (
        <div className="bi-card-actions">
          <button type="button" className="is-danger" disabled={busy} onClick={() => run(() => removeCompanyMember(companyId, member.id, note), () => onDone('Collaborateur retiré.'))}>
            Retirer de l’entreprise (ses cartes sont révoquées)
          </button>
        </div>
      )}
    </div>
  )
}

/* ---------- Cartes SOVEREIGN ---------- */

export function NewSovereignCardPage({ companyId, onBack, onDone }) {
  const file = getCompanyFile(companyId)
  const people = file
    ? [{ id: file.company.adminId, name: file.company.admin, role: 'Administrateur' }, ...file.members.map((m) => ({ id: m.id, name: m.name, role: m.role }))]
    : []
  const [holderId, setHolderId] = useState(people[0]?.id)
  const [role, setRole] = useState('')
  const [pay, setPay] = useState('')
  const [withdraw, setWithdraw] = useState('')
  const [note, setNote] = useState('')
  const { busy, error, run } = useAction()
  if (!file) return null
  const holder = people.find((p) => p.id === holderId)

  return (
    <div className="bi-page-body">
      <PageHeader title="Carte SOVEREIGN" onBack={onBack} />
      <p className="bi-available">{file.company.name} · rattachée au compte de l’entreprise</p>
      <h4 className="bi-subtitle">Titulaire</h4>
      <div className="bi-chips">
        {people.map((p) => (
          <button key={p.id} type="button" className={holderId === p.id ? 'is-on' : ''} onClick={() => setHolderId(p.id)}>
            {p.name}
          </button>
        ))}
      </div>
      <label className="bi-field">
        <span>Fonction inscrite</span>
        <input value={role} maxLength={40} onChange={(e) => setRole(e.target.value)} placeholder={holder?.role} />
      </label>
      <LimitInputs pay={pay} setPay={setPay} withdraw={withdraw} setWithdraw={setWithdraw} placeholders={['250,000', '25,000']} />
      <NoteField value={note} onChange={setNote} />
      <p className="bi-form-error">{error || ' '}</p>
      <button
        type="button"
        className="bi-button is-wide is-solid"
        disabled={busy || !holderId}
        onClick={() =>
          run(
            () => createSovereignCard(companyId, { holderId, role: role.trim() || holder?.role, ...readLimits(pay, withdraw), note }),
            () => onDone('Carte IMPERIAL SOVEREIGN créée.'),
          )
        }
      >
        Créer la carte
      </button>
    </div>
  )
}

export function BankerSovereignCardPage({ companyId, cardId, onBack, onDone }) {
  const file = getCompanyFile(companyId)
  const card = file?.cards.find((k) => k.id === cardId)
  const [pay, setPay] = useState('')
  const [withdraw, setWithdraw] = useState('')
  const [note, setNote] = useState('')
  const { busy, error, run } = useAction()
  if (!card) return null
  const final = card.status === 'disabled'
  const mine = isMyCompany(file)

  return (
    <div className="bi-page-body">
      <PageHeader title="Carte SOVEREIGN" onBack={onBack} />
      <CardVisual card={card} company={file.company.name} />
      <section className="bi-panel">
        {[
          ['Titulaire', `${card.holder} (${card.role})`],
          ['Statut', card.statusLabel],
          ['Attribuée le', day(card.createdAt)],
          ['Expiration', card.expires],
        ].map(([label, value]) => (
          <div key={label} className="bi-panel-row">
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </section>
      {!final && (
        <section className="bi-panel">
          <LimitBar label="Paiements" used={card.paid30} limit={card.payLimit} />
          <LimitBar label="Retraits" used={card.withdrawn30} limit={card.withdrawLimit} />
        </section>
      )}
      {!final && !mine && (
        <>
          <section className="bi-section">
            <div className="bi-section-head">
              <h3>Modifier les plafonds</h3>
            </div>
            <LimitInputs pay={pay} setPay={setPay} withdraw={withdraw} setWithdraw={setWithdraw} placeholders={[formatUSD(card.payLimit), formatUSD(card.withdrawLimit)]} />
          </section>
          <NoteField value={note} onChange={setNote} />
          <p className="bi-form-error">{error || ' '}</p>
          <button
            type="button"
            className="bi-button is-wide is-solid"
            disabled={busy || (!pay.trim() && !withdraw.trim())}
            onClick={() => run(() => setSovereignLimits(companyId, card.id, { ...readLimits(pay, withdraw), note }), () => onDone('Plafonds modifiés.'))}
          >
            Enregistrer les plafonds
          </button>
          <div className="bi-card-actions">
            {(SOVEREIGN_ACTIONS[card.status] || []).map((s) => (
              <button
                key={s.action}
                type="button"
                className={s.danger ? 'is-danger' : ''}
                disabled={busy}
                onClick={() => run(() => setSovereignStatus(companyId, card.id, s.action, note), () => onDone('Statut de la carte modifié.'))}
              >
                {s.label}
              </button>
            ))}
          </div>
          {card.status === 'blocked' && <p className="bi-fine">Carte bloquée par l’entreprise : elle seule peut la débloquer.</p>}
        </>
      )}
    </div>
  )
}

/* ---------- Demandes des entreprises ---------- */

export function CompanyRequestRow({ request, onOpen }) {
  return (
    <button type="button" className="bi-tx" onClick={() => onOpen(request.id)}>
      <span className="bi-tx-icon is-in">
        <Icon name="inbox" size={16} />
      </span>
      <span className="bi-tx-text">
        <strong>{request.label}</strong>
        <small>
          🏢 {request.company} · {when.format(request.createdAt)}
        </small>
      </span>
      <span className="bi-chevron">›</span>
    </button>
  )
}

export function CompanyRequestPage({ id, onBack, onDone, onOpenCompany }) {
  const request = (getBanker().companyRequests || []).find((r) => r.id === id)
  const [pay, setPay] = useState('')
  const [withdraw, setWithdraw] = useState('')
  const [note, setNote] = useState('')
  const { busy, error, run } = useAction()
  if (!request) {
    return (
      <div className="bi-page-body">
        <PageHeader title="Demande" onBack={onBack} />
        <Empty>Cette demande a déjà été traitée.</Empty>
      </div>
    )
  }
  const p = request.payload || {}
  const decide = (accept) =>
    run(
      () => handleCompanyRequest(request.id, { accept, ...(accept ? readLimits(pay, withdraw) : {}), note }),
      () => onDone(accept ? 'Demande acceptée : carte créée.' : 'Demande refusée.'),
    )

  return (
    <div className="bi-page-body">
      <PageHeader title="Demande entreprise" onBack={onBack} />
      <section className="bi-panel">
        {[
          ['Demande', request.label],
          ['Titulaire', `${p.holderName}${p.role ? ` (${p.role})` : ''}`],
          ['Demandée par', request.createdBy],
          ['Reçue le', when.format(request.createdAt)],
          p.payLimit != null && ['Paiement souhaité', formatUSD(p.payLimit)],
          p.withdrawLimit != null && ['Retrait souhaité', formatUSD(p.withdrawLimit)],
        ]
          .filter(Boolean)
          .map(([label, value]) => (
            <div key={label} className="bi-panel-row">
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        <button type="button" className="bi-panel-row bi-panel-link" onClick={() => onOpenCompany(request.companyId)}>
          <span>Entreprise</span>
          <strong>{request.company} ›</strong>
        </button>
      </section>
      <p className="bi-fine">Plafonds accordés : laissez vide pour garder ceux demandés (ou ceux par défaut).</p>
      <LimitInputs pay={pay} setPay={setPay} withdraw={withdraw} setWithdraw={setWithdraw} placeholders={['250,000', '25,000']} />
      <NoteField value={note} onChange={setNote} />
      <p className="bi-form-error">{error || ' '}</p>
      <button type="button" className="bi-button is-wide is-solid" disabled={busy} onClick={() => decide(true)}>
        Accepter et créer la carte
      </button>
      <button type="button" className="bi-button is-wide is-danger" disabled={busy} onClick={() => decide(false)}>
        Refuser
      </button>
    </div>
  )
}
