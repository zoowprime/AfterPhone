/* =========================================
   BUCK ME IMPERIAL — ENTREPRISE : CARTES SOVEREIGN ET ÉQUIPE
   - Cartes IMPERIAL SOVEREIGN : rattachées au compte de l'entreprise.
     Avec la permission « cartes » : toutes les cartes, suivi des dépenses,
     plafonds, blocage, révocation, demande d'une nouvelle carte.
     Sans elle : uniquement sa propre carte.
   - Équipe (administrateur principal) : collaborateurs et permissions.
   Le serveur revérifie chaque droit.
   ========================================= */

import { useState } from 'react'
import {
  ROLES,
  addMember,
  can,
  getCompany,
  removeMember,
  requestCard,
  setCardLimits,
  setCardStatus,
  updateMember,
} from './companyService'
import { CardVisual, LimitBar } from './ImperialCards'
import { REQUEST_STATUS, dollarsToCents, formatUSD } from './imperialService'
import { Empty, Icon, Money, PageHeader, TxRow } from './ImperialParts'
import { useAction } from './imperialShared'

const dateShort = (ms) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })

function readLimit(text) {
  const cents = dollarsToCents(text)
  if (Number.isNaN(cents)) throw new Error('Montant invalide.')
  return cents ?? undefined
}

function LimitInputs({ pay, setPay, withdraw, setWithdraw, placeholders }) {
  return (
    <>
      <label className="bi-field">
        <span>Plafond de paiement (30 jours, USD)</span>
        <input inputMode="decimal" value={pay} onChange={(e) => setPay(e.target.value)} placeholder={placeholders[0]} />
      </label>
      <label className="bi-field">
        <span>Plafond de retrait (30 jours, USD)</span>
        <input inputMode="decimal" value={withdraw} onChange={(e) => setWithdraw(e.target.value)} placeholder={placeholders[1]} />
      </label>
    </>
  )
}

function CardLine({ card, onOpen, spent, hidden }) {
  return (
    <button type="button" className="bi-tx" onClick={() => onOpen(card.id)}>
      <span className="bi-tx-icon is-out">
        <Icon name="card" size={16} />
      </span>
      <span className="bi-tx-text">
        <strong>
          •••• {card.last4} · {card.holder}
        </strong>
        <small>
          {card.role} · {card.statusLabel}
        </small>
      </span>
      {spent !== undefined && <Money cents={-spent} hidden={hidden} />}
    </button>
  )
}

/* ---------- Onglet Cartes ---------- */

