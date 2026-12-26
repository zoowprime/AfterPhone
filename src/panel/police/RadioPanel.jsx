import { useEffect, useState } from 'react'
import { Icon } from '../icons'
import { joinChannel, leaveChannel, say, talk, useRadio } from './radio'
import './Radio.css'

/* =========================================
   RADIO, CODES ET DROITS MIRANDA
   Le même écran sert au bouton de la barre du haut (RadioDock.jsx) et à l'app Radio de la tablette.
   Les textes viennent du serveur : AfterBot src/police/codes.js.
   ========================================= */

const TABS = [['radio', 'Radio'], ['codes', 'Codes'], ['miranda', 'Miranda']]
const hour = (at) => new Date(at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

// Maintenir pour parler : souris, doigt, ou barre d'espace sur le bouton
function TalkButton({ talking, disabled }) {
  useEffect(() => {
    const stop = () => talk(false)
    window.addEventListener('blur', stop)
    return () => {
      window.removeEventListener('blur', stop)
      stop()
    }
  }, [])
  const key = (on) => (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return
    e.preventDefault()
    if (!e.repeat) talk(on)
  }
  return (
    <button
      type="button"
      className={`pr-talk ${talking ? 'is-on' : ''}`}
      disabled={disabled}
      aria-pressed={talking}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        talk(true)
      }}
      onPointerUp={() => talk(false)}
      onPointerCancel={() => talk(false)}
      onKeyDown={key(true)}
      onKeyUp={key(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Icon name="sound" size={17} />
      {talking ? 'Tu parles…' : 'Maintenir pour parler'}
    </button>
  )
}

function Miranda({ miranda }) {
  return (
    <div className="pr-miranda">
      <ol>
        {miranda.lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <p>{miranda.question}</p>
    </div>
  )
}

function Codes({ codes, onSay }) {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const found = codes.filter((c) => `${c.code} ${c.text}`.toLowerCase().includes(q))
  const groups = [...new Set(found.map((c) => c.group))]
  return (
    <>
      <input className="pr-input" type="search" value={query} placeholder="Chercher un code…" aria-label="Chercher un code radio" onChange={(e) => setQuery(e.target.value)} />
      {groups.map((group) => (
        <section key={group} className="pr-codes">
          <h3>{group}</h3>
          {found.filter((c) => c.group === group).map((c) => (
            <button key={c.code} type="button" className={c.urgent ? 'is-urgent' : ''} onClick={() => onSay({ code: c.code })} title="Envoyer à la radio">
              <b>{c.code}</b>
              <span>{c.text}</span>
              <small>Envoyer</small>
            </button>
          ))}
        </section>
      ))}
      {!found.length && <p className="pr-note">Aucun code trouvé.</p>}
    </>
  )
}

function Channels({ radio, codes, onSay, act }) {
  const [text, setText] = useState('')
  const quick = codes.filter((c) => c.quick)
  return (
    <>
      <div className="pr-channels">
        {radio.channels.map((c) => {
          const on = c.id === radio.channel
          return (
            <section key={c.id} className={on ? 'is-on' : ''}>
              <header>
                <strong>{c.name}</strong>
                <button type="button" disabled={radio.joining} onClick={() => act(() => (on ? leaveChannel() : joinChannel(c.id)))}>
                  {on ? 'Quitter' : 'Rejoindre'}
                </button>
              </header>
              {c.members.length > 0 && (
                <ul>
                  {c.members.map((m) => (
                    <li key={m.id} className={m.talking ? 'is-talking' : ''}>
                      {m.name} <small>{m.rank}</small>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )
        })}
      </div>
      {radio.channel && <TalkButton talking={radio.talking} disabled={Boolean(radio.micError)} />}
      {radio.channel && radio.micError && <p className="pr-note is-error">{radio.micError}</p>}
      <div className="pr-quick" aria-label="Codes rapides">
        {quick.map((c) => (
          <button key={c.code} type="button" className={c.urgent ? 'is-urgent' : ''} title={c.text} onClick={() => onSay({ code: c.code })}>
            <b>{c.code}</b>
            <span>{c.text}</span>
          </button>
        ))}
      </div>
      <form
        className="pr-write"
        onSubmit={async (e) => {
          e.preventDefault()
          if (text.trim() && (await onSay({ text }))) setText('')
        }}
      >
        <input className="pr-input" value={text} maxLength={160} placeholder="Message court à la radio" aria-label="Message à la radio" onChange={(e) => setText(e.target.value)} />
        <button type="submit" disabled={!text.trim()}>Envoyer</button>
      </form>
      <ul className="pr-log" aria-live="polite">
        {[...radio.log].reverse().map((l) => (
          <li key={l.id} className={l.urgent ? 'is-urgent' : ''}>
            <time>{hour(l.at)}</time>
            <span>
              <b>{l.agentId === radio.me ? 'Toi' : l.name}</b> {l.code && <em>{l.code}</em>} {l.text}
            </span>
          </li>
        ))}
        {!radio.log.length && <li className="pr-note">Rien à la radio depuis une heure.</li>}
      </ul>
    </>
  )
}

export default function RadioPanel({ miranda, codes, start = 'radio' }) {
  const radio = useRadio()
  const [tab, setTab] = useState(start)
  const [error, setError] = useState('')
  const act = async (fn) => {
    setError('')
    try {
      await fn()
      return true
    } catch (e) {
      setError(e.message)
      return false
    }
  }
  const onSay = (body) => act(() => say(body)).then((ok) => {
    if (ok && body.code) setTab('radio')
    return ok
  })
  return (
    <div className="pr">
      <div className="pr-tabs" role="tablist">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'is-on' : ''} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {(error || radio.failed) && <p className="pr-note is-error" role="alert">{error || radio.failed}</p>}
      {tab === 'radio' && <Channels radio={radio} codes={codes} onSay={onSay} act={act} />}
      {tab === 'codes' && <Codes codes={codes} onSay={onSay} />}
      {tab === 'miranda' && <Miranda miranda={miranda} />}
    </div>
  )
}
