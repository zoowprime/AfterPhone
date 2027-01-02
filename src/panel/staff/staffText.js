// Textes de l'onglet Staff (historique, dates)

export const ACTION_LABELS = {
  inventory_add: 'Objet donné',
  inventory_remove: 'Objet retiré',
  inventory_clear: 'Inventaire vidé',
  character_reset: 'Personnage réinitialisé',
  phone_reset: 'Téléphone réinitialisé',
  custody_release: 'Libéré par le staff',
  buckme_open: 'Buckme ouvert',
  buckme_close: 'Buckme verrouillé',
  savings_open: 'Épargne ouverte',
  savings_close: 'Épargne verrouillée',
  bank_credit: 'Dépôt',
  bank_debit: 'Retrait',
  pro_create: 'Buckme Pro créé',
  pro_code: 'Nouveau code Buckme Pro',
  company_create: 'Entreprise créée',
  company_close: 'Entreprise fermée',
  company_hire: 'Embauche (staff)',
  company_fire: 'Licenciement (staff)',
  company_rename: 'Entreprise renommée',
  company_boss: 'Nouveau patron',
  company_sector: 'Secteur changé',
  ban: 'Ban Discord',
  unban: 'Débannissement',
  map: 'Carte de Leonida',
  hall: 'Hall of Fame',
  npcs: 'PNJ de Leonida',
}

// Icône de chaque action dans l'historique
export const ACTION_ICONS = {
  inventory_add: 'plus',
  inventory_remove: 'minus',
  inventory_clear: 'trash',
  character_reset: 'idcard',
  phone_reset: 'phone',
  custody_release: 'lock',
  company_create: 'briefcase',
  company_close: 'trash',
  company_hire: 'plus',
  company_fire: 'minus',
  company_rename: 'briefcase',
  company_boss: 'user',
  company_sector: 'briefcase',
  ban: 'gavel',
  unban: 'check',
  map: 'map',
  hall: 'star',
  npcs: 'users',
}

// « 07/12 à 01:24 »
export function formatWhen(ms) {
  const d = new Date(ms)
  return `${d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} à ${d.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`
}

// Messages supprimés avec le ban (mêmes choix que le bot)
export const DELETE_CHOICES = [
  { value: 0, label: 'Aucun' },
  { value: 3600, label: 'Dernière heure' },
  { value: 21600, label: '6 dernières heures' },
  { value: 86400, label: 'Dernières 24 h' },
  { value: 259200, label: '3 derniers jours' },
  { value: 604800, label: '7 derniers jours' },
]

// Journal d'une entreprise RP (actions écrites par le bot)
export const COMPANY_LOG_LABELS = {
  create: 'Création',
  hire: 'Embauche',
  fire: 'Licenciement',
  quit: 'Démission',
  deposit: 'Dépôt',
  withdraw: 'Retrait',
  destroy: 'Objet détruit',
  lock: 'Retraits fermés',
  unlock: 'Retraits ouverts',
  rename: 'Renommée',
  boss: 'Nouveau patron',
  sector: 'Secteur changé',
  law: 'Loi',
  court: 'Jugement',
  permit: 'Licence',
  tax: 'Taxe',
  budget: 'Budget',
  salary: 'Salaire',
  delete: 'Fermeture',
}
