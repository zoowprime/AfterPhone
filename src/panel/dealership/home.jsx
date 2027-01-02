import { formatMoney } from '../../apps/Buckme/buckmeService'
import { dealerWork } from '../panelApi'
import { hiringTodo, orderTodos, wantsFrom } from '../tablet/tradeHome'

/* Accueil de la tablette de la concession (affichage : ../tablet/Home.jsx) */

const WANTS = [
  ['sale', 'sale', 'Vendre un véhicule', 'Plaque, couleur et facture'],
  ['orders', 'suppliers', 'Commander un véhicule', 'Livré sur le parc'],
  ['billing', 'billing', 'Facturer un service', 'Essai, livraison, conseil'],
  ['registry', 'files', 'Retrouver une plaque', 'Tous les véhicules vendus'],
]

export function dealerHome({ data, run, show, companyId, hiring }) {
  const parked = new Map(data.vehicles.map((v) => [v.id, v.stock]))
  const ready = (lines) => lines.every((l) => (parked.get(l.itemId) || 0) >= l.quantity)
  const empty = data.me.isLead && !data.parked && !data.coming
  return {
    todo: [
      ...orderTodos({ data, companyId, run, show, ordersApp: 'sale', reload: dealerWork, ready }),
      ...(empty ? [{ key: 'empty', face: 'P', title: 'Le parc est vide', text: 'Sans véhicule sur place, tu ne peux rien vendre.', label: 'Commander', go: () => show('orders') }] : []),
      ...hiringTodo(hiring),
    ],
    want: wantsFrom(WANTS, (id) => id !== 'orders' || data.me.isLead, show),
    facts: [
      data.me.isLead && data.balance != null && { label: 'Dans la caisse', value: formatMoney(data.balance), text: 'pour commander', go: () => show('cash') },
      { label: 'Sur le parc', value: data.parked, text: `sur ${data.maxStock} places`, go: () => show('stock') },
      { label: 'Livraisons', value: data.coming, text: 'en route', go: () => show('orders') },
    ].filter(Boolean),
  }
}
