import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '../icons'
import { createCharacter, documentUrl, previewCharacter, shrinkPhoto } from '../panelApi'
import FloatingViewer from '../viewer/FloatingViewer'
import './CharacterPage.css'

/* =========================================
   PERSONNAGE
   - Pas encore de personnage : formulaire (mêmes champs et limites que
     /personnage) avec l'aperçu des vrais papiers dessinés par le bot.
   - Personnage créé : ses papiers, à voir en grand.
   ========================================= */

const EMPTY = { firstName: '', lastName: '', sex: '', age: '', nationality: '', birthplace: '' }

const TEXT_FIELDS = [
  { key: 'firstName', label: 'Prénom', icon: 'user', placeholder: 'ex. Lenzo' },
  { key: 'lastName', label: 'Nom', icon: 'user', placeholder: 'ex. Martinez' },
  { key: 'nationality', label: 'Nationalité', icon: 'globe', placeholder: 'ex. Américaine' },
  { key: 'birthplace', label: 'Lieu de naissance', icon: 'pin', placeholder: 'ex. Vice City' },
]

// Limites de /personnage, au cas où le serveur ne les envoie pas
// (bot pas encore redémarré avec la dernière version). Le serveur revérifie toujours.
const DEFAULT_RULES = {
  limits: {
    firstName: { min: 2, max: 20 },
    lastName: { min: 2, max: 20 },
    nationality: { min: 2, max: 24 },
    birthplace: { min: 2, max: 30 },
    age: { min: 18, max: 99 },
  },
  sexes: ['Homme', 'Femme'],
  photoMax: 8 * 1024 * 1024,
}

const DOCS = [
  { kind: 'carte_identite', key: 'idCard', label: 'Carte d’identité' },
  { kind: 'permis', key: 'licence', label: 'Permis de conduire' },
]

// Comme le bot : espaces nettoyés, première lettre en majuscule
const capitalize = (text) => {
  const t = text.replace(/s+/g, ' ').trim()
  return t.charAt(0).toUpperCase() + t.slice(1)
}

// Même vérification que le serveur (le serveur revérifie de toute façon)
function fieldErrors(fields, rules) {
  const errors = {}
  for (const { key, label } of TEXT_FIELDS) {
    const { min, max } = rules.limits[key]
    const length = fields[key].replace(/\s+/g, ' ').trim().length
    if (length < min || length > max) errors[key] = `${label} : entre ${min} et ${max} caractères.`
  }
  if (!rules.sexes.includes(fields.sex)) errors.sex = 'Choisis le sexe.'
  const age = Number(fields.age)
  const { min, max } = rules.limits.age
  if (!Number.isInteger(age) || age < min || age > max) errors.age = `Âge : entre ${min} et ${max} ans.`
  return errors
}

/* ---------- Papiers déjà créés ---------- */

function MyDocuments({ me, onOpen, justCreated }) {
  // Juste après la création : la carte d'identité s'affiche tout de suite en grand
  const [open, setOpen] = useState(justCreated ? DOCS[0] : null)
  const close = useCallback(() => setOpen(null), [])
  const c = me.character
  return (
    <section className="pn-page">
      <header className="pn-page-head">
        <h1 className="pn-title pn-title-sm">
          <Icon name="idcard" size={28} />
          Mes papiers
        </h1>
      </header>

      <p className="pn-char-identity">
        <Icon name="user" size={18} />
        {c.fullName} · {c.sex} · {c.age} ans · {c.nationality} · né(e) à {c.birthplace}
      </p>

      <div className="pn-char-docs">
        {DOCS.map((doc) => (
          <button key={doc.kind} type="button" className="pn-char-doc" onClick={() => setOpen(doc)}>
            <img src={documentUrl(doc.kind, c.createdAt)} alt={doc.label} />
            <span>
              <Icon name={doc.kind === 'permis' ? 'card' : 'idcard'} size={16} />
              {doc.label}
            </span>
          </button>
        ))}
      </div>

      {!me.phone && (
        <div className="pn-char-next">
          <Icon name="phone" size={22} />
          <p>
            Prochaine étape : tape <code>/telephone</code> sur le Discord After Story pour activer ton téléphone. Il
            s’ouvrira ensuite depuis le panel.
          </p>
        </div>
      )}
      <p className="pn-footnote">
        Ton personnage ne se modifie pas. En cas d’erreur, demande un reset au staff.{' '}
        <button type="button" className="pn-link" onClick={() => onOpen('inventory')}>
          Voir mon inventaire
        </button>
      </p>

      {open && (
        <FloatingViewer
          wide
          visual={<img src={documentUrl(open.kind, c.createdAt)} alt={open.label} />}
          title={open.label}
          subtitle={justCreated && open === DOCS[0] ? 'Ton personnage est créé !' : c.fullName}
          onClose={close}
        />
      )}
    </section>
  )
}

