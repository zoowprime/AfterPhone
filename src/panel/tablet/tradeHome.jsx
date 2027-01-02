import { formatMoney } from '../../apps/Buckme/buckmeService'
import { openAction } from '../panelNav'
import { clientOrder, formatKg, policeHome, policeValidate, tradeRequest, tradeWork } from '../panelApi'
import { ICONS } from './tradeApps'
import { count, usd } from './ui'

/* =========================================
   CE QUE MONTRE L'ACCUEIL d'une tablette d'entreprise (affichage : Home.jsx)
   - À faire  commandes prêtes ou incomplètes, livraison bloquée, stock bientôt vide, et ce que
              le métier attend (alertes, courses, lois, affaires). Le bouton fait l'action quand
              un seul geste suffit, sinon il ouvre le bon écran.
   - Je veux  les gestes du métier (WANTS), sans ceux que ce joueur ne peut pas faire.
   - En bref  la caisse, le stock et les livraisons.
   ========================================= */

const LOW = 3
const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`
export const listOf = (lines) => lines.map((l) => `${count(l.quantity)} × ${l.name}`).join(', ')
const waiting = (list) => (list || []).filter((x) => x.status === 'pending')

// Produits déjà commandés par l'entreprise, presque finis, et que personne n'est en train de livrer
export function runningLow(data) {
  const have = new Map(data.stock.slots.map((s) => [s.itemId, s.quantity]))
  const sold = new Set(data.suppliers.flatMap((s) => s.items.map((i) => i.id)))
  const coming = new Set(data.orders.filter((o) => ['pending', 'shipped'].includes(o.status)).flatMap((o) => o.lines.map((l) => l.itemId)))
  const known = new Map(data.orders.filter((o) => o.status === 'delivered').flatMap((o) => o.lines.map((l) => [l.itemId, l.name])))
  return [...known].filter(([id]) => sold.has(id) && !coming.has(id) && (have.get(id) || 0) <= LOW).map(([id, name]) => ({ id, name, left: have.get(id) || 0 }))
}

// Commandes des entreprises et des clients, puis ce qui bloque le stock. Sert aussi à la concession (clients seulement).
export function orderTodos({ data, companyId, run, show, ordersApp = 'requests', reload = tradeWork, ready }) {
  const enough = (o) => ready(o.lines)
  const firms = waiting(data.requests).map((o) => ({
    key: `r${o.id}`, item: o.lines[0]?.itemId, title: `${o.company} attend sa commande`, text: `${listOf(o.lines)}. ${usd(o.total)} pour la caisse.`,
    ...(enough(o) && data.me.canShip
      ? { label: 'Expédier', go: () => run(() => tradeRequest(companyId, o.id, 'ship')) }
      : { label: enough(o) ? 'Voir' : 'Voir ce qui manque', go: () => show(ordersApp) }),
  }))
  const clients = waiting(data.clientOrders).map((o) => ({
    key: `c${o.id}`, item: o.kind === 'vehicle' ? null : o.lines[0]?.itemId, face: o.customer, title: `${o.customer} attend sa commande`, text: `${listOf(o.lines)}. ${usd(o.total)}`,
    ...(enough(o) && o.kind !== 'vehicle'
      ? { label: 'Préparer', go: () => run(async () => ({ ...(await clientOrder(companyId, o.id, 'prepare')), view: await reload(companyId) })) }
      : { label: enough(o) ? 'Préparer' : 'Voir ce qui manque', go: () => show(ordersApp) }),
  }))
  return [...firms, ...clients]
}

function jobTodos({ data, run, show, companyId }) {
  const one = (n, icon, title, label, app) => (n > 0 ? [{ key: app, icon, title, label, go: () => show(app) }] : [])
  if (data.police) {
    if (!data.desk) return one(data.police.alerts, ICONS.alerts, `${plural(data.police.alerts, 'alerte')} à prendre`, 'Voir', 'alerts')
    return data.desk.alerts.filter((a) => !a.done).map((a) => ({
      key: `a${a.id}`, icon: ICONS.alerts, title: a.title, text: [a.place, a.detail].filter(Boolean).join('. '), label: 'Je m’en occupe',
      go: () => run(async () => ({ ...(await policeValidate(a.id)), view: await loadTrade(companyId) })),
    }))
  }
  if (data.taxi) return one(data.taxi.waiting, ICONS.rides, `${plural(data.taxi.waiting, 'client attend', 'clients attendent')} une course`, 'Voir', 'rides')
  if (data.government) {
    const { laws, requests } = data.government
    return [...one(laws, ICONS.laws, `${plural(laws, 'loi attend', 'lois attendent')} ta décision`, 'Décider', 'laws'), ...one(requests, ICONS.permits, `${plural(requests, 'demande')} de licence`, 'Répondre', 'permits')]
  }
  const j = data.justice
  if (!j) return []
  return [
    ...one((j.cases || 0) + (j.appeals || 0), ICONS.files, `${plural((j.cases || 0) + (j.appeals || 0), 'dossier')} à étudier`, 'Ouvrir', 'cases'),
    ...one(j.warrants, ICONS.warrants, `${plural(j.warrants, 'mandat')} à signer`, 'Lire', 'warrants'),
    ...one(j.bar, ICONS.bar, `${plural(j.bar, 'demande')} pour le barreau`, 'Répondre', 'bar'),
    ...one(j.due, ICONS.cash, `${plural(j.due, 'paiement')} à faire`, 'Payer', 'till'),
    ...one(j.clients, ICONS.clients, `${plural(j.clients, 'client attend', 'clients attendent')} un avocat`, 'Voir', 'clients'),
  ]
}

// [écran, icône, titre, texte, ce qu'on y a déjà choisi]
const BILL = ['billing', 'billing', 'Facturer un service', 'Déplacement, conseil, réparation']
const PUT = ['stock', 'stock', 'Ranger un objet', 'De mon inventaire au stock', 'add']
const ORDER = ['suppliers', 'suppliers', 'Commander', 'Chez tous les fournisseurs']
const WANTS = {
  hospital: [['billing', 'billing', 'Facturer un soin', 'Consultation, opération, trajet'], PUT, ORDER],
  garage: [['customs', 'customs', 'Poser une custom', 'Sur la voiture d’un client'], ['sale', 'sale', 'Vendre à un client', 'Kits et pièces'], BILL, ORDER],
  police: [['people', 'people', 'Chercher quelqu’un', 'Nom, téléphone ou plaque'], ['people', 'billing', 'Mettre une amende', 'Choisis d’abord la personne'], ['trace', 'trace', 'Tracer un téléphone', 'Avec son numéro'], ['radio', 'radio', 'Parler à la radio', 'Rejoindre un canal']],
  government: [['laws', 'laws', 'Proposer une loi', 'Le gouvernement la vote'], ['permits', 'permits', 'Voir les licences', 'Accorder ou suspendre'], ['news', 'news', 'Faire une annonce', 'À toute la ville'], BILL],
  justice: [['cases', 'files', 'Ouvrir une affaire', 'Plaintes et dossiers'], ['hearings', 'hearings', 'Voir les audiences', 'Dates et salles'], ['warrants', 'warrants', 'Voir les mandats', 'Arrêts et perquisitions'], ['rulings', 'rulings', 'Relire un jugement', 'Tout ce qui a été décidé']],
  lawfirm: [['clients', 'clients', 'Trouver un client', 'Ceux qui cherchent un avocat'], ['files', 'files', 'Ouvrir un dossier', 'Mes affaires'], ['billing', 'billing', 'Facturer un client', 'Honoraires et conseils'], ['barlist', 'bar', 'Voir le barreau', 'Ma carte d’avocat']],
  taxi: [['rides', 'rides', 'Prendre une course', 'Les clients qui attendent'], ['meter', 'meter', 'Lancer le compteur', 'Le client est dans ma voiture'], BILL, ORDER],
}
const SHOP_WANTS = [['sale', 'sale', 'Vendre à un client', 'Facture en trois gestes'], BILL, PUT, ORDER]

export const wantsFrom = (list, has, show) => list.filter(([app]) => has(app)).map(([app, icon, title, text, preset]) => ({ icon: ICONS[icon], title, text, go: () => show(app, preset) }))

export function tradeHome({ data, run, show, companyId, apps, work, hiring, onClose }) {
  const has = (id) => apps.some((a) => a.id === id) && (id !== 'suppliers' || data.me.isLead)
  const have = new Map(data.stock.slots.map((s) => [s.itemId, s.quantity]))
  const ready = (lines) => lines.every((l) => (have.get(l.itemId) || 0) >= l.quantity)
  const stuck = data.orders.filter((o) => o.waiting)
  const coming = data.orders.filter((o) => o.status === 'shipped' && !o.waiting).length
  const todo = [
    ...jobTodos({ data, run, show, companyId }),
    ...orderTodos({ data, companyId, run, show, ready }),
    ...stuck.map((o) => ({ key: `s${o.id}`, item: o.lines[0]?.itemId, title: 'Une livraison attend dehors', text: 'Le stock est plein : fais de la place.', label: 'Voir le stock', go: () => show('stock') })),
    ...(data.me.isLead ? runningLow(data).slice(0, 2).map((i) => ({
      key: `l${i.id}`, item: i.id, title: i.left ? `Bientôt fini : ${i.name}` : `Plus en stock : ${i.name}`, text: i.left ? `Il en reste ${i.left}.` : 'Tu en commandes d’habitude.', label: 'Recommander', go: () => show('suppliers', i.id),
    })) : []),
    ...hiringTodo(hiring),
  ]
  const want = [
    // Ferme, fonderie, cuisine, atelier : les gestes sont dans l'onglet Actions
    ...(work ? [{ icon: ICONS.tools, title: 'Produire', text: work.title, go: () => { onClose(); openAction(work.id) } }] : []),
    ...wantsFrom(WANTS[data.company.sector] || SHOP_WANTS, has, show),
  ]
  const facts = [
    data.desk && { label: 'En cellule', value: data.desk.cells.length, text: data.desk.cells.length > 1 ? 'personnes' : 'personne', go: () => show('cells') },
    data.desk && { label: 'Recherchés', value: data.desk.wanted.length, text: data.desk.wanted.length > 1 ? 'personnes' : 'personne', go: () => show('people') },
    !data.desk && data.balance !== null && apps.some((a) => a.id === 'cash') && { label: 'Dans la caisse', value: formatMoney(data.balance), text: 'pour payer les fournisseurs', go: () => show('cash') },
    { label: 'Stock', value: formatKg(data.stock.weight), text: `sur ${formatKg(data.stock.maxWeight)}`, go: () => show('stock') },
    !data.desk && { label: 'Livraisons', value: coming, text: 'en route', go: () => show('suppliers', 'mine') },
  ].filter(Boolean)
  return { todo, want, facts }
}

// Candidatures reçues par le patron : la réponse se donne dans l'onglet Candidatures
export const hiringTodo = (hiring) => (hiring?.list || []).map((a) => ({ key: `h${a.id}`, face: a.name, title: `${a.name} veut travailler ici`, text: (a.motivation || '').slice(0, 90), label: 'Répondre', go: hiring.open }))

// Les données de la tablette ; au VDPD, avec les alertes et les cellules pour l'accueil
export async function loadTrade(companyId) {
  const data = await tradeWork(companyId)
  if (!data.police) return data
  return { ...data, desk: await policeHome().catch(() => null) }
}
