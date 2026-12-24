import { useEffect, useRef, useState } from 'react'
import { LINK_LOST, isDown } from '../panelApi'

/* =========================================
   LIAISON AVEC LE SERVEUR PENDANT QU'ON JOUE
   Un appel échoue parce que le serveur ne répond plus : on vérifie tout de suite.
   S'il est vraiment coupé, « lost » passe à true (petit bandeau) et on réessaie
   toutes les 4 secondes ; à son retour, onBack(since) remet le panel à jour
   (since : moment du premier appel raté).
   ========================================= */

const CHECK_MS = 800 // une coupure d'un instant ne s'affiche pas
const RETRY_MS = 4000

export function useServerLink({ active, check, onBack }) {
  const [lost, setLost] = useState(false)
  const calls = useRef({ check, onBack })
  useEffect(() => {
    calls.current = { check, onBack }
  })
  useEffect(() => {
    if (!active) return undefined
    let timer = null
    let shown = false
    let since = 0
    let alive = true
    const probe = async () => {
      let down = false
      try {
        await calls.current.check()
      } catch (error) {
        down = isDown(error)
      }
      if (!alive) return
      if (down) {
        shown = true
        setLost(true)
        timer = setTimeout(probe, RETRY_MS)
        return
      }
      timer = null
      if (!shown) return
      shown = false
      setLost(false)
      calls.current.onBack(since)
    }
    const onLost = () => {
      if (timer) return
      since = Date.now()
      timer = setTimeout(probe, CHECK_MS)
    }
    window.addEventListener(LINK_LOST, onLost)
    window.addEventListener('offline', onLost)
    return () => {
      alive = false
      clearTimeout(timer)
      setLost(false)
      window.removeEventListener(LINK_LOST, onLost)
      window.removeEventListener('offline', onLost)
    }
  }, [active])
  return lost
}
