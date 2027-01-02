import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '../../icons'
import Piece from './Pieces'
import { books } from './bookContent'
import './Book.css'

/* =========================================
   LE LIVRE : une double page à la fois, chaque chapitre avec sa direction artistique
   (classe is-<style> dans Book.css). Sur téléphone, les deux pages se suivent.
   ========================================= */

const SHELF = 'as-lore-livre' // dernier livre ouvert, gardé sur l'appareil
const TURN = 260 // durée d'une demi-page tournée (voir lb-out et lb-in)

const read = (key) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

const write = (key, value) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Rien n'est gardé sur cet appareil
  }
}

const savedPage = ({ place, spreads }) => {
  const n = Number(read(place))
  return Number.isInteger(n) && n > 0 && n < spreads.length ? n : 0
}

/* Le choix du livre, puis le livre */
export default function Library() {
  const [id, setId] = useState(() => read(SHELF))
  const book = books.find((b) => b.id === id) || books[0]
  const choose = (next) => {
    setId(next)
    write(SHELF, next)
  }
  return (
    <>
      <div className="lb-shelf" role="group" aria-label="Choisir un livre">
        {books.map((b) => (
          <button key={b.id} type="button" className={b === book ? 'is-active' : undefined} aria-pressed={b === book} onClick={() => choose(b.id)}>
            {b.name}
          </button>
        ))}
      </div>
      {book.note && <p className="pn-glass-card lb-note">{book.note}</p>}
      <Book key={book.id} book={book} />
    </>
  )
}

function Book({ book }) {
  const { chapters, spreads } = book
  const [at, setAt] = useState(() => savedPage(book))
  const [turn, setTurn] = useState('') // 'out-next' | 'in-next' | 'out-back' | 'in-back'
  const top = useRef(null)
  const timer = useRef(0)
  const spread = spreads[at]
  const { chapter } = spread

  const open = useCallback(
    (next) => {
      if (next === at || next < 0 || next >= spreads.length) return
      const way = next > at ? 'next' : 'back'
      const show = () => {
        setAt(next)
        setTurn(`in-${way}`)
        write(book.place, next)
        const box = top.current?.getBoundingClientRect()
        if (box && box.top < 0) top.current.scrollIntoView({ block: 'start' })
      }
      clearTimeout(timer.current)
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return show()
      setTurn(`out-${way}`)
      timer.current = setTimeout(show, TURN)
    },
    [at, book, spreads],
  )
  useEffect(() => () => clearTimeout(timer.current), [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input, textarea, select, [role="dialog"]')) return
      if (e.key === 'ArrowRight') open(at + 1)
      if (e.key === 'ArrowLeft') open(at - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [at, open])

  const arrows = (
    <div className="lb-nav">
      <button type="button" className="pn-ghost-button" disabled={at === 0} onClick={() => open(at - 1)}>
        <Icon name="chevron" size={16} className="pn-flip" /> <span>Page précédente</span>
      </button>
      <label>
        <span className="lb-count">
          {at + 1} / {spreads.length}
        </span>
        <select className="pn-input" value={spread.number} aria-label="Aller à un chapitre" onChange={(e) => open(spreads.findIndex((s) => s.number === Number(e.target.value)))}>
          {chapters.map((c, i) => (
            <option key={c.title} value={i}>
              {c.dates} : {c.title}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className="pn-button" disabled={at === spreads.length - 1} onClick={() => open(at + 1)}>
        <span>Page suivante</span> <Icon name="chevron" size={16} />
      </button>
    </div>
  )

  return (
    <section className="lb" ref={top} aria-label={`Livre d’histoire de ${book.name}`}>
      {arrows}
      <div className="lb-cover">
        <div key={at} className={`lb-spread is-${chapter.style} ${spread.wide ? 'is-wide' : ''} ${turn ? `is-${turn}` : ''}`}>
          {spread.pages.map((blocks, i) => (
            <div key={i} className="lb-page">
              {spread.first && i === 0 && (
                <header className="lb-title">
                  <small>{chapter.dates}</small>
                  <h2>{chapter.title}</h2>
                </header>
              )}
              {blocks.map((block, n) => (
                <Piece key={n} block={block} />
              ))}
            </div>
          ))}
          {!spread.wide && spread.pages.length < 2 && <div className="lb-page is-blank" aria-hidden="true" />}
        </div>
      </div>
      {arrows}
    </section>
  )
}
