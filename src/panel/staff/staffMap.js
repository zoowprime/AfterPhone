/* =========================================
   PLAN DU CÔTÉ STAFF
   Tout ce que l'accueil, le menu de gauche et la recherche connaissent.
   Ajouter une page : une ligne dans SECTIONS, son contenu dans StaffPage.jsx (PAGE_BODY).
   - need : droit demandé pour l'ouvrir (can.* du bot). Sans ce droit, elle reste visible avec un cadenas.
   - settings : la page contient des réglages (un Modérateur les lit sans pouvoir les changer).
   - count : pastille « à traiter » (compteurs de /staff/home).
   - how : les étapes de « Comment faire ? ».
   ========================================= */

export const LOCKED = 'Réservé aux Resp. staff et aux Admins. Demande à l’un d’eux.'

const SETTINGS_HOW = [
  'Cherche le réglage, ou choisis un thème.',
  'Change le nombre : la valeur de départ reste affichée à côté.',
  'Enregistre. Tu vois un résumé avant que les joueurs soient concernés.',
]

export const SECTIONS = [
  {
    id: 'joueurs', name: 'Joueurs', art: 'civil', tone: '#48D882', text: 'Aider, corriger ou sanctionner un joueur.',
    pages: [
      { id: 'players', name: 'Fiches joueurs', icon: 'user', text: 'Cherche un joueur, ouvre sa fiche, puis choisis ce que tu veux faire pour lui.', how: ['Cherche le joueur par son nom RP, son pseudo Discord ou son numéro.', 'Ouvre sa fiche : l’essentiel est résumé en haut.', 'Choisis une action. Une fenêtre te demande toujours de confirmer.'] },
      { id: 'applications', name: 'Candidatures', icon: 'book', count: 'applications', text: 'Lis les candidatures et les dossiers, puis accepte ou refuse.', how: ['Ouvre une demande et lis les réponses.', 'Accepte, ou refuse en expliquant pourquoi.', 'Le joueur reçoit ta réponse en message privé et son rôle est donné tout seul.'] },
      { id: 'bans', name: 'Bannis', icon: 'gavel', need: 'ban', text: 'Les joueurs bannis du serveur Discord, avec le motif. Tu peux les débannir.', how: ['Trouve le joueur dans la liste.', 'Appuie sur « Débannir » et indique un motif.', 'Renvoie-lui une invitation : elle n’est pas automatique.'] },
      { id: 'history', name: 'Historique du staff', icon: 'history', text: 'Tout ce que l’équipe a fait depuis le panel : qui, quand et pourquoi.', how: ['Regarde ici avant d’agir : quelqu’un a peut-être déjà traité le problème.', 'Clique sur un nom pour ouvrir la fiche du joueur.'] },
    ],
  },
  {
    id: 'entreprises', name: 'Entreprises', art: 'entreprise', tone: '#FF9753', text: 'Gérer les entreprises et régler leur travail.',
    pages: [
      { id: 'companies', name: 'Toutes les entreprises', icon: 'briefcase', text: 'La liste des entreprises du serveur. Ouvre-en une pour voir son équipe, son stock et son journal.', how: ['Choisis l’entreprise dans la liste.', 'Lis son journal pour comprendre ce qui s’est passé.', 'Embauche, change le patron ou ferme-la depuis sa fiche.'] },
      { id: 'farm', name: 'Fermes', icon: 'leaf', settings: true, text: 'Temps de pousse, récoltes, troupeaux et prix conseillés des fermes.', how: SETTINGS_HOW },
      { id: 'fastfood', name: 'Fast-foods', icon: 'food', settings: true, text: 'Rythme des cuissons et taille des fournées dans les cuisines.', how: SETTINGS_HOW },
      { id: 'metal', name: 'Métallurgies', icon: 'anvil', settings: true, text: 'Attentes, quantités de minerai et prix conseillés des métallurgies.', how: SETTINGS_HOW },
      { id: 'dealership', name: 'Concessionnaires', icon: 'car', settings: true, text: 'Registre des véhicules vendus, livraisons et prix conseillés.', how: ['Pour retrouver un propriétaire, cherche la plaque dans le registre.', ...SETTINGS_HOW] },
      { id: 'trade', name: 'Livraisons et prix', icon: 'tag', settings: true, text: 'Délais de livraison entre entreprises et prix conseillés de chaque secteur.', how: SETTINGS_HOW },
    ],
  },
  {
    id: 'ville', name: 'Ville', art: 'general', tone: '#2AD6C1', text: 'Faire tourner Leonida : État, argent, logements.',
    pages: [
      { id: 'gov', name: 'Gouvernement', icon: 'building', count: 'gov', settings: true, text: 'Entreprises à créer, lois, licences, élection et argent public.', how: ['« Entreprises à créer » : le gouvernement a dit oui, il ne reste qu’à créer l’entreprise.', 'Les lois et les licences se gèrent plus bas.', 'Le gouvernement joue normalement son rôle en jeu : n’interviens qu’en cas de problème.'] },
      { id: 'justice', name: 'Justice', icon: 'gavel', text: 'Jugements, affaires en cours, cour et barreau.', how: ['Lis l’affaire avant de toucher à un jugement.', 'Annule un jugement seulement en cas d’erreur ou d’abus : la justice se rend en jeu.'] },
      { id: 'bank', name: 'Banque', icon: 'bank', need: 'bankDesk', text: 'Comptes, crédits, coffre et banquiers.', how: ['Cherche le client, puis ouvre sa fiche.', 'Ouvrir, geler, créditer ou débiter un compte se fait depuis cette fiche.', 'Chaque opération est notée dans le journal de la banque.'] },
      { id: 'estate', name: 'Immobilier', icon: 'key', count: 'estate', settings: true, text: 'Tous les logements : valide ceux qu’on peut visiter en jeu, modifie-les ou reprends-les.', how: ['« À vérifier » : va sur place en jeu.', 'Si on peut entrer, valide. Sinon, retire le logement.', 'Les loyers et les délais se règlent en bas de la page.'] },
      { id: 'npcs', name: 'Habitants (PNJ)', icon: 'users', settings: true, text: 'Combien d’habitants vivent en ville, leur argent et leurs entreprises.', how: ['Choisis combien d’habitants sont actifs : tu ne choisis jamais lesquels.', 'Ouvre « Habitants » pour voir la fiche de quelqu’un.', 'Les plafonds et le rythme de vie sont dans « Réglages ».'] },
      { id: 'map', name: 'Carte et territoires', icon: 'map', away: true, text: 'Ouvre la carte de Leonida pour placer des lieux et colorier les territoires.' },
      { id: 'hall', name: 'Hall of Fame', icon: 'star', away: true, text: 'Ouvre le Hall of Fame du wiki pour ajouter ou modifier une légende.' },
    ],
  },
  {
    id: 'illegal', name: 'Illégal', art: 'illegal', tone: '#FF5A5A', text: 'Surveiller les scènes et régler l’illégal.',
    pages: [
      { id: 'live', name: 'En ce moment', icon: 'eye', count: 'live', text: 'Braquages, cambriolages et ventes de drogue en cours, pour aller vérifier sur place.', how: ['Regarde le lieu annoncé et rejoins-le en jeu.', 'Toute l’équipe doit être sur place.', 'S’il y a triche, un Resp. staff arrête la scène.'] },
      { id: 'groups', name: 'Groupes et gérants', icon: 'users', text: 'Les groupes illégaux, leurs membres, et les gérants qui vendent les tablettes.', how: ['Un joueur crée son groupe depuis sa tablette : tu n’as rien à faire ici.', 'Pour nommer un gérant, utilise le bouton de la liste des gérants.'] },
      { id: 'street', name: 'Vente de drogue', icon: 'pin', need: 'company', text: 'Prix, demande et événements dans chaque quartier. Les joueurs ne voient jamais ces chiffres.', how: ['Choisis un quartier.', 'Lance une opération de police pour faire fuir les clients, ou un événement RP.', 'Tout revient à la normale à la fin du temps choisi.'] },
      { id: 'illset', name: 'Réglages et prix', icon: 'wrench', settings: true, text: 'Tablettes, braquages, cambriolages, vols de véhicules et imports.', how: SETTINGS_HOW },
      { id: 'illlog', name: 'Journal', icon: 'history', text: 'Toutes les commandes, livraisons et ventes illégales.', how: ['Utile pour comprendre d’où vient un objet.', '« Fiche » ouvre la fiche du joueur concerné.'] },
    ],
  },
  {
    id: 'tests', name: 'Tests', art: 'mentalite', tone: '#AD93FA', text: 'Essayer sans rien casser.',
    pages: [
      { id: 'training', name: 'Mode entraînement', icon: 'shield', text: 'Apprends à te servir du panel avec des joueurs fictifs. Rien n’est enregistré.', how: ['Active le mode : une barre turquoise reste en haut de l’écran.', 'Donne des objets, bannis, réinitialise : ces joueurs n’existent pas.', 'Arrête le mode pour revenir aux vrais joueurs.'] },
      { id: 'games', name: 'Mini-jeux', icon: 'gamepad', text: 'Lance n’importe quel mini-jeu, sans métier ni objet. Rien n’est consommé.', how: ['Choisis un mini-jeu : il s’ouvre tout de suite.', 'Les petits boutons sous une image lancent une seule étape.'] },
      { id: 'tablet', name: 'Tablette illégale', icon: 'pad', need: 'company', text: 'Essaie la tablette comme un joueur ou comme un gérant, sans attente ni paiement.', how: ['Active le mode test : il ne vaut que pour toi.', 'Ouvre la tablette en joueur ou en gérant.', 'À l’arrêt, les tablettes de test sont retirées de ton inventaire.'] },
    ],
  },
]

