/* =========================================
   CATALOGUE DU MEMOJI — tout ce que le joueur peut choisir
   Ajouter un choix = ajouter une ligne ici (et son dessin dans engine/
   quand ce n'est pas qu'une question de proportions).
   ========================================= */

/* ---------- Proportions ---------- */

// w largeur, top hauteur du crâne, mid pommettes, jaw mâchoire, chin menton, len longueur, cheek joues
export const FACES = {
  oval: { label: 'Ovale', w: 1, top: 0, mid: 1, jaw: 1, chin: 0.22, len: 0.04, cheek: 0 },
  round: { label: 'Rond', w: 1.04, top: -0.03, mid: 1.05, jaw: 1.08, chin: 0.2, len: -0.06, cheek: 0.05 },
  long: { label: 'Allongé', w: 0.95, top: 0.05, mid: 0.96, jaw: 0.96, chin: 0.23, len: 0.14, cheek: -0.03 },
  square: { label: 'Carré', w: 1.02, top: -0.01, mid: 1.05, jaw: 1.24, chin: 0.29, len: 0.02, cheek: -0.03 },
  heart: { label: 'Cœur', w: 1.03, top: 0, mid: 1.01, jaw: 0.82, chin: 0.17, len: 0.04, cheek: 0.03 },
  sharp: { label: 'Anguleux', w: 1, top: 0.01, mid: 1, jaw: 0.92, chin: 0.2, len: 0.1, cheek: -0.07 },
  strong: { label: 'Costaud', w: 1.05, top: -0.03, mid: 1.08, jaw: 1.3, chin: 0.33, len: 0.06, cheek: 0.01 },
  chubby: { label: 'Joufflu', w: 1.07, top: -0.05, mid: 1.12, jaw: 1.24, chin: 0.21, len: -0.02, cheek: 0.1 },
  baby: { label: 'Poupin', w: 1.05, top: 0.03, mid: 1.02, jaw: 0.9, chin: 0.17, len: -0.1, cheek: 0.07 },
  thin: { label: 'Mince', w: 0.93, top: 0.03, mid: 0.93, jaw: 0.86, chin: 0.18, len: 0.1, cheek: -0.07 },
}

export const NOSES = {
  round: { label: 'Rond', z: 0.12, y: 0, bridge: 0.07, tip: 0.135, flat: 0.92, ala: 0.115, wing: 0.075 },
  button: { label: 'Bouton', z: 0.1, y: 0.03, bridge: 0.05, tip: 0.115, flat: 0.95, ala: 0.08, wing: 0.055 },
  big: { label: 'Gros', z: 0.15, y: -0.01, bridge: 0.09, tip: 0.18, flat: 0.9, ala: 0.15, wing: 0.095 },
  wide: { label: 'Large', z: 0.09, y: -0.01, bridge: 0.09, tip: 0.145, flat: 0.8, ala: 0.17, wing: 0.1 },
  straight: { label: 'Droit', z: 0.15, y: -0.02, bridge: 0.085, tip: 0.1, flat: 0.9, ala: 0.09, wing: 0.066 },
  long: { label: 'Long', z: 0.2, y: -0.06, bridge: 0.085, tip: 0.112, flat: 0.95, ala: 0.09, wing: 0.066 },
  hooked: { label: 'Busqué', z: 0.17, y: -0.06, bridge: 0.09, tip: 0.1, flat: 1, ala: 0.09, wing: 0.068, hump: 0.12 },
  up: { label: 'Retroussé', z: 0.15, y: 0.05, bridge: 0.055, tip: 0.105, flat: 0.86, ala: 0.085, wing: 0.06 },
  thin: { label: 'Fin', z: 0.14, y: 0, bridge: 0.058, tip: 0.082, flat: 0.95, ala: 0.062, wing: 0.05 },
  boxer: { label: 'Boxeur', z: 0.07, y: -0.01, bridge: 0.12, tip: 0.13, flat: 0.82, ala: 0.15, wing: 0.088, hump: 0.1 },
}

