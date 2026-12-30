// Textes de la catégorie Banque (formules, journal, filtres)
import { formatMoney } from '../../apps/Buckme/buckmeService'

export { formatMoney }

// 1234567890 => « 1234 567 890 »
export const spacedAccount = (n) => String(n || '').replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3')

// Couleur de chaque formule (pastilles et cartes)
export const PLAN_TONES = {
  buckme: 'is-buckme',
  premium: 'is-premium',
  imperial: 'is-imperial',
  pro: 'is-pro',
  corporate: 'is-corporate',
}

export const PLAN_SHORT = {
  buckme: 'Buck Me',
  premium: 'Premium',
  imperial: 'Impérial',
  pro: 'Pro',
  corporate: 'Corporate',
}

export const FILTERS = [
  { id: 'all', label: 'Tous' },
  { id: 'opened', label: 'Ouverts' },
  { id: 'closed', label: 'En attente' },
  { id: 'buckme', label: 'Buck Me' },
  { id: 'premium', label: 'Premium' },
  { id: 'imperial', label: 'Impérial' },
  { id: 'frozen', label: 'Gelés' },
  { id: 'below', label: 'Sous le dépôt min.' },
  { id: 'blacklist', label: 'Liste noire' },
]

export const IMPERIAL_STATUS = {
  none: 'Aucun accès',
  active: 'Actif',
  suspended: 'Suspendu',
  revoked: 'Révoqué',
}

export const AUDIT_LABELS = {
  account_open: 'Compte ouvert',
  account_close: 'Compte clôturé',
  account_refused: 'Ouverture refusée',
  firm_loan: 'Prêt à une entreprise en difficulté',
  savings_open: 'Livret ouvert',
  savings_close: 'Livret verrouillé',
  plan_change: 'Formule changée',
  freeze: 'Compte gelé',
  unfreeze: 'Compte dégelé',
  credit: 'Crédit manuel',
  debit: 'Débit manuel',
  pro_create: 'Compte Pro ouvert',
  pro_code: 'Nouveau code Pro',
  imperial_activate: 'Impérial activé',
  imperial_suspend: 'Impérial suspendu',
  imperial_reactivate: 'Impérial réactivé',
  imperial_revoke: 'Impérial révoqué',
  imperial_new_code: 'Nouveau code Impérial',
  banker_add: 'Banquier ajouté',
  banker_role: 'Rang changé',
  banker_remove: 'Banquier retiré',
  banker_code: 'Nouveau code banquier',
  plan_update: 'Formule modifiée',
  plan_reset: 'Formule remise par défaut',
  vault_in: 'Liquide déposé au coffre',
  vault_out: 'Liquide sorti du coffre',
  card_create: 'Carte émise',
  card_limits: 'Plafonds de carte',
  card_suspend: 'Carte suspendue',
  card_reactivate: 'Carte réactivée',
  card_disable: 'Carte désactivée',
  loan_draft: 'Crédit préparé',
  loan_start: 'Crédit accordé',
  loan_repay: 'Remboursement',
  loan_penalty: 'Mise en demeure',
  loan_freeze: 'Pénalités gelées',
  loan_unfreeze: 'Pénalités dégelées',
  loan_edit: 'Crédit modifié',
  loan_cancel: 'Brouillon annulé',
  loan_remit: 'Dette remise',
  loan_seize: 'Saisie',
  blacklist_add: 'Liste noire',
  blacklist_remove: 'Retiré de la liste noire',
  ritual_run: 'Rituel du dimanche',
  payroll_set: 'Paie : employé',
  payroll_remove: 'Paie : employé retiré',
  payroll_run: 'Paie groupée versée',
  invoice_create: 'Facture émise',
  invoice_paid: 'Facture encaissée',
  invoice_factor: 'Affacturage',
  invoice_cancel: 'Facture annulée',
  escrow_create: 'Séquestre ouvert',
  escrow_release: 'Séquestre libéré',
  escrow_cancel: 'Séquestre annulé',
  credit_line_set: 'Ligne de trésorerie',
  credit_line_close: 'Ligne fermée',
  credit_line_draw: 'Tirage de trésorerie',
  credit_line_repay: 'Remboursement de trésorerie',
  score_set: 'Score Buck corrigé',
  score_reset: 'Score Buck recalculé',
  crisis_on: 'Mode crise activé',
  crisis_off: 'Mode crise levé',
  alert_dismiss: 'Alerte classée',
  alert_restore: 'Alerte rouverte',
  pilot_thresholds: 'Seuils des alertes',
}

export const AUDIT_ICONS = {
  account_open: 'check',
  account_close: 'lock',
  freeze: 'lock',
  unfreeze: 'check',
  credit: 'plus',
  debit: 'minus',
  banker_add: 'user',
  banker_remove: 'trash',
  plan_update: 'grid',
  plan_reset: 'undo',
  vault_in: 'plus',
  vault_out: 'minus',
  card_create: 'card',
  loan_start: 'cash',
  loan_repay: 'cash',
  loan_penalty: 'warning',
  loan_seize: 'gavel',
  blacklist_add: 'ban',
}

export const ROLE_SHORT = { conseiller: 'Conseiller', senior: 'Senior', directeur: 'Directeur' }

// Champs d'une formule, dans l'ordre affiché (unit : $ ou % ou h)
export const PLAN_FIELDS = [
  { key: 'minDeposit', label: 'Dépôt minimum', unit: '$' },
  { key: 'weeklyFee', label: 'Abonnement par semaine', unit: '$', zero: 'Gratuit' },
  { key: 'bigTransferFrom', label: 'Gros virement à partir de', unit: '$' },
  { key: 'bigTransferFeePct', label: 'Frais sur gros virement', unit: '%' },
  { key: 'currentCeiling', label: 'Plafond du compte (0 = aucun)', unit: '$' },
  { key: 'savingsCeiling', label: 'Plafond du livret (0 = aucun)', unit: '$' },
  { key: 'savingsRateMin', label: 'Taux du livret, minimum / semaine', unit: '%' },
  { key: 'savingsRateMax', label: 'Taux du livret, maximum / semaine', unit: '%' },
  { key: 'noticeHours', label: 'Préavis de retrait du livret', unit: 'h' },
]

export function planValue(value, unit, zero = 'Aucun') {
  if (unit === '$') return value > 0 ? formatMoney(value * 100) : zero
  if (unit === '%') return `${String(value).replace('.', ',')} %`
  return `${value} h`
}

// Crédits : couleur du statut calculé par le bot
export const LOAN_HEALTH = {
  ok: { label: 'OK', tone: 'is-ok' },
  grace: { label: 'Délai de grâce', tone: 'is-warn' },
  late: { label: 'Retard', tone: 'is-danger' },
  draft: { label: 'À valider', tone: 'is-warn' },
  paid: { label: 'Remboursé', tone: 'is-dim' },
  seized: { label: 'Saisi', tone: 'is-danger' },
  cancelled: { label: 'Annulé', tone: 'is-dim' },
}

export const LOAN_FILTERS = [
  { id: 'current', label: 'En cours' },
  { id: 'late', label: 'En retard' },
  { id: 'draft', label: 'À valider' },
  { id: 'closed', label: 'Terminés' },
  { id: 'blacklist', label: 'Liste noire' },
]

// 4.5 => « 4,5 % »
export const pctText = (n) => `${String(n).replace('.', ',')} %`

export const dayText = (ms) =>
  new Date(ms).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
