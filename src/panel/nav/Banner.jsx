import { PAGES } from '../panelPages'
import Art from './Art'

/* Bandeau en haut d'un menu : la carte de l'accueil, dépliée.
   children : bouton ou pastille à droite du titre */
export default function Banner({ id, children }) {
  const menu = PAGES.find((p) => p.id === id)
  return (
    <header className="pn-banner" style={{ '--tone': menu.tone, '--vt': `pn-m-${id}` }}>
      <Art name={menu.art} />
      <div className="pn-banner-text">
        <div>
          <h1>{menu.label}</h1>
          {children}
        </div>
        <p>{menu.text}</p>
      </div>
    </header>
  )
}