// w demi-largeur, t haut, b bas, p rondeur (petit = carré), tilt inclinaison,
// lid : paupière [hauteur au milieu, pente] (null = grand ouvert), arc : œil fermé
export const EYES = {
  round: { label: 'Ronds', w: 0.19, t: 0.17, b: 0.15, p: 0.52, tilt: 0 },
  big: { label: 'Grands', w: 0.215, t: 0.215, b: 0.185, p: 0.5, tilt: 0 },
  almond: { label: 'Amande', w: 0.215, t: 0.14, b: 0.12, p: 0.78, tilt: 0.1 },
  chill: { label: 'Détendus', w: 0.205, t: 0.17, b: 0.14, p: 0.55, tilt: 0, lid: [0.06, 0] },
  stoned: { label: 'Défoncés', w: 0.21, t: 0.16, b: 0.12, p: 0.6, tilt: -0.04, lid: [0.002, -0.05] },
  angry: { label: 'Méchants', w: 0.205, t: 0.17, b: 0.13, p: 0.55, tilt: 0.04, lid: [0.055, 0.42] },
  smirk: { label: 'Malins', w: 0.21, t: 0.16, b: 0.1, p: 0.6, tilt: 0.09, lid: [0.075, 0.2] },
  sad: { label: 'Tristes', w: 0.205, t: 0.17, b: 0.14, p: 0.55, tilt: -0.1, lid: [0.09, -0.35] },
  fox: { label: 'Félins', w: 0.225, t: 0.115, b: 0.095, p: 0.85, tilt: 0.24 },
  monolid: { label: 'Bridés', w: 0.215, t: 0.095, b: 0.09, p: 0.7, tilt: 0.12 },
  droopy: { label: 'Tombants', w: 0.21, t: 0.14, b: 0.13, p: 0.65, tilt: -0.17 },
  small: { label: 'Petits', w: 0.15, t: 0.115, b: 0.1, p: 0.6, tilt: 0 },
  shocked: { label: 'Écarquillés', w: 0.215, t: 0.225, b: 0.215, p: 0.5, tilt: 0, iris: 0.72 },
  squint: { label: 'Plissés', w: 0.21, t: 0.07, b: 0.065, p: 0.62, tilt: 0.05 },
  happy: { label: 'Rieurs', w: 0.19, arc: 0.1, tilt: 0 },
  closed: { label: 'Fermés', w: 0.19, arc: -0.08, tilt: 0 },
  wink: { label: 'Clin d’œil', w: 0.2, t: 0.17, b: 0.15, p: 0.52, tilt: 0, wink: 0.1 },
  suspicious: { label: 'Méfiants', w: 0.205, t: 0.17, b: 0.14, p: 0.55, tilt: 0, lid: [0.1, 0.1], lid2: [0.01, 0.1] },
}

// w demi-largeur, up/lo ouverture, smile coins, asym différence droite/gauche, teeth
export const MOUTHS = {
  smile: { label: 'Sourire', w: 0.25, up: 0.004, lo: 0.004, smile: 0.085 },
  grin: { label: 'Grand sourire', w: 0.31, up: 0.03, lo: 0.15, smile: 0.12, teeth: 'top' },
  teeth: { label: 'Toutes les dents', w: 0.31, up: 0.045, lo: 0.105, smile: 0.1, teeth: 'both' },
  laugh: { label: 'Mort de rire', w: 0.3, up: 0.05, lo: 0.25, smile: 0.12, teeth: 'top', tongue: true },
  smirk: { label: 'En coin', w: 0.24, up: 0.004, lo: 0.004, smile: 0.055, asym: 0.075 },
  sideGrin: { label: 'Sourire en coin', w: 0.28, up: 0.03, lo: 0.085, smile: 0.085, asym: 0.055, teeth: 'top' },
  neutral: { label: 'Neutre', w: 0.225, up: 0.003, lo: 0.003, smile: 0.008 },
  serious: { label: 'Sérieux', w: 0.225, up: 0.003, lo: 0.003, smile: -0.03 },
  sad: { label: 'Triste', w: 0.22, up: 0.003, lo: 0.003, smile: -0.08 },
  open: { label: 'Entrouverte', w: 0.215, up: 0.03, lo: 0.055, smile: 0.012, teeth: 'top' },
  smoker: { label: 'Fumeur', w: 0.25, up: 0.032, lo: 0.05, smile: 0.0, asym: 0.05, teeth: 'top' },
  angry: { label: 'Dents serrées', w: 0.27, up: 0.06, lo: 0.07, smile: -0.035, teeth: 'both' },
  wow: { label: 'Choqué', w: 0.13, up: 0.09, lo: 0.13, smile: 0, tongue: true, p: 0.45 },
  shout: { label: 'Cri', w: 0.25, up: 0.075, lo: 0.2, smile: -0.02, teeth: 'both', tongue: true },
  kiss: { label: 'Bisou', w: 0.105, up: 0.012, lo: 0.012, smile: 0, lip: 1.6 },
  tongue: { label: 'Langue tirée', w: 0.27, up: 0.02, lo: 0.1, smile: 0.09, teeth: 'top', tongueOut: true },
  bite: { label: 'Lèvre mordue', w: 0.23, up: 0.02, lo: 0.035, smile: 0.04, asym: 0.03, teeth: 'bite' },
}