export function CompanyCardsPage({ hidden, notice, onOpenCard, onRequest, onOpenTx }) {
  const data = getCompany()
  const manage = can('cards')
  const live = data.cards.filter((c) => c.status !== 'disabled')
  const old = data.cards.filter((c) => c.status === 'disabled')
  const spentOf = (id) => data.spending?.cards.find((x) => x.id === id)?.spent || 0
  const pending = (data.requests || []).filter((r) => r.status === 'pending')

  return (
    <div className="bi-page-body">
      <PageHeader title="Cartes SOVEREIGN" />
      {notice && <p className="bi-notice">{notice}</p>}

      {live.length ? (
        <div className="bi-card-stack">
          {live.map((card) => (
            <button key={card.id} type="button" className="bi-card-button" onClick={() => onOpenCard(card.id)}>
              <CardVisual card={card} company={data.company.name} />
              <span className="bi-card-caption">
                <span>
                  {card.holder} · {card.role}
                </span>
                <span>
                  Reste <Money cents={card.payLeft} hidden={hidden} />
                </span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <Empty>{manage ? 'Aucune carte pour le moment. Demandez-en une à la banque.' : 'Aucune carte IMPERIAL SOVEREIGN à votre nom.'}</Empty>
      )}

      {manage && (
        <div className="bi-card-actions">
          <button type="button" onClick={onRequest}>
            Demander une nouvelle carte
          </button>
        </div>
      )}

      {pending.length > 0 && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>Demandes en cours</h3>
          </div>
          <div className="bi-tx-list">
            {pending.map((r) => (
              <div key={r.id} className="bi-tx is-static">
                <span className="bi-tx-text">
                  <strong>{r.label}</strong>
                  <small>
                    Pour {r.payload.holderName} · {dateShort(r.createdAt)}
                  </small>
                </span>
                <small className="bi-muted">{REQUEST_STATUS[r.status]}</small>
              </div>
            ))}
          </div>
        </section>
      )}

      {data.spending && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>Suivi des dépenses</h3>
            <span className="bi-muted">30 jours</span>
          </div>
          <section className="bi-panel">
            <div className="bi-panel-row">
              <span>Total dépensé par carte</span>
              <Money cents={data.spending.total} hidden={hidden} />
            </div>
            {data.spending.holders.map((h) => (
              <div key={h.holderId} className="bi-panel-row">
                <span>
                  {h.name} · {h.count} opération{h.count > 1 ? 's' : ''}
                </span>
                <Money cents={h.total} hidden={hidden} />
              </div>
            ))}
          </section>
          {live.length > 0 && (
            <div className="bi-tx-list">
              {live.map((card) => (
                <CardLine key={card.id} card={card} spent={spentOf(card.id)} hidden={hidden} onOpen={onOpenCard} />
              ))}
            </div>
          )}
          {data.spending.unusual.length > 0 && (
            <>
              <h4 className="bi-subtitle">Opérations inhabituelles</h4>
              <p className="bi-fine">Une seule opération d’au moins un quart du plafond de la carte.</p>
              <div className="bi-tx-list">
                {data.spending.unusual.map((tx) => (
                  <TxRow key={tx.id} tx={tx} hidden={hidden} cards={data.cards} onOpen={onOpenTx} />
                ))}
              </div>
            </>
          )}
          <h4 className="bi-subtitle">Dernières dépenses</h4>
          {data.spending.recent.length ? (
            <div className="bi-tx-list">
              {data.spending.recent.map((tx) => (
                <TxRow key={tx.id} tx={tx} hidden={hidden} cards={data.cards} onOpen={onOpenTx} />
              ))}
            </div>
          ) : (
            <Empty>Aucune dépense par carte ces 30 derniers jours.</Empty>
          )}
        </section>
      )}

      {old.length > 0 && <p className="bi-fine">Cartes révoquées : {old.map((k) => `•••• ${k.last4} (${k.holder})`).join(', ')}</p>}
      <p className="bi-fine">On paie depuis le panel After Story (Actions → Carte bancaire). L’argent vient du compte de l’entreprise, jamais de celui du titulaire.</p>
    </div>
  )
}

/* ---------- Une carte ---------- */

export function CompanyCardPage({ cardId, hidden, onBack, onOpenTx, onDone }) {
  const data = getCompany()
  const card = data.cards.find((c) => c.id === cardId)
  const [mode, setMode] = useState('view') // view | limits | revoke
  const [pay, setPay] = useState('')
  const [withdraw, setWithdraw] = useState('')
  const { busy, error, run } = useAction()
  if (!card) return null
  const manage = can('cards')
  const final = card.status === 'disabled'
  const ops = (data.transactions || []).filter((tx) => tx.cardId === card.id)

  if (mode === 'limits') {
    const submit = () => setCardLimits(card.id, { payLimit: readLimit(pay), withdrawLimit: readLimit(withdraw) })
    return (
      <div className="bi-page-body">
        <PageHeader title="Plafonds" onBack={() => setMode('view')} />
        <p className="bi-text">
          Carte •••• {card.last4} de {card.holder}. Les nouveaux plafonds s’appliquent tout de suite.
        </p>
        <LimitInputs pay={pay} setPay={setPay} withdraw={withdraw} setWithdraw={setWithdraw} placeholders={[formatUSD(card.payLimit), formatUSD(card.withdrawLimit)]} />
        <p className="bi-form-error">{error || ' '}</p>
        <button
          type="button"
          className="bi-button is-wide is-solid"
          disabled={busy || (!pay.trim() && !withdraw.trim())}
          onClick={() => run(submit, () => onDone('Plafonds modifiés.'))}
        >
          Enregistrer
        </button>
      </div>
    )
  }

  if (mode === 'revoke') {
    return (
      <div className="bi-page-body">
        <PageHeader title="Révoquer la carte" onBack={() => setMode('view')} />
        <CardVisual card={card} company={data.company.name} />
        <p className="bi-text">
          {card.holder} ne pourra plus jamais utiliser la carte •••• {card.last4}. Cette révocation est <strong>définitive</strong>.
        </p>
        <p className="bi-form-error">{error || ' '}</p>
        <button type="button" className="bi-button is-wide is-danger" disabled={busy} onClick={() => run(() => setCardStatus(card.id, 'disable'), () => onDone('Carte révoquée.'))}>
          Confirmer la révocation
        </button>
      </div>
    )
  }

  return (
    <div className="bi-page-body">
      <PageHeader title="Carte SOVEREIGN" onBack={onBack} />
      <CardVisual card={card} company={data.company.name} />
      <section className="bi-panel">
        <div className="bi-panel-row">
          <span>Titulaire</span>
          <strong>{card.holder}</strong>
        </div>
        <div className="bi-panel-row">
          <span>Fonction</span>
          <strong>{card.role}</strong>
        </div>
        <div className="bi-panel-row">
          <span>Statut</span>
          <strong className={card.status === 'active' ? 'bi-gold' : ''}>{card.statusLabel}</strong>
        </div>
        <div className="bi-panel-row">
          <span>Attribuée le</span>
          <strong>{dateShort(card.createdAt)}</strong>
        </div>
        <div className="bi-panel-row">
          <span>Expiration</span>
          <strong>{card.expires}</strong>
        </div>
      </section>

      {!final && (
        <section className="bi-panel">
          <LimitBar label="Paiements" used={card.paid30} limit={card.payLimit} hidden={hidden} />
          <LimitBar label="Retraits" used={card.withdrawn30} limit={card.withdrawLimit} hidden={hidden} />
        </section>
      )}

      {manage && !final && (
        <div className="bi-card-actions">
          {card.status !== 'suspended' && (
            <button type="button" disabled={busy} onClick={() => run(() => setCardStatus(card.id, card.status === 'blocked' ? 'unblock' : 'block'))}>
              {card.status === 'blocked' ? 'Débloquer la carte' : 'Bloquer temporairement'}
            </button>
          )}
          <button type="button" onClick={() => setMode('limits')}>
            Modifier les plafonds
          </button>
          <button type="button" className="is-danger" onClick={() => setMode('revoke')}>
            Révoquer définitivement
          </button>
        </div>
      )}
      {card.status === 'suspended' && <p className="bi-fine">Carte suspendue par la banque : contactez votre conseiller.</p>}
      <p className="bi-form-error">{error || ' '}</p>

      {data.transactions && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>Dépenses de la carte</h3>
          </div>
          {ops.length ? (
            <div className="bi-tx-list">
              {ops.map((tx) => (
                <TxRow key={tx.id} tx={tx} hidden={hidden} cards={data.cards} onOpen={onOpenTx} />
              ))}
            </div>
          ) : (
            <Empty>Aucune dépense avec cette carte.</Empty>
          )}
        </section>
      )}
    </div>
  )
}

