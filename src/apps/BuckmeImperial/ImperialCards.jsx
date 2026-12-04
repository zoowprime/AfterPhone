/* =========================================
   BUCK ME IMPERIAL — CARTES IMPERIAL NOIR
   Carte principale + cartes secondaires (personnes autorisées),
   plafonds sur 30 jours, blocage, carte perdue, demandes au banquier.
   Les cartes sont créées par le banquier ; on les utilise avec /carte.
   ========================================= */

import { useState } from 'react'
import logo from '../../assets/buckmeimperial/buckmeimperial-logo.png'
import {
  REQUEST_STATUS,
  blockCard,
  cardTransactions,
  dollarsToCents,
  formatUSD,
  getCards,
  getClientInfo,
  getRequests,
  isFinal,
  reportLost,
  sendRequest,
} from './imperialService'
import { Empty, Money, PageHeader, TxRow } from './ImperialParts'

const RELATIONS = ['Conjoint', 'Membre de la famille', 'Assistant personnel', 'Collaborateur autorisé']

export function CardVisual({ card, holderName }) {
  return (
    <div className={`bi-card ${card.kind === 'secondary' ? 'is-secondary' : ''} ${card.status !== 'active' ? 'is-off' : ''}`}>
      <span className="bi-card-name">IMPERIAL NOIR</span>
      <img className="bi-card-mono" src={logo} alt="" draggable="false" />
      <span className="bi-card-chip" />
      <span className="bi-card-number">•••• •••• •••• {card.last4}</span>
      <span className="bi-card-holder">{(holderName || card.holder).toUpperCase()}</span>
      <span className="bi-card-exp">
        <small>EXP</small> {card.expires}
      </span>
      <span className="bi-card-bank">{card.kind === 'secondary' ? 'CARTE SECONDAIRE' : 'WINCHESTER BANK'}</span>
      {card.status !== 'active' && <span className="bi-card-status">{card.statusLabel}</span>}
    </div>
  )
}

function LimitBar({ label, used, limit, hidden }) {
  const percent = limit ? Math.min((used / limit) * 100, 100) : 100
  return (
    <div className="bi-limit">
      <div className="bi-limit-top">
        <span>{label}</span>
        <span>
          <Money cents={used} hidden={hidden} /> / <Money cents={limit} hidden={hidden} />
        </span>
      </div>
      <div className="bi-limit-bar">
        <div style={{ width: `${percent}%` }} />
      </div>
      <small>
        Reste <Money cents={Math.max(limit - used, 0)} hidden={hidden} /> sur 30 jours
      </small>
    </div>
  )
}

// Petit formulaire générique (plafonds, carte secondaire)
function LimitFields({ pay, setPay, withdraw, setWithdraw }) {
  return (
    <>
      <label className="bi-field">
        <span>Plafond de paiement souhaité (30 jours, USD)</span>
        <input inputMode="decimal" value={pay} onChange={(e) => setPay(e.target.value)} placeholder="Laisser vide : au choix du banquier" />
      </label>
      <label className="bi-field">
        <span>Plafond de retrait souhaité (30 jours, USD)</span>
        <input inputMode="decimal" value={withdraw} onChange={(e) => setWithdraw(e.target.value)} placeholder="Laisser vide : au choix du banquier" />
      </label>
    </>
  )
}