// Points [x (0 intérieur → 1 extérieur), y], r épaisseur aux 3 points clés
export const BROWS = {
  natural: { label: 'Naturels', y: [0, 0.05, 0.055, 0.0], r: [0.05, 0.055, 0.024] },
  thick: { label: 'Épais', y: [0, 0.04, 0.05, 0.0], r: [0.072, 0.078, 0.04] },
  block: { label: 'Bloc', y: [0, 0.025, 0.03, 0.0], r: [0.06, 0.064, 0.056] },
  thin: { label: 'Fins', y: [0, 0.055, 0.06, 0.0], r: [0.026, 0.028, 0.012] },
  arched: { label: 'Arqués', y: [-0.02, 0.07, 0.115, 0.0], r: [0.042, 0.048, 0.016] },
  straight: { label: 'Droits', y: [0, 0.008, 0.01, 0.0], r: [0.048, 0.052, 0.032] },
  angry: { label: 'En colère', y: [-0.09, 0.02, 0.075, 0.04], r: [0.062, 0.064, 0.03] },
  worried: { label: 'Inquiets', y: [0.09, 0.075, 0.03, -0.05], r: [0.05, 0.054, 0.026] },
  raised: { label: 'Un levé', y: [0, 0.05, 0.06, 0.0], r: [0.054, 0.058, 0.028], raise: 0.12 },
  bushy: { label: 'Broussailleux', y: [0, 0.04, 0.045, -0.01], r: [0.078, 0.084, 0.05], fuzzy: true },
  short: { label: 'Courts', y: [0.01, 0.035, 0.035, 0.01], r: [0.05, 0.052, 0.036], len: 0.68 },
  slit: { label: 'Fendus', y: [0, 0.05, 0.055, 0.0], r: [0.052, 0.056, 0.026], slit: true },
  mono: { label: 'Monosourcil', y: [0, 0.045, 0.05, 0.0], r: [0.052, 0.058, 0.026], mono: true },
  none: { label: 'Aucun' },
}

/* ---------- Listes simples ---------- */

const list = (text) =>
  Object.fromEntries(
    text.trim().split('\n').map((line) => {
      const [id, label] = line.split('|').map((t) => t.trim())
      return [id, { label }]
    }),
  )

export const HAIRS = list(`
none|Crâne rasé
buzz|Tondu
fade|Dégradé court
waves|Waves 360
short|Court
messy|Décoiffé
spiky|Piques
quiff|Banane
pompadour|Pompadour
slick|Plaqué arrière
side|Raie sur le côté
curtains|Rideau
fringe|Frange
emo|Mèche emo
flattop|Flat top
mohawk|Crête
curlyTop|Bouclé dégradé
curly|Bouclé
afro|Afro
bigAfro|Grande afro
puffs|Afro puffs
cornrows|Tresses collées
boxBraids|Box braids
locs|Locks
shortLocs|Locks courtes
locsBun|Locks attachées
twists|Vanilles
mullet|Mulet
swept|Mi-long arrière
surfer|Surfeur
bob|Carré
bobFringe|Carré à frange
long|Long lisse
longWavy|Long ondulé
longCurly|Long bouclé
ponytail|Queue de cheval
highPony|Queue haute
pigtails|Couettes
manBun|Man bun
spaceBuns|Macarons
twoBraids|Deux nattes
receding|Dégarni
bald|Couronne
`)

export const MUSTACHES = list(`
none|Aucune
classic|Classique
thin|Fine
chevron|Épaisse
handlebar|Guidon
horseshoe|Fer à cheval
droopy|Tombante
pencil|Crayon
walrus|Morse
split|Séparée
`)

