import { useState } from 'react'
import { ConfirmDialog } from '../common/Dialog'
import PlayerPicker from '../common/PlayerPicker'
import { Icon } from '../icons'
import { bankPlayers } from '../panelApi'
import { PLAN_TONES, formatMoney } from './bankText'

/* =========================================
   CARTES DU CLIENT (fiche client, catégorie Banque)
   Les 5 cartes au même endroit : ORIGIN (Buck Me), ÉCLIPSE (Premium),
   ATELIER (Pro), IMPERIAL NOIR (Impérial), IMPERIAL SOVEREIGN (Corporate).
   Plafonds proposés = ceux de la formule, toujours modifiables.
   ========================================= */

const TONE_BRAND = { buckme: 'BUCK ME', premium: 'BUCK ME', pro: 'BUCK ME PRO', imperial: 'WINCHESTER', corporate: 'WINCHESTER' }

export function CardArt({ card }) {
  return (
    <div className={`pn-bank-cardart is-small ${PLAN_TONES[card.tone]} ${card.usable ? '' : 'is-dead'}`} aria-hidden="true">
      <span className="pn-bank-cardart-brand">{TONE_BRAND[card.tone]}</span>
      <span className="pn-bank-cardart-chip" />
      <span className="pn-bank-cardart-number">•••• {card.last4}</span>
      <span className="pn-bank-cardart-name">{card.typeName}</span>
      <span className="pn-bank-cardart-exp">{card.expires}</span>
    </div>
  )
}

function BankCards({ client, canOperate, onRun }) {
  const [dialog, setDialog] = useState(null)
  const cards = client.cards || []
  const accounts = client.cardAccounts || []

  return (
    <section className="pn-staff-card pn-bank-card">
      <header>
        <h3>
          <Icon name="card" size={20} />
          Cartes
        </h3>
        {canOperate && accounts.length > 0 && (
          <div className="pn-staff-card-actions">
            <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'issue' })}>
              <Icon name="plus" size={16} /> Émettre une carte
            </button>
          </div>
        )}
      </header>
      {cards.length === 0 ? (
        <p className="pn-muted">
          {accounts.length ? 'Aucune carte pour le moment.' : 'Aucune carte. Il faut d’abord un compte ouvert.'}
        </p>
      ) : (
        <ul className="pn-bank-cards">
          {cards.map((c) => (
            <li key={c.key} className={c.usable ? '' : 'is-dead'}>
              <CardArt card={c} />
              <div className="pn-bank-card-info">
                <strong>
                  {c.typeName} •••• {c.last4}
                </strong>
                <small>
                  {c.holderName}
                  {c.secondary && ` · ${c.relation || 'carte secondaire'}`} · {c.account}
                </small>
                <span className={`pn-plan-pill ${c.status === 'active' ? 'is-ok' : c.usable ? 'is-warn' : 'is-frozen'}`}>
                  {c.statusLabel}
                </span>
                <small>
                  Paiements : reste {formatMoney(c.payLeft)} sur {formatMoney(c.payLimit)} · Retraits : reste {formatMoney(c.withdrawLeft)} sur{' '}
                  {formatMoney(c.withdrawLimit)} (30 jours)
                </small>
                {canOperate && c.usable && (
                  <div className="pn-staff-buttons">
                    <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'limits', card: c })}>
                      Plafonds
                    </button>
                    {c.status === 'suspended' ? (
                      <button
                        type="button"
                        className="pn-mini"
                        onClick={() => setDialog({ kind: 'status', card: c, action: 'reactivate' })}
                      >
                        Réactiver
                      </button>
                    ) : (
                      <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'status', card: c, action: 'suspend' })}>
                        Suspendre
                      </button>
                    )}
                    <button
                      type="button"
                      className="pn-mini is-danger"
                      onClick={() => setDialog({ kind: 'status', card: c, action: 'disable' })}
                    >
                      Désactiver
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {dialog?.kind === 'issue' && <IssueDialog client={client} accounts={accounts} onRun={onRun} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'limits' && <LimitsDialog card={dialog.card} onRun={onRun} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'status' && <StatusDialog card={dialog.card} action={dialog.action} onRun={onRun} onClose={() => setDialog(null)} />}
    </section>
  )
}

function MoneyInput({ label, value, onChange }) {
  return (
    <label className="pn-input-wrap">
      <span className="pn-input-label">{label} ($)</span>
      <input className="pn-input" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d.,\s]/g, ''))} />
    </label>
  )
}

