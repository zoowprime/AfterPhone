import { waitingClients } from './ClientOrders'
import { buckmeApps } from './buckmeEntry'

/* =========================================
   APPS DE LA TABLETTE D'ENTREPRISE : icônes, noms, et qui voit quoi
   Écrans : TradeCatalogue.jsx, TradeDesk.jsx, OfficeApps.jsx, GarageApps.jsx, TaxiApps.jsx, PoliceApps.jsx, GovApps.jsx, CourtApps.jsx, LawyerApps.jsx.
   ========================================= */

export const ICONS = {
  catalogue: <path d="M5 4.5h5.5A2.5 2.5 0 0 1 13 7v13a2.5 2.5 0 0 0-2.5-2H5v-13.5zM21 4.5h-5.5A2.5 2.5 0 0 0 13 7v13a2.5 2.5 0 0 1 2.5-2H21v-13.5z" transform="translate(-1 0)" />,
  stock: <path d="M12 3.5 20 8v8.5l-8 4.5-8-4.5V8l8-4.5zM4.2 8.2 12 12.5l7.8-4.3M12 12.5V21M8 5.8l8 4.4" />,
  suppliers: <path d="M3 6.5h11v10H3v-10zM14 10h3.6l3.4 3.4v3.1h-7V10zM7 19.2a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM17 19.2a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z" />,
  requests: <path d="M7 5h10v15.5H7V5zM10 3.5h4V6.5h-4v-3zM9.8 11l1.2 1.2 2.2-2.4M9.8 16l1.2 1.2 2.2-2.4M15 11.2h.1M15 16.2h.1" />,
  sale: <path d="M4 5h2.2l2 10.5h9.3L19.5 8H7M9.8 19.6a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2zM16.2 19.6a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2z" />,
  billing: <path d="M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4v-17zM9 8h6M9 11.2h6M9 14.4h3.2" />,
  customs: <path d="M5 16.5v-4l2-5.2A2 2 0 0 1 8.9 6h6.2A2 2 0 0 1 17 7.3l2 5.2v4H5zM5.5 12h13M7 16.5v2M17 16.5v2M8 14.3h.1M16 14.3h.1M19.5 2.8v3.4M17.8 4.5h3.4" />,
  tools: <path d="M14.6 6.6a4 4 0 0 1 5-3.4l-2.7 2.7.4 1.8 1.8.4 2.7-2.7a4 4 0 0 1-5.4 4.8l-8.6 8.7a2 2 0 0 1-2.9-2.9l8.7-8.6a4 4 0 0 1 1-.8z" transform="translate(-1.2 .6)" />,
  prices: <path d="M12.5 4H19a1 1 0 0 1 1 1v6.5l-8.3 8.3a1.5 1.5 0 0 1-2.1 0l-5.4-5.4a1.5 1.5 0 0 1 0-2.1L12.5 4zM16 8.1h.1" />,
  rides: <path d="M5 17v-4l2-4.8A2 2 0 0 1 8.9 7h6.2A2 2 0 0 1 17 8.2l2 4.8v4H5zM5.5 13h13M7 17v2M17 17v2M8 15h.1M16 15h.1M10 7V4.5h4V7" />,
  meter: <path d="M4 17a8 8 0 1 1 16 0M12 17l4-5.5M12 9v1.2M6.2 14.4l1 .5M17.8 14.4l-1 .5M4 17h16" />,
  ranking: <path d="M8 4.5h8V10a4 4 0 0 1-8 0V4.5zM8 6H4.8c0 3 1 4.7 3.4 5M16 6h3.2c0 3-1 4.7-3.4 5M12 14v3.5M8.5 19.5h7M10 17.5h4v2h-4z" />,
  alerts: <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5M4 16.5h16V20H4v-3.5zM12 2.2v1.2M4.6 5l.9.9M19.4 5l-.9.9M12 8.4v4.4" />,
  people: <path d="M4 5h16v14H4V5zM9 12a2.1 2.1 0 1 0 0-4.2A2.1 2.1 0 0 0 9 12zM5.9 16.4c.3-1.7 1.5-2.6 3.1-2.6s2.8.9 3.1 2.6M14.5 9h3M14.5 12h3M14.5 15h2" />,
  radio: <path d="M8 8.5h8.5a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1zM9.2 8.5V2.8M10 11.5h4.5v3H10zM10 17.3h.1M12.3 17.3h.1M14.5 17.3h.1" />,
  evidence: <path d="M4 9h16v11H4V9zM4 9l2-4h12l2 4M10 5v4h4V5M9 14.5l2.2 2.2 4-4.2" />,
  locker: <path d="M6 3.5h12v16.5H6V3.5zM9 7h6M9 9.5h6M14.8 13v2.4M7.5 20v1M16.5 20v1" />,
  cells: <path d="M4 4.5h16M4 19.5h16M6 4.5v15M10 4.5v15M14 4.5v15M18 4.5v15" />,
  trace: <path d="M12 13.5a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2zM12 13.5V20M8.4 15.4a5 5 0 0 1 0-7M15.6 8.4a5 5 0 0 1 0 7M5.8 18a8.6 8.6 0 0 1 0-12.2M18.2 5.8a8.6 8.6 0 0 1 0 12.2" />,
  laws: <path d="M12 4v16M8 20h8M5 7.5l7-2 7 2M5 7.5 2.5 13.5h5L5 7.5zM19 7.5l-2.5 6h5L19 7.5zM2.5 13.5a2.5 2.5 0 0 0 5 0M16.5 13.5a2.5 2.5 0 0 0 5 0" />,
  permits: <path d="M5 3.5h14v13H5v-13zM8.5 7.5h7M8.5 10.5h4M15 18.6a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6zM13.6 18.2 13 22l2-1.1 2 1.1-.6-3.8" />,
  news: <path d="M4 10v4h3l8 4.5v-13L7 10H4zM8 14.5l1 5h2.2l-1-4M18 9.5a3.6 3.6 0 0 1 0 5M20 7a7 7 0 0 1 0 10" />,
  files: <path d="M3.5 6h6l2 2.5h9V19h-17V6zM7.5 12.5h9M7.5 15.5h6" />,
  hearings: <path d="m13.2 3.6 5.6 5.6M11.6 5.2l5.6 5.6M14.4 4.4l-4.3 4.3 3.6 3.6L18 8M11.9 10.5 4 18.4l1.6 1.6 7.9-7.9M12.5 20.4h8" />,
  warrants: <path d="M6 3.5h9l3.5 3.5v13.5H6v-17zM15 3.5V7h3.5M9 11h6M9 14h3.5M13.5 17.6c1-1.4 1.8-1.4 1.8 0s.9 1 1.7 0" />,
  rulings: <path d="M6 3.5h12v17H6v-17zM9 7.5h6M9 10.5h6M12 17.6a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8z" />,
  erasures: <path d="m9 19.5-5-5 9.5-9.5 6.5 6.5-8 8H9zM8.7 9.8l6.5 6.5M12 19.5h8" />,
  bar: <path d="M12 4.5 21 9l-9 4.5L3 9l9-4.5zM6.5 11v4.8c3 2.6 8 2.6 11 0V11M21 9v5.5" />,
  clients: <path d="M4 5h16v11h-8l-4.5 3.8V16H4V5zM12 11.5a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8zM8.8 14c.5-1.3 1.7-1.9 3.2-1.9s2.7.6 3.2 1.9" />,
  cash: <path d="M4 7.5h16v10H4v-10zM12 15a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6.5 10v.1M17.5 15v.1" />,
  team: <path d="M9 11.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM3.5 19c.3-3.2 2.5-5 5.5-5s5.2 1.8 5.5 5M15.5 5.5a3 3 0 0 1 0 5.7M17 14.2c2 .5 3.3 2.2 3.5 4.8" />,
}