export const BEARDS = list(`
none|Aucune
soul|Mouche
goatee|Bouc
circle|Bouc complet
chinPuff|Bouc touffu
anchor|Ancre
strap|Collier fin
short|Courte
full|Pleine
boxed|Taillée
long|Longue
viking|Viking
sideburns|Favoris
chops|Gros favoris
braided|Tressée
`)

export const STUBBLES = { none: { label: 'Aucune' }, light: { label: 'Légère' }, medium: { label: '3 jours' }, heavy: { label: 'Marquée' } }

export const HATS = list(`
none|Aucun
cap|Casquette
capBack|Casquette à l’envers
capSide|Casquette de côté
trucker|Trucker
beanie|Bonnet
beanieLow|Bonnet bas
beaniePom|Bonnet à pompon
fisher|Bonnet docker
bucket|Bob
durag|Durag
bandana|Bandana
headband|Bandeau
sweatband|Bandeau éponge
cowboy|Cowboy
fedora|Fedora
straw|Paille
beret|Béret
police|Police
military|Militaire
hardhat|Chantier
helmet|Moto
crown|Couronne
santa|Père Noël
hood|Capuche
party|Fête
`)

export const LOGOS = list(`
none|Aucun
disc|Rond
patch|Patch cuir
as|AS
star|Étoile
palm|Palmier
flamingo|Flamant
skull|Crâne
leaf|Feuille
dollar|Dollar
flame|Flamme
ls|VC
`)

export const GLASSES = list(`
none|Aucune
wayfarer|Classiques
aviator|Aviateur
sport|Sport
shield|Masque
round|Rondes
square|Carrées
thin|Métal fin
cateye|Œil de chat
heart|Cœur
rect|Rectangulaires
oversize|Oversize
narrow|Y2K
ski|Ski
steampunk|Soudeur
eyepatch|Cache-œil
`)

export const MASKS = list(`
none|Aucun
balaclava|Cagoule 3 trous
ski|Cagoule
bandana|Bandana
surgical|Chirurgical
gaiter|Tour de cou
clown|Clown
hockey|Hockey
`)

export const SMOKES = list(`
none|Rien
cigarette|Cigarette
joint|Joint
cone|Gros cône
blunt|Blunt
cigar|Cigare
pipe|Pipe
vape|Puff
toothpick|Cure-dent
lollipop|Sucette
straw|Paille
rose|Rose
bill|Billet roulé
bubblegum|Bulle de chewing-gum
`)

export const POWDERS = {
  none: { label: 'Aucune' },
  hint: { label: 'Traces' },
  nose: { label: 'Sous le nez' },
  messy: { label: 'Partout' },
  tony: { label: 'La totale' },
}

export const MARKS = list(`
blackeyeL|Œil au beurre noir G
blackeyeR|Œil au beurre noir D
scarEye|Cicatrice à l’œil
scarCheek|Cicatrice à la joue
scarBrow|Cicatrice au sourcil
scarLip|Cicatrice à la lèvre
nosebleed|Nez en sang
cutCheek|Coupure
bruise|Bleu à la joue
plasterNose|Pansement au nez
plasterCheek|Pansement à la joue
stitches|Points de suture
sweat|Sueur
tears|Larmes
dirt|Saleté
kiss|Trace de bisou
`)

export const TATTOOS = list(`
teardrop|Larme
teardrops|Trois larmes
cross|Croix
star|Étoile
dollar|Dollar
heart|Cœur brisé
barbed|Barbelés
script|Vice
web|Toile
crown|Couronne
bolt|Éclair
dots|Trois points
palm|Palmier
lines|Tribal
`)

