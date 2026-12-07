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
