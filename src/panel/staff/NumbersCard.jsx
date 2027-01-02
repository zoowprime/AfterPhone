import { useEffect, useMemo, useRef, useState } from 'react'
import { ConfirmDialog } from '../common/Dialog'
import { Icon } from '../icons'
import { useStaff } from './staffContext'
import { plain, themeOf } from './staffMap'

/* =========================================
   STAFF : carte de réglages chiffrés (fermes, métallurgies, prix conseillés…)
   list : [{ id, label, value, min, max, default }] ; send(values) enregistre les valeurs changées.
   searchable : champ de recherche, pour les longues listes de prix.
   theme : page du réglage (staffMap.js) : range la liste par thème.
   - La valeur de départ reste affichée, « Remettre » la reprend
   - Avant d'enregistrer, un résumé montre chaque changement
   - Ouverte depuis la recherche, la carte va au réglage trouvé et l'éclaire
   ========================================= */

const show = (n) => Number(n).toLocaleString('fr-FR')
const short = (label, theme) => {
  const text = label.startsWith(`${theme} : `) ? label.slice(theme.length + 3) : label
  return (text[0].toUpperCase() + text.slice(1)).replace(/'/g, '’')
}

export default function NumbersCard({ icon, title, text, list, can, send, onToast, onSaved, searchable = false, theme }) {
  const { route, staff } = useStaff()
  const [edits, setEdits] = useState({}) // { id: texte tapé }
  const [query, setQuery] = useState('')
  const [chosen, setChosen] = useState('')
  const [asking, setAsking] = useState(false)
  const card = useRef(null)

  const words = plain(query.trim())
  const rows = useMemo(() => list.map((s) => ({ ...s, theme: theme ? themeOf(theme, s.label) : '' })), [list, theme])
  const themes = [...new Set(rows.map((s) => s.theme))]
  const open = themes.includes(chosen) ? chosen : ''
  const shown = rows.filter((s) => (!open || s.theme === open) && (!words || plain(s.label).includes(words)))
  const changed = rows.filter((s) => edits[s.id] !== undefined && (edits[s.id].trim() === '' || Number(edits[s.id]) !== s.value))

  // Arrivée depuis la recherche : au réglage demandé
  const wanted = theme && route.hit && rows.some((s) => s.id === route.hit) ? route.hit : null
  useEffect(() => {
    if (!wanted) return undefined
    const row = card.current.querySelector(`[data-setting="${CSS.escape(wanted)}"]`)
    if (!row) return undefined
    row.scrollIntoView({ block: 'center' })
    row.classList.add('is-hit')
    const timer = setTimeout(() => row.classList.remove('is-hit'), 2600)
    return () => clearTimeout(timer)
  }, [wanted, route.n])

  const change = (id, value) => setEdits((all) => ({ ...all, [id]: value }))
  const review = () => {
    const bad = changed.find((s) => edits[s.id].trim() === '' || !Number.isFinite(Number(edits[s.id])) || (s.min != null && Number(edits[s.id]) < s.min) || (s.max != null && Number(edits[s.id]) > s.max))
    if (!bad) return setAsking(true)
    return onToast(`« ${bad.label} » : choisis un nombre ${bad.max != null ? `entre ${show(bad.min ?? 0)} et ${show(bad.max)}` : `à partir de ${show(bad.min ?? 0)}`}.`)
  }
  const save = async () => {
    try {
      onToast((await send(Object.fromEntries(changed.map((s) => [s.id, Number(edits[s.id])])))).message)
      onSaved()
    } catch (e) {
      // Entraînement : rien n'est parti, mais le geste est bon
      if (e.code !== 'training') throw e
      onToast(e.message)
    }
    setEdits({})
    setAsking(false)
  }

  return (
    <section className="pn-staff-card sx-numbers" ref={card}>
      <header>
        <h3>
          <Icon name={icon} size={20} /> {title}
        </h3>
      </header>
      <p className="pn-muted">{text}</p>
      {searchable && (
        <label className="pn-search">
          <Icon name="search" size={18} />
          <input className="pn-input" type="search" value={query} placeholder="Chercher" onChange={(e) => setQuery(e.target.value)} />
        </label>
      )}
      {themes.length > 1 && (
        <div className="sx-chips">
          {['', ...themes].map((t) => (
            <button key={t} type="button" className={`pn-chip ${open === t ? 'is-active' : ''}`} aria-pressed={open === t} onClick={() => setChosen(t)}>
              {t || 'Tout'} ({t ? rows.filter((s) => s.theme === t).length : rows.length})
            </button>
          ))}
        </div>
      )}
      {themes.filter((t) => shown.some((s) => s.theme === t)).map((t) => (
        <div key={t}>
          {themes.length > 1 && <h4 className="sx-theme">{t}</h4>}
          <ul className="sx-settings">
            {shown.filter((s) => s.theme === t).map((s) => {
              const value = edits[s.id] ?? String(s.value)
              const moved = changed.includes(s)
              return (
                <li key={s.id} data-setting={s.id} className={moved ? 'is-changed' : ''}>
                  <label htmlFor={`sx-${s.id}`}>{short(s.label, t)}</label>
                  <input id={`sx-${s.id}`} className="pn-input" type="number" min={s.min} max={s.max} value={value} disabled={!can} onChange={(e) => change(s.id, e.target.value)} />
                  <span>
                    Départ : {show(s.default)}
                    {can && Number(value) !== s.default && (
                      <button type="button" className="pn-link" onClick={() => change(s.id, String(s.default))} aria-label={`Remettre ${s.label} à ${show(s.default)}`}>
                        Remettre
                      </button>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      {shown.length === 0 && <p className="pn-muted pn-empty-line">Rien à ce nom.</p>}
      {!can && !staff.can.company && !theme && <p className="pn-muted pn-staff-hint">Seul un Resp. staff ou un Admin peut changer ces valeurs.</p>}
      {changed.length > 0 && (
        <div className="sx-save">
          <strong>
            {changed.length} {changed.length > 1 ? 'changements' : 'changement'} à enregistrer
          </strong>
          <button type="button" className="pn-mini" onClick={() => setEdits({})}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={review}>
            Enregistrer
          </button>
        </div>
      )}
      {asking && (
        <ConfirmDialog title="Enregistrer ces changements ?" icon="wrench" confirmLabel="Enregistrer" onClose={() => setAsking(false)} onConfirm={save}>
          <p>Ils s’appliquent à tout le monde tout de suite.</p>
          <ul className="sx-diff">
            {changed.map((s) => (
              <li key={s.id}>
                <span>{s.label.replace(/'/g, '’')}</span>
                <strong>
                  {show(s.value)} → {show(edits[s.id])}
                </strong>
              </li>
            ))}
          </ul>
        </ConfirmDialog>
      )}
    </section>
  )
}
