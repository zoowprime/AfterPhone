import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Avatar } from '../common/Dialog'
import { Icon } from '../icons'
import { staffSearch, staffSettingsList } from '../panelApi'
import { GAMES } from './gameList'
import { useStaff } from './staffContext'
import { ACTIONS, LOCKED, OFTEN, PLAYER_ACTIONS, STAFF_PAGES, WAYS, actionOf, allowed, matches, pageOf, wordsOf } from './staffMap'

/* =========================================
   RECHERCHE DU STAFF (Ctrl K)
   Actions, joueurs, pages, réglages et mini-jeux dans un seul champ.
   « donner objet diego » : les mots qui ne sont pas une action cherchent un joueur,
   et l'action s'ouvre directement sur sa fiche.
   ========================================= */

const nameOf = (p) => p.rpName || p.displayName || p.username || p.id
const isActionWord = (w) => ACTIONS.some((a) => matches(w, a.name, a.words))

export default function StaffSearch({ onClose }) {
  const { staff, go, act, toast } = useStaff()
  const [query, setQuery] = useState('')
  const [found, setFound] = useState({ for: '', players: [] })
  const [settings, setSettings] = useState([])
  const [at, setAt] = useState(0)
  const list = useRef(null)

  useEffect(() => {
    // Ancien bot : la recherche marche sans les réglages
    staffSettingsList().then((d) => setSettings(d.settings)).catch(() => {})
  }, [])

  const words = wordsOf(query)
  const unknown = words.filter((w) => !isActionWord(w))
  const wantedAction = unknown.length && unknown.length < words.length ? words.filter(isActionWord).join(' ') : ''
  const who = (wantedAction ? unknown.join(' ') : query).trim()

  useEffect(() => {
    if (who.length < 2) return undefined
    let cancelled = false
    const timer = setTimeout(() => {
      staffSearch(who)
        .then((d) => !cancelled && setFound({ for: who, players: d.players.slice(0, 5) }))
        .catch(() => !cancelled && setFound({ for: who, players: [] }))
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [who])

  const groups = useMemo(() => {
    const action = (a, p) => ({
      key: `${a.id}-${p?.id || ''}`, icon: a.icon, title: p ? `${a.short || a.name} : ${nameOf(p)}` : a.name, text: a.text, ok: allowed(staff, a),
      run: () => act(a.id, p && { player: p.id }),
    })
    const page = (p) => ({ key: p.id, icon: p.icon, title: p.name, text: p.text, ok: allowed(staff, p), run: () => go(p.id) })
    if (!query.trim()) {
      return [
        ['Souvent utilisé', [...OFTEN, 'take', 'hire'].map((id) => action(actionOf(id)))],
        ['Aller à', ['players', 'applications', 'live', 'history'].map((id) => page(pageOf(id)))],
      ]
    }
    const players = who.length >= 2 && found.for === who ? found.players : []
    const both = wantedAction ? players.slice(0, 3).flatMap((p) => PLAYER_ACTIONS.filter((a) => matches(wantedAction, a.name, a.words)).slice(0, 3).map((a) => action(a, p))) : []
    const ways = WAYS.filter((w) => matches(query, w.name, w.words)).map((w) => ({ key: w.name, icon: pageOf(w.page).icon, title: w.name, text: `Dans ${pageOf(w.page).name}`, ok: allowed(staff, w), run: () => go(w.page) }))
    return [
      ['Actions', [...both, ...ACTIONS.filter((a) => matches(query, a.name, a.words)).slice(0, 6).map((a) => action(a)), ...ways]],
      ['Joueurs', players.map((p) => ({ key: p.id, face: p, title: nameOf(p), text: p.username ? `@${p.username}` : 'Pas sur le serveur Discord', ok: true, run: () => go('players', { player: p.id }) }))],
      ['Pages', STAFF_PAGES.filter((p) => matches(query, p.name, p.text)).slice(0, 5).map(page)],
      ['Réglages', settings.filter((s) => pageOf(s.page) && matches(query, s.label, pageOf(s.page).name)).slice(0, 6).map((s) => ({
        key: `${s.page}-${s.id}`, icon: pageOf(s.page).icon, title: s.label.replace(/'/g, '’'), text: `${pageOf(s.page).name}. Aujourd’hui : ${s.value.toLocaleString('fr-FR')}`, ok: true, run: () => go(s.page, { hit: s.id }),
      }))],
      ['Mini-jeux', GAMES.filter((g) => matches(query, g.name)).slice(0, 4).map((g) => ({ key: g.id, icon: 'gamepad', title: g.name, text: `Mini-jeu, ${g.group}`, ok: true, run: () => go('games', { game: g.id }) }))],
    ].filter(([, rows]) => rows.length)
  }, [query, who, wantedAction, found, settings, staff, go, act])

  const rows = groups.flatMap(([, r]) => r)
  const current = Math.min(at, rows.length - 1)
  const pick = (row) => {
    if (!row) return
    if (!row.ok) return toast(LOCKED)
    onClose()
    row.run()
  }
  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const next = (current + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % (rows.length || 1)
      setAt(next)
      list.current.querySelectorAll('.sx-result')[next]?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter') {
      e.preventDefault()
      pick(rows[current])
    }
  }

  let n = -1
  return createPortal(
    <div className="pn-dialog-layer sx-search-layer" role="presentation" onClick={onClose}>
      <div className="sx-search" role="dialog" aria-modal="true" aria-label="Recherche du staff" onClick={(e) => e.stopPropagation()} onKeyDown={onKey}>
        <div className="sx-search-field">
          <Icon name="search" size={23} />
          <input
            type="search"
            autoFocus
            autoComplete="off"
            value={query}
            placeholder="donner objet, bannir, un nom, tomates…"
            aria-label="Que veux-tu faire ?"
            onChange={(e) => {
              setQuery(e.target.value)
              setAt(0)
            }}
          />
          <button type="button" onClick={onClose} aria-label="Fermer la recherche">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="sx-results" ref={list}>
          {groups.map(([title, r]) => (
            <section key={title}>
              <h3>{title}</h3>
              {r.map((row) => {
                n += 1
                const index = n
                return (
                  <button key={row.key} type="button" className={`sx-result ${index === current ? 'is-active' : ''} ${row.ok ? '' : 'sx-locked'}`} onMouseMove={() => at !== index && setAt(index)} onClick={() => pick(row)}>
                    {row.face ? <Avatar src={row.face.avatar} name={row.title} size={34} /> : <Icon name={row.icon} size={32} app />}
                    <span>
                      <strong>{row.title}</strong>
                      <small>{row.text}</small>
                    </span>
                    {!row.ok && <Icon name="lock" size={16} />}
                  </button>
                )
              })}
            </section>
          ))}
          {!rows.length && <p className="pn-muted">{who.length >= 2 && found.for !== who ? 'Recherche…' : 'Rien trouvé. Essaie un mot plus simple, comme « objet », « compte » ou « prison ».'}</p>}
        </div>
      </div>
    </div>,
    document.querySelector('.pn-root') || document.body,
  )
}
