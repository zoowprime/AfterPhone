import { useState } from 'react'
import { ConfirmDialog, Dialog } from '../common/Dialog'
import LawDocument from '../government/LawDocument'
import { lawPenalty, matchLaw } from '../government/laws'
import { Icon } from '../icons'
import { staffGovLaw, staffGovRepeal } from '../panelApi'

/* Staff → Gouvernement → Lois : ajouter, modifier, annuler (Modérateur et +), même sans gouvernement en place */

export default function StaffLaws({ data, can, save }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(null) // { read | edit | end : loi } ; edit: null = nouvelle loi
  const searching = data.laws.length > 6
  const list = data.laws.filter((l) => matchLaw(l, searching ? query : ''))
  const close = () => setOpen(null)
  return (
    <section className="pn-staff-card">
      <header>
        <h3><Icon name="gavel" size={20} /> Lois en vigueur ({data.laws.length})</h3>
        {can.laws && <button type="button" className="pn-button" onClick={() => setOpen({ edit: null })}>Ajouter une loi</button>}
      </header>
      {!data.laws.length && <p className="pn-muted">Aucune loi pour l’instant.</p>}
      {searching && (
        <label className="pn-search">
          <Icon name="search" size={18} />
          <input className="pn-input" type="search" value={query} placeholder="Chercher une loi" aria-label="Chercher une loi" onChange={(e) => setQuery(e.target.value)} />
        </label>
      )}
      <ul className="pn-staff-items pn-gov-list">
        {list.map((l) => (
          <li key={l.id}>
            <span className="pn-player-names"><strong>{l.number} {l.title}</strong><small>{l.codeLabel}{lawPenalty(l) ? `. ${lawPenalty(l)}` : ''}. {l.official ? 'Écrite par le staff' : `Signée par ${l.signedBy}`}</small></span>
            <span className="pn-gov-row-actions">
              <button type="button" className="pn-mini" aria-label={`Lire ${l.number}`} onClick={() => setOpen({ read: l })}>Lire</button>
              {can.laws && <button type="button" className="pn-mini" aria-label={`Modifier ${l.number}`} onClick={() => setOpen({ edit: l })}>Modifier</button>}
              {can.laws && <button type="button" className="pn-mini is-danger" aria-label={`Annuler ${l.number}`} onClick={() => setOpen({ end: l })}>Annuler</button>}
            </span>
          </li>
        ))}
      </ul>
      {open?.read && <Dialog title={`Loi ${open.read.number}`} icon="gavel" wide onClose={close}><LawDocument l={open.read} /></Dialog>}
      {open && 'edit' in open && <Editor law={open.edit} data={data} save={save} onClose={close} />}
      {open?.end && (
        <ConfirmDialog title={`Annuler ${open.end.number} ?`} tone="danger" motif="required" motifPlaceholder="Pourquoi ? (les joueurs le lisent)" confirmLabel="Annuler la loi" onClose={close} onConfirm={async (motif) => { await save(() => staffGovRepeal(open.end.id, motif)); close() }}>
          <p>{open.end.title}. Elle ne s’applique plus tout de suite, et les joueurs la voient dans les anciennes lois avec ton motif.</p>
        </ConfirmDialog>
      )}
    </section>
  )
}

function Editor({ law, data, save, onClose }) {
  const { codes, limits } = data
  const [form, setForm] = useState({ code: law?.code || codes[0].id, title: law?.title || '', body: law?.body || '', fine: String(law?.fine || ''), jail: String(law?.jail || '') })
  const [tell, setTell] = useState(!law)
  const [keep, setKeep] = useState(false)
  const [view, setView] = useState('write') // téléphone : écrire ou aperçu
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const setNumber = (key) => (e) => {
    const n = e.target.value.replace(/\D/g, '').slice(0, 6)
    setForm({ ...form, [key]: n && String(Math.min(limits[key], Number(n))) })
  }
  const values = { ...form, fine: Number(form.fine), jail: Number(form.jail) }
  const send = async () => {
    setBusy(true)
    setError('')
    try {
      await save(() => staffGovLaw({ ...values, lawId: law?.id, keep, tell }))
      onClose()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog title={law ? `Modifier ${law.number}` : 'Ajouter une loi'} icon="gavel" wide busy={busy} onClose={onClose}
      footer={(
        <>
          <button type="button" className="pn-ghost-button" disabled={busy} onClick={onClose}>Fermer</button>
          <button type="button" className="pn-button" disabled={busy || form.title.trim().length < 3 || form.body.trim().length < 10} onClick={send}>{busy ? 'Un instant…' : law ? 'Enregistrer' : 'Publier la loi'}</button>
        </>
      )}>
      <div className={`pn-law-editor is-${view}`}>
        <div className="pn-law-switch" role="group" aria-label="Affichage">
          <button type="button" className={`pn-mini ${view === 'write' ? 'is-on' : ''}`} aria-pressed={view === 'write'} onClick={() => setView('write')}>Écrire</button>
          <button type="button" className={`pn-mini ${view === 'see' ? 'is-on' : ''}`} aria-pressed={view === 'see'} onClick={() => setView('see')}>Aperçu</button>
        </div>
        <div className="pn-law-fields">
          {!law && (
            <label className="pn-input-wrap"><span className="pn-input-label">Code</span>
              <select className="pn-input" value={form.code} onChange={set('code')}>{codes.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
            </label>
          )}
          <label className="pn-input-wrap"><span className="pn-input-label">Titre</span><input className="pn-input" value={form.title} maxLength={limits.title} placeholder="Vol à main armée" onChange={set('title')} /></label>
          <label className="pn-input-wrap"><span className="pn-input-label">Texte</span><textarea className="pn-input" rows={11} maxLength={limits.body} value={form.body} onChange={set('body')} /></label>
          <p className="pn-muted">La mise en page se fait toute seule. Commence une ligne par « 1. » ou « a) » pour une liste, ou par « Article 1 » pour un intertitre.</p>
          <div className="pn-law-numbers">
            <label className="pn-input-wrap"><span className="pn-input-label">Amende ($)</span><input className="pn-input" inputMode="numeric" value={form.fine} placeholder="0" onChange={setNumber('fine')} /></label>
            <label className="pn-input-wrap"><span className="pn-input-label">Cellule (minutes)</span><input className="pn-input" inputMode="numeric" value={form.jail} placeholder="0" onChange={setNumber('jail')} /></label>
          </div>
          <label className="pn-law-check"><input type="checkbox" checked={tell} onChange={(e) => setTell(e.target.checked)} /> Prévenir les joueurs en jeu</label>
          {law && <label className="pn-law-check"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> Garder l’ancien texte dans les anciennes lois</label>}
          {error && <p className="pn-dialog-error" role="alert">{error}</p>}
        </div>
        <div className="pn-law-preview">
          <LawDocument l={{ ...values, codeLabel: codes.find((c) => c.id === form.code)?.label || '', number: law?.number || '', official: law ? law.official : true, signedBy: law?.signedBy, signedAt: law?.signedAt || null }} />
        </div>
      </div>
    </Dialog>
  )
}
