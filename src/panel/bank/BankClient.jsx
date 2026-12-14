import { useCallback, useEffect, useState } from 'react'
import { Avatar, ConfirmDialog, Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { bankClient, bankClientAction } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import { AuditList } from './BankAudit'
import BankCards from './BankCards'
import { ClientLoans } from './BankLoans'
import { ClientBusiness } from './BankBusiness'
import { ClientScore } from './BankPilot'
import { IMPERIAL_STATUS, PLAN_TONES, formatMoney, spacedAccount } from './bankText'

/* =========================================
   FICHE CLIENT (catégorie Banque)
   Tous les comptes du joueur au même endroit. Les boutons n'apparaissent
   que pour un Banquier senior ou plus (le bot revérifie à chaque action).
   Gel, clôture, crédit / débit et suspension Impérial : motif obligatoire.
   ========================================= */

function Section({ icon, title, tone = '', children, actions }) {
  return (
    <section className={`pn-staff-card pn-bank-card ${tone}`}>
      <header>
        <h3>
          <Icon name={icon} size={20} />
          {title}
        </h3>
        {actions && <div className="pn-staff-card-actions">{actions}</div>}
      </header>
      {children}
    </section>
  )
}

function BankClient({ clientId, access, onToast, onChanged }) {
  const [client, setClient] = useState(null)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState(null)
  const [code, setCode] = useState(null)
  const [txTab, setTxTab] = useState('current')

  const load = useCallback(() => {
    bankClient(clientId)
      .then((d) => {
        setClient(d.client)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [clientId])
  useEffect(load, [load])

  // Lance une action ; en cas d'erreur, la fenêtre reste ouverte avec le message
  const run = async (action, body = {}) => {
    const out = await bankClientAction(clientId, action, body)
    setDialog(null)
    onToast(out.message)
    if (out.code) setCode(out.code)
    load()
    onChanged()
  }

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!client) return <p className="pn-loading">Chargement de la fiche…</p>

  const c = client
  const canOperate = access.can.operate && !(c.self && !access.staff)
  const opened = c.opened
  const imp = c.imperialFile
  const pro = c.proLink

  // Confirmation simple (avec ou sans motif)
  const confirm = (options) => setDialog({ kind: 'confirm', ...options })

  const txSources = [
    { id: 'current', label: 'Compte', list: c.transactions.current },
    { id: 'savings', label: 'Livret', list: c.transactions.savings },
    pro && { id: 'pro', label: 'Pro', list: pro.transactions },
    imp && { id: 'imperial', label: 'Impérial', list: imp.transactions },
  ].filter(Boolean)
  const txShown = (txSources.find((s) => s.id === txTab) || txSources[0]).list

  return (
    <div className="pn-staff-fiche">
      <header className="pn-staff-id">
        <Avatar src={c.discord?.avatar} name={c.name} size={64} />
        <div className="pn-staff-id-text">
          <h2>{c.name}</h2>
          <p>
            {c.phone} · Compte {spacedAccount(c.account)}
            {c.discord && <span> · @{c.discord.username}</span>}
          </p>
          <div className="pn-staff-badges">
            {(opened || c.imperial === 'active') && <span className={`pn-plan-pill ${PLAN_TONES[c.plan]}`}>{c.planLabel}</span>}
            {!opened && <span className="pn-badge">Compte Buck Me pas ouvert</span>}
            {c.frozen && <span className="pn-plan-pill is-frozen">Compte gelé</span>}
            {c.belowMinimum && <span className="pn-plan-pill is-warn">Sous le dépôt minimum</span>}
            {c.blacklist && <span className="pn-plan-pill is-danger">Liste noire</span>}
            <span className="pn-badge is-dim">Client depuis le {formatWhen(c.createdAt)}</span>
          </div>
        </div>
      </header>

      {c.self && !access.staff && (
        <div className="pn-notice">
          <p>C’est ton propre dossier : un autre banquier doit s’en occuper.</p>
        </div>
      )}
      {!access.can.operate && (
        <div className="pn-notice">
          <p>Ton rang (Conseiller) permet de consulter les dossiers. Les opérations demandent un Banquier senior.</p>
        </div>
      )}

      <div className="pn-staff-grid">
        {/* ---------- Compte Buck Me / Premium ---------- */}
        <Section
          icon="bank"
          title={c.basePlan === 'premium' ? 'Compte Buck Me Premium' : 'Compte Buck Me'}
          tone={PLAN_TONES[c.basePlan]}
        >
          <dl className="pn-staff-facts">
            <dt>Statut</dt>
            <dd>{opened ? (c.frozen ? 'Ouvert, gelé' : 'Ouvert') : 'Pas encore ouvert'}</dd>
            <dt>Solde</dt>
            <dd>{formatMoney(c.current)}</dd>
            {c.frozen && (
              <>
                <dt>Gelé le</dt>
                <dd>
                  {formatWhen(c.frozenAt)} · {c.frozenReason}
                </dd>
              </>
            )}
          </dl>
          {canOperate && (
            <div className="pn-staff-buttons pn-staff-buttons-top">
              {!opened ? (
                <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'open' })}>
                  <Icon name="check" size={16} /> Ouvrir le compte
                </button>
              ) : (
                <>
                  <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'money', credit: true, account: 'current' })}>
                    <Icon name="plus" size={16} /> Créditer
                  </button>
                  <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'money', credit: false, account: 'current' })}>
                    <Icon name="minus" size={16} /> Débiter
                  </button>
                  <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'plan' })}>
                    <Icon name="card" size={16} /> Formule
                  </button>
                  <button
                    type="button"
                    className={`pn-mini ${c.frozen ? '' : 'is-danger'}`}
                    onClick={() =>
                      confirm({
                        title: c.frozen ? 'Dégeler le compte' : 'Geler le compte',
                        icon: 'lock',
                        tone: c.frozen ? '' : 'danger',
                        confirmLabel: c.frozen ? 'Dégeler' : 'Geler',
                        motif: c.frozen ? 'optional' : 'required',
                        motifLabel: c.frozen ? 'Motif' : 'Motif du gel (mandat, impayé…)',
                        text: c.frozen
                          ? `${c.name} pourra de nouveau virer et retirer de l’argent.`
                          : `Plus rien ne sortira du compte de ${c.name} (virements, retraits, livret). L’argent peut encore arriver.`,
                        action: 'freeze',
                        body: { kind: 'player', frozen: !c.frozen },
                      })
                    }
                  >
                    {c.frozen ? 'Dégeler' : 'Geler'}
                  </button>
                  <button
                    type="button"
                    className="pn-mini is-danger"
                    onClick={() =>
                      confirm({
                        title: 'Clôturer le compte',
                        icon: 'trash',
                        tone: 'danger',
                        confirmLabel: 'Clôturer',
                        motif: 'required',
                        text:
                          c.current > 0 || c.savings > 0
                            ? `Le bot refusera : il reste ${formatMoney(c.current)} sur le compte et ${formatMoney(c.savings)} sur le livret.`
                            : `Buck Me disparaîtra du téléphone de ${c.name} jusqu’à une nouvelle ouverture.`,
                        action: 'close',
                      })
                    }
                  >
                    Clôturer
                  </button>
                </>
              )}
            </div>
          )}
        </Section>

        {/* ---------- Livret ---------- */}
        <Section icon="cash" title="Livret">
          <dl className="pn-staff-facts">
            <dt>Statut</dt>
            <dd>{c.savingsOpen ? 'Ouvert' : 'Verrouillé'}</dd>
            <dt>Solde</dt>
            <dd>{formatMoney(c.savings)}</dd>
          </dl>
          <p className="pn-muted pn-staff-hint">Le livret ne reçoit que l’argent du compte du client. Jamais transférable à un autre joueur.</p>
          {canOperate && opened && (
            <div className="pn-staff-buttons pn-staff-buttons-top">
              <button
                type="button"
                className="pn-mini"
                onClick={() =>
                  confirm({
                    title: c.savingsOpen ? 'Verrouiller le livret' : 'Ouvrir le livret',
                    icon: 'cash',
                    confirmLabel: c.savingsOpen ? 'Verrouiller' : 'Ouvrir',
                    motif: 'optional',
                    text: c.savingsOpen
                      ? 'Le client ne pourra plus mettre d’argent sur son livret.'
                      : `${c.name} pourra mettre de l’argent de côté depuis son compte.`,
                    action: 'savings',
                    body: { open: !c.savingsOpen },
                  })
                }
              >
                {c.savingsOpen ? 'Verrouiller le livret' : 'Ouvrir le livret'}
              </button>
            </div>
          )}
        </Section>

        {/* ---------- Buck Me Pro ---------- */}
        <Section icon="briefcase" title="Buck Me Pro" tone="is-pro">
          {pro ? (
            <>
              <dl className="pn-staff-facts">
                <dt>Entreprise</dt>
                <dd>{pro.name}</dd>
                <dt>Rôle</dt>
                <dd>{pro.role === 'boss' ? 'Patron' : 'Membre'}</dd>
                <dt>Compte</dt>
                <dd>{spacedAccount(pro.account)}</dd>
                <dt>Solde</dt>
                <dd>{formatMoney(pro.balance)}</dd>
                <dt>Équipe</dt>
                <dd>{pro.members.length ? pro.members.map((m) => m.name).join(', ') : 'Personne'}</dd>
                {pro.frozen && (
                  <>
                    <dt>Gelé</dt>
                    <dd>{pro.frozenReason}</dd>
                  </>
                )}
              </dl>
              {canOperate && pro.role === 'boss' && (
                <div className="pn-staff-buttons pn-staff-buttons-top">
                  <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'money', credit: true, account: 'pro' })}>
                    <Icon name="plus" size={16} /> Créditer
                  </button>
                  <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'money', credit: false, account: 'pro' })}>
                    <Icon name="minus" size={16} /> Débiter
                  </button>
                  <button
                    type="button"
                    className={`pn-mini ${pro.frozen ? '' : 'is-danger'}`}
                    onClick={() =>
                      confirm({
                        title: pro.frozen ? 'Dégeler le compte Pro' : 'Geler le compte Pro',
                        icon: 'lock',
                        tone: pro.frozen ? '' : 'danger',
                        confirmLabel: pro.frozen ? 'Dégeler' : 'Geler',
                        motif: pro.frozen ? 'optional' : 'required',
                        text: pro.frozen ? `${pro.name} pourra de nouveau payer.` : `Plus rien ne sortira du compte de ${pro.name}.`,
                        action: 'freeze',
                        body: { kind: 'company', frozen: !pro.frozen },
                      })
                    }
                  >
                    {pro.frozen ? 'Dégeler' : 'Geler'}
                  </button>
                  <button
                    type="button"
                    className="pn-mini"
                    onClick={() =>
                      confirm({
                        title: 'Nouveau code Pro',
                        icon: 'lock',
                        confirmLabel: 'Générer',
                        text: `Un nouveau code pour ${pro.name} part en MP au patron. L’ancien ne marchera plus.`,
                        action: 'pro-code',
                      })
                    }
                  >
                    Nouveau code
                  </button>
                </div>
              )}
              {pro.role !== 'boss' && <p className="pn-muted pn-staff-hint">Les opérations se font sur la fiche du patron.</p>}
            </>
          ) : (
            <>
              <p className="pn-muted pn-empty-line">Aucun compte Pro.</p>
              {canOperate && opened && (
                <div className="pn-staff-buttons pn-staff-buttons-top">
                  <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'pro' })}>
                    <Icon name="plus" size={16} /> Ouvrir un compte Pro
                  </button>
                </div>
              )}
            </>
          )}
        </Section>

        {/* ---------- Buck Me Impérial ---------- */}
        <Section icon="spark" title="Buck Me Impérial" tone="is-imperial">
          <dl className="pn-staff-facts">
            <dt>Accès</dt>
            <dd>{IMPERIAL_STATUS[c.imperial]}</dd>
            {imp && (
              <>
                <dt>Compte</dt>
                <dd>{spacedAccount(imp.account)}</dd>
                <dt>Solde</dt>
                <dd>{formatMoney(imp.balance)}</dd>
                <dt>Depuis le</dt>
                <dd>{formatWhen(imp.activatedAt)}</dd>
              </>
            )}
          </dl>
          {canOperate && c.imperial !== 'revoked' && (
            <div className="pn-staff-buttons pn-staff-buttons-top">
              {c.imperial === 'none' && (
                <button
                  type="button"
                  className="pn-mini"
                  onClick={() =>
                    confirm({
                      title: 'Passer en formule Impérial',
                      icon: 'spark',
                      confirmLabel: 'Activer',
                      motif: 'optional',
                      text: `${c.name} reçoit un compte Buck Me Impérial séparé (solde 0 $) et son code d’accès en MP.`,
                      action: 'imperial',
                      body: { action: 'activate' },
                    })
                  }
                >
                  <Icon name="spark" size={16} /> Activer l’Impérial
                </button>
              )}
              {c.imperial === 'active' && (
                <>
                  <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'money', credit: true, account: 'imperial' })}>
                    <Icon name="plus" size={16} /> Créditer
                  </button>
                  <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'money', credit: false, account: 'imperial' })}>
                    <Icon name="minus" size={16} /> Débiter
                  </button>
                  <button
                    type="button"
                    className="pn-mini"
                    onClick={() =>
                      confirm({
                        title: 'Nouveau code Impérial',
                        icon: 'lock',
                        confirmLabel: 'Générer',
                        motif: 'optional',
                        text: 'Un nouveau code part en MP au client. L’ancien ne marchera plus.',
                        action: 'imperial',
                        body: { action: 'new_code' },
                      })
                    }
                  >
                    Nouveau code
                  </button>
                  <button
                    type="button"
                    className="pn-mini is-danger"
                    onClick={() =>
                      confirm({
                        title: 'Suspendre l’Impérial',
                        icon: 'lock',
                        tone: 'danger',
                        confirmLabel: 'Suspendre',
                        motif: 'required',
                        text: 'L’app se referme et le client ne peut plus rien faire jusqu’à la réactivation.',
                        action: 'imperial',
                        body: { action: 'suspend' },
                      })
                    }
                  >
                    Suspendre
                  </button>
                </>
              )}
              {c.imperial === 'suspended' && (
                <button
                  type="button"
                  className="pn-mini"
                  onClick={() =>
                    confirm({
                      title: 'Réactiver l’Impérial',
                      icon: 'check',
                      confirmLabel: 'Réactiver',
                      motif: 'optional',
                      text: `${c.name} retrouve son accès Buck Me Impérial.`,
                      action: 'imperial',
                      body: { action: 'reactivate' },
                    })
                  }
                >
                  Réactiver
                </button>
              )}
              {(c.imperial === 'active' || c.imperial === 'suspended') && (
                <button
                  type="button"
                  className="pn-mini is-danger"
                  onClick={() =>
                    confirm({
                      title: 'Révoquer l’Impérial',
                      icon: 'warning',
                      tone: 'danger',
                      confirmLabel: 'Révoquer pour toujours',
                      motif: 'required',
                      text: 'C’est définitif : le compte Impérial est fermé et ne recevra plus rien.',
                      action: 'imperial',
                      body: { action: 'revoke' },
                    })
                  }
                >
                  Révoquer
                </button>
              )}
            </div>
          )}
        </Section>

        {/* ---------- Entreprises Corporate ---------- */}
        {c.corporate.length > 0 && (
          <Section icon="briefcase" title="Entreprises Corporate" tone="is-corporate">
            <ul className="pn-bank-mini-list">
              {c.corporate.map((co) => (
                <li key={co.id}>
                  <strong>{co.name}</strong>
                  <span>
                    {co.role} · {spacedAccount(co.account)} · {formatMoney(co.balance)} · {IMPERIAL_STATUS[co.status] || co.status}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>

      <BankCards client={c} canOperate={canOperate} onRun={run} />

      <ClientScore
        client={c}
        canOperate={canOperate}
        onToast={onToast}
        onReload={() => {
          load()
          onChanged()
        }}
      />

      <ClientBusiness
        client={c}
        access={access}
        canOperate={canOperate}
        onToast={onToast}
        onReload={() => {
          load()
          onChanged()
        }}
      />

      <ClientLoans
        client={c}
        access={access}
        canOperate={canOperate}
        onRun={run}
        onToast={onToast}
        onReload={() => {
          load()
          onChanged()
        }}
      />

      {/* ---------- Opérations ---------- */}
      <Section icon="history" title="Dernières opérations">
        <div className="pn-segment-row">
          {txSources.map((s) => (
            <button key={s.id} type="button" className={`pn-chip ${txTab === s.id ? 'is-active' : ''}`} onClick={() => setTxTab(s.id)}>
              {s.label}
            </button>
          ))}
        </div>
        {txShown.length === 0 ? (
          <p className="pn-muted pn-empty-line">Aucune opération.</p>
        ) : (
          <ul className="pn-bank-tx">
            {txShown.map((t) => (
              <li key={t.id}>
                <span className="pn-bank-tx-text">
                  <strong>{t.label}</strong>
                  <small>
                    {formatWhen(t.at)}
                    {t.note && ` · ${t.note}`}
                    {t.by && ` · par ${t.by}`}
                  </small>
                </span>
                <span className={`pn-bank-tx-amount ${t.amount < 0 ? 'is-out' : 'is-in'}`}>
                  {t.amount > 0 ? '+' : ''}
                  {formatMoney(t.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section icon="shield" title="Journal de la banque sur ce dossier">
        <AuditList entries={c.audit} />
      </Section>

      {/* ---------- Fenêtres ---------- */}
      {dialog?.kind === 'confirm' && (
        <ConfirmDialog
          title={dialog.title}
          icon={dialog.icon}
          tone={dialog.tone}
          confirmLabel={dialog.confirmLabel}
          motif={dialog.motif || 'none'}
          motifLabel={dialog.motifLabel}
          onClose={() => setDialog(null)}
          onConfirm={(note) => run(dialog.action, { ...(dialog.body || {}), note })}
        >
          <p>{dialog.text}</p>
        </ConfirmDialog>
      )}
      {dialog?.kind === 'money' && (
        <MoneyDialog client={c} credit={dialog.credit} account={dialog.account} onRun={run} onClose={() => setDialog(null)} />
      )}
      {(dialog?.kind === 'open' || dialog?.kind === 'plan') && (
        <PlanDialog client={c} opening={dialog.kind === 'open'} onRun={run} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'pro' && <ProDialog client={c} onRun={run} onClose={() => setDialog(null)} />}
      {code && (
        <Dialog
          title="Code à transmettre"
          icon="lock"
          onClose={() => setCode(null)}
          footer={
            <button type="button" className="pn-button" onClick={() => setCode(null)}>
              C’est noté
            </button>
          }
        >
          <p>Les MP du joueur sont fermés. Donne-lui ce code en privé :</p>
          <p className="pn-staff-code">{code}</p>
        </Dialog>
      )}
    </div>
  )
}

/* ---------- Crédit / débit manuel ---------- */
const ACCOUNT_LABELS = { current: 'Compte Buck Me', pro: 'Compte Pro', imperial: 'Compte Impérial' }

function MoneyDialog({ client, credit, account, onRun, onClose }) {
  const [amount, setAmount] = useState('')
  const value = Number(String(amount).replace(/\s/g, '').replace(',', '.'))
  const valid = Number.isFinite(value) && value > 0
  const balance = account === 'pro' ? client.proLink?.balance : account === 'imperial' ? client.imperialFile?.balance : client.current
  return (
    <ConfirmDialog
      title={`${credit ? 'Créditer' : 'Débiter'} · ${ACCOUNT_LABELS[account]}`}
      icon="bank"
      tone={credit ? '' : 'danger'}
      confirmLabel={valid ? `${credit ? 'Créditer' : 'Débiter'} ${formatMoney(Math.round(value * 100))}` : credit ? 'Créditer' : 'Débiter'}
      motif="required"
      motifLabel="Motif (dépôt en jeu, commission, versement de prêt…)"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={(note) => {
        if (!valid) throw new Error('Indique un montant.')
        return onRun('move', { credit, amount: value, account, note })
      }}
      extra={
        <label className="pn-input-wrap">
          <span className="pn-input-label">Montant ($)</span>
          <input
            className="pn-input"
            inputMode="decimal"
            value={amount}
            placeholder="ex : 25000"
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))}
            autoFocus
          />
        </label>
      }
    >
      <p className="pn-muted">
        {client.name} · solde actuel {formatMoney(balance || 0)}
      </p>
    </ConfirmDialog>
  )
}

/* ---------- Ouverture / changement de formule (Buck Me ou Premium) ---------- */
function PlanDialog({ client, opening, onRun, onClose }) {
  const [plan, setPlan] = useState(opening ? 'buckme' : client.basePlan === 'premium' ? 'buckme' : 'premium')
  return (
    <ConfirmDialog
      title={opening ? 'Ouvrir le compte' : 'Changer de formule'}
      icon="card"
      confirmLabel={opening ? 'Ouvrir' : 'Changer'}
      motif="optional"
      onClose={onClose}
      onConfirm={(note) => onRun(opening ? 'open' : 'plan', { plan, note })}
      extra={
        <div className="pn-segment-row">
          {['buckme', 'premium'].map((p) => (
            <button key={p} type="button" className={`pn-chip ${plan === p ? 'is-active' : ''}`} onClick={() => setPlan(p)}>
              {p === 'buckme' ? 'Buck Me' : 'Buck Me Premium'}
            </button>
          ))}
        </div>
      }
    >
      <p>
        {opening
          ? `Buck Me apparaîtra sur le téléphone de ${client.name}. Le livret reste verrouillé tant que tu ne l’ouvres pas.`
          : 'Le plafond du compte et du livret suivent la nouvelle formule tout de suite.'}
      </p>
      <p className="pn-muted">Pour la formule Impérial, utilise « Activer l’Impérial » : c’est un compte séparé.</p>
    </ConfirmDialog>
  )
}

/* ---------- Ouverture d'un compte Pro ---------- */
function ProDialog({ client, onRun, onClose }) {
  const [name, setName] = useState('')
  return (
    <ConfirmDialog
      title="Ouvrir un compte Buck Me Pro"
      icon="briefcase"
      confirmLabel="Ouvrir"
      onClose={onClose}
      onConfirm={() => {
        if (name.trim().length < 2) throw new Error('Indique le nom de l’entreprise.')
        return onRun('pro', { name: name.trim() })
      }}
      extra={
        <label className="pn-input-wrap">
          <span className="pn-input-label">Nom de l’entreprise</span>
          <input className="pn-input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoFocus />
        </label>
      }
    >
      <p>{client.name} devient patron du compte. Le code d’accès part en MP.</p>
    </ConfirmDialog>
  )
}

export default BankClient
