/* =========================================
   AFTER STORE — CATALOGUE DES APPS
   -----------------------------------------
   Pour ajouter une app au Store : ajoute une ligne ici.
   - id          : identifiant unique (sert aussi à l'enregistrement)
   - preinstalled: true = déjà sur l'écran d'accueil, non supprimable
   - needsCode   : true = l'app demande un code d'accès à l'ouverture
                   (plus tard généré par une commande AfterBot)
   ========================================= */

import vitrineIcon from '../vitrine.png'
import rydemeIcon from '../rydeme.png'
import buckmeProIcon from '../buckmepro.png'
import buckmeImperialIcon from '../buckmeimperial.png'
import darkChatIcon from '../darkchat.png'
import trickyTowerIcon from '../trickytower.png'
import flappyBirdIcon from '../flappybird.png'
import coursMadoIcon from '../coursmado.png'
import chaudDevantIcon from '../chauddevant.png'
import santeIcon from '../santé.png'

export const CATALOG = [
  {
    id: 'vitrine',
    name: 'Vitrine',
    icon: vitrineIcon,
    category: 'apps',
    genre: 'Shopping',
    subtitle: 'Les catalogues de toute la ville',
    description:
      'Concessionnaire, armurerie, métallurgie, ferme, fast-food… Parcours le catalogue des entreprises de Vice City, commande depuis ton téléphone et règle quand c’est prêt. Tu travailles ? Retrouve aussi les fournisseurs de ton entreprise.',
    accent: '#d8412f',
  },
  {
    id: 'rydeme',
    name: 'Rydeme',
    icon: rydemeIcon,
    category: 'apps',
    genre: 'Transport',
    subtitle: 'Un chauffeur, où que tu sois',
    description:
      'Place ton départ et ta destination sur la carte de Leonida : Rydeme calcule les kilomètres par la route et t’annonce le prix avant de commander. Suis ta course étape par étape, paie avec Buckme et note ton chauffeur.',
    accent: '#e3185f',
  },
  {
    id: 'buckmepro',
    name: 'Buckme Pro',
    icon: buckmeProIcon,
    category: 'apps',
    genre: 'Finance',
    subtitle: 'Le compte des entreprises',
    description:
      'Le compte de votre entreprise, jusqu’à 1 500 000 $ : recevez les virements de vos clients, payez vos fournisseurs et ajoutez votre équipe depuis vos contacts. Accès réservé : un code d’accès est donné par votre banquier.',
    needsCode: true,
    accent: '#e0142d',
  },
  {
    id: 'buckmeimperial',
    name: 'Buck Me Imperial',
    shortName: 'Imperial', // nom sous l'icône (le nom complet ne tient pas)
    icon: buckmeImperialIcon,
    category: 'apps',
    genre: 'Finance',
    subtitle: 'Banque privée Winchester',
    description:
      'La banque privée de la Banque Winchester : votre patrimoine, vos cartes IMPERIAL NOIR et votre conseiller dans une seule app. Accès réservé aux clients : votre banquier Winchester active votre accès et vous transmet votre code.',
    needsCode: true,
    accent: '#c9a45c',
  },
  {
    id: 'darkchat',
    name: 'Dark Chat',
    icon: darkChatIcon,
    category: 'apps',
    genre: 'Réseaux sociaux',
    subtitle: 'Discutez sans laisser de traces',
    description:
      'Une messagerie discrète pour ceux qui préfèrent rester dans l’ombre. Accès sur invitation uniquement : un code est nécessaire.',
    needsCode: true,
    accent: '#1c1c1e',
  },
  {
    id: 'chauddevant',
    name: 'Chaud devant !',
    icon: chaudDevantIcon,
    category: 'games',
    genre: 'Course',
    subtitle: 'Livrez en scooter dans les bouchons',
    description:
      'Tino a trois pizzas à livrer et tout le front de mer à traverser. Zigzaguez entre les voitures, prenez les tremplins et livrez avant que ça refroidisse : plus c’est chaud, plus le pourboire est gros.',
    accent: '#ffd23f',
  },
  {
    id: 'coursmado',
    name: 'Cours, Mado !',
    icon: coursMadoIcon,
    category: 'games',
    genre: 'Course',
    subtitle: 'Fuyez l’ouragan sur les pontons',
    description:
      'Mado, pêcheuse à la retraite, a un ouragan aux trousses. Courez sur les pontons de la mangrove, prenez les virages à temps, évitez la foudre et remplissez la lanterne d’éclairs en bocal pour encaisser un choc.',
    accent: '#ff8a3c',
  },
  {
    id: 'trickytower',
    name: 'Tour Bancale',
    icon: trickyTowerIcon,
    category: 'games',
    genre: 'Réflexion',
    subtitle: 'Empilez les blocs sans tout faire tomber',
    description:
      'Les blocs tombent du ciel : tournez-les, placez-les et construisez la tour la plus haute possible sans qu’elle s’écroule.',
    accent: '#ff9f0a',
  },
  {
    id: 'flappybird',
    name: 'Piou Piou',
    icon: flappyBirdIcon,
    category: 'games',
    genre: 'Arcade',
    subtitle: 'Un doigt, des tuyaux, aucun répit',
    description:
      'Touchez l’écran pour garder votre oiseau en l’air et passez entre les obstacles. Simple à comprendre, difficile à lâcher.',
    accent: '#30b0c7',
  },
  {
    id: 'sante',
    name: 'Santé',
    icon: santeIcon,
    category: 'apps',
    genre: 'Santé et forme',
    subtitle: 'Votre santé, au même endroit',
    description: 'Suivez votre état de santé. Application intégrée à After Phone.',
    preinstalled: true,
    accent: '#ff375f',
  },
]

export const appById = (id) => CATALOG.find((app) => app.id === id)
