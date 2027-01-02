import { formatMoney } from '../../apps/Buckme/buckmeService'
import { illegalCollect, illegalInviteOp, illegalSupplyOp } from '../panelApi'
import { openAction } from '../panelNav'
import { count, usd } from '../tablet/ui'
import { ART } from './layout'

/* =========================================
   ACCUEIL DE LA TABLETTE ILLÉGALE (affichage : ../tablet/Home.jsx)
   Groupe : invitations, fabrication en cours, prix à payer, commande arrivée.
   Gérant : prix à donner, imports à lancer, livraisons à récupérer.
   ========================================= */

const listOf = (items) => items.map((i) => `${count(i.quantity)} × ${i.name}`).join(', ')
export const arrived = (o, now) => o.status === 'arrived' || (o.status === 'shipping' && now >= o.eta)
export const landed = (o, now) => o.status === 'pending' && now >= o.eta

// Pièces qui manquent sur moi pour une recette, et si on peut la faire
export const missingFor = (recipe, have) => recipe.inputs.map((i) => ({ ...i, lack: Math.max(0, i.quantity - (have?.[i.itemId] || 0)) })).filter((i) => i.lack)
export const canMake = (recipe, faction) => faction.inGame >= recipe.members && !missingFor(recipe, faction.have).length

const inviteTodos = (data, run) => data.invites.map((i) => ({ key: `i${i.id}`, face: i.faction, title: `${i.faction} t’invite`, text: `Invitation de ${i.by}.`, label: 'Rejoindre', go: () => run(() => illegalInviteOp(i.id, 'accept')) }))

function groupTodos({ faction, now, run, show, test }) {
  const orders = faction.can.manage ? faction.orders : []
  return [
    ...(faction.craft ? [{ key: 'craft', item: faction.craft.outputs?.[0]?.itemId, icon: ART.craft, title: `Fabrication en cours : ${faction.craft.name}`, text: 'Les matières sont sur l’établi.', label: 'Reprendre', go: () => (test ? show('craft', { resume: true }) : openAction('craft')) }] : []),
    ...orders.filter((o) => arrived(o, now)).map((o) => ({ key: `a${o.id}`, item: o.items[0]?.itemId, title: 'Ta commande est arrivée', text: listOf(o.items), label: 'Récupérer', go: () => run(() => illegalSupplyOp(o.id, 'collect', { to: 'inventory' })) })),
    ...orders.filter((o) => o.status === 'quoted').map((o) => ({ key: `q${o.id}`, item: o.items[0]?.itemId, title: `Le gérant demande ${usd(o.price)}`, text: listOf(o.items), label: 'Voir le prix', go: () => show('order') })),
  ]
}

export function groupHome({ data, now, run, show }) {
  const f = data.faction
  if (!f) {
    return {
      todo: inviteTodos(data, run),
      want: [{ icon: ART.crew, title: 'Créer mon groupe', text: 'Trouve-lui un nom, puis recrute', go: () => show('crew') }],
      facts: [{ label: 'Tablettes', value: data.tablets, text: 'sur toi', go: () => show('crew') }],
    }
  }
  const recipes = f.business?.recipes || []
  const going = f.orders.filter((o) => ['requested', 'quoted', 'paid', 'shipping', 'arrived'].includes(o.status)).length
  return {
    todo: groupTodos({ faction: f, now, run, show, test: data.test }),
    want: [
      { icon: ART.craft, title: 'Fabriquer', text: f.business ? f.business.name : 'Aucune activité pour l’instant', go: () => show('craft') },
      f.can.manage && { icon: ART.order, title: 'Commander des pièces', text: 'Au gérant, payées en liquide', go: () => show('order', {}) },
      f.can.manage ? { icon: ART.crew, title: 'Recruter', text: 'Inviter un joueur', go: () => show('crew') } : { icon: ART.crew, title: 'Voir les membres', text: 'Qui est dans le groupe', go: () => show('crew') },
    ].filter(Boolean),
    facts: [
      { label: 'Membres en jeu', value: f.inGame, text: `sur ${f.members.length}`, go: () => show('crew') },
      { label: 'Tu peux faire', value: recipes.filter((r) => canMake(r, f)).length, text: `sur ${recipes.length} objets`, go: () => show('craft') },
      { label: 'Commandes', value: going, text: 'en cours', go: () => show('order') },
    ],
  }
}

export function managerHome({ data, now, run, show }) {
  const supply = data.supply || []
  const first = (o) => o.items[0]?.itemId
  return {
    todo: [
      ...(data.orders || []).filter((o) => landed(o, now)).map((o) => ({ key: `l${o.id}`, icon: ART.import, title: 'Ta livraison est arrivée', text: `${count(o.quantity)} × ${o.item}`, label: 'Récupérer', go: () => run(() => illegalCollect(o.id, 'inventory')) })),
      ...supply.filter((o) => o.status === 'paid').map((o) => ({
        key: `p${o.id}`, item: first(o), title: `${o.faction} a payé`, text: `L’import coûte ${usd(o.cost)}, tu as ${usd(data.wallet)} en caisse.`,
        ...(data.test || data.wallet >= o.cost ? { label: 'Lancer l’import', go: () => run(() => illegalSupplyOp(o.id, 'ship')) } : { label: 'Remplir la caisse', go: () => show('wallet') }),
      })),
      ...supply.filter((o) => o.status === 'requested').map((o) => ({ key: `r${o.id}`, item: first(o), title: `${o.faction} attend ton prix`, text: listOf(o.items), label: 'Donner mon prix', go: () => show('asks') })),
      ...inviteTodos(data, run),
      ...(data.faction ? groupTodos({ faction: data.faction, now, run, show, test: data.test }) : []),
    ],
    want: [
      { icon: ART.import, title: 'Importer', text: 'Tablettes, contacts et outils', go: () => show('import') },
      { icon: ART.sell, title: 'Vendre une tablette', text: `Tu en as ${data.tablets} sur toi`, go: () => show('sell') },
      { icon: ART.groups, title: 'Confier une activité', text: 'À un groupe de la ville', go: () => show('groups') },
    ],
    facts: [
      { label: 'Caisse', value: formatMoney(data.wallet * 100), text: 'pour les imports', go: () => show('wallet') },
      { label: 'Liquide', value: usd(data.cash), text: 'sur toi', go: () => show('wallet') },
      { label: 'Groupes', value: (data.factions || []).length, text: 'dans la ville', go: () => show('groups') },
    ],
  }
}