// Personnes à qui une carte peut être attribuée : l'administrateur et les collaborateurs
function people() {
  const data = getCompany()
  return [
    { id: data.company.adminId, name: data.company.admin, role: 'Administrateur principal' },
    ...(data.members || []).map((m) => ({ id: m.id, name: m.name, role: m.role })),
  ]
}

export function CompanyCardRequestPage({ onBack, onDone }) {
  const list = people()
  const [holderId, setHolderId] = useState(list[0]?.id)
  const holder = list.find((p) => p.id === holderId)
  const [role, setRole] = useState('')
  const [pay, setPay] = useState('')
  const [withdraw, setWithdraw] = useState('')
  const { busy, error, run } = useAction()

  const submit = () =>
    requestCard({ holderId, role: role.trim() || holder?.role, payLimit: readLimit(pay), withdrawLimit: readLimit(withdraw) })

  return (
    <div className="bi-page-body">
      <PageHeader title="Nouvelle carte" onBack={onBack} />
      <p className="bi-text">La banque crée la carte IMPERIAL SOVEREIGN, rattachée au compte de l’entreprise.</p>
      <h4 className="bi-subtitle">Titulaire</h4>
      <div className="bi-chips">
        {list.map((p) => (
          <button key={p.id} type="button" className={holderId === p.id ? 'is-on' : ''} onClick={() => setHolderId(p.id)}>
            {p.name}
          </button>
        ))}
      </div>
      <label className="bi-field">
        <span>Fonction inscrite sur la carte</span>
        <input value={role} maxLength={40} onChange={(e) => setRole(e.target.value)} placeholder={holder?.role || 'Fonction'} />
      </label>
      <LimitInputs pay={pay} setPay={setPay} withdraw={withdraw} setWithdraw={setWithdraw} placeholders={['Au choix de la banque', 'Au choix de la banque']} />
      <p className="bi-form-error">{error || ' '}</p>
      <button type="button" className="bi-button is-wide is-solid" disabled={busy || !holderId} onClick={() => run(submit, () => onDone('Demande envoyée à la banque.'))}>
        Envoyer la demande
      </button>
      <p className="bi-fine">Pour un nouveau titulaire, ajoutez-le d’abord à l’équipe.</p>
    </div>
  )
}

/* ---------- Équipe (administrateur principal) ---------- */