const isGarage = (d) => d.company.sector === 'garage'
const isTaxi = (d) => d.company.sector === 'taxi'
const isPolice = (d) => d.company.sector === 'police'
const isGov = (d) => d.company.sector === 'government'
const isCourt = (d) => d.company.sector === 'justice'
const isFirm = (d) => d.company.sector === 'lawfirm'
export const COURT_APPS = ['cases', 'hearings', 'warrants', 'custody', 'erasures', 'rulings', 'bar', 'court', 'till']
export const LAWYER_APPS = ['clients', 'files', 'barlist']
export const GOV_APPS = ['laws', 'permits', 'news', 'members', 'treasury']
export const POLICE_APPS = ['alerts', 'people', 'radio', 'evidence', 'locker', 'cells', 'trace', 'officers', 'account', 'justice']
export const TAXI_APPS = ['rides', 'meter', 'ranking', 'fares']
const APPS = [
  { id: 'alerts', label: 'Alertes', tone: 'is-rose', when: isPolice },
  { id: 'people', label: 'Fichier', tone: 'is-blue', when: isPolice },
  { id: 'radio', label: 'Radio', tone: 'is-night', when: isPolice },
  { id: 'evidence', label: 'Saisies', tone: 'is-orange', when: isPolice },
  { id: 'locker', label: 'Mon casier', tone: 'is-grey', when: isPolice },
  { id: 'cells', label: 'Cellules', tone: 'is-indigo', when: isPolice },
  { id: 'trace', label: 'Traçage', tone: 'is-green', when: isPolice },
  { id: 'officers', label: 'Agents', tone: 'is-brown', when: isPolice },
  { id: 'account', label: 'Compte', tone: 'is-mint', when: (d) => isPolice(d) && d.me.isLead },
  { id: 'justice', label: 'Justice', tone: 'is-orange', when: isPolice },
  { id: 'cases', label: 'Affaires', tone: 'is-indigo', when: isCourt },
  { id: 'hearings', label: 'Audiences', tone: 'is-rose', when: isCourt },
  { id: 'warrants', label: 'Mandats', tone: 'is-orange', when: isCourt },
  { id: 'custody', label: 'Garde à vue', tone: 'is-night', when: isCourt },
  { id: 'erasures', label: 'Casiers', tone: 'is-grey', when: isCourt },
  { id: 'rulings', label: 'Jugements', tone: 'is-brown', when: isCourt },
  { id: 'bar', label: 'Barreau', tone: 'is-green', when: isCourt },
  { id: 'court', label: 'La cour', tone: 'is-blue', when: isCourt },
  { id: 'till', label: 'Caisse', tone: 'is-mint', when: isCourt },
  { id: 'clients', label: 'Clients', tone: 'is-rose', when: isFirm },
  { id: 'files', label: 'Dossiers', tone: 'is-indigo', when: isFirm },
  { id: 'barlist', label: 'Barreau', tone: 'is-brown', when: isFirm },
  { id: 'laws', label: 'Lois', tone: 'is-indigo', when: isGov },
  { id: 'permits', label: 'Licences', tone: 'is-orange', when: isGov },
  { id: 'news', label: 'Annonces', tone: 'is-rose', when: isGov },
  { id: 'members', label: 'Membres', tone: 'is-blue', when: isGov },
  { id: 'treasury', label: 'Trésor', tone: 'is-mint', when: (d) => isGov(d) && d.me.isLead },
  { id: 'rides', label: 'Courses', tone: 'is-rose', when: isTaxi },
  { id: 'meter', label: 'Compteur', tone: 'is-night', when: isTaxi },
  { id: 'ranking', label: 'Classement', tone: 'is-orange', when: (d) => isTaxi(d) && d.me.isLead },
  { id: 'fares', label: 'Tarifs', tone: 'is-brown', when: (d) => isTaxi(d) && d.me.isLead },
  { id: 'customs', label: 'Customs', tone: 'is-indigo', when: isGarage },
  { id: 'tools', label: 'Atelier', tone: 'is-grey', when: isGarage },
  { id: 'catalogue', label: 'Catalogue', tone: 'is-night', when: (d) => d.items.length > 0 },
  { id: 'stock', label: 'Stock', tone: 'is-green', when: () => true },
  { id: 'suppliers', label: 'Fournisseurs', tone: 'is-orange', when: () => true },
  { id: 'requests', label: 'Commandes', tone: 'is-rose', when: (d) => d.sells || d.items.some((i) => i.pro) || d.requests.length > 0 },
  { id: 'sale', label: 'Vente', tone: 'is-indigo', when: (d) => d.sells },
  { id: 'billing', label: 'Factures', tone: 'is-blue', when: () => true },
  { id: 'prices', label: 'Tarifs', tone: 'is-brown', when: (d) => isGarage(d) && d.me.isLead },
  { id: 'cash', label: 'Caisse', tone: 'is-mint', when: (d) => d.me.isLead && !isPolice(d) && !isGov(d) && !isCourt(d) },
  { id: 'team', label: 'Équipe', tone: 'is-blue', when: (d) => d.me.isBoss && !['hospital', 'police', 'government', 'justice'].includes(d.company.sector) },
]

