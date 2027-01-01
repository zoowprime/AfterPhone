import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Lock from '../common/Lock'
import Art from './Art'

/* =========================================
   CARTES DE L'ACCUEIL, façon menu de console
   - Le cadre blanc glisse jusqu'à la carte survolée (souris) ou choisie au clavier (flèches)
   - Le personnage de la carte choisie sort un peu du cadre
   - Une carte verrouillée tremble et dit pourquoi, au lieu de s'ouvrir (sans « onRefuse », c'est
     « onOpen » qui le dit : le téléphone et l'AfterPad, selon leur verrou)
   menus : les mêmes que la barre (Rail.jsx), avec en plus « note » et « onRefuse »
   start : menu d'où l'on revient (le cadre se pose dessus)
   ========================================= */

const RING_GAP = 6
const columnsFor = (count) => (count > 6 ? 4 : 3)
const hasMouse = () => window.matchMedia('(hover: hover)').matches

// Carte voisine : avant ou après, ou la plus proche sur la ligne du dessus ou du dessous
function neighbour(list, index, key) {
  if (key === 'ArrowLeft') return index - 1
  if (key === 'ArrowRight') return index + 1
  const middle = (card) => card.offsetLeft + card.offsetWidth / 2
  const here = list[index]
  const away = (card) => (card.offsetTop - here.offsetTop) * (key === 'ArrowUp' ? -1 : 1)
  const row = list.filter((card) => away(card) > 0)
  row.sort((a, b) => away(a) - away(b) || Math.abs(middle(a) - middle(here)) - Math.abs(middle(b) - middle(here)))
  return list.indexOf(row[0])
}

export default function MenuCards({ menus, start }) {
  const grid = useRef(null)
  const ring = useRef(null)
  const cards = () => [...grid.current.querySelectorAll('.pn-menu')]
  const [selected, setSelected] = useState(() => (hasMouse() ? Math.max(0, menus.findIndex((m) => m.id === start)) : -1))
  // Une carte a disparu (AfterPad perdu, grade retiré) : le cadre revient sur la dernière
  if (selected >= menus.length) setSelected(menus.length - 1)
  const columns = columnsFor(menus.length)
  const placed = useRef(false)

  const placeRing = (still) => {
    const frame = ring.current
    const card = cards()[selected]
    frame.classList.toggle('is-shown', Boolean(card))
    if (!card) return
    if (still) frame.style.transition = 'none'
    frame.style.width = `${card.offsetWidth + RING_GAP * 2}px`
    frame.style.height = `${card.offsetHeight + RING_GAP * 2}px`
    frame.style.transform = `translate(${card.offsetLeft - RING_GAP}px, ${card.offsetTop - RING_GAP}px)`
    if (!still) return
    void frame.offsetWidth // la place est prise sans glisser
    frame.style.transition = ''
  }
  useLayoutEffect(() => {
    placeRing(!placed.current)
    placed.current = selected >= 0
  }, [selected, menus.length])
  // Fenêtre redimensionnée : le cadre suit sa carte
  const replace = useRef(placeRing)
  useEffect(() => {
    replace.current = placeRing
  })
  useEffect(() => {
    const watch = new ResizeObserver(() => replace.current(true))
    watch.observe(grid.current)
    return () => watch.disconnect()
  }, [])

  // Flèches : on passe d'une carte à l'autre (Entrée ouvre, comme pour tout bouton)
  useEffect(() => {
    const onKey = (event) => {
      if (!event.key.startsWith('Arrow') || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
      const focus = document.activeElement
      if (focus && focus !== document.body && !grid.current.contains(focus)) return
      const list = cards()
      const next = selected < 0 ? 0 : neighbour(list, selected, event.key)
      event.preventDefault()
      if (!list[next]) return
      setSelected(next)
      list[next].focus({ preventScroll: true })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Le décor et le personnage suivent un peu la souris
  const follow = (event, index) => {
    if (event.pointerType !== 'mouse') return
    if (index !== selected) setSelected(index)
    const card = event.currentTarget
    const box = card.getBoundingClientRect()
    card.style.setProperty('--mx', ((event.clientX - box.left) / box.width - 0.5) * 2)
    card.style.setProperty('--my', ((event.clientY - box.top) / box.height - 0.5) * 2)
  }

  const open = (event, menu) => {
    if (!menu.locked) return menu.onOpen()
    event.currentTarget.animate?.([{ translate: '0' }, { translate: '-6px' }, { translate: '5px' }, { translate: '0' }], { duration: 280 })
    return (menu.onRefuse || menu.onOpen)()
  }

  return (
    <nav className={`pn-menus is-${menus.length}`} ref={grid} aria-label="Menus" style={{ '--cols': columns }}>
      <span className="pn-menus-ring" ref={ring} aria-hidden="true" />
      {menus.map((m, index) => (
        <button
          key={m.id}
          type="button"
          className={`pn-menu ${m.lockable ? 'is-lockable' : ''} ${m.locked ? 'is-locked' : ''} ${index === selected ? 'is-selected' : ''}`}
          style={{ '--i': index, '--tone': m.tone, '--vt': `pn-m-${m.id}`, ...m.frame }}
          disabled={m.busy}
          onPointerMove={(event) => follow(event, index)}
          onFocus={(event) => event.currentTarget.matches(':focus-visible') && setSelected(index)}
          onClick={(event) => open(event, m)}
        >
          <Art name={m.art} />
          <span className="pn-menu-shade" aria-hidden="true" />
          {m.lockable && <Lock closed={m.locked} className="pn-menu-lock" />}
          {m.badge && !m.locked && (
            <b className={`pn-menu-badge ${m.badge.tone || ''}`} title={m.badge.title}>
              {m.badge.count}
            </b>
          )}
          <span className="pn-menu-text">
            <strong>{m.label}</strong>
            <small key={m.note}>{m.note}</small>
          </span>
        </button>
      ))}
    </nav>
  )
}
