import { hiringTodo, wantsFrom } from '../tablet/tradeHome'
import { usd } from '../tablet/ui'

/* Accueil de la tablette de l'agence (affichage : ../tablet/Home.jsx) */

const WANTS = [
  ['deals', 'sale', 'Vendre ou louer un bien', 'Facture au client', { kind: 'buy', propertyId: null }],
  ['keys', 'keys', 'Faire une clé', 'Double ou nouvelle serrure'],
  ['state', 'laws', 'Acheter à l’État', 'De nouveaux biens à proposer'],
  ['billing', 'billing', 'Facturer un service', 'Visite, état des lieux'],
]
const KIND = { buy: 'veut acheter', rent: 'veut louer', keys: 'veut une clé', lock: 'veut changer sa serrure' }

export function agencyHome({ data, show, hiring }) {
  const asked = data.deals.filter((d) => d.status === 'asked')
  const free = data.properties.filter((p) => !p.lease).length
  return {
    todo: [
      ...asked.map((d) => ({ key: `d${d.id}`, face: d.client, title: `${d.client} ${KIND[d.kind] || 'attend une réponse'}`, text: `${d.property.name}, ${usd(d.price)}`, label: 'Répondre', go: () => show('deals') })),
      ...(data.me.isLead && !data.properties.length ? [{ key: 'empty', face: 'B', title: 'L’agence n’a aucun bien', text: 'Achètes-en un à l’État pour commencer.', label: 'Voir les biens', go: () => show('state') }] : []),
      ...hiringTodo(hiring),
    ],
    want: wantsFrom(WANTS, (id) => id !== 'state' || data.me.isLead, show),
    facts: [
      { label: 'Nos biens', value: data.properties.length, text: `${free} sans locataire`, go: () => show('holdings') },
      { label: 'Clés vierges', value: data.parts.keys, text: 'dans la réserve', go: () => show('keys') },
      { label: 'Serrures', value: data.parts.lock, text: 'dans la réserve', go: () => show('keys') },
    ],
  }
}
