import { lazy, Suspense } from 'react'
import Artwork from './Artwork'

/* Page Lore du wiki. Contenu : dossier wiki/. */

// Les livres (textes, polices, images) ne se chargent qu'à l'ouverture de la page
const Library = lazy(() => import('./book/Book'))

export function Banner({ art, title, children }) {
  return (
    <header className="pn-hero is-short">
      <Artwork name={art} />
      <div className="pn-hero-text">
        <h1>{title}</h1>
        <p>{children}</p>
      </div>
    </header>
  )
}

export function Lore() {
  return (
    <>
      <Banner art="lore" title="Lore">
        L’histoire de Leonida, et celle de l’île de Belleshore.
      </Banner>
      <Suspense fallback={<p className="pn-loading">Chargement…</p>}>
        <Library />
      </Suspense>
    </>
  )
}
