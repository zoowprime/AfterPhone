/* =========================================
   PRODUCTION DES ENTREPRISES : cartes de l'onglet Actions
   Mêmes identifiants que AfterBot src/actions/access.js (qui décide de ce
   que chaque joueur voit) et que les écrans de workActions.jsx.
   ========================================= */

export const WORK = {
  surgery: { icon: 'medical', title: 'Bloc opératoire', text: 'Opère un patient, et propose-lui de regarder en direct.' },
  lab: { icon: 'spark', title: 'Laboratoire', text: 'Prépare les médicaments de l’hôpital.' },
  fields: { icon: 'leaf', title: 'Champs et fournil', text: 'Sème, récolte, et fais cuire le pain.' },
  livestock: { icon: 'food', title: 'Élevage', text: 'Occupe-toi des animaux et de ce qu’ils produisent.' },
  compost: { icon: 'spark', title: 'Compostage', text: 'Fabrique les sacs d’engrais de la ferme.' },
  workshop: { icon: 'wrench', title: 'Atelier de fabrication', text: 'Fabrique ce que ton entreprise vend, avec les matières de son stock.' },
  kitchen: { icon: 'food', title: 'Cuisine', text: 'Cuis, assemble les burgers et prépare les menus.' },
  metal: { icon: 'anvil', title: 'Atelier de métallurgie', text: 'Fonds et forge les pièces, puis assemble les lots.' },
}