function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (fn, after) => {
    setBusy(true)
    setError('')
    try {
      await fn()
      after?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

export function CardDetailPage({ cardId, hidden, onBack, onOpenTx, onDone }) {
  const card = getCards().find((c) => c.id === cardId)
  const [mode, setMode] = useState('view') // view | lost | limits | disable
  const [pay, setPay] = useState('')
  const [withdraw, setWithdraw] = useState('')
  const { busy, error, run } = useAction()
  if (!card) return null
  const payments = cardTransactions(card.id)
  const final = isFinal(card)

  if (mode === 'lost') {
    return (
      <div className="bi-page-body">
        <PageHeader title="Carte perdue" onBack={() => setMode('view')} />
        <CardVisual card={card} />
        <p className="bi-text">
          La carte •••• {card.last4} sera bloquée <strong>définitivement</strong>. Une demande de nouvelle carte est
          envoyée à votre banquier, avec les mêmes plafonds.
        </p>
        <p className="bi-form-error">{error || ' '}</p>
        <button type="button" className="bi-button is-wide is-danger" disabled={busy} onClick={() => run(() => reportLost(card.id), () => onDone('Carte bloquée. Votre banquier prépare une nouvelle carte.'))}>
          Confirmer : carte perdue ou volée
        </button>
      </div>
    )
  }

  if (mode === 'limits' || mode === 'disable') {
    const isLimits = mode === 'limits'
    const submit = () => {
      if (!isLimits) return sendRequest('disable_card', { cardId: card.id })
      const p = dollarsToCents(pay)
      const w = dollarsToCents(withdraw)
      if (Number.isNaN(p) || Number.isNaN(w)) throw new Error('Montant invalide.')
      return sendRequest('limits', { cardId: card.id, payLimit: p, withdrawLimit: w })
    }
    return (
      <div className="bi-page-body">
        <PageHeader title={isLimits ? 'Plafonds' : 'Désactivation'} onBack={() => setMode('view')} />
        <p className="bi-text">
          {isLimits
            ? `Plafonds actuels : ${formatUSD(card.payLimit)} de paiements et ${formatUSD(card.withdrawLimit)} de retraits sur 30 jours. Votre banquier étudiera votre demande.`
            : `Vous demandez la désactivation définitive de la carte •••• ${card.last4}${card.kind === 'secondary' ? ` de ${card.holder}` : ''}.`}
        </p>
        {isLimits && <LimitFields pay={pay} setPay={setPay} withdraw={withdraw} setWithdraw={setWithdraw} />}
        <p className="bi-form-error">{error || ' '}</p>
        <button type="button" className="bi-button is-wide is-solid" disabled={busy} onClick={() => run(submit, () => onDone('Demande envoyée à votre banquier.'))}>
          Envoyer la demande
        </button>
      </div>
    )
  }

  return (
    <div className="bi-page-body">
      <PageHeader title={card.kind === 'secondary' ? 'Carte secondaire' : 'Carte principale'} onBack={onBack} />
      <CardVisual card={card} />

      <section className="bi-panel">
        <div className="bi-panel-row">
          <span>Titulaire</span>
          <strong>{card.holder}</strong>
        </div>
        {card.kind === 'secondary' && (
          <div className="bi-panel-row">
            <span>Lien</span>
            <strong>{card.relation}</strong>
          </div>
        )}
        <div className="bi-panel-row">
          <span>Statut</span>
          <strong className={card.status === 'active' ? 'bi-gold' : ''}>{card.statusLabel}</strong>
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

      {!final && (
        <div className="bi-card-actions">
          {card.status !== 'suspended' && (
            <button type="button" disabled={busy} onClick={() => run(() => blockCard(card.id, card.status === 'active'))}>
              {card.status === 'blocked' ? 'Débloquer la carte' : 'Bloquer temporairement'}
            </button>
          )}
          <button type="button" onClick={() => setMode('limits')}>
            Modifier les plafonds
          </button>
          {card.kind === 'secondary' && (
            <button type="button" onClick={() => setMode('disable')}>
              Demander la désactivation
            </button>
          )}
          <button type="button" className="is-danger" onClick={() => setMode('lost')}>
            Carte perdue ou volée
          </button>
        </div>
      )}
      {card.status === 'suspended' && <p className="bi-fine">Carte suspendue par la banque : contactez votre banquier.</p>}
      <p className="bi-form-error">{error || ' '}</p>

      <section className="bi-section">
        <div className="bi-section-head">
          <h3>Opérations de la carte</h3>
        </div>
        {payments.length ? (
          <div className="bi-tx-list">
            {payments.map((tx) => (
              <TxRow key={tx.id} tx={tx} hidden={hidden} onOpen={onOpenTx} />
            ))}
          </div>
        ) : (
          <Empty>Aucune opération avec cette carte.</Empty>
        )}
      </section>
    </div>
  )
}

export function CardRequestPage({ kind, onBack, onDone }) {
  const [phone, setPhone] = useState('')
  const [relation, setRelation] = useState(RELATIONS[0])
  const [pay, setPay] = useState('')
  const [withdraw, setWithdraw] = useState('')
  const { busy, error, run } = useAction()
  const secondary = kind === 'secondary_card'

  const submit = () => {
    if (!secondary) return sendRequest('new_card')
    const digits = phone.replace(/\D/g, '')
    if (digits.length !== 7) throw new Error('Numéro au format 555-XXXX.')
    const p = dollarsToCents(pay)
    const w = dollarsToCents(withdraw)
    if (Number.isNaN(p) || Number.isNaN(w)) throw new Error('Montant invalide.')
    return sendRequest('secondary_card', {
      phone: `${digits.slice(0, 3)}-${digits.slice(3)}`,
      relation,
      payLimit: p,
      withdrawLimit: w,
    })
  }

  return (
    <div className="bi-page-body">
      <PageHeader title={secondary ? 'Carte secondaire' : 'Nouvelle carte'} onBack={onBack} />
      <p className="bi-text">
        {secondary
          ? 'Une personne de confiance pourra payer avec votre compte Imperial, dans les limites fixées. Elle ne devient jamais propriétaire du compte ni des fonds.'
          : 'Votre banquier Winchester prépare votre carte IMPERIAL NOIR et fixe ses plafonds avec vous.'}
      </p>
      {secondary && (
        <>
          <label className="bi-field">
            <span>Téléphone de la personne</span>
            <input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="555-0000" />
          </label>
          <div className="bi-recents">
            <span>Lien avec vous</span>
            <div className="bi-chips">
              {RELATIONS.map((r) => (
                <button key={r} type="button" className={relation === r ? 'is-on' : ''} onClick={() => setRelation(r)}>
                  {r}
                </button>
              ))}
            </div>
          </div>
          <LimitFields pay={pay} setPay={setPay} withdraw={withdraw} setWithdraw={setWithdraw} />
        </>
      )}
      <p className="bi-form-error">{error || ' '}</p>
      <button type="button" className="bi-button is-wide is-solid" disabled={busy} onClick={() => run(submit, () => onDone('Demande envoyée à votre banquier.'))}>
        Envoyer la demande
      </button>
    </div>
  )
}

const dateShort = (ms) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

export function CardsPage({ hidden, notice, onOpenCard, onRequest }) {
  const cards = getCards()
  const active = cards.filter((c) => !isFinal(c))
  const old = cards.filter(isFinal)
  const hasPrimary = active.some((c) => c.kind === 'primary')
  const requests = getRequests()
  const client = getClientInfo()

  return (
    <div className="bi-page-body">
      <PageHeader title="Cartes" />
      {notice && <p className="bi-notice">{notice}</p>}

      {active.length ? (
        <div className="bi-card-stack">
          {active.map((card) => (
            <button key={card.id} type="button" className="bi-card-button" onClick={() => onOpenCard(card.id)}>
              <CardVisual card={card} holderName={card.kind === 'primary' ? client.holder : card.holder} />
              <span className="bi-card-caption">
                <span>{card.kind === 'primary' ? 'Carte principale' : `${card.holder} · ${card.relation}`}</span>
                <span>
                  Reste <Money cents={card.payLeft} hidden={hidden} />
                </span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <Empty>Vous n’avez pas encore de carte IMPERIAL NOIR.</Empty>
      )}

      <div className="bi-card-actions">
        {!hasPrimary && (
          <button type="button" onClick={() => onRequest('new_card')}>
            Demander ma carte IMPERIAL NOIR
          </button>
        )}
        <button type="button" onClick={() => onRequest('secondary_card')}>
          Demander une carte secondaire
        </button>
      </div>
      <p className="bi-fine">Pour payer ou retirer avec une carte : commande /carte sur Discord.</p>

      {requests.length > 0 && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>Mes demandes</h3>
          </div>
          <div className="bi-tx-list">
            {requests.slice(0, 8).map((r) => (
              <div key={r.id} className="bi-tx is-static">
                <span className="bi-tx-text">
                  <strong>{r.label}</strong>
                  <small>
                    {dateShort(r.createdAt)}
                    {r.payload?.holderName ? ` · ${r.payload.holderName}` : ''}
                    {r.response ? ` · ${r.response}` : ''}
                  </small>
                </span>
                <span className={`bi-request is-${r.status}`}>{REQUEST_STATUS[r.status]}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {old.length > 0 && (
        <section className="bi-section">
          <div className="bi-section-head">
            <h3>Anciennes cartes</h3>
          </div>
          <div className="bi-tx-list">
            {old.map((c) => (
              <button key={c.id} type="button" className="bi-tx" onClick={() => onOpenCard(c.id)}>
                <span className="bi-tx-text">
                  <strong>•••• {c.last4}</strong>
                  <small>
                    {c.holder} · {c.statusLabel}
                  </small>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
