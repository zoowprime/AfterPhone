import { ICONS } from './tradeApps'

/* =========================================
   RANGEMENT DES TABLETTES DE MÉTIER : les rubriques, dans l'ordre, et leur aide
   Une rubrique : id, label, icon, text (à quoi elle sert), steps (trois étapes de « Comment ça
   marche ? ») et apps, ses écrans : [id, nom]. Mêmes mots et même place dans tous les métiers.
   Nouvel écran : l'ajouter ici. Nouveau métier sans rangement : celui d'un commerce.
   ========================================= */

const STOCK = {
  id: 'stock', label: 'Stock', icon: ICONS.stock, text: 'Ce que l’entreprise possède. En jaune : bientôt fini.',
  steps: [['Touche un produit', 'Pour en prendre, ou en recommander.'], ['Range un objet', 'Il passe de ton inventaire au stock.'], ['Surveille le jaune', 'Il en reste trois ou moins.']],
  apps: [['stock', 'Stock']],
}
const BUY = {
  id: 'buy', label: 'Acheter', icon: ICONS.suppliers, text: 'Commande ce qui te manque. La livraison se range toute seule dans le stock.',
  steps: [['Cherche un produit', 'Chez tous les fournisseurs à la fois.'], ['Commande', 'La caisse paie tout de suite.'], ['Attends la livraison', 'Tu suis chaque étape dans « Mes livraisons ».']],
  apps: [['suppliers', 'Fournisseurs']],
}
const MONEY = {
  id: 'money', label: 'Argent', icon: ICONS.cash, text: 'L’argent des ventes. C’est lui qui paie les fournisseurs.',
  steps: [['Les ventes arrivent ici', 'Dès que le client paie.'], ['Les fournisseurs sont payés d’ici', 'À chaque commande.'], ['Le patron peut reprendre', 'En liquide ou vers Buckme.']],
  apps: [['cash', 'Caisse'], ['buckme']],
}
const TEAM = {
  id: 'team', label: 'Équipe', icon: ICONS.team, text: 'Qui a le droit de faire quoi.',
  steps: [['Regarde la liste', 'Tous ceux qui travaillent ici.'], ['Nomme un responsable', 'Il commande, change les prix et voit la caisse.'], ['Les autres vendent', 'Au prix du catalogue.']],
  apps: [['team', 'Équipe']],
}
const SELL = {
  id: 'sell', label: 'Vendre', icon: ICONS.sale, text: 'Fais payer un client, ou prépare une commande reçue.',
  steps: [['Touche les produits', 'Ils s’ajoutent à la facture.'], ['Choisis le client', 'Le joueur en face de toi.'], ['Remets la facture', 'Dès qu’il paie, tout arrive dans son inventaire.']],
  apps: [['sale', 'Nouvelle vente'], ['requests', 'Commandes reçues'], ['billing', 'Facturer un service'], ['catalogue', 'Produits et prix']],
}
// Le reste, dans les métiers qui ne sont pas des commerces
const desk = (text, apps) => ({
  id: 'desk', label: 'Bureau', icon: ICONS.desk, text,
  steps: [['Choisis en haut', 'Chaque bouton est un écran.'], ['Le matériel', 'Stock et fournisseurs marchent comme dans un commerce.'], ['Certains écrans manquent ?', 'Ils sont réservés à la direction.']],
  apps: [...apps, ['billing', 'Facturer un service'], ['stock', 'Stock'], ['suppliers', 'Acheter'], ['requests', 'Commandes reçues'], ['team', 'Équipe'], ['cash', 'Caisse'], ['buckme']],
})

