import { useCallback, useEffect, useRef, useState } from 'react'
import { itemIconUrl } from '../panelApi'

/* =========================================
   GLISSER-DÉPOSER DE L'INVENTAIRE (souris et doigt)
   - Souris : on attrape un objet et on le lâche sur une zone
   - Téléphone : appui long (0,3 s) puis on glisse (sinon la page défile normalement)
   - Zones : « inv » (les 15 cases), « bag » (le sac ouvert), « body:<emplacement> »
   - Un simple clic (sans glisser) ouvre toujours l'objet en grand
   ========================================= */

const MOVE_PX = 6 // la souris doit bouger un peu pour que ce soit un glisser
const HOLD_MS = 300 // appui long au doigt

const zoneAt = (x, y) => document.elementFromPoint(x, y)?.closest('[data-drop]')?.getAttribute('data-drop') || null

// Le glisser commence : l'objet suit le pointeur
function beginDrag(s, x, y, setDrag) {
  s.active = true
  navigator.vibrate?.(15)
  setDrag({ payload: s.payload, x, y, over: zoneAt(x, y) })
}

export function useItemDrag(onDrop) {
  const [drag, setDrag] = useState(null) // { payload, x, y, over }
  const state = useRef(null) // { payload, startX, startY, active, timer, pointerId }
  const skipClick = useRef(false)
  const onDropRef = useRef(onDrop)
  useEffect(() => {
    onDropRef.current = onDrop
  })

  const finish = useCallback(() => {
    const s = state.current
    if (s?.timer) clearTimeout(s.timer)
    state.current = null
    setDrag(null)
  }, [])

  useEffect(() => {
    const onMove = (e) => {
      const s = state.current
      if (!s || e.pointerId !== s.pointerId) return
      if (!s.active) {
        const moved = Math.hypot(e.clientX - s.startX, e.clientY - s.startY)
        if (s.touch) {
          // Le doigt bouge avant l'appui long : c'est un défilement, pas un glisser
          if (moved > 10) finish()
          return
        }
        if (moved < MOVE_PX) return
        beginDrag(s, e.clientX, e.clientY, setDrag)
      }
      setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY, over: zoneAt(e.clientX, e.clientY) } : d))
    }
    const onUp = (e) => {
      const s = state.current
      if (!s || e.pointerId !== s.pointerId) return
      if (s.active) {
        skipClick.current = true
        setTimeout(() => (skipClick.current = false), 50)
        const zone = zoneAt(e.clientX, e.clientY)
        if (zone) onDropRef.current(s.payload, zone)
      }
      finish()
    }
    // Pendant un glisser au doigt, la page ne doit pas défiler
    const onTouchMove = (e) => {
      if (state.current?.active) e.preventDefault()
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', finish)
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', finish)
      window.removeEventListener('touchmove', onTouchMove)
    }
  }, [finish])

  // À mettre sur un objet qu'on peut glisser. payload : { from, item }
  const dragProps = (payload) => ({
    onPointerDown: (e) => {
      if (e.button !== 0) return
      const touch = e.pointerType !== 'mouse'
      const s = { payload, startX: e.clientX, startY: e.clientY, active: false, touch, pointerId: e.pointerId, timer: null }
      const { clientX, clientY } = e
      if (touch) s.timer = setTimeout(() => state.current === s && beginDrag(s, clientX, clientY, setDrag), HOLD_MS)
      state.current = s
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
      if (state.current?.touch) e.preventDefault()
    },
    draggable: false,
  })

  // À mettre sur une zone où l'on peut lâcher
  const dropProps = (zone) => ({
    'data-drop': zone,
    'data-drop-over': drag?.over === zone ? 'true' : undefined,
  })

  return { drag, dragProps, dropProps }
}

// L'objet qui suit la souris ou le doigt
export function DragGhost({ drag }) {
  if (!drag) return null
  const { item } = drag.payload
  return (
    <div className={`pn-drag-ghost ${drag.over ? 'is-over' : ''}`} style={{ left: drag.x, top: drag.y }} aria-hidden="true">
      {item.icon ? <img src={itemIconUrl(item.icon)} alt="" /> : <span className="pn-item-fallback">{item.name.slice(0, 2).toUpperCase()}</span>}
    </div>
  )
}
