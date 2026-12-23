import { useCallback, useEffect, useRef, useState } from 'react'
import { buildMemoji, disposeMemoji, renderMemoji } from './engine/scene'

/* =========================================
   RENDU DE L'ÉDITEUR : grand aperçu + vignettes
   Reconstruire une tête prend du temps : on ne le fait que si sa forme change,
   et les vignettes attendent que l'aperçu soit fini.
   ========================================= */

// Ce qui ne change que la caméra ou le décor (pas la tête elle-même)
const shapeKey = (c) => JSON.stringify({ ...c, pose: 0, bg: 0, bg2: 0, bgStyle: 0, smokeOn: 0 })

/* ---------- Grand aperçu ---------- */

export function usePreview(config, dragging) {
  const canvas = useRef(null)
  const state = useRef({ group: null, key: null, low: false })
  const spin = useRef([0, 0])
  const [failed, setFailed] = useState(false)

  const draw = useCallback(() => {
    const { group } = state.current
    if (!group || !canvas.current) return
    renderMemoji(canvas.current, group, { yaw: spin.current[0], pitch: spin.current[1] })
  }, [])

  const make = useCallback((c, low) => {
    const s = state.current
    const key = shapeKey(c)
    try {
      if (s.key !== key || (s.low && !low)) {
        const next = buildMemoji(c, { low })
        if (s.group) disposeMemoji(s.group)
        Object.assign(s, { group: next, key, low })
      } else s.group.userData.config = c
      draw()
      setFailed(false)
    } catch (error) {
      console.error('Memoji : rendu impossible', error)
      setFailed(true)
    }
  }, [draw])

  useEffect(() => {
    // Curseur en mouvement : version légère, puis la belle version à l'arrêt
    const frame = requestAnimationFrame(() => make(config, dragging))
    return () => cancelAnimationFrame(frame)
  }, [config, dragging, make])

  useEffect(() => {
    const s = state.current
    return () => {
      if (s.group) disposeMemoji(s.group)
      Object.assign(s, { group: null, key: null })
    }
  }, [])

  // Pendant qu'on fait tourner la tête avec le doigt
  const turn = useCallback((yaw, pitch) => {
    spin.current = [yaw, pitch]
    draw()
  }, [draw])

  return { canvas, turn, failed }
}

/* ---------- Vignettes ---------- */

const SIZE = 176
const cache = new Map() // réglages => image
const CACHE_MAX = 500
const queue = new Map() // élément => { key, config, frame, done }
let timer = null
let last = null // dernière tête construite, gardée pour les fonds et les cadrages
let scratch = null

const idle = window.requestIdleCallback
  ? (fn) => window.requestIdleCallback(fn, { timeout: 400 })
  : (fn) => setTimeout(fn, 30)

function work() {
  timer = null
  const [owner, job] = queue.entries().next().value || []
  if (!job) {
    if (last) disposeMemoji(last.group)
    last = null
    return
  }
  queue.delete(owner)
  let url = cache.get(job.key)
  if (!url) {
    try {
      const key = shapeKey(job.config)
      if (last?.key !== key) {
        if (last) disposeMemoji(last.group)
        last = null
        last = { key, group: buildMemoji(job.config, { low: true }) }
      } else last.group.userData.config = job.config
      scratch ||= Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE })
      renderMemoji(scratch, last.group, { size: SIZE * 2, frame: job.frame })
      url = scratch.toDataURL('image/jpeg', 0.85)
      cache.set(job.key, url)
      if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value)
    } catch (error) {
      console.error('Memoji : vignette impossible', error)
    }
  }
  if (url) job.done(url)
  schedule()
}

function schedule() {
  if (!timer) timer = idle(work) || 1
}

// Image d'une vignette, dessinée quand elle est à l'écran. L'ancienne reste en attendant.
export function useThumb(config, frame) {
  const ref = useRef(null)
  const [src, setSrc] = useState(null)
  const [visible, setVisible] = useState(false)
  const json = JSON.stringify(config)
  const key = `${frame}|${json}`

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '120px' })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!visible) return undefined
    const owner = {}
    const known = cache.get(key)
    // Petit délai : pas de vignettes pendant qu'un curseur bouge
    const wait = setTimeout(() => {
      if (known) return setSrc(known)
      queue.set(owner, { key, config: JSON.parse(json), frame, done: setSrc })
      schedule()
      return undefined
    }, known ? 0 : 260)
    return () => {
      clearTimeout(wait)
      queue.delete(owner)
    }
  }, [key, json, frame, visible])

  return { ref, src }
}
