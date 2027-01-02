import { ANIMAL_HOW, BAKE_HOW } from '../farm/gameTexts'

/* Les mini-jeux à tester (StaffGames.jsx), rangés par métier. La recherche du staff les trouve aussi. */

const LAB = ['Broyage', 'Dosage', 'Mélange']
const OR = ['Incision', 'Intervention', 'Suture']
const GUN = ['Assembler', 'Visser', 'Culasse']

const parts = (list) => list.map(([itemId, name]) => ({ itemId, name }))
const MECH = ['mecanisme_arme', 'Mécanisme']
const LONG = ['canon_long', 'Canon long']
const RIFLE = ['carcasse_fusil', 'Carcasse fusil']

export const GROUPS = [
  {
    title: 'Hôpital',
    icon: 'medical',
    games: [
      { id: 'lab', name: 'Production d’un médicament', text: 'Mortier, éprouvette et bécher au laboratoire.', type: 'lab', steps: LAB },
      { id: 'extraction', name: 'Extraction de projectile', text: 'Retirer les éclats de balle à la pince.', type: 'surgery', steps: OR, target: 'fragment', goal: 'Retire les fragments de balle' },
      { id: 'fracture', name: 'Fracture ouverte', text: 'Poser les vis de fixation sur l’os.', type: 'surgery', steps: OR, target: 'screw', goal: 'Pose les vis de fixation' },
      { id: 'hemostasis', name: 'Hémostase et drainage', text: 'Clamper les saignements.', type: 'surgery', steps: OR, target: 'bleed', goal: 'Clampe les saignements' },
    ],
  },
  {
    title: 'Établi (illégal et entreprises)',
    icon: 'wrench',
    games: [
      { id: 'pistol', name: 'Pistolet', type: 'bench', steps: GUN, inputs: parts([['carcasse_pistolet', 'Carcasse pistolet'], ['canon_court', 'Canon court'], MECH]) },
      { id: 'smg', name: 'Mitraillette', type: 'bench', steps: GUN, inputs: parts([['carcasse_smg', 'Carcasse mitraillette'], ['canon_court', 'Canon court'], MECH]) },
      { id: 'shotgun', name: 'Fusil à pompe', type: 'bench', steps: GUN, inputs: parts([['carcasse_pompe', 'Carcasse fusil à pompe'], ['canon_lisse', 'Canon lisse'], MECH]) },
      { id: 'rifle', name: 'Fusil d’assaut', type: 'bench', steps: GUN, inputs: parts([RIFLE, LONG, MECH]) },
      { id: 'sniper', name: 'Fusil de précision', type: 'bench', steps: GUN, inputs: parts([RIFLE, LONG, ['lunette', 'Lunette de visée'], MECH]) },
      { id: 'ammo', name: 'Munitions', type: 'bench', steps: ['Remplir', 'Sertir'], inputs: [] },
      { id: 'gear', name: 'Arme blanche', text: 'Aussi pour les gilets, chez l’armurier.', type: 'bench', steps: ['Façonner'], inputs: [], out: 'machette' },
      { id: 'brew', name: 'Bière', text: 'Atelier de la boutique d’alcool.', type: 'bench', steps: ['Chauffer', 'Brasser'], inputs: [], out: 'biere' },
      { id: 'weed', name: 'Weed', type: 'bench', steps: ['Planter', 'Arroser', 'Ensacher'], inputs: [] },
      { id: 'coke_pure', name: 'Cocaïne pure', type: 'bench', steps: ['Broyer', 'Extraire', 'Presser'], inputs: [] },
      { id: 'coke_cut', name: 'Cocaïne coupée', type: 'bench', steps: ['Doser', 'Mélanger', 'Presser'], inputs: [] },
      { id: 'crack', name: 'Crack', type: 'bench', steps: ['Chauffer', 'Casser', 'Ensacher'], inputs: [] },
      { id: 'ecstasy', name: 'Ecstasy', type: 'bench', steps: ['Doser', 'Mélanger', 'Presser'], inputs: [] },
      { id: 'purple_drank', name: 'Purple Drank', type: 'bench', steps: ['Verser', 'Mélanger'], inputs: [] },
    ],
  },
  {
    title: 'Braquage',
    icon: 'target',
    games: [
      { id: 'till_threat', name: 'Caisse : menacer', text: 'Garder l’œil sur la main du caissier.', type: 'heist', job: { kind: 'till', method: 'threat', game: 'threat', tool: 'klose_k17' } },
      { id: 'till_pry', name: 'Caisse : forcer le tiroir', text: 'Au crochet ou au tournevis.', type: 'heist', job: { kind: 'till', method: 'pry', game: 'pry', tool: 'crochet' } },
      { id: 'safe_code', name: 'Coffre : code du post-it', text: 'En test, le code est 2026.', type: 'heist', job: { kind: 'safe', method: 'code', game: 'code', tool: '' } },
      { id: 'safe_drill', name: 'Coffre : perceuse', text: 'Percer sans surchauffer.', type: 'heist', job: { kind: 'safe', method: 'drill', game: 'drill', tool: 'perceuse' } },
      { id: 'safe_blast', name: 'Coffre : bombe collante', type: 'heist', job: { kind: 'safe', method: 'blast', game: 'blast', tool: 'bombe_collante' } },
      { id: 'case_smash', name: 'Vitrine de bijoux', text: 'Briser la vitre, rafler les bijoux.', type: 'heist', job: { kind: 'case', method: 'smash', game: 'smash', tool: 'marteau' } },
      { id: 'door_hack', name: 'Porte blindée : piratage', text: 'Entrer la séquence.', type: 'heist', job: { kind: 'door', method: 'hack', game: 'hack', tool: 'boitier_piratage' } },
      { id: 'door_blast', name: 'Porte blindée : explosifs', text: 'Deux charges.', type: 'heist', job: { kind: 'door', method: 'blast', game: 'blast', tool: 'bombe_collante' } },
      { id: 'box_drill', name: 'Casiers : perceuse', type: 'heist', job: { kind: 'box', method: 'drill', game: 'drill', tool: 'perceuse' } },
      { id: 'box_blast', name: 'Casiers : grenade', type: 'heist', job: { kind: 'box', method: 'blast', game: 'blast', tool: 'grenade_frag' } },
      { id: 'cart_grab', name: 'Chariot de billets', type: 'heist', job: { kind: 'cart', method: 'grab', game: 'grab', tool: '' } },
    ],
  },
  {
    title: 'Cambriolage et vol de véhicule',
    icon: 'home',
    games: [
      { id: 'entry_pick', name: 'Porte d’entrée : crochet', text: 'Quatre goupilles à placer.', type: 'heist', job: { kind: 'entry', method: 'pick', game: 'lock', tool: 'crochet', quiet: true } },
      { id: 'entry_crowbar', name: 'Porte d’entrée : pied-de-biche', type: 'heist', job: { kind: 'entry', method: 'crowbar', game: 'crowbar', tool: 'pied_de_biche', quiet: true } },
      { id: 'panel_hack', name: 'Alarme de villa', text: 'Entrer la séquence.', type: 'heist', job: { kind: 'panel', method: 'hack', game: 'hack', tool: 'boitier_piratage', quiet: true } },
      { id: 'living_rummage', name: 'Fouiller le salon', text: 'À la lampe de poche.', type: 'heist', job: { kind: 'living', method: 'rummage', game: 'rummage', tool: '', quiet: true } },
      { id: 'bedroom_rummage', name: 'Fouiller la chambre', type: 'heist', job: { kind: 'bedroom', method: 'rummage', game: 'rummage', tool: '', quiet: true } },
      { id: 'car_pick', name: 'Portière : crochet', type: 'heist', job: { target: 'door', kind: 'car', method: 'pick', game: 'lock', tool: 'crochet', color: 'jaune' } },
      { id: 'car_glass', name: 'Portière : casser la vitre', text: 'Trois coups au point faible.', type: 'heist', job: { target: 'door', kind: 'car', method: 'glass', game: 'glass', tool: 'marteau', color: 'rouge' } },
      { id: 'car_hack', name: 'Voiture de luxe : piratage', type: 'heist', job: { target: 'door', kind: 'car', method: 'hack', game: 'hack', tool: 'boitier_piratage', color: 'violet' } },
      { id: 'car_wires', name: 'Démarrer aux fils', text: 'Relier les couleurs, puis lancer.', type: 'heist', job: { target: 'wires', kind: 'car', method: 'wires', game: 'wires', tool: 'tournevis' } },
    ],
  },
  {
    title: 'Métallurgie',
    icon: 'anvil',
    games: [
      { id: 'mine', name: 'Récolte de minerai', text: 'Chargement et éclats à cliquer dans la mine.', type: 'metal', kind: 'harvest', target: 'fer', item: ['minerai_fer', 'Minerai de fer'] },
      { id: 'bath', name: 'Traitement du minerai', text: 'Chargement et scories à retirer du bain.', type: 'metal', kind: 'refine', target: 'fer', item: ['fer_traite', 'Fer traité'] },
      { id: 'smelt', name: 'Fonte d’une pièce', text: 'Ici un jeu de clés ; en jeu, l’objet est au choix.', type: 'metal', kind: 'smelt', target: 'jeu_cles', item: ['jeu_cles', 'Jeu de clés'], steps: ['Chauffer', 'Couler', 'Frapper'] },
    ],
  },
  {
    title: 'Fast-food',
    icon: 'food',
    games: [
      { id: 'steak', name: 'Steaks à la plaque', text: 'Retourner puis sortir au bon moment.', type: 'kitchen', kind: 'grill', item: ['steak_grille', 'Steak grillé'] },
      { id: 'bacon', name: 'Bacon à la plaque', text: 'Le même geste, avec des tranches.', type: 'kitchen', kind: 'grill', item: ['bacon_grille', 'Bacon grillé'] },
      { id: 'frites', name: 'Frites', text: 'Trois paniers dans l’huile, puis le sel.', type: 'kitchen', kind: 'fryer', item: ['frites', 'Frites'], steps: ['Frire', 'Saler'] },
      { id: 'nuggets', name: 'Nuggets', type: 'kitchen', kind: 'fryer', item: ['nuggets', 'Nuggets'], steps: ['Frire', 'Saler'] },
      { id: 'croustillant', name: 'Poulet croustillant', type: 'kitchen', kind: 'fryer', item: ['poulet_croustillant', 'Poulet croustillant'], steps: ['Frire', 'Saler'] },
      { id: 'cheeseburger', name: 'Assemblage : cheeseburger', text: 'Six couches à empiler selon le ticket.', type: 'kitchen', kind: 'stack', item: ['cheeseburger', 'Cheeseburger'], layers: ['sauce', 'steak', 'cheddar', 'oignon', 'salade', 'chapeau'], extras: ['tomate'] },
      { id: 'double', name: 'Assemblage : double bacon', text: 'Le plus haut : huit couches.', type: 'kitchen', kind: 'stack', item: ['burger_bacon', 'Double bacon'], layers: ['sauce', 'steak', 'cheddar', 'bacon', 'steak', 'cheddar', 'salade', 'chapeau'], extras: ['tomate'] },
      { id: 'chicken', name: 'Assemblage : burger poulet', type: 'kitchen', kind: 'stack', item: ['burger_poulet', 'Burger poulet'], layers: ['salade', 'poulet', 'sauce', 'tomate', 'chapeau'], extras: ['cheddar', 'bacon'] },
      { id: 'oeuf', name: 'Assemblage : burger œuf bacon', type: 'kitchen', kind: 'stack', item: ['burger_oeuf', 'Burger œuf bacon'], layers: ['sauce', 'steak', 'bacon', 'oeuf', 'tomate', 'chapeau'], extras: ['cheddar'] },
    ],
  },
  {
    title: 'Ferme',
    icon: 'leaf',
    games: [
      { id: 'compost', name: 'Compostage', type: 'compost', steps: ['Mélanger', 'Retourner', 'Ensacher'] },
      { id: 'tomate', name: 'Récolte de tomates', type: 'farm', rule: 'harvest', crop: 'tomate' },
      { id: 'salade', name: 'Récolte de salades', type: 'farm', rule: 'harvest', crop: 'salade' },
      { id: 'oignon', name: 'Récolte d’oignons', type: 'farm', rule: 'harvest', crop: 'oignon' },
      { id: 'ble', name: 'Récolte de blé', type: 'farm', rule: 'harvest', crop: 'ble' },
      { id: 'chanvre', name: 'Récolte de chanvre', type: 'farm', rule: 'harvest', crop: 'chanvre' },
      { id: 'patate', name: 'Récolte de pommes de terre', type: 'farm', rule: 'harvest', crop: 'pomme_de_terre' },
      { id: 'bake', name: 'Fournée de pain', type: 'farm', rule: 'bake', how: BAKE_HOW },
      { id: 'eggs', name: 'Ramassage des œufs', type: 'farm', rule: 'eggs', how: ANIMAL_HOW.eggs },
      { id: 'milk', name: 'Traite', type: 'farm', rule: 'milk', how: ANIMAL_HOW.milk },
      { id: 'shear', name: 'Tonte', type: 'farm', rule: 'shear', how: ANIMAL_HOW.shear },
      { id: 'vache', name: 'Découpe : bœuf', type: 'farm', rule: 'butcher', how: ANIMAL_HOW.butcher, species: 'vache' },
      { id: 'cochon', name: 'Découpe : porc', type: 'farm', rule: 'butcher', how: ANIMAL_HOW.butcher, species: 'cochon' },
      { id: 'mouton', name: 'Découpe : agneau', type: 'farm', rule: 'butcher', how: ANIMAL_HOW.butcher, species: 'mouton' },
      { id: 'poule', name: 'Découpe : volaille', type: 'farm', rule: 'butcher', how: ANIMAL_HOW.butcher, species: 'poule' },
    ],
  },
]

export const GAMES = GROUPS.flatMap((g) => g.games.map((game) => ({ ...game, group: g.title })))
