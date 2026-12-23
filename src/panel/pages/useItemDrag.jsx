import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { EASE_OUT, EASE_SPRING, reducedMotion } from '../common/motion'
import { formatCount, itemIconUrl } from '../panelApi'
import './ItemDrag.css'

/* =========================================
   GLISSER-DÉPOSER DE L'INVENTAIRE (souris et doigt)
   - Souris : on attrape un objet et on le lâche sur une case
   - Téléphone : appui court (0,2 s) puis on glisse (sinon la page défile normalement)
   - L'objet suit le pointeur avec un peu d'inertie, se pose dans la case,
     ou revient à sa place si on le lâche ailleurs (ou avec Échap)
   - Près du haut ou du bas de l'écran, la page défile toute seule
   - Zones : data-drop="inv:3" (case), "bag:2" (case du sac), "bag" (sac fermé),
     "body:gilet" (emplacement porté), "act:drop" (barre du bas).
     data-drop-area="…" : entre deux cases, la plus proche est choisie.
   - Un simple clic (sans glisser) ouvre toujours l'objet en grand
   ========================================= */

const MOVE_PX = 6 // la souris doit bouger un peu pour que ce soit un glisser
const HOLD_MS = 200 // appui au doigt avant de glisser
const HOLD_SLOP = 10 // au-delà, le doigt fait défiler la page
const TOUCH_LIFT = 34 // au doigt, l'objet flotte au-dessus pour rester visible
const NEAR_PX = 48 // distance maximale pour viser une case sans être dessus
const FOLLOW_MS = 32 // inertie de l'objet derrière le pointeur
const EDGE_PX = 80 // bande en haut et en bas où la page défile
const EDGE_SPEED = 0.9 // px par milliseconde, tout au bord

const ICONS = '.pn-item-icon, .pn-bag-cell-icon, .pn-body-slot-box'

const centerOf = (node) => {
  const box = (node.querySelector(ICONS) || node).getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2, width: box.width }
}

const ghostTransform = ({ x, y, tilt = 0, scale = 1 }) =>
  `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${tilt}deg) scale(${scale})`

function nearestZone(area, x, y) {
  let best = null
  let bestDistance = NEAR_PX
  for (const node of area.querySelectorAll('[data-drop]')) {
    const box = node.getBoundingClientRect()
    const distance = Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom))
    if (distance < bestDistance) {
      best = node
      bestDistance = distance
    }
  }
  return best?.dataset.drop || null
}

// Fait défiler la page quand on tient l'objet près d'un bord
function scrollNearEdges(y, dt) {
  const dock = document.querySelector('.pn-drag-dock')?.getBoundingClientRect()
  const top = document.querySelector('.pn-topbar')?.getBoundingClientRect().bottom || 0
  const bottom = dock ? dock.top : window.innerHeight
  if (dock && y >= dock.top) return
  const up = (top + EDGE_PX - y) / EDGE_PX
  const down = (y - (bottom - EDGE_PX)) / EDGE_PX
  const force = up > 0 ? -Math.min(1, up) : Math.min(1, Math.max(0, down))
  if (force) window.scrollBy(0, force * EDGE_SPEED * dt)
}

/* accepts(payload, zone) : l'objet peut-il se poser là ?
   zoneOfArea(payload, area) : zone d'une surface sans cases (le personnage), ou null
   onDrop(payload, zone) : null = l'objet revient à sa place, sinon
     { land, vanish, done } : zone où il se pose, s'il s'y efface, et la réponse
     du serveur (promesse de true / false) pendant laquelle il attend sur place
   disabled : une action est en cours, on n'attrape rien */