export function TeamPage({ notice, onOpenMember, onAdd }) {
  const data = getCompany()
  return (
    <div className="bi-page-body">
      <PageHeader
        title="Équipe"
        right={
          <button type="button" className="bi-icon-button" onClick={onAdd} aria-label="Ajouter un collaborateur">
            <Icon name="plus" size={18} />
          </button>
        }
      />
      {notice && <p className="bi-notice">{notice}</p>}
      <section className="bi-panel">
        <div className="bi-panel-row">
          <span>Administrateur principal</span>
          <strong>{data.company.admin}</strong>
        </div>
        <p className="bi-fine">L’administrateur principal a tous les droits. Seule la banque peut en désigner un autre.</p>
      </section>
      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Collaborateurs</h3>
        </div>
        {data.members.length ? (
          <div className="bi-tx-list">
            {data.members.map((m) => (
              <button key={m.id} type="button" className="bi-tx" onClick={() => onOpenMember(m.id)}>
                <span className="bi-tx-icon">
                  <Icon name="users" size={16} />
                </span>
                <span className="bi-tx-text">
                  <strong>{m.name}</strong>
                  <small>
                    {m.role} · {m.perms.length} permission{m.perms.length > 1 ? 's' : ''}
                  </small>
                </span>
                <span className="bi-chevron">›</span>
              </button>
            ))}
          </div>
        ) : (
          <Empty>Aucun collaborateur. Ajoutez les personnes qui travaillent avec vous sur ce compte.</Empty>
        )}
      </section>
      <p className="bi-fine">Un collaborateur n’a jamais de droit sur l’argent de l’entreprise : seulement les actions que vous lui autorisez.</p>
    </div>
  )
}

function PermToggles({ value, onChange }) {
  const perms = getCompany().perms
  const toggle = (key) => onChange(value.includes(key) ? value.filter((k) => k !== key) : [...value, key])
  return (
    <div className="bi-perms">
      {Object.entries(perms).map(([key, label]) => (
        <button key={key} type="button" className={`bi-perm ${value.includes(key) ? 'is-on' : ''}`} onClick={() => toggle(key)}>
          <span className="bi-perm-box">{value.includes(key) && <Icon name="check" size={13} />}</span>
          <span>{label}</span>
        </button>
      ))}
    </div>
  )
}

// memberId absent : nouveau collaborateur (par son téléphone)
export function MemberPage({ memberId, onBack, onDone }) {
  const member = getCompany().members.find((m) => m.id === memberId)
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState(member?.role || ROLES[ROLES.length - 1])
  const [perms, setPerms] = useState(member?.perms || ['balance', 'history'])
  const [removing, setRemoving] = useState(false)
  const { busy, error, run } = useAction()

  const submit = () => {
    if (member) return updateMember(member.id, { role, perms })
    const digits = phone.replace(/\D/g, '')
    if (digits.length !== 7) throw new Error('Numéro au format 555-XXXX.')
    return addMember({ phone: `${digits.slice(0, 3)}-${digits.slice(3)}`, role, perms })
  }

  if (removing) {
    return (
      <div className="bi-page-body">
        <PageHeader title="Retirer le collaborateur" onBack={() => setRemoving(false)} />
        <p className="bi-text">
          <strong>{member.name}</strong> perd tout accès au compte de l’entreprise. Ses cartes SOVEREIGN sont révoquées tout de suite.
        </p>
        <p className="bi-form-error">{error || ' '}</p>
        <button type="button" className="bi-button is-wide is-danger" disabled={busy} onClick={() => run(() => removeMember(member.id), () => onDone('Collaborateur retiré.'))}>
          Confirmer
        </button>
      </div>
    )
  }

  return (
    <div className="bi-page-body">
      <PageHeader title={member ? member.name : 'Nouveau collaborateur'} onBack={onBack} />
      {!member && (
        <label className="bi-field">
          <span>Téléphone du collaborateur</span>
          <input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="555-0000" />
        </label>
      )}
      <h4 className="bi-subtitle">Fonction</h4>
      <div className="bi-chips">
        {ROLES.map((r) => (
          <button key={r} type="button" className={role === r ? 'is-on' : ''} onClick={() => setRole(r)}>
            {r}
          </button>
        ))}
      </div>
      <h4 className="bi-subtitle">Permissions</h4>
      <PermToggles value={perms} onChange={setPerms} />
      <p className="bi-form-error">{error || ' '}</p>
      <button type="button" className="bi-button is-wide is-solid" disabled={busy} onClick={() => run(submit, () => onDone(member ? 'Permissions enregistrées.' : 'Collaborateur ajouté.'))}>
        {member ? 'Enregistrer' : 'Ajouter à l’équipe'}
      </button>
      {member && (
        <div className="bi-card-actions">
          <button type="button" className="is-danger" onClick={() => setRemoving(true)}>
            Retirer de l’entreprise
          </button>
        </div>
      )}
      {!member && <p className="bi-fine">Cette personne tapera le code de l’entreprise dans son app Buck Me Imperial. Donnez-le-lui en privé.</p>}
    </div>
  )
}