export const STAFF_PAGES = SECTIONS.flatMap((s) => s.pages.map((p) => ({ ...p, section: s })))
export const pageOf = (id) => STAFF_PAGES.find((p) => p.id === id)

/* ---------- Actions : la recherche les trouve, la fiche les range ----------
   on : 'player' ou 'company' ; need : droit demandé ; fits(fiche) : vrai si l'action a un sens ; words : mots de recherche */
const held = (p) => Boolean(p.session?.custody?.jail || p.session?.custody?.cuffed || p.session?.coma)
export const isHeld = held

export const PLAYER_ACTIONS = [
  { id: 'give', name: 'Donner un objet ou de l’argent', short: 'Donner un objet', icon: 'plus', group: 'Inventaire', need: 'inventory', text: 'Ajouter quelque chose à son inventaire', words: 'ajouter rendre item arme liquide rembourser inventaire' },
  { id: 'take', name: 'Retirer un objet', icon: 'minus', group: 'Inventaire', need: 'inventory', text: 'Enlever un objet précis', words: 'enlever supprimer confisquer item arme argent', fits: (p) => p.inventory.items.some((i) => !i.document), no: 'Son inventaire est déjà vide.' },
  { id: 'clear', name: 'Vider l’inventaire', icon: 'trash', group: 'Inventaire', need: 'inventory', text: 'Tout enlever, sauf les papiers', words: 'effacer tout supprimer', fits: (p) => p.inventory.items.some((i) => !i.document), no: 'Son inventaire est déjà vide.' },
  { id: 'free', name: 'Libérer un joueur bloqué', short: 'Libérer un joueur', icon: 'key', group: 'Débloquer', need: 'phone', text: 'Le sortir du coma, de cellule ou des menottes', words: 'coma prison cellule menottes debloquer bug coince', fits: held, no: 'Ce joueur n’est ni en cellule, ni menotté, ni dans le coma.' },
  { id: 'phone', name: 'Réinitialiser le téléphone', short: 'Réinitialiser un téléphone', icon: 'phone', group: 'Débloquer', need: 'phone', text: 'Nouveau numéro, comptes et argent en banque effacés', words: 'reset numero afterphone tel bug', fits: (p) => p.phone, no: 'Ce joueur n’a pas encore de téléphone.' },
  { id: 'char', name: 'Réinitialiser le personnage', icon: 'idcard', group: 'Débloquer', need: 'inventory', text: 'Il pourra en créer un nouveau', words: 'reset identite recommencer supprimer perso mort', fits: (p) => p.character, no: 'Ce joueur n’a pas de personnage.' },
  { id: 'cocreate', name: 'Créer une entreprise', icon: 'briefcase', group: 'Travail', need: 'company', text: 'Il en devient le patron', words: 'societe patron boutique secteur ouvrir', fits: (p) => p.character && !p.company, no: 'Il faut un personnage, et pas encore d’entreprise.' },
  { id: 'lic', name: 'Gérer les licences médicales', icon: 'medical', group: 'Travail', need: 'company', text: 'Délivrer, suspendre, rétablir ou retirer', words: 'medecin infirmier docteur soigner autorisation sante', fits: (p) => p.licences, no: 'Ce joueur n’a pas de personnage.' },
  { id: 'health', name: 'Nommer ou retirer un agent de la Santé', icon: 'shield', group: 'Travail', need: 'company', text: 'Il délivre les licences médicales en jeu', words: 'gouvernement licence medecin', fits: (p) => p.character, no: 'Ce joueur n’a pas de personnage.' },
  { id: 'mgr', name: 'Nommer ou retirer un gérant illégal', icon: 'ban', group: 'Travail', need: 'company', text: 'Il importe et revend les tablettes illégales', words: 'tablette faction groupe vendeur', fits: (p) => p.character, no: 'Ce joueur n’a pas de personnage.' },
  { id: 'ban', name: 'Bannir du serveur', short: 'Bannir', icon: 'gavel', group: 'Sanctions', need: 'ban', danger: true, text: 'Vrai ban Discord, qu’on peut annuler', words: 'exclure virer sanction discord', fits: (p) => !p.ban, no: 'Ce joueur est déjà banni.' },
  { id: 'unban', name: 'Débannir', icon: 'check', group: 'Sanctions', need: 'ban', text: 'Il pourra revenir avec une invitation', words: 'pardonner unban retour annuler ban', fits: (p) => p.ban, no: 'Ce joueur n’est pas banni.' },
].map((a) => ({ ...a, on: 'player' }))

