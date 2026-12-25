import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../icons'
import { Dialog } from '../common/Dialog'
import { addMapPoint, editMapPoint, removeMapPhoto, sendMapPhoto } from '../panelApi'
import { CATEGORIES, OFFICIAL } from './categories'

/* Ajouter un lieu (spot = l'endroit choisi) ou modifier une icône (point).
   Entreprise : le nom et ouvert / fermé viennent de l'entreprise, on ne les écrit pas ici. */

const STATES = [
  ['', 'Sans statut'],
  ['open', 'Ouvert'],
  ['closed', 'Fermé'],
]

export default function MapForm({ point, spot, link: firstLink = '', data, onClose, onSaved }) {
  const { staff, mine, companies, limits } = data
  // Ce que l'on peut placer : le staff choisit, le patron n'a que son entreprise
  const choices = staff ? companies : mine ? [mine] : []
  const [link, setLink] = useState(point ? point.link || '' : firstLink)
  const company = choices.find((c) => c.link === link)
  const [name, setName] = useState(point?.name || '')
  const [category, setCategory] = useState(point?.category || company?.category || 'company')
  const [state, setState] = useState(point && !point.link ? point.state : '')
  const [description, setDescription] = useState(point?.description || '')
  const [file, setFile] = useState(null)
  const [dropPhoto, setDropPhoto] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Icône déjà créée, mais la photo n'est pas passée : on réessaie sans créer l'icône deux fois
  const [savedId, setSavedId] = useState(point?.id || null)

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])
  const picture = preview || (!dropPhoto && point?.photo) || null

  const official = staff ? OFFICIAL : [point?.category, mine?.category]
  const icons = Object.entries(CATEGORIES).filter(([id]) => id !== 'atm' || staff).filter(([id]) => !OFFICIAL.includes(id) || official.includes(id))

  const chooseLink = (next) => {
    setLink(next)
    const found = choices.find((c) => c.link === next)
    if (found) setCategory(found.category)
  }

  const save = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    const fields = { category, description, ...(link ? {} : { name, state }) }
    let id = savedId
    try {
      let answer = id ? await editMapPoint(id, fields) : await addMapPoint({ ...fields, ...spot, link: link || undefined })
      id = answer.id
      setSavedId(id)
      const { message } = answer
      if (file) answer = await sendMapPhoto(id, file)
      else if (dropPhoto && point?.photo) answer = await removeMapPhoto(id)
      onSaved({ ...answer, message, id })
    } catch (e) {
      setError(id && !point ? `Le lieu est sur la carte, mais pas la photo : ${e.message}` : e.message)
      setBusy(false)
    }
  }

  const title = point ? `Modifier ${point.name}` : company ? `Placer ${company.name}` : 'Ajouter un lieu'
  return (
    <Dialog
      title={title}
      icon={CATEGORIES[category].icon}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="submit" form="pn-map-form" className="pn-button" disabled={busy}>
            {busy ? 'Un instant…' : point ? 'Enregistrer' : 'Mettre sur la carte'}
          </button>
        </>
      }
    >
      <form id="pn-map-form" className="pn-map-form" onSubmit={save}>
        {!point && staff && (
          <label className="pn-input-wrap">
            <span className="pn-input-label">Quoi ?</span>
            <select className="pn-input" value={link} disabled={Boolean(savedId)} onChange={(e) => chooseLink(e.target.value)}>
              <option value="">Un lieu (nom libre)</option>
              {companies.map((c) => (
                <option key={c.link} value={c.link}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {!link && (
          <>
            <label className="pn-input-wrap">
              <span className="pn-input-label">Nom</span>
              <input className="pn-input" required minLength={2} maxLength={limits.name} value={name} onChange={(e) => setName(e.target.value)} placeholder="Mairie, commissariat…" />
            </label>
            <div className="pn-input-wrap">
              <span className="pn-input-label">Statut</span>
              <div className="pn-map-segment" role="group" aria-label="Statut">
                {STATES.map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={state === id} onClick={() => setState(id)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        {link && <p className="pn-map-hint">Ouvert ou fermé : la carte suit tout seul le service de l’entreprise.</p>}

        <div className="pn-input-wrap">
          <span className="pn-input-label">Photo du bâtiment, prise dans le jeu</span>
          <label className={`pn-map-upload ${picture ? 'has-photo' : ''}`}>
            {picture ? <img src={picture} alt="Aperçu du bâtiment" /> : <Icon name="camera" size={30} />}
            <span>{picture ? 'Changer la photo' : 'Choisir une image'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                if (e.target.files[0]) {
                  setFile(e.target.files[0])
                  setDropPhoto(false)
                }
                e.target.value = ''
              }}
            />
          </label>
          {picture && (
            <button
              type="button"
              className="pn-mini"
              onClick={() => {
                setFile(null)
                setDropPhoto(true)
              }}
            >
              Enlever la photo
            </button>
          )}
        </div>

        <label className="pn-input-wrap">
          <span className="pn-input-label">Description</span>
          <textarea className="pn-input" rows={4} maxLength={limits.description} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={company?.activity || point?.activity || 'Ce qu’on y trouve, comment entrer…'} />
        </label>

        <div className="pn-input-wrap">
          <span className="pn-input-label">Icône : {CATEGORIES[category].label}</span>
          <div className="pn-map-icons" role="group" aria-label="Icône">
            {icons.map(([id, c]) => (
              <button key={id} type="button" aria-pressed={category === id} aria-label={c.label} title={c.label} onClick={() => setCategory(id)}>
                <Icon name={c.icon} size={28} />
              </button>
            ))}
          </div>
        </div>
        {error && (
          <p className="pn-dialog-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  )
}