export const FRECKLES = { none: { label: 'Aucune' }, light: { label: 'Légères' }, medium: { label: 'Visibles' }, heavy: { label: 'Partout' } }
export const MOLES = { none: { label: 'Aucun' }, cheek: { label: 'Joue' }, lip: { label: 'Lèvre' }, eye: { label: 'Sous l’œil' }, chin: { label: 'Menton' }, several: { label: 'Plusieurs' } }
export const WRINKLES = { none: { label: 'Aucune' }, light: { label: 'Légères' }, medium: { label: 'Marquées' }, old: { label: 'Vieux de la vieille' } }
export const LASHES = { none: { label: 'Discrets' }, soft: { label: 'Fins' }, long: { label: 'Longs' }, doll: { label: 'Faux cils' } }
export const SCLERAS = { white: { label: 'Normal' }, tired: { label: 'Fatigué' }, red: { label: 'Rouge' }, high: { label: 'Très rouge' }, yellow: { label: 'Jauni' }, black: { label: 'Noir' } }
export const PUPILS = { normal: { label: 'Normale' }, tiny: { label: 'Serrée' }, huge: { label: 'Dilatée' }, cat: { label: 'Chat' } }
export const TEETH = { white: { label: 'Blanches' }, natural: { label: 'Naturelles' }, gap: { label: 'Dents du bonheur' }, missing: { label: 'Dent manquante' }, goldTooth: { label: 'Dent en or' }, gold: { label: 'Grillz or' }, silver: { label: 'Grillz argent' }, diamond: { label: 'Grillz diamant' } }
export const EARS = { normal: { label: 'Normales' }, small: { label: 'Petites' }, big: { label: 'Grandes' }, out: { label: 'Décollées' }, pointy: { label: 'Pointues' } }
export const EARRINGS = list(`
none|Aucune
stud|Clou
diamond|Diamant
hoop|Anneau
bigHoop|Créoles
cross|Croix
double|Double anneau
industrial|Barre
tunnel|Tunnel
pearl|Perle
one|Un seul anneau
`)
export const PIERCINGS = list(`
noseRing|Anneau au nez
noseStud|Clou au nez
septum|Septum
brow|Arcade
lip|Lèvre
labret|Labret
bridge|Bridge
`)
export const EXTRAS = list(`
headphones|Casque audio
neckphones|Casque autour du cou
airpods|Écouteurs
cigEar|Clope sur l’oreille
penEar|Crayon sur l’oreille
chain|Chaîne en or
pearls|Collier de perles
earpiece|Oreillette
flower|Fleur
halo|Auréole
horns|Cornes
`)
export const GAZES = { center: { label: 'Devant', x: 0, y: 0 }, left: { label: 'À gauche', x: -1, y: 0 }, right: { label: 'À droite', x: 1, y: 0 }, up: { label: 'En haut', x: 0, y: 1 }, down: { label: 'En bas', x: 0, y: -1 }, cross: { label: 'Louche', x: 0, y: 0, cross: true } }
export const LENS_ARTS = { none: { label: 'Aucun' }, vice: { label: 'Palmiers' }, sunset: { label: 'Coucher de soleil' }, city: { label: 'Ville' }, dollar: { label: 'Dollars' } }
export const BG_STYLES = { solid: { label: 'Uni' }, gradient: { label: 'Dégradé' }, halo: { label: 'Halo' }, sunset: { label: 'Vice sunset' }, palms: { label: 'Palmiers' }, neon: { label: 'Néon' }, bills: { label: 'Billets' }, smoke: { label: 'Fumée' }, stripes: { label: 'Rayons' }, city: { label: 'Skyline' } }

/* ---------- Couleurs proposées (le joueur peut aussi prendre n'importe laquelle) ---------- */