export const COMPANY_ACTIONS = [
  { id: 'hire', name: 'Embaucher dans une entreprise', label: 'Embaucher', icon: 'plus', text: 'Ajouter un joueur à l’équipe', words: 'employe recruter equipe' },
  { id: 'fire', name: 'Licencier un employé', label: 'Licencier un employé', icon: 'minus', text: 'Il est prévenu en message privé', words: 'virer renvoyer equipe' },
  { id: 'boss', name: 'Changer le patron', label: 'Changer le patron', icon: 'user', text: 'Confier l’entreprise à un autre joueur', words: 'directeur proprietaire direction' },
  { id: 'rename', name: 'Renommer une entreprise', label: 'Renommer', icon: 'tag', text: 'Le nouveau nom s’affiche tout de suite', words: 'nom' },
  { id: 'sector', name: 'Changer le secteur', label: 'Changer le secteur', icon: 'wrench', text: 'L’équipe et le stock ne changent pas', words: 'activite type metier entreprise' },
  { id: 'close', name: 'Fermer une entreprise', label: 'Fermer l’entreprise', icon: 'trash', danger: true, text: 'Supprime son stock et licencie l’équipe', words: 'supprimer faillite' },
].map((a) => ({ ...a, on: 'company', need: 'company' }))

export const ACTIONS = [...PLAYER_ACTIONS, ...COMPANY_ACTIONS]
export const actionOf = (id) => ACTIONS.find((a) => a.id === id)
export const OFTEN = ['give', 'free', 'phone', 'ban', 'cocreate']

