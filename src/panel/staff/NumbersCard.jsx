import { useState } from 'react'
import { Icon } from '../icons'

/* =========================================
   STAFF : carte de réglages chiffrés (métallurgies, concessionnaires)
   list : [{ id, label, value, min, max, default }] ; send(values) enregistre.
   searchable : champ de recherche, pour les longues listes de prix.
   ========================================= */

const plain = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function NumbersCard({ icon, title, text, list, can, send, onToast, onSaved, searchable = false }) {
  const [values, setValues] = useState(() => Object.fromEntries(list.map((s) => [s.id, String(s.value)])))
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState('')
  const words = plain(query.trim())
  const shown = words ? list.filter((s) => plain(s.label).includes(words)) : list
  const save = async () => {
    setBusy(true)
    try {
      onToast((await send(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Number(v)])))).message)
      onSaved()
    } catch (e) {
      onToast(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="pn-staff-card">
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
      <div className="pn-illegal-settings">
        {shown.map((s) => (
          <label key={s.id}>
            <span>{s.label}</span>
            <input type="number" min={s.min} max={s.max} value={values[s.id]} disabled={!can} onChange={(e) => setValues((v) => ({ ...v, [s.id]: e.target.value }))} />
            <small>Par défaut : {s.default}</small>
          </label>
        ))}
      </div>
      {can ? (
        <button type="button" className="pn-mini" disabled={busy} onClick={save}>
          Enregistrer
        </button>
      ) : (
        <p className="pn-muted pn-staff-hint">Seul un Resp. staff ou un Admin peut changer ces valeurs.</p>
      )}
    </section>
  )
}
