import { ICONS } from '../tablet/tradeApps'

/* Rubriques de la tablette illégale (même forme que ../tablet/layout.jsx) */

const CRAFT = <path d="M14.6 6.600a4 4 0 0 1 5-3.400l-2.700 2.700.400 1.800 1.800.400 2.700-2.700a4 4 0 0 1-5.400 4.800l-8.600 8.700a2 2 0 0 1-2.900-2.900l8.700-8.600a4 4 0 0 1 1-.8zM3.500 6l3-2.500 3.500 3-2.500 2.500z" transform="translate(-1.2 .6)" />
export const MASK = <path d="M4 7c5-2.500 11-2.500 16 0 0 7-3 12-8 12S4 14 4 7zM7.500 10.500c1.500-.8 2.500-.5 3 .8M16.500 10.500c-1.500-.8-2.500-.5-3 .8" />
export const CROWN = <path d="M4 18h16l1-10-5 4-4-7-4 7-5-4z" />

// Dessins repris par l'accueil (home.js)
export const ART = { craft: CRAFT, order: ICONS.suppliers, crew: ICONS.team, asks: ICONS.requests, import: ICONS.suppliers, sell: ICONS.sale, groups: ICONS.team, wallet: ICONS.cash }

export const GROUP = [
  {
    id: 'craft', label: 'Fabriquer', icon: ART.craft, text: 'Choisis un objet. Tu vois tout de suite s’il te manque des pièces.',
    steps: [['Choisis un objet', 'En vert : tu as tout sur toi.'], ['Il manque des pièces ?', 'Un bouton les ajoute à ta commande.'], ['Fabrique', 'L’établi s’ouvre, l’objet arrive sur toi.']],
    apps: [['craft', 'Fabriquer']],
  },
  {
    id: 'order', label: 'Commander', icon: ART.order, text: 'Demande tes pièces au gérant, et suis ta commande.',
    steps: [['Envoie ta liste', 'Le gérant répond avec un prix.'], ['Paie en liquide', 'Seulement si le prix te va.'], ['Récupère', 'Quand l’import est arrivé.']],
    apps: [['order', 'Commander']],
  },
  {
    id: 'crew', label: 'Membres', icon: ART.crew, text: 'Les membres du groupe et leurs rôles.',
    steps: [['Recrute', 'La personne doit avoir sa tablette.'], ['Donne un rôle', 'Un co-chef commande et recrute.'], ['Le chef décide', 'Lui seul change les rôles.']],
    apps: [['crew', 'Membres']],
  },
]
export const ALONE = [
  {
    id: 'crew', label: 'Mon groupe', icon: ART.crew, text: 'Rejoins un groupe, ou crée le tien.',
    steps: [['Une invitation ?', 'Accepte-la ici.'], ['Sinon, crée ton groupe', 'Trouve-lui un nom.'], ['Recrute', 'Chacun doit avoir sa propre tablette.']],
    apps: [['crew', 'Mon groupe']],
  },
]
// Un gérant peut aussi avoir son groupe : il le trouve sous « Groupes »
export const MANAGER = [
  {
    id: 'asks', label: 'Demandes', icon: ART.asks, text: 'Les groupes te demandent des pièces. Donne ton prix, puis lance l’import.',
    steps: [['Donne ton prix', 'Ton bénéfice est calculé.'], ['Le groupe paie', 'L’argent va dans ta caisse.'], ['Lance l’import', 'Il arrive directement au groupe.']],
    apps: [['asks', 'Demandes']],
  },
  {
    id: 'import', label: 'Importer', icon: ART.import, text: 'Achète à l’étranger ce que tu revends.',
    steps: [['Choisis', 'Tablettes, contacts ou outils.'], ['Paie en liquide', 'La livraison prend du temps réel.'], ['Récupère', 'Dans ton inventaire ou ton entreprise.']],
    apps: [['import', 'Importer']],
  },
  {
    id: 'sell', label: 'Vendre', icon: ART.sell, text: 'Propose une tablette à un joueur, au prix que tu veux.',
    steps: [['Choisis le joueur', 'Par son nom.'], ['Fixe ton prix', 'Ton bénéfice est calculé.'], ['Il accepte', 'Tu reçois le liquide.']],
    apps: [['sell', 'Vendre']],
  },
  {
    id: 'groups', label: 'Groupes', icon: ART.groups, text: 'Choisis ce que chaque groupe a le droit de fabriquer.',
    steps: [['Regarde les groupes', 'Chef et nombre de membres.'], ['Confie une activité', 'Ses recettes apparaissent chez eux.'], ['Ils te commandent', 'Tout arrive dans Demandes.']],
    apps: [['groups', 'Tous les groupes'], ['craft', 'Fabriquer'], ['order', 'Commander'], ['crew', 'Mon groupe']],
  },
  {
    id: 'wallet', label: 'Caisse', icon: ART.wallet, text: 'L’argent payé par les groupes. Il sert à lancer les imports.',
    steps: [['Un groupe paie', 'L’argent arrive ici.'], ['Tu lances l’import', 'Il est payé d’ici.'], ['Le reste est à toi', 'Retire-le en liquide.']],
    apps: [['wallet', 'Caisse']],
  },
]
