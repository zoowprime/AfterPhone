import { sectorIcon } from '../staff/sectors'

/* =========================================
   L'IDENTITÉ DE CHAQUE MÉTIER (mêmes id que AfterBot src/company/sectors.js)
   a, b      ses deux couleurs (bannière, onglet ouvert, fond de sa tablette)
   pattern   motif de sa bannière (JobSpace.css, .is-<pattern>)
   home      nom de son premier onglet
   stock     nom de son stock (onglet Stock)
   tablet    nom de sa tablette, et ce qu'on y fait
   todo      ce que compte la pastille de la tablette : [un, plusieurs]
   apps      raccourcis vers les apps de sa tablette, dans l'ordre d'usage
   bossApps  les mêmes, pour le patron
   Nouveau métier : une ligne ici, sinon il prend l'habit « classique ».
   ========================================= */

const ORDERS = ['commande à préparer', 'commandes à préparer']
const SHOP = ['sale', 'requests', 'billing', 'stock', 'suppliers', 'catalogue']

const JOBS = {
  hospital: { a: '#3fe0c5', b: '#4aa8ff', pattern: 'pulse', home: 'Service', stock: 'La réserve de l’hôpital', tablet: ['La tablette de l’hôpital', 'Commandes de médicaments, factures et fournisseurs.'], todo: ORDERS, apps: ['requests', 'billing', 'stock', 'suppliers'], bossApps: ['cash'] },
  police: { a: '#6db4ff', b: '#ff5d73', pattern: 'siren', home: 'Poste', stock: 'Le dépôt du poste', tablet: ['La tablette du VDPD', 'Alertes, fichier, radio, saisies et cellules.'], todo: ORDERS, apps: ['alerts', 'people', 'radio', 'evidence', 'cells', 'trace', 'locker', 'officers', 'justice', 'billing'], bossApps: ['account'] },
  government: { a: '#fbe3a8', b: '#8890f5', pattern: 'columns', home: 'Cabinet', stock: 'Le dépôt du cabinet', tablet: ['La tablette du gouvernement', 'Lois, licences d’entreprise, annonces et trésor.'], todo: ['dossier du gouvernement à traiter', 'dossiers du gouvernement à traiter'], apps: ['laws', 'permits', 'news', 'members', 'billing', 'stock', 'suppliers'], bossApps: ['treasury'] },
  justice: { a: '#e6c27a', b: '#7d93d8', pattern: 'columns', home: 'Greffe', stock: 'Le dépôt du tribunal', tablet: ['La tablette du tribunal', 'Affaires, audiences, mandats et jugements.'], todo: ['dossier à traiter', 'dossiers à traiter'], apps: ['cases', 'hearings', 'warrants', 'custody', 'rulings', 'billing', 'stock', 'suppliers'], bossApps: ['bar', 'court', 'till'] },
  lawfirm: { a: '#d7b98f', b: '#8f6bb8', pattern: 'columns', home: 'Cabinet', stock: 'Les archives du cabinet', tablet: ['La tablette du cabinet', 'Clients, dossiers et factures.'], todo: ['client qui attend', 'clients qui attendent'], apps: ['clients', 'files', 'billing', 'barlist', 'stock', 'suppliers'], bossApps: ['cash'] },
  farm: { a: '#a6e06d', b: '#f2c046', pattern: 'furrows', home: 'La ferme', stock: 'La grange', tablet: ['La tablette de la ferme', 'Commandes des clients, ventes et fournisseurs.'], todo: ORDERS, apps: ['requests', 'sale', 'billing', 'stock', 'suppliers', 'catalogue'], bossApps: ['cash'] },
  metallurgy: { a: '#ffb15a', b: '#ff5a2b', pattern: 'embers', home: 'La fonderie', stock: 'Le dépôt de la fonderie', tablet: ['La tablette de la fonderie', 'Commandes des entreprises, ventes et fournisseurs.'], todo: ORDERS, apps: ['requests', 'sale', 'billing', 'stock', 'suppliers', 'catalogue'], bossApps: ['cash'] },
  taxi: { a: '#ff7fae', b: '#f4c543', pattern: 'checker', home: 'Station', stock: 'Le local de la station', tablet: ['La tablette Rydeme', 'Courses à prendre, compteur et classement.'], todo: ['course à prendre', 'courses à prendre'], apps: ['rides', 'meter', 'billing', 'stock', 'suppliers'], bossApps: ['ranking', 'fares', 'cash'] },
  fastfood: { a: '#ffc23d', b: '#ff5a4d', pattern: 'awning', home: 'Comptoir', stock: 'La réserve de cuisine', tablet: ['La tablette du comptoir', 'Vente au comptoir, commandes et ingrédients.'], todo: ORDERS, apps: SHOP, bossApps: ['cash'] },
  store247: { a: '#6fe39a', b: '#ff9753', pattern: 'awning', home: 'Magasin', stock: 'L’arrière-boutique', tablet: ['La tablette du magasin', 'Vente en caisse, rayons et réassort.'], todo: ORDERS, apps: SHOP, bossApps: ['cash'] },
  liquor: { a: '#c9a2ff', b: '#ff8f6b', pattern: 'bubbles', home: 'Cave', stock: 'Les casiers de la cave', tablet: ['La tablette de la cave', 'Vente au comptoir, commandes et bouteilles.'], todo: ORDERS, apps: SHOP, bossApps: ['cash'] },
  gunshop: { a: '#d5c98a', b: '#8fa35a', pattern: 'target', home: 'Boutique', stock: 'La chambre forte', tablet: ['La tablette de l’armurerie', 'Catalogue des armes, ventes et commandes.'], todo: ORDERS, apps: SHOP, bossApps: ['cash'] },
  garage: { a: '#7fd6ff', b: '#ff9753', pattern: 'hazard', home: 'Atelier', stock: 'Le magasin de pièces', tablet: ['La tablette du garage', 'Customs, outils, devis et commandes.'], todo: ORDERS, apps: ['customs', 'tools', 'billing', 'requests', 'sale', 'stock', 'suppliers', 'catalogue'], bossApps: ['prices', 'cash'] },
  dealership: { a: '#c3ccff', b: '#6f7cf2', pattern: 'speed', home: 'Showroom', stock: 'La réserve du showroom', tablet: ['La tablette de la concession', 'Catalogue, parc, commandes et cartes grises.'], todo: ORDERS, apps: ['catalogue', 'stock', 'orders', 'sale', 'registry', 'billing', 'supplies', 'reserve'], bossApps: ['cash'] },
  realestate: { a: '#80f0dd', b: '#f0c78a', pattern: 'skyline', home: 'Agence', stock: 'Le local de l’agence', tablet: ['La tablette de l’agence', 'Biens, demandes des clients, clés et serrures.'], todo: ['demande à traiter', 'demandes à traiter'], apps: ['holdings', 'deals', 'keys', 'state', 'catalogue', 'billing', 'supplies', 'reserve'], bossApps: ['cash'] },
  bank: { a: '#f0d79c', b: '#b88a3c', pattern: 'columns', home: 'Tableau', stock: 'La réserve de la banque', tablet: null, apps: [], bossApps: [] },
}
const CLASSIC = { a: '#ff9dbf', b: '#b7a1f5', pattern: 'plain', home: 'Accueil', stock: 'Le stock', tablet: ['La tablette de l’entreprise', 'Factures, stock et fournisseurs.'], todo: ORDERS, apps: ['billing', 'stock', 'suppliers', 'requests'], bossApps: ['cash'] }

export const jobStyle = (sector) => JOBS[sector] || CLASSIC
// Les couleurs du métier, à poser sur son cadre
export const jobColors = (sector) => ({ '--job-a': jobStyle(sector).a, '--job-b': jobStyle(sector).b })
// Icône d'une entreprise de l'annuaire
export const companyIcon = (entry) => sectorIcon(entry.sector)
export const jobSector = (entry) => entry.sector
