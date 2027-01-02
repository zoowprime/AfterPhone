import { useCallback, useEffect, useMemo, useState } from 'react'
import { ConfirmDialog, Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { staffEstate, staffEstateSave, staffEstateSettings, staffEstateTakeBack } from '../panelApi'
import PropertyImage from '../realestate/PropertyImage'
import NumbersCard from './NumbersCard'

/* =========================================
   STAFF → IMMOBILIER
   Tous les biens : valider ceux à vérifier en jeu, en ajouter (mode online…), modifier,
   retirer, reprendre à un joueur. Et les réglages (loyers, prix d'achat, délais).
   Lecture : Modérateur ; modification : Resp. staff et +.
   Règles : AfterBot src/realestate/realestate.js, liste de départ : properties.json.
   ========================================= */

const usd = (n) => `${n.toLocaleString('fr-FR')} $`
const plain = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const FILTERS = {
  check: { name: 'À vérifier', test: (p) => !p.confirmed && !p.hidden },
  ready: { name: 'Validés', test: (p) => p.confirmed && !p.hidden },
  taken: { name: 'Occupés', test: (p) => p.ownerKind === 'player' || p.tenant },
  hidden: { name: 'Retirés', test: (p) => p.hidden },
  all: { name: 'Tous', test: () => true },
}
const STEP = 40

export default function StaffEstate({ can, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('check')
  const [shown, setShown] = useState(STEP)
  const [editing, setEditing] = useState(null)
  const [taking, setTaking] = useState(null)
  const load = useCallback(() => {
    staffEstate()
      .then(setData)
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  const words = plain(query.trim())
  const list = useMemo(
    () => (data?.properties || []).filter((p) => FILTERS[filter].test(p) && (!words || plain(`${p.name} ${p.area} ${p.typeName} ${p.owner} ${p.tenant || ''}`).includes(words))),
    [data, filter, words],
  )
  if (error && !data) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>

  // Enregistre et relit ; l'erreur remonte à la fenêtre qui appelle
  const save = async (body) => {
    const out = await staffEstateSave(body)
    setData(out)
    onToast(out.message)
  }
  const quick = (body) => save(body).catch((e) => onToast(e.message))

  return (
    <>
      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="home" size={20} /> Biens immobiliers
          </h3>
          {can.company && <button type="button" className="pn-button" onClick={() => setEditing({})}><Icon name="plus" size={18} /> Ajouter un bien</button>}
        </header>
        <p className="pn-muted">Une agence ne peut acheter que les biens validés. « À vérifier » : une seule source dit qu’on peut y entrer. Va voir en jeu, puis valide ou retire.</p>
        <label className="pn-search">
          <Icon name="search" size={18} />
          <input className="pn-input" type="search" value={query} placeholder="Nom, quartier, propriétaire" onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="re-filters">
          {Object.entries(FILTERS).map(([id, f]) => (
            <button key={id} type="button" className={`pn-mini ${id === filter ? 'is-on' : ''}`} aria-pressed={id === filter}
              onClick={() => {
                setFilter(id)
                setShown(STEP)
              }}>
              {f.name} ({data.properties.filter(f.test).length})
            </button>
          ))}
        </div>
        {!list.length && <p className="pn-muted">Aucun bien ici.</p>}
        <ul className="pn-staff-items pn-registry re-staff">
          {list.slice(0, shown).map((p) => (
            <li key={p.id}>
              <PropertyImage p={p} />
              <span className="pn-player-names">
                <strong>{p.name}</strong>
                <small>
                  {p.typeName}, {p.area}, {usd(p.price)}, {p.maxSlots} cases. {p.owner}{p.tenant ? `, loué à ${p.tenant}` : ''}.
                  {p.note ? ` ${p.note}` : ''}
                </small>
              </span>
              {can.company && (
                <>
                  {!p.confirmed && !p.hidden && <button type="button" className="pn-mini" onClick={() => quick({ id: p.id, confirmed: true })}>Valider</button>}
                  <button type="button" className="pn-mini" onClick={() => quick({ id: p.id, hidden: !p.hidden })}>{p.hidden ? 'Remettre' : 'Retirer'}</button>
                  <button type="button" className="pn-mini" onClick={() => setEditing(p)}>Modifier</button>
                  {(p.ownerKind !== 'state' || p.tenant) && <button type="button" className="pn-mini is-danger" onClick={() => setTaking(p)}>Reprendre</button>}
                </>
              )}
            </li>
          ))}
        </ul>
        {list.length > shown && <button type="button" className="pn-mini" onClick={() => setShown(shown + STEP)}>Voir les {list.length - shown} autres</button>}
      </section>
      <NumbersCard theme="estate" icon="home" title="Réglages de l’immobilier" text="Ils s’appliquent tout de suite. Un bail en cours garde son loyer." list={data.settings.map((s) => ({ ...s, id: s.key }))} can={can.company}
        send={staffEstateSettings} onToast={onToast} onSaved={load} />

      {editing && <EditProperty p={editing} data={data} onClose={() => setEditing(null)} onSave={save} />}
      {taking && (
        <ConfirmDialog title={`Reprendre ${taking.name} ?`} tone="danger" motif="required" confirmLabel="Rendre au gouvernement" onClose={() => setTaking(null)}
          onConfirm={async (motif) => {
            const out = await staffEstateTakeBack(taking.id, motif)
            setData(out)
            onToast(out.message)
            setTaking(null)
          }}>
          <p>{taking.tenant || taking.owner} perd ce bien tout de suite, sans remboursement. Ses affaires restent à reprendre pendant quelques jours.</p>
        </ConfirmDialog>
      )}
    </>
  )
}

function EditProperty({ p, data, onSave, onClose }) {
  const fresh = !p.id
  const [v, setV] = useState({
    name: p.name || '', area: p.area || '', type: p.type || 'maison', price: p.price || '', slots: p.slots ?? '', kg: p.kg ?? '', places: p.places || '',
    description: p.description || '', note: p.note || '', confirmed: fresh || p.confirmed,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const type = data.types.find((t) => t.id === v.type)
  const field = (key) => ({ className: 'pn-input', value: v[key], onChange: (e) => setV({ ...v, [key]: e.target.value }) })
  const number = (key) => ({ ...field(key), inputMode: 'numeric', onChange: (e) => setV({ ...v, [key]: e.target.value.replace(/\D/g, '').slice(0, 8) }) })
  const save = async () => {
    setBusy(true)
    setError('')
    try {
      await onSave({ ...v, id: p.id, price: Number(v.price) })
      onClose()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog title={fresh ? 'Ajouter un bien' : 'Modifier le bien'} icon="home" onClose={onClose} busy={busy} wide
      footer={<button type="button" className="pn-button" disabled={busy} onClick={save}>Enregistrer</button>}>
      <div className="re-form">
        <label>Nom<input {...field('name')} maxLength={60} /></label>
        <label>Quartier<input {...field('area')} maxLength={40} list="re-areas" /></label>
        <datalist id="re-areas">{[...new Set(data.properties.map((x) => x.area))].sort().map((a) => <option key={a} value={a} />)}</datalist>
        <label>Type<select {...field('type')}>{data.types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <label>Valeur ($)<input {...number('price')} /></label>
        <label>Cases de stockage<input {...number('slots')} placeholder={`${type.slots} (selon le type)`} /></label>
        <label>Poids maximum (kg)<input {...number('kg')} placeholder={`${type.kg} (selon le type)`} /></label>
        <label>Places de garage<input {...number('places')} placeholder="0" /></label>
        <label className="is-check"><input type="checkbox" checked={v.confirmed} onChange={(e) => setV({ ...v, confirmed: e.target.checked })} /> Validé : on peut y entrer en jeu</label>
        <label className="is-full">Description pour les joueurs<textarea {...field('description')} rows={2} maxLength={300} /></label>
        <label className="is-full">Note du staff<textarea {...field('note')} rows={2} maxLength={300} /></label>
        {!fresh && <p className="pn-muted is-full">Photo : public/properties/{p.image}.webp</p>}
      </div>
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}
