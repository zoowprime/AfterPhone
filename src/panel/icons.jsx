import { useId } from 'react'
import { CONTROL_TONES, shapeOf } from './iconShapes'
import './icons.css'

/* =========================================
   ICÔNES DU PANEL
   - Sujets (maison, sac, voiture…) : en couleur, dessinés dans iconShapes.jsx.
     Dès 18 px, ils s'affichent en pastille : la forme d'une app iOS, les couleurs des
     menus de GTA 6 (néon à plat, dessin sombre) ; plus petits, ou dans un
     bouton, l'icône seule. Les endroits « sans pastille » sont listés dans icons.css.
   - Repères (fermer, flèche, plus…) : un trait simple, de la couleur du texte.
   Usage : <Icon name="home" size={22} />
   app : pastille obligatoire, aussi pour un repère (historique du staff…)
   ========================================= */

const APP_FROM = 18

const CONTROLS = {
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
  // Récupérer : flèche retour
  undo: (
    <>
      <path d="M8.5 5.5 4.5 9.5l4 4" />
      <path d="M4.8 9.5h9.4a5.3 5.3 0 0 1 0 10.6H9.5" />
    </>
  ),
  // Ajouter / retirer
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
}

export function Icon({ name, size = 20, className = '', title, app = false }) {
  // Identifiant unique, sans caractère spécial (utilisé dans url(#…))
  const id = `pn-ic-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const subject = shapeOf(name)
  const control = CONTROLS[name]
  if (!subject && !control) return null
  const label = { role: title ? 'img' : undefined, 'aria-hidden': title ? undefined : true, 'aria-label': title }

  if (control && !app) {
    return (
      <svg
        className={`pn-icon is-control ${className}`}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        {...label}
      >
        {control}
      </svg>
    )
  }

  const [light, dark] = subject?.tone || CONTROL_TONES[name] || CONTROL_TONES.logout
  return (
    <svg
      className={`pn-icon is-subject ${app || size >= APP_FROM ? 'is-app' : ''} ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ '--ic-size': `${size}px`, '--ic-paint': `url(#${id})`, '--ic-light': light, '--ic-dark': dark }}
      {...label}
    >
      <defs>
        <linearGradient id={id} x1="5" y1="1" x2="19" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.12" />
        </linearGradient>
      </defs>
      <g className="pn-ic-tile">
        <rect width="24" height="24" rx="6.4" fill={`url(#${id})`} />
        <rect x="0.4" y="0.4" width="23.2" height="23.2" rx="6" fill={`url(#${id}s)`} stroke="#fff" strokeOpacity="0.55" strokeWidth="0.7" />
      </g>
      <g className="pn-ic-glyph">{subject ? subject.shape : <g className="fs" strokeWidth="3">{control}</g>}</g>
    </svg>
  )
}

export default Icon