export const COLORS = {
  skin: ['#fbe0cf', '#f7d0b4', '#f1c09c', '#eab088', '#e09c70', '#d68f5e', '#c97f4f', '#b86f42', '#a35d35', '#8e4d2b', '#784022', '#63341d', '#4e2817', '#3a1e13', '#ffd21f', '#8fd16a', '#7cc4ff', '#c79bff'],
  hair: ['#17130f', '#2b1d14', '#432a1b', '#5f3b22', '#80522c', '#a56f38', '#c9954d', '#e4bd75', '#f2dda6', '#8c3a1c', '#b8441f', '#d9652b', '#6d6a68', '#a7a4a1', '#e2dfda', '#ffffff', '#ff5fa8', '#e0245e', '#8a4dff', '#3b6cff', '#19c1d8', '#2fbf5b', '#ff8a1f', '#f7e017'],
  eye: ['#3a2314', '#5d3a1c', '#8a5a26', '#a8803a', '#6d8b3f', '#3f7f55', '#3f8f9c', '#4a88c7', '#2b5fb0', '#8796a8', '#5d6570', '#1b1512', '#8a4dff', '#d81f3a', '#f0c419', '#ffffff'],
  lip: ['#c9705f', '#b25548', '#d9828a', '#c8102e', '#8e1030', '#ff4f9a', '#7a2f5c', '#5a2a22', '#1b1417', '#ff7f50', '#7b3ff2'],
  wear: ['#f7cf17', '#f2a81d', '#ef6c1a', '#d7263d', '#7c1f33', '#ff5fa8', '#a463ff', '#5636c9', '#2456d6', '#18a5e0', '#12b5a6', '#1f9d50', '#4a5b2f', '#8a5a34', '#d9c3a0', '#ffffff', '#b9bdc4', '#5a5f69', '#23252b', '#0d0d10'],
  frame: ['#0f0f12', '#ffffff', '#38e01f', '#ff2d8a', '#19c1ff', '#f7cf17', '#ff6a13', '#d7263d', '#7b3ff2', '#6b3f22', '#d4a537', '#c5cad2', '#e9b9a6', '#1f5fd6'],
  lens: ['#0a0a0c', '#2b1b10', '#1c3a2a', '#152a55', '#5a1230', '#ff5fa8', '#ff9a1f', '#f7d417', '#28c7ff', '#7b3ff2', '#c5cad2', '#f3f8ff'],
  metal: ['#e8b53a', '#d3d8df', '#e3a08c', '#26262b'],
  bg: ['#d9ecd9', '#c9e7ef', '#b8a0d9', '#a583f0', '#ffd4e2', '#ffd9a8', '#fff0b3', '#bfe3ff', '#ff8fc0', '#ff7a59', '#38d6c8', '#3f6dff', '#7a127e', '#23123a', '#e9e9ee', '#9aa0aa', '#1c1c22', '#ffffff'],
  makeup: ['#6a3bd1', '#d13b8a', '#2a6fd1', '#1f9d7a', '#c98a2b', '#5a2a22', '#111114', '#e8e8f2'],
}

/* ---------- Réglages fins (curseurs de −1 à 1, 0 = normal) ---------- */

export const SLIDERS = {
  width: 'Largeur du visage', cheeks: 'Joues', jaw: 'Mâchoire', chin: 'Menton',
  eyeSize: 'Taille des yeux', eyeGap: 'Écartement', eyeY: 'Hauteur des yeux', eyeTilt: 'Inclinaison',
  browSize: 'Épaisseur', browY: 'Hauteur', browAngle: 'Expression',
  noseSize: 'Taille du nez', noseWidth: 'Largeur du nez', noseY: 'Hauteur du nez',
  mouthSize: 'Largeur de la bouche', mouthY: 'Hauteur de la bouche', lips: 'Épaisseur des lèvres',
  earSize: 'Taille des oreilles', hairVolume: 'Volume', hairLength: 'Longueur', beardLength: 'Longueur',
  glassesSize: 'Taille des lunettes',
}

export const DEFAULT_MEMOJI = {
  v: 1,
  skin: '#d68f5e', blush: 0.25, freckles: 'none', moles: 'none', wrinkles: 'none',
  face: 'oval',
  shape: Object.fromEntries(Object.keys(SLIDERS).map((k) => [k, 0])),
  hair: 'short', hairColor: '#2b1d14', hairTips: null,
  brows: 'natural', browColor: null,
  eyes: 'round', eyeColor: '#5d3a1c', lashes: 'none', gaze: 'center', sclera: 'white', pupil: 'normal', makeup: null,
  nose: 'round', mouth: 'smile', lipColor: null, teeth: 'white',
  mustache: 'none', beard: 'none', stubble: 'none', beardColor: null, beardGrey: 0,
  ears: 'normal', earring: 'none', piercings: [], metal: '#e8b53a',
  hat: 'none', hatColor: '#d7263d', hatColor2: '#ffffff', logo: 'none',
  glasses: 'none', frameColor: '#0f0f12', lensColor: '#0a0a0c', lensClear: false, lensArt: 'none', glassesUp: false,
  mask: 'none', maskColor: '#17171b',
  smoke: 'none', smokeSide: 1, smokeOn: true,
  powder: 'none', marks: [], tattoos: [], extras: [],
  pose: { yaw: -18, pitch: 0, roll: 5, zoom: 0 },
  bg: '#c9e7ef', bg2: '#ff8fc0', bgStyle: 'solid',
}

