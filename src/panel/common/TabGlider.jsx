import { useEffect, useLayoutEffect, useRef } from 'react'
import { EASE_OUT, reducedMotion } from './motion'
import './TabGlider.css'

/* =========================================
   SURLIGNAGE QUI GLISSE D'UN ONGLET À L'AUTRE
   À mettre en premier dans une barre d'onglets ; l'onglet ouvert porte « is-active ».
   - Le surlignage suit l'onglet ouvert, et la barre défile pour le garder visible
   - animateBelow : le contenu sous la barre arrive du côté de l'onglet choisi
   ========================================= */

function TabGlider({ animateBelow = false }) {
  const ref = useRef(null)
  const last = useRef(null) // onglet ouvert au dernier affichage

  const place = () => {
    const glider = ref.current
    const tab = glider.parentElement.querySelector(':scope > .is-active')
    glider.classList.toggle('is-hidden', !tab)
    if (tab) {
      glider.style.width = `${tab.offsetWidth}px`
      glider.style.height = `${tab.offsetHeight}px`
      glider.style.transform = `translate(${tab.offsetLeft}px, ${tab.offsetTop}px)`
    }
    return tab
  }

  useLayoutEffect(() => {
    const glider = ref.current
    const bar = glider.parentElement
    const previous = last.current
    const tab = place()
    last.current = tab
    if (!tab || !previous || tab === previous) return
    const still = reducedMotion()
    if (bar.scrollWidth > bar.clientWidth) {
      bar.scrollTo({ left: tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' })
    }
    if (!animateBelow || still) return
    const from = previous.compareDocumentPosition(tab) & Node.DOCUMENT_POSITION_PRECEDING ? -22 : 22
    for (let node = bar.nextElementSibling; node; node = node.nextElementSibling) {
      if (node.classList.contains('pn-toast')) continue
      node.animate([{ opacity: 0, transform: `translateX(${from}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE_OUT })
    }
  })

  // Fenêtre redimensionnée ou texte d'un onglet qui change : on se recale sans glisser
  useEffect(() => {
    const glider = ref.current
    const observer = new ResizeObserver(() => {
      if (!ref.current) return // la barre vient de disparaître (déconnexion)
      glider.classList.add('is-still')
      place()
      requestAnimationFrame(() => glider.classList.remove('is-still'))
    })
    observer.observe(glider.parentElement)
    return () => observer.disconnect()
  }, [])

  return <span ref={ref} className="pn-glider" aria-hidden="true" />
}

export default TabGlider
