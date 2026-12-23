import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../icons'
import { useSecondsLeft } from '../live/usePanelLive'
import { rpPeople, rpSay } from '../panelApi'
import './RpChat.css'

/* =========================================
   ACTIONS RP : /me (ce que mon personnage pense) et /do (ce qu'il fait)
   - Visibles par tous les joueurs en jeu pendant 45 secondes.
   - /me en violet et en italique, /do en orange : on ne les confond pas.
   - Mentionner un joueur : bouton « Mentionner » ou « @ » dans le texte.
   - Taper « /me … » ou « /do … » choisit le bon type tout seul.
   ========================================= */

const TEXT_MAX = 240
const KINDS = {
  me: { label: 'Pensée', help: 'ce que ton personnage pense', placeholder: 'Il a l’air de cacher quelque chose…' },
  do: { label: 'Action', help: 'ce que ton personnage fait', placeholder: 'Sort ses clés et ouvre le coffre.' },
}

const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

function Message({ m, me, now, lifeMs }) {
  const left = useSecondsLeft(m.expiresAt, now)
  // La barre part de l'âge du message, puis se vide toute seule (CSS)
  const [age] = useState(() => Math.max(0, now() - m.at))
  const forMe = m.target?.id === me
  return (
    <li className={`pn-rp-msg is-${m.kind} ${forMe ? 'is-for-me' : ''}`}>
      <header>
        <b className="pn-rp-kind">/{m.kind}</b>
        <strong>{m.authorId === me ? 'Toi' : m.author}</strong>
        {m.target && (
          <span className="pn-rp-at">
            @{forMe ? 'toi' : m.target.name}
          </span>
        )}
        <time>{left} s</time>
      </header>
      <p>{m.text}</p>
      <i className="pn-rp-life" style={{ animationDuration: `${lifeMs}ms`, animationDelay: `-${age}ms` }} aria-hidden="true" />
    </li>
  )
}

export default function RpChat({ live, target: wanted = null }) {
  const [kind, setKind] = useState('me')
  const [text, setText] = useState('')
  const [target, setTarget] = useState(wanted)
  const [people, setPeople] = useState(null) // null : pas encore demandé
  const [picking, setPicking] = useState(false)
  const [active, setActive] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef(null)
  const list = useRef(null)

  const { setWatching, messages } = live
  useEffect(() => {
    setWatching(true)
    return () => setWatching(false)
  }, [setWatching])
  useEffect(() => {
    if (wanted) input.current?.focus()
  }, [wanted])

  const last = messages[messages.length - 1]?.id
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [last])

  // « @ma » en train d'être tapé à la fin du texte
  const typed = /(?:^|\s)@([\p{L}\p{M}' -]{0,30})$/u.exec(text)
  const query = typed ? typed[1] : ''
  const open = picking || Boolean(typed)
  useEffect(() => {
    if (!open) return
    rpPeople()
      .then((d) => setPeople(d.people))
      .catch((e) => setError(e.message))
  }, [open])
  const matches = useMemo(() => (people || []).filter((p) => plain(p.name).includes(plain(query.trim()))).slice(0, 8), [people, query])

  const change = (value) => {
    const command = /^\s*\/(me|do)(\s|$)/i.exec(value)
    if (command) {
      setKind(command[1].toLowerCase())
      setText(value.slice(command[0].length))
    } else setText(value)
    setActive(0)
    setError('')
  }
  const mention = (p) => {
    setTarget(p)
    setPicking(false)
    if (typed) setText(text.slice(0, typed.index).trimEnd() + (typed.index ? ' ' : ''))
    input.current?.focus()
  }

  const send = async () => {
    if (busy) return
    if (!text.trim()) {
      setError(kind === 'me' ? 'Écris ce que ton personnage pense.' : 'Écris ce que ton personnage fait.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await rpSay({ kind, text: text.trim(), targetId: target?.id })
      setText('')
      setTarget(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
      input.current?.focus()
    }
  }
  const onKeyDown = (e) => {
    if (open && matches.length) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length)
        return
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        mention(matches[active] || matches[0])
        return
      }
    }
    if (e.key === 'Escape') setPicking(false)
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send()
    }
  }

  return (
    <section className={`pn-staff-card pn-rp is-${kind}`} aria-label="Actions RP">
      <header>
        <h3>
          <Icon name="chat" size={20} /> Actions RP
        </h3>
        <span className="pn-muted pn-rp-note">Visibles par tous pendant 45 s</span>
      </header>

      <ul className="pn-rp-list" ref={list} aria-live="polite">
        {messages.length === 0 && (
          <li className="pn-rp-empty">
            <span>Rien ne se passe autour de toi.</span>
            <small>Écris la première action, les autres joueurs la verront tout de suite.</small>
          </li>
        )}
        {messages.map((m) => (
          <Message key={m.id} m={m} me={live.me} now={live.now} lifeMs={live.lifeMs} />
        ))}
      </ul>

      <div className="pn-rp-kinds" role="radiogroup" aria-label="Type d’action">
        {Object.entries(KINDS).map(([id, k]) => (
          <button key={id} type="button" role="radio" aria-checked={kind === id} className={`is-${id} ${kind === id ? 'is-active' : ''}`} onClick={() => { setKind(id); input.current?.focus() }}>
            <b>/{id}</b> {k.label}
            <small>{k.help}</small>
          </button>
        ))}
      </div>

      <div className="pn-rp-write">
        {target && (
          <span className="pn-rp-target">
            @{target.name}
            <button type="button" onClick={() => setTarget(null)} aria-label={`Ne plus mentionner ${target.name}`}>
              <Icon name="close" size={12} />
            </button>
          </span>
        )}
        <textarea
          ref={input}
          rows={2}
          maxLength={TEXT_MAX}
          value={text}
          placeholder={KINDS[kind].placeholder}
          aria-label={`/${kind} : ${KINDS[kind].help}`}
          onChange={(e) => change(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <div className="pn-rp-tools">
          <button type="button" className="pn-link" aria-expanded={open} onClick={() => setPicking((p) => !p)}>
            @ Mentionner un joueur
          </button>
          {text.length > TEXT_MAX - 60 && <small className="pn-muted">{TEXT_MAX - text.length}</small>}
          <button type="button" className="pn-rp-send" onClick={send} disabled={busy}>
            Envoyer
          </button>
        </div>
        {open && (
          <ul className="pn-rp-people" aria-label="Joueurs en jeu">
            {people && matches.length === 0 && <li className="pn-muted">{people.length ? 'Aucun joueur en jeu à ce nom.' : 'Aucun autre joueur en jeu.'}</li>}
            {matches.map((p, i) => (
              <li key={p.id}>
                <button type="button" className={i === active ? 'is-active' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => mention(p)}>
                  {p.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && (
        <p className="pn-dialog-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