const SAME_ICON = { members: 'team', treasury: 'cash', fares: 'prices', officers: 'team', account: 'cash', justice: 'laws', cases: 'files', custody: 'cells', court: 'team', till: 'cash', barlist: 'bar' }
const waiting = (list) => list.filter((x) => x.status === 'pending').length
const OFFICE = ['ranking', 'fares', 'officers', 'account', 'prices', 'cash', 'team', 'members', 'treasury', 'bar', 'court', 'till']
const JOB = [...COURT_APPS, ...LAWYER_APPS, ...GOV_APPS, ...POLICE_APPS, ...TAXI_APPS, 'customs', 'tools']
const groupOf = (id) => (OFFICE.includes(id) ? 'Direction' : JOB.includes(id) ? 'Le métier' : 'Commerce')
const iconOf = (id) => ICONS[SAME_ICON[id] || id]
// Une app par son id : raccourcis de Métiers (jobs/JobHome.jsx)
export const tradeApp = (id) => {
  const app = APPS.find((a) => a.id === id)
  return app && { ...app, icon: iconOf(id) }
}
export function appsOf(data) {
  const j = data.justice || {}
  const badges = { cases: (j.cases || 0) + (j.appeals || 0), erasures: j.erasures, warrants: j.warrants, bar: j.bar, till: j.due, clients: j.clients, laws: data.government?.laws, permits: data.government?.requests, alerts: data.police?.alerts, rides: data.taxi?.waiting, requests: waiting(data.requests) + waitingClients(data), sale: waiting(data.sales), suppliers: data.orders.filter((o) => o.status === 'shipped').length }
  const own = APPS.filter((a) => a.when(data)).map(({ when, ...a }) => ({ ...a, icon: iconOf(a.id), group: groupOf(a.id), badge: badges[a.id] })) // eslint-disable-line no-unused-vars
  return [...own, ...buckmeApps(data)]
}