// Ce qui se fait à l'intérieur d'une page : la recherche y conduit
export const WAYS = [
  { name: 'Ouvrir ou geler un compte en banque', page: 'bank', words: 'buckme compte argent debloquer epargne' },
  { name: 'Créditer ou débiter un compte', page: 'bank', words: 'argent depot retrait virement rembourser banque' },
  { name: 'Accorder ou valider un crédit', page: 'bank', words: 'pret emprunt dette' },
  { name: 'Ajouter ou annuler une loi', page: 'gov', words: 'code penal amende' },
  { name: 'Suspendre la licence d’une entreprise', page: 'gov', words: 'permis facture' },
  { name: 'Ouvrir une élection', page: 'gov', words: 'gouverneur vote candidat' },
  { name: 'Annuler un jugement', page: 'justice', words: 'tribunal proces affaire peine' },
  { name: 'Valider un logement', page: 'estate', words: 'maison bien appartement propriete' },
  { name: 'Reprendre un logement à un joueur', page: 'estate', words: 'maison expulser bail' },
  { name: 'Changer le nombre d’habitants', page: 'npcs', words: 'pnj npc population pause' },
  { name: 'Arrêter un braquage', page: 'live', need: 'company', words: 'heist banque stop cambriolage vol' },
  { name: 'Rouvrir un lieu braqué', page: 'live', need: 'company', words: 'banque bijouterie epicerie ferme' },
  { name: 'Dissoudre un groupe illégal', page: 'groups', need: 'company', words: 'faction gang' },
  { name: 'Lancer une opération de police', page: 'street', words: 'drogue quartier vdpd evenement' },
  { name: 'Donner des animaux à une ferme', page: 'farm', need: 'company', words: 'vache poule cochon mouton troupeau' },
  { name: 'Chercher une plaque', page: 'dealership', words: 'vehicule voiture proprietaire immatriculation' },
  { name: 'Répondre à une candidature', page: 'applications', words: 'whitelist accepter refuser dossier recrutement' },
  { name: 'Ajouter une icône sur la carte', page: 'map', words: 'lieu point atm' },
  { name: 'Colorier un territoire', page: 'map', words: 'zone quartier gang carte couleur' },
]

