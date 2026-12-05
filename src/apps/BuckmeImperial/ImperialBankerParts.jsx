/* =========================================
   BUCK ME IMPERIAL — ÉLÉMENTS DE L'ESPACE BANQUIER
   Partagés entre les dossiers clients et les dossiers entreprises :
   statut, ligne du journal d'audit, motif, code transmis, plafonds.
   ========================================= */

import { formatUSD } from './imperialService'

const STATUS_LABEL = { active: 'Actif', suspended: 'Suspendu', revoked: 'Révoqué' }

const when = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function StatusPill({ status, label }) {
  return <span className={`bi-pill is-${status}`}>{label || STATUS_LABEL[status] || status}</span>
}

const WORDS = {
  none: 'aucun accès',
  active: 'actif',
  suspended: 'suspendu',
  revoked: 'révoqué',
  banquier: 'Banquier Winchester',
  // Permissions des collaborateurs d'une entreprise
  balance: 'solde',
  history: 'historique',
  transfers: 'virements',
  payments: 'paiements',
  contracts: 'contrats',
  cards: 'cartes',
  statements: 'relevés',
}
const CARD_WORDS = { active: 'active', blocked: 'bloquée', suspended: 'suspendue', lost: 'perdue', disabled: 'désactivée' }
const isCardAction = (action) => action.startsWith('card_') || action.startsWith('sovereign_')

// Détail lisible d'une ligne du journal (montants en dollars, statuts en français)
function auditDetail(a) {
  if (a.action === 'staff_credit' || a.action === 'staff_debit') {
    return `Solde ${formatUSD(Number(a.oldValue) || 0)} → ${formatUSD(Number(a.newValue) || 0)}`
  }
  const money = (text) =>
    String(text || '')
      .replace(/(paiement|retrait) (\d+)/g, (_, k, n) => `${k} ${formatUSD(Number(n))}`)
      // Lignes de cartes : « #3 active » => « Carte #3 : active »
      .replace(/^#(\d+) (\w+)/, (m, id, w) => (isCardAction(a.action) ? `Carte #${id} : ${CARD_WORDS[w] || w}` : m))
      .replace(/\b(none|active|suspended|revoked|banquier|balance|history|transfers|payments|contracts|cards|statements)\b/g, (w) =>
        a.action.startsWith('contract_') ? w : WORDS[w],
      )
  if (a.oldValue && a.newValue) {
    const before = money(a.oldValue)
    let after = money(a.newValue)
    // « Contrat #1 : $300,000.00 → Contrat #1 : $303,750.00 » => « … → $303,750.00 »
    const prefix = before.match(/^(Contrat|Carte) #\d+ : /)?.[0]
    if (prefix && after.startsWith(prefix)) after = after.slice(prefix.length)
    return `${before} → ${after}`
  }
  return money(a.newValue || a.oldValue)
}

// onOpenClient(id) : id d'un client, ou « company:<id> » pour une entreprise
export function AuditRow({ entry, showClient = true, onOpenClient }) {
  const detail = auditDetail(entry)
  const Tag = onOpenClient ? 'button' : 'div'
  return (
    <Tag
      type={onOpenClient ? 'button' : undefined}
      className={`bi-audit ${onOpenClient ? '' : 'is-static'}`}
      onClick={onOpenClient ? () => onOpenClient(entry.clientId) : undefined}
    >
      <span className="bi-audit-top">
        <strong>{entry.label}</strong>
        <small>{when.format(entry.at)}</small>
      </span>
      <small>
        Par {entry.staff}
        {showClient && entry.client ? ` · ${entry.clientId?.startsWith('company:') ? '🏢 ' : ''}${entry.client}` : ''}
      </small>
      {detail && <small className="bi-audit-detail">{detail}</small>}
      {entry.note && <small className="bi-audit-note">« {entry.note} »</small>}
    </Tag>
  )
}

export function NoteField({ value, onChange, required = false }) {
  return (
    <label className="bi-field">
      <span>{required ? 'Motif (obligatoire)' : 'Motif (facultatif, gardé dans le journal)'}</span>
      <input value={value} maxLength={200} onChange={(e) => onChange(e.target.value)} placeholder="Ex. Rendez-vous du 4 décembre" />
    </label>
  )
}

export function CodeNotice({ result, who = 'au client' }) {
  if (!result) return null
  return result.code ? (
    <div className="bi-code-box">
      <small>MP fermés : donnez ce code {who}, en privé</small>
      <strong className="bi-mono">{result.code}</strong>
    </div>
  ) : (
    <p className="bi-notice">Code envoyé {who} en message privé sur Discord.</p>
  )
}

export function LimitInputs({ pay, setPay, withdraw, setWithdraw, placeholders = ['100,000', '20,000'] }) {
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
