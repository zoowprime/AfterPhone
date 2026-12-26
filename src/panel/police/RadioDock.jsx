import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../icons'
import { policeHome } from '../panelApi'
import RadioPanel from './RadioPanel'
import { startRadio, useRadio } from './radio'

/* =========================================
   BOUTON RADIO DU VDPD (agents en jeu)
   Toujours là, même par-dessus la tablette et le téléphone : radio, codes et droits Miranda en un clic.
   Vert : sur un canal. Il s'allume quand quelqu'un parle, et montre le dernier message quelques secondes.
   ========================================= */

const PREVIEW_MS = 6000

export default function RadioDock() {
  const radio = useRadio()
  const [open, setOpen] = useState(false)
  const [notes, setNotes] = useState(null) // { miranda, codes }
  const [preview, setPreview] = useState(null)
  const seen = useRef(null)

  useEffect(() => startRadio(), [])
  useEffect(() => {
    if (!open || notes) return
    policeHome()
      .then((d) => setNotes({ miranda: d.miranda, codes: d.codes }))
      .catch(() => setNotes({ miranda: { lines: [], question: 'Les textes ne se chargent pas. Ferme puis rouvre la radio.' }, codes: [] }))
  }, [open, notes])
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // Dernier message des autres, montré à côté du bouton
  const last = radio.log[radio.log.length - 1]
  useEffect(() => {
    if (!radio.me) return undefined
    const first = seen.current === null
    if (last?.id === seen.current) return undefined
    seen.current = last?.id || 0
    if (first || !last || last.agentId === radio.me) return undefined
    setPreview(last)
    const t = setTimeout(() => setPreview(null), PREVIEW_MS)
    return () => clearTimeout(t)
  }, [last, radio.me])

  const members = radio.channels.find((c) => c.id === radio.channel)?.members || []
  const speaker = members.find((m) => m.talking && m.id !== radio.me)
  const bubble = speaker ? `${speaker.name} parle` : preview ? `${preview.name} : ${preview.code ? `${preview.code}, ` : ''}${preview.text}` : ''

  return createPortal(
    <div className={`pr-dock ${open ? 'is-open' : ''}`}>
      {open && (
        <div className="pr-pop" role="dialog" aria-label="Radio du VDPD">
          <header>
            <strong>Radio du VDPD</strong>
            <button type="button" onClick={() => setOpen(false)} aria-label="Fermer la radio">
              <Icon name="close" size={17} />
            </button>
          </header>
          {notes ? <RadioPanel {...notes} /> : <p className="pr-note">Chargement…</p>}
        </div>
      )}
      {!open && bubble && <p className={`pr-bubble ${preview?.urgent && !speaker ? 'is-urgent' : ''}`} role="status">{bubble}</p>}
      <button
        type="button"
        className={`pr-button ${radio.channel ? 'is-live' : ''} ${speaker ? 'is-talking' : ''}`}
        aria-expanded={open}
        aria-label="Radio, codes et droits Miranda"
        title="Radio, codes et droits Miranda"
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8 8.5h8.5a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1zM9.2 8.5V2.8M10 11.5h4.5v3H10zM10 17.3h.1M12.3 17.3h.1M14.5 17.3h.1" />
        </svg>
        <span>Radio</span>
      </button>
    </div>,
    document.querySelector('.pn-root') || document.body,
  )
}