const CHOICES = {
  face: FACES, nose: NOSES, eyes: EYES, mouth: MOUTHS, brows: BROWS, hair: HAIRS, mustache: MUSTACHES, beard: BEARDS,
  stubble: STUBBLES, hat: HATS, logo: LOGOS, glasses: GLASSES, mask: MASKS, smoke: SMOKES, powder: POWDERS,
  freckles: FRECKLES, moles: MOLES, wrinkles: WRINKLES, lashes: LASHES, sclera: SCLERAS, pupil: PUPILS, teeth: TEETH,
  ears: EARS, earring: EARRINGS, gaze: GAZES, lensArt: LENS_ARTS, bgStyle: BG_STYLES,
}
const MULTI = { marks: MARKS, tattoos: TATTOOS, piercings: PIERCINGS, extras: EXTRAS }
const OPTIONAL_COLORS = ['hairTips', 'browColor', 'makeup', 'lipColor', 'beardColor']
const isColor = (v) => /^#[0-9a-f]{6}$/i.test(v)
const number = (v, min, max, fallback) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback)
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k)

// Configuration toujours complète et valable, quoi qu'il arrive du serveur ou d'une ancienne version
export function normalizeMemoji(input) {
  const src = input && typeof input === 'object' ? input : {}
  const out = structuredClone(DEFAULT_MEMOJI)
  for (const [key, fallback] of Object.entries(DEFAULT_MEMOJI)) {
    const value = src[key]
    if (value === undefined) continue
    if (CHOICES[key]) {
      if (typeof value === 'string' && own(CHOICES[key], value)) out[key] = value
    } else if (MULTI[key]) {
      if (Array.isArray(value)) out[key] = [...new Set(value)].filter((id) => typeof id === 'string' && own(MULTI[key], id))
    } else if (key === 'shape') {
      for (const s of Object.keys(SLIDERS)) out.shape[s] = number(value?.[s], -1, 1, 0)
    } else if (key === 'pose') {
      out.pose = {
        yaw: number(value?.yaw, -50, 50, fallback.yaw),
        pitch: number(value?.pitch, -25, 25, fallback.pitch),
        roll: number(value?.roll, -25, 25, fallback.roll),
        zoom: number(value?.zoom, -1, 1, fallback.zoom),
      }
    } else if (OPTIONAL_COLORS.includes(key)) {
      out[key] = isColor(value) ? value : null
    } else if (isColor(fallback)) {
      if (isColor(value)) out[key] = value
    } else if (typeof fallback === 'boolean') out[key] = Boolean(value)
    else if (key === 'smokeSide') out[key] = value === -1 ? -1 : 1
    else if (key === 'blush' || key === 'beardGrey') out[key] = number(value, 0, 1, fallback)
  }
  return out
}

/* ---------- Au hasard ---------- */

const pick = (a) => a[Math.floor(Math.random() * a.length)]
const maybe = (chance, value, other) => (Math.random() < chance ? value() : other)
const id = (table, skip = []) => pick(Object.keys(table).filter((k) => k !== 'none' && !skip.includes(k)))

export function randomMemoji(keep = {}) {
  const c = structuredClone(DEFAULT_MEMOJI)
  const natural = COLORS.hair.slice(0, 15)
  Object.assign(c, {
    skin: pick(COLORS.skin.slice(0, 14)), face: id(FACES), nose: id(NOSES),
    eyes: id(EYES), eyeColor: pick(COLORS.eye.slice(0, 11)), brows: id(BROWS),
    mouth: id(MOUTHS), hair: maybe(0.95, () => id(HAIRS), 'none'),
    hairColor: maybe(0.8, () => pick(natural), pick(COLORS.hair)),
    mustache: maybe(0.35, () => id(MUSTACHES), 'none'),
    beard: maybe(0.4, () => id(BEARDS), 'none'),
    stubble: maybe(0.3, () => id(STUBBLES), 'none'),
    hat: maybe(0.4, () => id(HATS), 'none'), hatColor: pick(COLORS.wear), hatColor2: pick(COLORS.wear), logo: pick(Object.keys(LOGOS)),
    glasses: maybe(0.45, () => id(GLASSES), 'none'), frameColor: pick(COLORS.frame), lensColor: pick(COLORS.lens),
    lensClear: Math.random() < 0.3, lensArt: maybe(0.5, () => id(LENS_ARTS), 'none'), glassesUp: Math.random() < 0.2,
    smoke: maybe(0.45, () => id(SMOKES), 'none'), smokeSide: pick([-1, 1]),
    powder: maybe(0.15, () => id(POWDERS), 'none'),
    earring: maybe(0.35, () => id(EARRINGS), 'none'), metal: pick(COLORS.metal),
    marks: maybe(0.25, () => [id(MARKS)], []), tattoos: maybe(0.25, () => [id(TATTOOS)], []),
    piercings: maybe(0.2, () => [id(PIERCINGS)], []), freckles: maybe(0.15, () => id(FRECKLES), 'none'),
    lashes: maybe(0.3, () => id(LASHES), 'none'), teeth: maybe(0.25, () => id(TEETH), 'white'),
    bg: pick(COLORS.bg), bg2: pick(COLORS.bg), bgStyle: maybe(0.45, () => id(BG_STYLES), 'solid'),
  })
  for (const k of Object.keys(c.shape)) c.shape[k] = Math.round((Math.random() + Math.random() - 1) * 60) / 100
  c.pose = { yaw: pick([-24, -18, -10, 10, 18, 24]), pitch: 0, roll: pick([-7, -4, 0, 4, 7]), zoom: 0 }
  return { ...c, ...keep }
}

