import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from './api'
import { PAD_CHANGED, tellPanel } from './handset'
import { onLive } from './live'

/* =========================================
   MON AFTERPAD — achat (After Store) et mode perdu (Réglages)
   offer : { price, colors, cash, buckme, tablet: null | { id, color, held, locked } }
           ou { stolen: true } sur l'appareil d'un autre joueur
           null tant que le serveur n'a pas répondu (ou ne connaît pas l'AfterPad)
   ========================================= */

export const PAD_COLORS = { minuit: 'Minuit', argent: 'Argent', lilas: 'Lilas', ocean: 'Océan' }

export function useMyPad() {
  const [offer, setOffer] = useState(null)
  const load = useCallback(() => {
    apiFetch('/tablet').then(setOffer).catch(() => {})
  }, [])
  useEffect(() => {
    load()
    const stops = ['tablet', 'phoneMoved', 'reset'].map((type) => onLive(type, load))
    return () => stops.forEach((stop) => stop())
  }, [load])

  const change = async (path, body) => {
    const next = await apiFetch(path, { method: 'POST', body })
    setOffer(next)
    tellPanel(PAD_CHANGED)
  }
  return {
    offer: offer && !offer.stolen ? offer : null,
    reload: load,
    buy: (color, pay) => change('/tablet/buy', { color, pay }),
    setLocked: (locked) => change('/tablet/lock', { locked }),
  }
}