function IssueDialog({ client, accounts, onRun, onClose }) {
  const [accountKey, setAccountKey] = useState(accounts[0].key)
  const account = accounts.find((a) => a.key === accountKey) || accounts[0]
  const [holder, setHolder] = useState(null) // null = titulaire du compte
  const [pickOther, setPickOther] = useState(false)
  const [relation, setRelation] = useState('')
  const [pay, setPay] = useState(String(account.card.payLimit))
  const [withdraw, setWithdraw] = useState(String(account.card.withdrawLimit))

  const chooseAccount = (a) => {
    setAccountKey(a.key)
    setHolder(null)
    setPickOther(false)
    setPay(String(a.card.payLimit))
    setWithdraw(String(a.card.withdrawLimit))
  }

  // Comptes d'entreprise : la carte va au patron / à l'administrateur ou à un membre de l'équipe
  const teamHolders = account.holders?.filter((h) => h.id !== client.id) || null

  return (
    <ConfirmDialog
      title="Émettre une carte"
      icon="card"
      confirmLabel={`Émettre la carte ${account.card.name}`}
      motif="optional"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={(note) =>
        onRun('card', {
          account: account.key,
          holderId: holder?.id || null,
          relation: holder ? relation : '',
          payLimit: pay,
          withdrawLimit: withdraw,
          note,
        })
      }
      extra={
        <>
          <span className="pn-input-label">Compte</span>
          <div className="pn-segment-row">
            {accounts.map((a) => (
              <button key={a.key} type="button" className={`pn-chip ${a.key === account.key ? 'is-active' : ''}`} onClick={() => chooseAccount(a)}>
                {a.label} · {a.card.name}
              </button>
            ))}
          </div>

          <span className="pn-input-label">Titulaire</span>
          <div className="pn-segment-row">
            <button
              type="button"
              className={`pn-chip ${!holder && !pickOther ? 'is-active' : ''}`}
              onClick={() => {
                setHolder(null)
                setPickOther(false)
              }}
            >
              {client.name} (carte principale)
            </button>
            {teamHolders
              ? teamHolders.map((h) => (
                  <button key={h.id} type="button" className={`pn-chip ${holder?.id === h.id ? 'is-active' : ''}`} onClick={() => setHolder(h)}>
                    {h.name}
                  </button>
                ))
              : (
                <button type="button" className={`pn-chip ${pickOther ? 'is-active' : ''}`} onClick={() => setPickOther(true)}>
                  Une autre personne (carte secondaire)
                </button>
              )}
          </div>
          {pickOther && !teamHolders && (
            <PlayerPicker
              load={bankPlayers}
              selectedId={holder?.id}
              onPick={(p) => setHolder({ id: p.id, name: p.rpName })}
              placeholder="Nom RP, numéro 555…"
            />
          )}
          {holder && (
            <label className="pn-input-wrap">
              <span className="pn-input-label">Lien avec le titulaire du compte</span>
              <input
                className="pn-input"
                value={relation}
                maxLength={40}
                placeholder={teamHolders ? 'ex : Chef d’équipe, Livreur…' : 'ex : Conjoint, Assistant…'}
                onChange={(e) => setRelation(e.target.value)}
              />
            </label>
          )}

          <div className="pn-bank-form">
            <MoneyInput label="Plafond de paiement (30 jours)" value={pay} onChange={setPay} />
            <MoneyInput label="Plafond de retrait (30 jours)" value={withdraw} onChange={setWithdraw} />
          </div>
        </>
      }
    >
      <p className="pn-muted">
        Les plafonds proposés sont ceux de la formule. Une carte secondaire paie avec l’argent du compte, sans en devenir propriétaire.
      </p>
    </ConfirmDialog>
  )
}

function LimitsDialog({ card, onRun, onClose }) {
  const [pay, setPay] = useState(String(card.payLimit / 100))
  const [withdraw, setWithdraw] = useState(String(card.withdrawLimit / 100))
  return (
    <ConfirmDialog
      title={`Plafonds · ${card.typeName} •••• ${card.last4}`}
      icon="card"
      confirmLabel="Enregistrer"
      motif="optional"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={(note) => onRun('card-limits', { family: card.family, cardId: card.id, payLimit: pay, withdrawLimit: withdraw, note })}
      extra={
        <div className="pn-bank-form">
          <MoneyInput label="Plafond de paiement (30 jours)" value={pay} onChange={setPay} />
          <MoneyInput label="Plafond de retrait (30 jours)" value={withdraw} onChange={setWithdraw} />
        </div>
      }
    >
      <p className="pn-muted">
        {card.holderName} · déjà dépensé {formatMoney(card.payLimit - card.payLeft)} et retiré {formatMoney(card.withdrawLimit - card.withdrawLeft)} sur 30
        jours.
      </p>
    </ConfirmDialog>
  )
}

const STATUS_TEXT = {
  suspend: {
    title: 'Suspendre la carte',
    label: 'Suspendre',
    text: 'La carte ne passe plus tant que la banque ne la réactive pas. Le compte, lui, reste utilisable.',
  },
  reactivate: { title: 'Réactiver la carte', label: 'Réactiver', text: 'La carte refonctionne tout de suite.' },
  disable: { title: 'Désactiver la carte', label: 'Désactiver pour toujours', text: 'C’est définitif : il faudra émettre une nouvelle carte.' },
}

function StatusDialog({ card, action, onRun, onClose }) {
  const t = STATUS_TEXT[action]
  return (
    <ConfirmDialog
      title={`${t.title} •••• ${card.last4}`}
      icon={action === 'reactivate' ? 'check' : 'lock'}
      tone={action === 'reactivate' ? '' : 'danger'}
      confirmLabel={t.label}
      motif={action === 'reactivate' ? 'optional' : 'required'}
      onClose={onClose}
      onConfirm={(note) => onRun('card-status', { family: card.family, cardId: card.id, action, note })}
    >
      <p>
        {card.typeName} de {card.holderName}. {t.text}
      </p>
    </ConfirmDialog>
  )
}

export default BankCards