export function useItemDrag({ accepts, zoneOfArea, onDrop, disabled }) {
  const [drag, setDrag] = useState(null) // { payload, over, phase: 'drag' | 'land' | 'back' }
  const press = useRef(null) // doigt ou bouton appuyé : { payload, node, pointerId, touch, x, y, timer, active }
  const ghostRef = useRef(null)
  const motion = useRef(null) // { x, y, tilt, over, frame, time }
  const flight = useRef(0) // numéro du dernier vol : un vol dépassé ne touche plus à rien
  const waiting = useRef(false) // l'objet posé attend la réponse du serveur
  const skipClick = useRef(false)
  const props = useRef(null)
  useEffect(() => {
    props.current = { accepts, zoneOfArea, onDrop, disabled }
  })

  const zoneAt = useCallback((payload, x, y) => {
    const node = document.elementFromPoint(x, y)
    const zone = node?.closest('[data-drop]')
    if (zone) return zone.dataset.drop
    const area = node?.closest('[data-drop-area]')
    if (!area) return null
    return props.current.zoneOfArea(payload, area.dataset.dropArea) || nearestZone(area, x, y)
  }, [])

  const paint = () => {
    if (ghostRef.current && motion.current) ghostRef.current.style.transform = ghostTransform(motion.current)
  }

  // Une image de l'animation : l'objet rattrape le pointeur et s'incline avec la vitesse
  const follow = useCallback(
    (time) => {
      const p = press.current
      const m = motion.current
      if (!p?.active || !m) return
      const dt = Math.min(48, time - m.time)
      m.time = time
      const goalY = p.y - (p.touch ? TOUCH_LIFT : 0)
      const pull = reducedMotion() ? 1 : 1 - Math.exp(-dt / FOLLOW_MS)
      const stepX = (p.x - m.x) * pull
      m.x += stepX
      m.y += (goalY - m.y) * pull
      const lean = reducedMotion() || !dt ? 0 : Math.max(-14, Math.min(14, (stepX / dt) * 9))
      m.tilt += (lean - m.tilt) * Math.min(1, dt / 90)
      paint()
      if (p.travelled) scrollNearEdges(p.y, dt)
      const over = zoneAt(p.payload, p.x, goalY)
      if (over !== m.over) {
        m.over = over
        setDrag((d) => (d?.phase === 'drag' ? { ...d, over } : d))
      }
      m.frame = requestAnimationFrame(follow)
    },
    [zoneAt],
  )

  const begin = useCallback(() => {
    const p = press.current
    if (!p || waiting.current || props.current.disabled) return
    p.active = true
    flight.current += 1
    if (p.touch) navigator.vibrate?.(12)
    const start = centerOf(p.node)
    motion.current = { x: start.x, y: start.y, tilt: 0, over: null, time: performance.now() }
    setDrag({ payload: p.payload, over: null, phase: 'drag' })
    document.body.classList.add('pn-dragging')
    motion.current.frame = requestAnimationFrame(follow)
  }, [follow])

  // Lâche tout sans animation (page quittée)
  const release = useCallback(() => {
    clearTimeout(press.current?.timer)
    if (motion.current) cancelAnimationFrame(motion.current.frame)
    press.current = null
    document.body.classList.remove('pn-dragging')
  }, [])

  // Vol de l'objet vers un élément (case, bouton de la barre, ou sa case d'origine)
  const flyTo = useCallback(async (node, { vanish = false, easing = EASE_OUT } = {}) => {
    const ghost = ghostRef.current
    const from = motion.current
    if (!ghost || !from || !node || reducedMotion()) return
    const goal = centerOf(node)
    const icon = ghost.offsetWidth
    const to = { x: goal.x, y: goal.y, scale: vanish ? 0.35 : Math.min(1, (goal.width * 0.88) / icon) }
    const duration = Math.min(300, 150 + Math.hypot(goal.x - from.x, goal.y - from.y) * 0.3)
    const animation = ghost.animate(
      [
        { transform: ghostTransform(from), opacity: 1 },
        { transform: ghostTransform(to), opacity: vanish ? 0 : 1 },
      ],
      { duration, easing, fill: 'forwards' },
    )
    motion.current = { ...from, ...to, tilt: 0 }
    await animation.finished.catch(() => {})
  }, [])

  const finish = useCallback(
    async (zone) => {
      const p = press.current
      const active = p?.active
      release()
      if (!active) return
      const { payload } = p
      const id = ++flight.current
      const current = () => flight.current === id
      const home = () => document.querySelector(`[data-drag-id="${dragId(payload)}"]`)

      const result = zone ? props.current.onDrop(payload, zone) : null
      setDrag({ payload, over: null, phase: result ? 'land' : 'back' })
      let landed = Boolean(result)
      if (result) {
        if (p.touch) navigator.vibrate?.(8)
        waiting.current = Boolean(result.done)
        await flyTo(document.querySelector(`[data-drop="${result.land}"]`), { vanish: result.vanish })
        if (result.done) {
          landed = await result.done
          waiting.current = false
        }
      }
      if (!current()) return
      if (!landed) {
        setDrag({ payload, over: null, phase: 'back' })
        await flyTo(home(), { easing: EASE_SPRING })
      }
      if (current()) setDrag(null)
    },
    [flyTo, release],
  )

  useEffect(() => {
    const onMove = (e) => {
      const p = press.current
      if (!p || e.pointerId !== p.pointerId) return
      const moved = Math.hypot(e.clientX - p.startX, e.clientY - p.startY)
      p.x = e.clientX
      p.y = e.clientY
      if (p.active) {
        p.travelled ||= moved > 24
        return
      }
      if (p.touch) {
        // Le doigt bouge avant la fin de l'appui : c'est un défilement, pas un glisser
        if (moved > HOLD_SLOP) release()
      } else if (moved >= MOVE_PX) begin()
    }
    const onUp = (e) => {
      const p = press.current
      if (!p || e.pointerId !== p.pointerId) return
      if (p.active) {
        skipClick.current = true
        setTimeout(() => (skipClick.current = false), 50)
      }
      finish(p.active ? zoneAt(p.payload, e.clientX, e.clientY - (p.touch ? TOUCH_LIFT : 0)) : null)
    }
    const onCancel = (e) => {
      if (press.current && e.pointerId === press.current.pointerId) finish(null)
    }
    const onKey = (e) => {
      if (e.key === 'Escape' && press.current?.active) finish(null)
    }
    // Pendant un glisser au doigt, la page ne doit pas défiler
    const onTouchMove = (e) => {
      if (press.current?.active) e.preventDefault()
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('keydown', onKey)
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('touchmove', onTouchMove)
      release()
    }
  }, [begin, finish, release, zoneAt])

  // L'objet est placé avant d'être visible (sinon il apparaît un instant dans le coin)
  useLayoutEffect(paint, [drag])

  // À mettre sur un objet qu'on peut glisser. payload : { from, item, slot? }
  const dragProps = (payload) => ({
    'data-drag-id': dragId(payload),
    'data-lifted': drag && dragId(drag.payload) === dragId(payload) ? 'true' : undefined,
    onPointerDown: (e) => {
      if (e.button !== 0 || press.current) return
      const touch = e.pointerType !== 'mouse'
      const { clientX: x, clientY: y } = e
      press.current = { payload, node: e.currentTarget, pointerId: e.pointerId, touch, x, y, startX: x, startY: y, active: false }
      if (touch) press.current.timer = setTimeout(begin, HOLD_MS)
    },
    // Après un glisser, le clic qui suit n'ouvre pas l'objet
    onClickCapture: (e) => {
      if (skipClick.current) {
        e.preventDefault()
        e.stopPropagation()
      }
    },
    // Appui long au doigt : pas de menu du navigateur
    onContextMenu: (e) => {
      if (press.current?.touch) e.preventDefault()
    },
    // Le glisser du navigateur (image fantôme) prendrait la place du nôtre
    onDragStart: (e) => e.preventDefault(),
  })

  // À mettre sur une zone où l'on peut lâcher.
  // data-drop-state : 'ok' (possible), 'no' (impossible), 'over' (visée), 'bad' (visée mais impossible)
  const dropProps = (zone) => {
    if (drag?.phase !== 'drag') return { 'data-drop': zone }
    const ok = accepts(drag.payload, zone)
    const over = drag.over === zone
    return { 'data-drop': zone, 'data-drop-state': over ? (ok ? 'over' : 'bad') : ok ? 'ok' : 'no' }
  }

  return { drag, dragProps, dropProps, ghostRef }
}

const dragId = ({ from, item, slot }) => `${from}:${from === 'body' ? slot.id : item.id}`

// L'objet qui suit la souris ou le doigt
export function DragGhost({ drag, ghostRef, accepted }) {
  if (!drag) return null
  const { item } = drag.payload
  const state = drag.phase === 'drag' && drag.over ? (accepted ? 'is-ok' : 'is-bad') : ''
  return createPortal(
    <div ref={ghostRef} className={`pn-drag-ghost is-${drag.phase} ${state}`} aria-hidden="true">
      {item.icon ? <img src={itemIconUrl(item.icon)} alt="" /> : <span className="pn-item-fallback">{item.name.slice(0, 2).toUpperCase()}</span>}
      {item.quantity > 1 && !item.cash && <span className="pn-drag-qty">x{formatCount(item.quantity)}</span>}
    </div>,
    document.querySelector('.pn-root') || document.body,
  )
}