// Droit demandé par une page, une action ou un chemin (un chemin hérite de sa page)
export const allowed = (staff, x) => {
  const need = x.need || (x.page && pageOf(x.page).need)
  if (!need) return true
  return need === 'bankDesk' ? Boolean(staff.bank) : Boolean(staff.can[need])
}

/* ---------- Recherche ---------- */

export const plain = (text) =>
  String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/gi, 'oe').replace(/[’'-]/g, ' ').toLowerCase()
const SMALL = new Set(['un', 'une', 'le', 'la', 'les', 'de', 'du', 'des', 'l', 'd', 'a', 'au', 'aux', 'en', 'et', 'pour', 'son', 'sa', 'ses'])
export const wordsOf = (text) => plain(text).split(/\s+/).filter((w) => w && !SMALL.has(w))

// Tous les mots doivent se retrouver : début d'un mot, morceau (4 lettres et plus) ou même famille (5 lettres communes)
export function matches(query, ...texts) {
  const words = wordsOf(query)
  const hay = plain(texts.join(' '))
  const parts = hay.split(/[\s(),.]+/)
  return words.length > 0 && words.every((w) =>
    parts.some((p) => p.startsWith(w)) || (w.length > 3 && hay.includes(w)) || (w.length > 4 && parts.some((p) => p.length > 4 && p.slice(0, 5) === w.slice(0, 5))))
}

/* ---------- Réglages : le thème de chacun ---------- */
export function themeOf(page, label) {
  const prefix = (label.match(/^([^:]{3,40}) : /) || [])[1]
  if (page === 'farm') {
    if (/^(Tomates|Salades|Oignons|Pommes de terre|Blé|Chanvre|Cultures)/.test(label)) return 'Cultures'
    if (/^(Compostage|Stock maximum d)/.test(label)) return 'Compostage'
    if (/^Fournil/.test(label)) return 'Fournil'
    return /^Abattage/.test(label) ? 'Abattage' : 'Élevage'
  }
  if (page === 'illset') {
    if (/braqu/i.test(label)) return 'Braquages'
    return /ambriol|véhicule|info/i.test(label) ? 'Cambriolages et vols' : 'Tablettes'
  }
  if (page === 'npcs') {
    if (/entreprise de PNJ|sauver|pénurie|faillite/i.test(label)) return 'Crises'
    if (/employ|ouvrier|Paie/i.test(label)) return 'Travail'
    return /Gain|drogue|Stock/i.test(label) ? 'Plafonds' : 'Rythme de vie'
  }
  return page === 'trade' ? 'Livraisons' : prefix || 'Général'
}