/* ---------- Formulaire de création ---------- */

function CharacterForm({ me, onCreated }) {
  const rules = me.characterRules?.limits ? me.characterRules : DEFAULT_RULES
  const [fields, setFields] = useState(EMPTY)
  const [touched, setTouched] = useState({})
  const [photo, setPhoto] = useState(null) // data URL déjà réduite
  const [photoError, setPhotoError] = useState('')
  const [preview, setPreview] = useState(null) // { idCard, licence }
  const [previewBusy, setPreviewBusy] = useState(false)
  const [previewError, setPreviewError] = useState('')
  const [showDoc, setShowDoc] = useState('idCard')
  const [confirm, setConfirm] = useState(false)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const fileInput = useRef(null)

  const errors = fieldErrors(fields, rules)
  const valid = Object.keys(errors).length === 0
  const ready = valid && Boolean(photo)

  const set = (key, value) => setFields((current) => ({ ...current, [key]: value }))
  const touch = (key) => setTouched((current) => ({ ...current, [key]: true }))

  /* Aperçu en direct : les vrais papiers, redessinés par le bot 0,7 s après la dernière frappe */
  const requestId = useRef(0)
  useEffect(() => {
    if (!valid) return undefined
    const id = ++requestId.current
    const timer = setTimeout(() => {
      setPreviewBusy(true)
      previewCharacter({ ...fields, age: Number(fields.age), photo })
        .then((docs) => {
          if (id !== requestId.current) return
          setPreview(docs)
          setPreviewError('')
        })
        .catch((e) => id === requestId.current && setPreviewError(e.message))
        .finally(() => id === requestId.current && setPreviewBusy(false))
    }, 700)
    return () => clearTimeout(timer)
  }, [fields, photo, valid])

  const pickPhoto = async (file) => {
    if (!file) return
    setPhotoError('')
    if (file.size > rules.photoMax) return setPhotoError('Photo trop lourde (8 Mo maximum).')
    try {
      setPhoto(await shrinkPhoto(file))
    } catch (e) {
      setPhotoError(e.message)
    }
  }

  const submit = (event) => {
    event.preventDefault()
    setTouched({ firstName: true, lastName: true, nationality: true, birthplace: true, sex: true, age: true })
    if (!photo) setPhotoError('Ajoute une photo de ton personnage.')
    if (ready) setConfirm(true)
  }

  const create = async () => {
    setCreating(true)
    setError('')
    try {
      onCreated(await createCharacter({ ...fields, age: Number(fields.age), photo }))
    } catch (e) {
      setError(e.message)
      setConfirm(false)
    } finally {
      setCreating(false)
    }
  }

  const fieldError = (key) => touched[key] && errors[key]

  return (
    <section className="pn-page">
      <header className="pn-page-head">
        <h1 className="pn-title pn-title-sm">
          <Icon name="idcard" size={28} />
          Crée ton personnage
        </h1>
      </header>
      <p className="pn-char-intro">
        <Icon name="spark" size={16} />
        Une seule fois : ta carte d’identité et ton permis sont dessinés à partir de ces informations, puis rangés dans ton
        inventaire.
      </p>

      <div className="pn-char-layout">
        <form className="pn-char-form" onSubmit={submit} noValidate>
          {/* Photo */}
          <div
            className={`pn-photo ${photo ? 'has-photo' : ''}`}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              pickPhoto(e.dataTransfer.files?.[0])
            }}
          >
            <button type="button" className="pn-photo-drop" onClick={() => fileInput.current?.click()}>
              {photo ? (
                <img src={photo} alt="Photo du personnage" />
              ) : (
                <span className="pn-photo-empty">
                  <Icon name="camera" size={34} />
                  Ajouter une photo
                </span>
              )}
            </button>
            <div className="pn-photo-text">
              <strong>
                <Icon name="camera" size={16} />
                Photo du personnage
              </strong>
              <span>PNG, JPG ou WebP, 8 Mo max. Elle est recadrée comme sur Discord.</span>
              {photo && (
                <button type="button" className="pn-link" onClick={() => fileInput.current?.click()}>
                  Changer de photo
                </button>
              )}
              {photoError && <span className="pn-field-error">{photoError}</span>}
            </div>
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={(e) => {
                pickPhoto(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </div>

          <div className="pn-fields">
            {TEXT_FIELDS.map(({ key, label, icon, placeholder }) => (
              <label key={key} className={`pn-field ${fieldError(key) ? 'is-invalid' : ''}`}>
                <span className="pn-field-label">
                  <Icon name={icon} size={16} />
                  {label}
                </span>
                <input
                  type="text"
                  value={fields[key]}
                  maxLength={rules.limits[key].max}
                  placeholder={placeholder}
                  autoComplete="off"
                  onChange={(e) => set(key, e.target.value)}
                  onBlur={() => touch(key)}
                />
                {fieldError(key) && <span className="pn-field-error">{errors[key]}</span>}
              </label>
            ))}

            <div className={`pn-field ${fieldError('sex') ? 'is-invalid' : ''}`}>
              <span className="pn-field-label">
                <Icon name="user" size={16} />
                Sexe
              </span>
              <div className="pn-segment" role="radiogroup" aria-label="Sexe">
                {rules.sexes.map((sex) => (
                  <button
                    key={sex}
                    type="button"
                    role="radio"
                    aria-checked={fields.sex === sex}
                    className={fields.sex === sex ? 'is-on' : ''}
                    onClick={() => {
                      set('sex', sex)
                      touch('sex')
                    }}
                  >
                    {sex}
                  </button>
                ))}
              </div>
              {fieldError('sex') && <span className="pn-field-error">{errors.sex}</span>}
            </div>

            <label className={`pn-field ${fieldError('age') ? 'is-invalid' : ''}`}>
              <span className="pn-field-label">
                <Icon name="cake" size={16} />
                Âge
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={rules.limits.age.min}
                max={rules.limits.age.max}
                value={fields.age}
                placeholder={`${rules.limits.age.min} à ${rules.limits.age.max}`}
                onChange={(e) => set('age', e.target.value)}
                onBlur={() => touch('age')}
              />
              {fieldError('age') && <span className="pn-field-error">{errors.age}</span>}
            </label>
          </div>

          {error && <p className="pn-error-box">{error}</p>}

          <button type="submit" className="pn-button pn-char-submit">
            <Icon name="check" size={18} />
            Créer mon personnage
          </button>
        </form>

        {/* Aperçu des vrais papiers */}
        <aside className="pn-char-preview">
          <div className="pn-preview-tabs" role="tablist">
            {DOCS.map((doc) => (
              <button
                key={doc.key}
                type="button"
                role="tab"
                aria-selected={showDoc === doc.key}
                className={showDoc === doc.key ? 'is-on' : ''}
                onClick={() => setShowDoc(doc.key)}
              >
                {doc.label}
              </button>
            ))}
          </div>
          <div className={`pn-preview-card ${previewBusy ? 'is-busy' : ''}`}>
            {preview ? (
              <img src={preview[showDoc]} alt={`Aperçu : ${DOCS.find((d) => d.key === showDoc).label}`} />
            ) : (
              <span className="pn-preview-empty">
                <Icon name="eye" size={30} />
                Remplis le formulaire : l’aperçu de tes papiers s’affiche ici.
              </span>
            )}
            {previewBusy && <span className="pn-preview-spinner" aria-label="Aperçu en cours" />}
          </div>
          {previewError && <p className="pn-field-error">{previewError}</p>}
          <p className="pn-preview-note">
            <Icon name="eye" size={14} />
            Aperçu dessiné par le bot, exactement comme sur Discord.
          </p>
        </aside>
      </div>

      {confirm && (
        <div className="pn-confirm" role="dialog" aria-modal="true" onClick={() => !creating && setConfirm(false)}>
          <div className="pn-confirm-box" onClick={(e) => e.stopPropagation()}>
            <Icon name="idcard" size={34} />
            <h2>
              Créer {capitalize(fields.firstName)} {capitalize(fields.lastName)} ?
            </h2>
            <p>Ton personnage ne pourra plus être modifié. Seul le staff peut le réinitialiser.</p>
            <div className="pn-confirm-actions">
              <button type="button" className="pn-button pn-button-ghost" onClick={() => setConfirm(false)} disabled={creating}>
                Vérifier encore
              </button>
              <button type="button" className="pn-button" onClick={create} disabled={creating}>
                <Icon name="check" size={18} />
                {creating ? 'Création…' : 'Oui, créer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

function CharacterPage({ me, onCreated, onOpen }) {
  const [justCreated, setJustCreated] = useState(false)
  if (me.character) return <MyDocuments me={me} onOpen={onOpen} justCreated={justCreated} />
  return (
    <CharacterForm
      me={me}
      onCreated={(next) => {
        setJustCreated(true)
        onCreated(next)
      }}
    />
  )
}

export default CharacterPage