export const SHOP = [SELL, STOCK, BUY, MONEY, TEAM]
const LAYOUTS = {
  hospital: [
    { ...SELL, label: 'Facturer', icon: ICONS.billing, text: 'Fais payer un soin ou un service.', steps: [['Écris le soin', 'Et son prix.'], ['Choisis le patient', 'Par son nom.'], ['Remets la facture', 'L’argent arrive dans la caisse de l’hôpital.']], apps: [['billing', 'Facturer un soin'], ['requests', 'Commandes reçues'], ['catalogue', 'Produits']] },
    STOCK, BUY, MONEY, TEAM,
  ],
  garage: [
    { id: 'customs', label: 'Customs', icon: ICONS.customs, text: 'Modifie la voiture d’un client, puis fais-le payer.', steps: [['Trouve la voiture', 'Par sa plaque ou son modèle.'], ['Choisis les pièces', 'Le prix s’additionne.'], ['Remets le devis', 'La pièce est posée dès qu’il paie.']], apps: [['customs', 'Poser une custom'], ['tools', 'Mes outils'], ['prices', 'Tarifs']] },
    ...SHOP,
  ],
  police: [
    { id: 'file', label: 'Fichier', icon: ICONS.people, text: 'Cherche une personne, puis agis depuis sa fiche.', steps: [['Tape un nom', 'Ou un numéro, ou une plaque.'], ['Ouvre la fiche', 'Casier, véhicules, avis de recherche.'], ['Agis', 'Menottes, amende ou cellule, au même endroit.']], apps: [['people', 'Personnes et plaques'], ['trace', 'Tracer un téléphone']] },
    { id: 'cell', label: 'Cellules', icon: ICONS.cells, text: 'Qui est enfermé, pour combien de temps, et ce que demande la justice.', steps: [['Ouvre une fiche', 'Dans Fichier.'], ['Mets en cellule', 'Choisis un article : la durée se remplit.'], ['Libère ici', 'Ou attends la fin du temps.']], apps: [['cells', 'Cellules'], ['justice', 'Mandats et peines']] },
    { id: 'box', label: 'Dépôt', icon: ICONS.evidence, text: 'Les objets saisis, et ton casier personnel.', steps: [['Dépose une saisie', 'Après une fouille.'], ['Rends ou détruis', 'Selon ton grade.'], ['Ton casier', 'Visible de toi seul.']], apps: [['evidence', 'Saisies'], ['locker', 'Mon casier']] },
    { id: 'radio', label: 'Radio', icon: ICONS.radio, text: 'Parle avec les collègues et suis les alertes.', steps: [['Rejoins un canal', 'Le vocal s’ouvre.'], ['Utilise un code', 'Un clic suffit.'], ['Prends une alerte', 'Les autres voient que tu t’en occupes.']], apps: [['radio', 'Radio'], ['alerts', 'Alertes']] },
    desk('Tout le reste : agents, compte et matériel.', [['officers', 'Agents'], ['account', 'Compte']]),
  ],
  government: [
    { id: 'laws', label: 'Lois', icon: ICONS.laws, text: 'Propose, vote et consulte les lois de Leonida.', steps: [['Propose un texte', 'Avec sa peine.'], ['Vote', 'Chaque membre donne sa voix.'], ['Il s’applique', 'La police le retrouve dans ses amendes.']], apps: [['laws', 'Lois']] },
    { id: 'permits', label: 'Licences', icon: ICONS.permits, text: 'Autorise les entreprises à travailler.', steps: [['Lis la demande', 'Elle vient d’un patron.'], ['Accepte ou refuse', 'Avec un motif.'], ['Retire une licence', 'Si la loi n’est pas respectée.']], apps: [['permits', 'Licences']] },
    { id: 'news', label: 'Annonces', icon: ICONS.news, text: 'Parle à toute la ville.', steps: [['Choisis le ton', 'Information ou urgent.'], ['Écris', 'Court et clair.'], ['Publie', 'Tous les joueurs la reçoivent.']], apps: [['news', 'Annonces']] },
    { id: 'treasury', label: 'Trésor', icon: ICONS.cash, text: 'L’argent de l’État : taxes, budgets et salaires.', steps: [['Regarde le compte', 'Ce qui entre et ce qui sort.'], ['Règle la taxe et les budgets', 'Police, hôpital, aides.'], ['Fixe les salaires', 'Versés chaque semaine.']], apps: [['treasury', 'Trésor']] },
    desk('Tout le reste : membres, factures et matériel.', [['members', 'Membres']]),
  ],
  justice: [
    { id: 'cases', label: 'Affaires', icon: ICONS.files, text: 'Les plaintes, les jugements et les casiers à effacer.', steps: [['Lis la plainte', 'Puis ouvre ou classe l’affaire.'], ['Fixe une audience', 'Depuis l’affaire.'], ['Rends le jugement', 'Il s’ajoute au casier.']], apps: [['cases', 'Affaires'], ['rulings', 'Jugements'], ['erasures', 'Effacer un casier']] },
    { id: 'hearings', label: 'Audiences', icon: ICONS.hearings, text: 'Les audiences prévues et en cours.', steps: [['Regarde la date', 'Les parties sont prévenues.'], ['Ouvre l’audience', 'À l’heure dite.'], ['Suis les étapes', 'Jusqu’au jugement.']], apps: [['hearings', 'Audiences']] },
    { id: 'warrants', label: 'Mandats', icon: ICONS.warrants, text: 'Arrêts, perquisitions et gardes à vue.', steps: [['Lis la demande', 'Elle vient de la police.'], ['Signe ou refuse', 'Seul un juge le peut.'], ['Surveille la garde à vue', 'Elle a une durée limite.']], apps: [['warrants', 'Mandats'], ['custody', 'Garde à vue']] },
    { id: 'bar', label: 'Barreau', icon: ICONS.bar, text: 'Les avocats autorisés à plaider.', steps: [['Lis la demande', 'D’un futur avocat.'], ['Accepte ou refuse', 'Selon ton poste.'], ['Retire une carte', 'En cas de faute.']], apps: [['bar', 'Barreau']] },
    desk('Tout le reste : la cour, l’argent et le matériel.', [['court', 'La cour'], ['till', 'Caisse']]),
  ],
  lawfirm: [
    { id: 'clients', label: 'Clients', icon: ICONS.clients, text: 'Ceux qui demandent un avocat.', steps: [['Lis la demande', 'Et le problème du client.'], ['Accepte', 'L’affaire arrive dans Dossiers.'], ['Garde à vue', 'Un client enfermé peut t’appeler.']], apps: [['clients', 'Clients']] },
    { id: 'files', label: 'Dossiers', icon: ICONS.files, text: 'Les affaires que tu défends.', steps: [['Ouvre un dossier', 'Tu vois tout ce qu’il contient.'], ['Ajoute tes pièces', 'Avant l’audience.'], ['Plaide', 'Le jour de l’audience.']], apps: [['files', 'Dossiers']] },
    desk('Tout le reste : factures, barreau, argent et équipe.', [['billing', 'Facturer un service'], ['barlist', 'Barreau']]),
  ],
  taxi: [
    { id: 'rides', label: 'Courses', icon: ICONS.rides, text: 'Les clients qui attendent, et ta course en cours.', steps: [['Prends ton service', 'Sinon tu ne reçois rien.'], ['Prends une course', 'Le trajet s’affiche.'], ['Avance étape par étape', 'Un seul grand bouton.']], apps: [['rides', 'Courses']] },
    { id: 'meter', label: 'Compteur', icon: ICONS.meter, text: 'Un client monte sans avoir commandé ? C’est ici.', steps: [['Place le départ et l’arrivée', 'Sur la carte.'], ['Choisis le client', 'Il est dans ta voiture.'], ['Démarre', 'Le prix est fixe.']], apps: [['meter', 'Compteur']] },
    { id: 'ranking', label: 'Classement', icon: ICONS.ranking, text: 'Les meilleurs chauffeurs, et le prix des courses.', steps: [['Choisis la période', 'Semaine, mois ou tout.'], ['Compare', 'Courses et argent rapporté.'], ['Règle les tarifs', 'Le client voit le prix avant.']], apps: [['ranking', 'Classement'], ['fares', 'Tarifs']] },
    desk('Tout le reste : factures, matériel, argent et équipe.', []),
  ],
  dealership: [
    { ...SELL, text: 'Fais payer un client, ou prépare une commande reçue.', steps: [['Choisis le véhicule', 'Parmi ceux du parc.'], ['Plaque, couleur, client', 'Dans l’ordre.'], ['Remets la facture', 'Dès qu’il paie, il reçoit ses clés et sa carte grise.']], apps: [['sale', 'Nouvelle vente'], ['catalogue', 'Véhicules et prix'], ['billing', 'Facturer un service']] },
    { ...STOCK, label: 'Parc', text: 'Les véhicules prêts à vendre, et ta réserve de matériel.', steps: [['Regarde le parc', 'Ce que tu peux vendre tout de suite.'], ['Vends ou recommande', 'Depuis chaque véhicule.'], ['La réserve', 'Kits, repas et matériel.']], apps: [['stock', 'Véhicules'], ['reserve', 'Réserve']] },
    { ...BUY, text: 'Commande des véhicules ou du matériel. La caisse paie.', steps: [['Choisis', 'Véhicules ou matériel.'], ['Commande', 'La caisse paie tout de suite.'], ['Attends la livraison', 'Elle arrive seule sur le parc ou dans la réserve.']], apps: [['orders', 'Véhicules'], ['supplies', 'Matériel']] },
    { id: 'registry', label: 'Registre', icon: ICONS.files, text: 'Les véhicules vendus et leurs propriétaires.', steps: [['Cherche', 'Une plaque, un nom ou un modèle.'], ['Lis la ligne', 'Propriétaire, couleur et prix.'], ['Rien à remplir', 'Chaque vente s’ajoute seule.']], apps: [['registry', 'Registre']] },
    MONEY, TEAM,
  ],
  realestate: [
    { id: 'holdings', label: 'Biens', icon: ICONS.homes, text: 'Les biens de l’agence, à vendre ou à louer.', steps: [['Achète à l’État', 'Le bien devient celui de l’agence.'], ['Fixe ton prix', 'Vente, location, ou les deux.'], ['Il passe en vitrine', 'Les clients le voient.']], apps: [['holdings', 'Nos biens'], ['catalogue', 'Vitrine'], ['state', 'Acheter à l’État']] },
    { id: 'deals', label: 'Demandes', icon: ICONS.requests, text: 'Réponds aux clients et fais-les payer.', steps: [['Lis la demande', 'Achat ou location.'], ['Prépare la facture', 'Au prix affiché.'], ['Il paie', 'Il reçoit ses clés.']], apps: [['deals', 'Demandes et ventes'], ['billing', 'Facturer un service']] },
    { id: 'keys', label: 'Clés', icon: ICONS.keys, text: 'Doubles de clé et changement de serrure.', steps: [['Choisis le bien', 'Et le service.'], ['Le client paie', 'Sur son panel.'], ['Il reçoit ses clés', 'Une serrure changée annule les anciennes.']], apps: [['keys', 'Clés et serrures']] },
    { ...BUY, apps: [['supplies', 'Fournisseurs'], ['reserve', 'Réserve']] },
    MONEY, TEAM,
  ],
}

// Range les écrans du joueur. Ceux qu'il n'a pas disparaissent, une rubrique vide aussi.
export function arrange(layout, apps) {
  const left = new Map(apps.map((a) => [a.id, a]))
  const sections = layout.map((s) => ({
    ...s,
    apps: s.apps.flatMap(([id, label]) => {
      const app = left.get(id)
      left.delete(id)
      return app ? [{ ...app, label: label || app.label }] : []
    }),
  })).filter((s) => s.apps.length)
  sections.at(-1)?.apps.push(...left.values())
  return sections.map((s) => ({ ...s, badge: s.apps.reduce((n, a) => n + (a.badge || 0), 0) }))
}
export const sectionsFor = (sector, apps) => arrange(LAYOUTS[sector] || SHOP, apps)