// Quelques têtes toutes faites pour démarrer
const preset = (label, changes) => ({ label, config: normalizeMemoji({ ...DEFAULT_MEMOJI, ...changes }) })
export const PRESETS = [
  preset('Rasta', { skin: '#8e4d2b', face: 'long', hair: 'locs', hairColor: '#2a2a2c', hairTips: '#8f8f92', beard: 'full', mustache: 'classic', beardColor: '#232325', beardGrey: 0.55, hat: 'beanie', hatColor: '#f7cf17', logo: 'patch', glasses: 'shield', frameColor: '#38e01f', lensArt: 'vice', mouth: 'smoker', smoke: 'joint', piercings: ['noseRing'], metal: '#d3d8df', brows: 'block', browColor: '#1b1b1d', nose: 'wide', bg: '#d9ecd9', wrinkles: 'light' }),
  preset('Le Parrain', { skin: '#eab088', face: 'strong', hair: 'swept', hairColor: '#e2dfda', brows: 'thick', eyes: 'angry', eyeColor: '#5d7391', mustache: 'horseshoe', beard: 'chinPuff', glasses: 'sport', frameColor: '#23252b', lensArt: 'vice', glassesUp: true, mouth: 'smoker', smoke: 'cigar', smokeSide: -1, nose: 'big', blush: 0.6, bg: '#c9e7ef', wrinkles: 'light', pose: { yaw: 10, pitch: 0, roll: 7, zoom: 0 } }),
  preset('Le Dealer', { skin: '#c97f4f', hair: 'mullet', hairColor: '#17130f', brows: 'raised', eyes: 'chill', eyeColor: '#3d4c66', mustache: 'horseshoe', beard: 'goatee', stubble: 'medium', glasses: 'wayfarer', lensClear: true, hat: 'capBack', hatColor: '#f2b632', mouth: 'smoker', smoke: 'cigarette', moles: 'eye', bg: '#b8a0d9' }),
  preset('Nuit blanche', { skin: '#d68f5e', face: 'heart', hair: 'curly', hairColor: '#231a15', brows: 'angry', eyes: 'big', eyeColor: '#1b1512', mustache: 'handlebar', beard: 'soul', hat: 'cap', hatColor: '#7c1f33', logo: 'disc', hatColor2: '#f7cf17', mouth: 'teeth', powder: 'nose', marks: ['blackeyeR'], bg: '#a583f0', pose: { yaw: -16, pitch: 0, roll: -8, zoom: 0 } }),
  preset('La Boss', { skin: '#a35d35', face: 'heart', hair: 'longWavy', hairColor: '#2b1d14', hairTips: '#a56f38', eyes: 'fox', eyeColor: '#8a5a26', lashes: 'doll', brows: 'arched', nose: 'thin', mouth: 'smirk', lipColor: '#c8102e', earring: 'bigHoop', makeup: '#5a2a22', glasses: 'none', bg: '#ffd4e2', bgStyle: 'halo', bg2: '#ff8fc0' }),
  preset('Miami', { skin: '#f1c09c', hair: 'highPony', hairColor: '#f2dda6', eyes: 'almond', eyeColor: '#4a88c7', lashes: 'long', glasses: 'heart', frameColor: '#ff2d8a', lensColor: '#ff5fa8', mouth: 'grin', smoke: 'none', earring: 'diamond', metal: '#d3d8df', brows: 'thin', nose: 'button', freckles: 'light', bgStyle: 'sunset' }),
]
