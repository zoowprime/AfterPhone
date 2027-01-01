import { flushSync } from 'react-dom'
import { reducedMotion } from '../common/motion'

/* =========================================
   PASSAGE D'UNE PAGE À L'AUTRE
   La carte choisie devient le bandeau de la page, et les autres se rangent dans la barre de
   vignettes (View Transitions du navigateur : le même nom avant et après = un seul objet qui bouge).
   Les noms ne sont posés que pendant le passage (classe « pn-vt » sur <html>, voir Nav.css) :
   laissés en place, ils enfermeraient les fenêtres et les mini-jeux plein écran.
   ========================================= */

let running = null

// update : change la page ; main : le menu qui s'ouvre ou se referme (il passe devant les autres)
export function movePage(update, { main, from }) {
  if (!document.startViewTransition || reducedMotion() || document.visibilityState !== 'visible') return update()
  const root = document.documentElement
  root.classList.add('pn-vt', 'pn-moves')
  root.style.setProperty('--pn-vt-from', `${from}px`)
  root.dataset.pnMain = main
  const move = document.startViewTransition(() => flushSync(update))
  running = move
  const done = () => {
    if (running !== move) return // un autre passage a pris la suite
    running = null
    root.classList.remove('pn-vt')
    delete root.dataset.pnMain
  }
  move.updateCallbackDone.catch((error) => window.reportError(error)) // une vraie erreur reste visible
  move.ready.catch(() => {}) // passage annulé (fenêtre redimensionnée…) : la page change quand même
  move.finished.then(done, done)
  return undefined
}