// Widget de l'accueil : ce qu'il y a à faire d'abord, sinon la prochaine livraison
export function widgetOf(data) {
  if (data.police) return { title: data.company.name, value: data.police.alerts, text: data.police.alerts > 1 ? 'alertes à valider' : 'alerte à valider' }
  if (data.government) {
    const { laws, requests } = data.government
    if (!laws && requests) return { title: data.company.name, value: requests, text: `demande${requests > 1 ? 's' : ''} de licence` }
    return { title: data.company.name, value: laws, text: `loi${laws > 1 ? 's' : ''} qui t’attend${laws > 1 ? 'ent' : ''}` }
  }
  if (isCourt(data)) {
    const n = Object.values(data.justice || {}).reduce((s, x) => s + x, 0)
    return { title: data.company.name, value: n, text: `dossier${n > 1 ? 's' : ''} à traiter` }
  }
  if (isFirm(data)) return { title: data.company.name, value: data.justice?.clients || 0, text: data.justice?.clients > 1 ? 'clients qui t’attendent' : 'client qui t’attend' }
  if (data.taxi?.waiting) return { title: data.company.name, value: data.taxi.waiting, text: `course${data.taxi.waiting > 1 ? 's' : ''} à prendre` }
  if (data.taxi?.best) return { title: 'Meilleur coursier', value: `${data.taxi.best.total.toLocaleString('fr-FR')} $`, text: `${data.taxi.best.name}, ${data.taxi.best.rides} course${data.taxi.best.rides > 1 ? 's' : ''} cette semaine` }
  const todo = waiting(data.requests) + waitingClients(data)
  if (todo) return { title: data.company.name, value: todo, text: `commande${todo > 1 ? 's' : ''} à préparer` }
  const coming = data.orders.filter((o) => o.status === 'shipped').sort((a, b) => a.eta - b.eta)
  if (!coming.length) return { title: data.company.name, value: 0, text: isTaxi(data) ? 'course à prendre' : 'livraison en route' }
  const at = new Date(coming[0].eta - data.offset).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return { title: data.company.name, value: coming.length, text: `livraison${coming.length > 1 ? 's' : ''} en route, prochaine à ${at}` }
}
