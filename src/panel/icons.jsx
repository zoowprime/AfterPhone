import { useId } from 'react'

/* =========================================
   ICÔNES DU PANEL (dessinées pour After Story)
   Traits arrondis avec un dégradé néon violet → cyan.
   La lueur vient du CSS (.pn-icon dans Panel.css).
   Usage : <Icon name="home" size={22} />
   ========================================= */

const PATHS = {
  // Accueil : maison aux lignes de néon, porte en arc
  home: (
    <>
      <path d="M3.5 11.2 12 4l8.5 7.2" />
      <path d="M5.8 9.4V19a1 1 0 0 0 1 1h10.4a1 1 0 0 0 1-1V9.4" />
      <path d="M10 20v-4.2a2 2 0 0 1 4 0V20" />
      <path d="M16.8 4.6v2.6" />
    </>
  ),
  // Inventaire : sac à dos avec poche et sangle
  bag: (
    <>
      <path d="M9 6.2V5a3 3 0 0 1 6 0v1.2" />
      <path d="M5.5 10.5a4.3 4.3 0 0 1 4.3-4.3h4.4a4.3 4.3 0 0 1 4.3 4.3V19a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5.5 19z" />
      <path d="M8.6 20.5v-4.3a1.2 1.2 0 0 1 1.2-1.2h4.4a1.2 1.2 0 0 1 1.2 1.2v4.3" />
      <path d="M9.2 11.2h5.6" />
    </>
  ),
  // Métier : mallette avec fermoir
  briefcase: (
    <>
      <rect x="3.5" y="7.5" width="17" height="12" rx="2.2" />
      <path d="M9 7.5V6a1.8 1.8 0 0 1 1.8-1.8h2.4A1.8 1.8 0 0 1 15 6v1.5" />
      <path d="M3.5 12.6c5.4 2.2 11.6 2.2 17 0" />
      <path d="M11 13.6h2v1.8h-2z" />
    </>
  ),
  // Actions : éclair dans un cercle d'énergie
  bolt: (
    <>
      <path d="M13.2 3.5 6.8 13h4.6l-.8 7.5 6.6-9.6h-4.7z" />
      <path d="M4.2 7.4a9 9 0 0 0-.6 3.2" />
      <path d="M19.8 16.6a9 9 0 0 0 .6-3.2" />
    </>
  ),
  // Staff : bouclier avec étoile
  shield: (
    <>
      <path d="M12 3.3 19 6v5.6c0 4.3-2.9 7.6-7 9.1-4.1-1.5-7-4.8-7-9.1V6z" />
      <path d="m12 8.4 1.15 2.35 2.6.38-1.88 1.83.44 2.58L12 14.32l-2.31 1.22.44-2.58-1.88-1.83 2.6-.38z" />
    </>
  ),
  // Téléphone : smartphone avec île et ondes
  phone: (
    <>
      <rect x="6.5" y="2.8" width="11" height="18.4" rx="2.6" />
      <path d="M10.4 5.4h3.2" />
      <path d="M11 18.2h2" />
      <path d="M20.4 8.2a5 5 0 0 1 0 5.6" />
    </>
  ),
  // Personnage : silhouette
  user: (
    <>
      <circle cx="12" cy="8.4" r="3.8" />
      <path d="M4.8 20.2a7.2 7.2 0 0 1 14.4 0" />
    </>
  ),
  // Numéro : combiné
  call: (
    <path d="M7.4 3.6 9.6 3a1.2 1.2 0 0 1 1.4.7l1 2.6a1.2 1.2 0 0 1-.3 1.3L10.3 9a10.4 10.4 0 0 0 4.7 4.7l1.4-1.4a1.2 1.2 0 0 1 1.3-.3l2.6 1a1.2 1.2 0 0 1 .7 1.4l-.6 2.2a2 2 0 0 1-2 1.5A15.6 15.6 0 0 1 5.9 5.6a2 2 0 0 1 1.5-2z" />
  ),
  // Compte : carte bancaire
  card: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2.4" />
      <path d="M3 9.6h18" />
      <path d="M6.6 14.6h3.6" />
    </>
  ),
  // Liquide : billet
  cash: (
    <>
      <rect x="2.8" y="6.5" width="18.4" height="11" rx="2" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M6 9.6v4.8M18 9.6v4.8" />
    </>
  ),
  // Poids : kettlebell
  weight: (
    <>
      <path d="M9 8.2a3 3 0 1 1 6 0" />
      <path d="M7.4 8.2h9.2l2 10.8a1.3 1.3 0 0 1-1.3 1.5H6.7A1.3 1.3 0 0 1 5.4 19z" />
      <path d="M10 14.4h4" />
    </>
  ),
  // Cases : grille
  grid: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.4" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.4" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.4" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.4" />
    </>
  ),
  // Bientôt : sablier
  hourglass: (
    <>
      <path d="M6.5 3.5h11M6.5 20.5h11" />
      <path d="M7.8 3.5c0 4.4 4.2 5.4 4.2 8.5s-4.2 4.1-4.2 8.5" />
      <path d="M16.2 3.5c0 4.4-4.2 5.4-4.2 8.5s4.2 4.1 4.2 8.5" />
      <path d="M10 18h4" />
    </>
  ),
  // Actualiser
  refresh: (
    <>
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
      <path d="M19.6 4.4v4.2h-4.2" />
    </>
  ),
  // Déconnexion
  logout: (
    <>
      <path d="M10 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H10" />
      <path d="M14 8l4 4-4 4M18 12H9" />
    </>
  ),
  // Fermer
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  // Flèche
  chevron: <path d="m9.5 6 6 6-6 6" />,
  // Étincelle (décor des titres)
  spark: (
    <>
      <path d="M12 3.5c.6 4.2 2.3 5.9 6.5 6.5-4.2.6-5.9 2.3-6.5 6.5-.6-4.2-2.3-5.9-6.5-6.5 4.2-.6 5.9-2.3 6.5-6.5z" />
      <path d="M18.5 16.5v4M16.5 18.5h4" />
    </>
  ),
  // Cadenas (téléphone verrouillé)
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.4" />
      <path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" />
      <path d="M12 14.4v2.4" />
    </>
  ),
  // Carte d'identité
  idcard: (
    <>
      <rect x="2.8" y="5" width="18.4" height="14" rx="2.4" />
      <circle cx="8.4" cy="11" r="2.1" />
      <path d="M5.4 16.2a3.2 3.2 0 0 1 6 0" />
      <path d="M14 10h4.4M14 13.4h3" />
    </>
  ),
  // Appareil photo
  camera: (
    <>
      <path d="M4 8.6a1.8 1.8 0 0 1 1.8-1.8h1.9l1.4-2h5.8l1.4 2h1.9A1.8 1.8 0 0 1 20 8.6v9a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 17.6z" />
      <circle cx="12" cy="12.8" r="3.4" />
    </>
  ),
  // Globe (nationalité)
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17" />
      <path d="M12 3.5c2.4 2.4 3.6 5.2 3.6 8.5s-1.2 6.1-3.6 8.5c-2.4-2.4-3.6-5.2-3.6-8.5S9.6 5.9 12 3.5z" />
    </>
  ),
  // Repère (lieu de naissance)
  pin: (
    <>
      <path d="M12 20.8s-6.4-5.6-6.4-10.6a6.4 6.4 0 0 1 12.8 0c0 5-6.4 10.6-6.4 10.6z" />
      <circle cx="12" cy="10.2" r="2.3" />
    </>
  ),
  // Gâteau (âge)
  cake: (
    <>
      <path d="M4.5 20.5h15" />
      <path d="M5.5 20.5v-6.8a1.7 1.7 0 0 1 1.7-1.7h9.6a1.7 1.7 0 0 1 1.7 1.7v6.8" />
      <path d="M5.5 15.6c1.6 1.2 3 1.2 4.4 0 1.4 1.2 2.8 1.2 4.2 0 1.4 1.2 2.8 1.2 4.4 0" />
      <path d="M12 12V8.8" />
      <path d="M12 4.2c.9.9 1.2 1.7.6 2.6-.3.4-.9.4-1.2 0-.6-.9-.3-1.7.6-2.6z" />
    </>
  ),
  // Validé
  check: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.2 12.3 2.5 2.5 5.1-5.3" />
    </>
  ),
  // Actions RP : bulle de chat
  chat: (
    <>
      <path d="M5.5 4.5h13a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2H11l-4.5 4v-4h-1a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z" />
      <path d="M8 8.8h8M8 12h5" />
    </>
  ),
  // Aperçu (œil)
  eye: (
    <>
      <path d="M2.8 12s3.4-6.2 9.2-6.2 9.2 6.2 9.2 6.2-3.4 6.2-9.2 6.2S2.8 12 2.8 12z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  // Accès refusé
  ban: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m6 6 12 12" />
    </>
  ),
  // Donner : main ouverte qui tend un petit paquet
  give: (
    <>
      <path d="M3 15.5h3.2l3.6 1.4c.8.3 1.7.3 2.5 0l4.6-1.9c.9-.4 1.2-1.5.5-2.2-.5-.5-1.2-.6-1.8-.3l-3 1.3" />
      <path d="M6.2 15.5V20H3" />
      <path d="M9.6 13.4h3.2c.7 0 1.2-.5 1.2-1.2s-.5-1.2-1.2-1.2h-2.6l-1.6-.6c-1-.4-2.1-.3-3 .3L3 12.4" />
      <rect x="11" y="3.5" width="6.5" height="5.5" rx="1.2" />
      <path d="M14.25 3.5V9M11 6.2h6.5" />
    </>
  ),
  // Jeter : corbeille
  trash: (
    <>
      <path d="M4.5 6.8h15" />
      <path d="M9.3 6.8V5c0-.8.6-1.4 1.4-1.4h2.6c.8 0 1.4.6 1.4 1.4v1.8" />
      <path d="M6.3 6.8 7.2 19c.1.8.7 1.4 1.5 1.4h6.6c.8 0 1.4-.6 1.5-1.4l.9-12.2" />
      <path d="M10.2 10.5v6M13.8 10.5v6" />
    </>
  ),
  // Utiliser : main qui saisit (étincelle)
  use: (
    <>
      <path d="M8.5 12.5V6.8a1.4 1.4 0 0 1 2.8 0V11" />
      <path d="M11.3 10.4V5.6a1.4 1.4 0 0 1 2.8 0v4.8" />
      <path d="M14.1 10.4V7.2a1.4 1.4 0 0 1 2.8 0v6.3c0 3.7-2.4 6.6-5.9 6.6-2.4 0-3.9-1.1-5-3.1l-1.6-3c-.4-.7-.1-1.5.6-1.8.6-.3 1.2-.1 1.6.4l1.9 2.1" />
    </>
  ),
  // Récupérer : flèche retour
  undo: (
    <>
      <path d="M8.5 5.5 4.5 9.5l4 4" />
      <path d="M4.8 9.5h9.4a5.3 5.3 0 0 1 0 10.6H9.5" />
    </>
  ),
  // Recherche
  search: (
    <>
      <circle cx="10.6" cy="10.6" r="6.3" />
      <path d="m15.4 15.4 4.6 4.6" />
    </>
  ),
  // Ajouter / retirer
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  // Historique : horloge avec flèche
  history: (
    <>
      <path d="M4.2 12a7.8 7.8 0 1 0 2.3-5.5" />
      <path d="M4 4.5v3.8h3.8" />
      <path d="M12 8v4.3l2.8 1.8" />
    </>
  ),
  // Ban Discord : marteau
  gavel: (
    <>
      <path d="m13.6 4.2 6.2 6.2" />
      <path d="m11.4 6.4 6.2 6.2" />
      <path d="m12.5 5.3-3.6 3.6 6.2 6.2 3.6-3.6" />
      <path d="M11.9 12 4.3 19.6" />
      <path d="M3.5 21h8" />
    </>
  ),
  // Banque : colonnes
  bank: (
    <>
      <path d="M3.5 9 12 4l8.5 5" />
      <path d="M5 9.5h14" />
      <path d="M6.5 10v7M10 10v7M14 10v7M17.5 10v7" />
      <path d="M4 19.5h16" />
    </>
  ),
  // Musique (son / son coupé)
  sound: (
    <>
      <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" />
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
    </>
  ),
  soundLow: (
    <>
      <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" />
      <path d="M15.5 9a4 4 0 0 1 0 6" />
    </>
  ),
  mute: (
    <>
      <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" />
      <path d="m15.5 9.5 5 5M20.5 9.5l-5 5" />
    </>
  ),
  // Santé : croix médicale arrondie avec battement de cœur
  medical: (
    <>
      <path d="M9.4 3.5h5.2v5.9h5.9v5.2h-5.9v5.9H9.4v-5.9H3.5V9.4h5.9z" />
      <path d="M6.5 12h2.3l1.4-2.2 2.2 4.4 1.4-2.2h3.7" />
    </>
  ),
  // Ferme : pousse avec deux feuilles
  leaf: (
    <>
      <path d="M12 20.5v-8.5" />
      <path d="M12 12c0-4.2 3-7 7.5-7 0 4.4-3 7-7.5 7z" />
      <path d="M12 14.5c0-3.4-2.4-5.6-6.5-5.6 0 3.5 2.4 5.6 6.5 5.6z" />
      <path d="M8 20.5h8" />
    </>
  ),
  // Attention
  warning: (
    <>
      <path d="M12 4 2.8 19.5h18.4z" />
      <path d="M12 10v4.4M12 17.2v.1" />
    </>
  ),
  // Faim : fourchette et couteau
  food: (
    <>
      <path d="M7 3.5v5.2a2 2 0 0 0 4 0V3.5" />
      <path d="M9 3.5v17" />
      <path d="M16.5 20.5V3.6c-2.2.9-3.3 3.2-3.3 6.4v3.2h3.3" />
    </>
  ),
  // Soif : goutte d'eau
  drop: (
    <>
      <path d="M12 3.5c3.4 4.3 6 7.6 6 10.9a6 6 0 0 1-12 0c0-3.3 2.6-6.6 6-10.9z" />
      <path d="M9.2 14.6a2.9 2.9 0 0 0 2.6 2.7" />
    </>
  ),
  // En session : manette de jeu
  gamepad: (
    <>
      <path d="M7.5 7.5h9a4.5 4.5 0 0 1 4.4 5.5l-.9 4a2.4 2.4 0 0 1-4.1 1.1L14 16h-4l-1.9 2.1A2.4 2.4 0 0 1 4 17l-.9-4a4.5 4.5 0 0 1 4.4-5.5z" />
      <path d="M8 10.6v3M6.5 12.1h3" />
      <path d="M15.6 11h.1M17.2 13h.1" />
    </>
  ),
  // Secteur Liquor : bouteille et étiquette
  bottle: (
    <>
      <path d="M10 3.5h4v3.6l1.6 2.6a3 3 0 0 1 .4 1.5v8.3a1.5 1.5 0 0 1-1.5 1.5h-5a1.5 1.5 0 0 1-1.5-1.5v-8.3a3 3 0 0 1 .4-1.5L10 7.1z" />
      <path d="M8 13h8v4.2H8z" />
    </>
  ),
  // Secteur Armurerie : viseur
  target: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" />
    </>
  ),
  // Secteur Métallurgie : enclume
  anvil: (
    <>
      <path d="M8 6h12.5v2.6c-3.4.2-5.4 1.5-5.9 3.9h-4C10 9.9 7 9 3 8.2V6z" />
      <path d="M10.6 12.5 9.3 15.5h6.9l-1.300-3M7 18.5a3 3 0 0 1 3-3h5.5a3 3 0 0 1 3 3z" />
    </>
  ),
  // Secteur Garage : clé plate
  wrench: (
    <>
      <path d="M14.6 3.9a4.6 4.6 0 0 0 5.5 5.5l-2.3 2.3a4.6 4.6 0 0 1-5.4.9L6 19a1.9 1.9 0 0 1-2.7-2.7l6.4-6.4a4.6 4.6 0 0 1 .9-5.4z" />
    </>
  ),
  // Secteur Concessionnaire : voiture de face
  car: (
    <>
      <path d="M5 11.5 6.8 6.6a1.8 1.8 0 0 1 1.7-1.1h7a1.8 1.8 0 0 1 1.7 1.1l1.8 4.9" />
      <path d="M3.5 13.2a1.7 1.7 0 0 1 1.7-1.7h13.6a1.7 1.7 0 0 1 1.7 1.7v3.8H3.5z" />
      <path d="M5.5 17v2M18.5 17v2" />
      <path d="M7 14.3h1.4M15.6 14.3H17" />
    </>
  ),
  // Secteur Agence Immobilière : clé de maison
  key: (
    <>
      <circle cx="8" cy="12" r="4" />
      <path d="M12 12h8.5M17.5 12v3M20.5 12v2.2" />
      <path d="M6.8 12h.1" />
    </>
  ),
}

export function Icon({ name, size = 20, className = '', title }) {
  // Identifiant unique, sans caractère spécial (utilisé dans url(#…))
  const gradientId = `pn-grad-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const shape = PATHS[name]
  if (!shape) return null
  return (
    <svg
      className={`pn-icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={`url(#${gradientId})`}
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        <linearGradient id={gradientId} x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0" style={{ stopColor: 'var(--pn-icon-a, #D65CFF)' }} />
          <stop offset="1" style={{ stopColor: 'var(--pn-icon-b, #02DBE7)' }} />
        </linearGradient>
      </defs>
      {shape}
    </svg>
  )
}

export default Icon
