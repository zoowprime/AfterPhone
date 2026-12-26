import { useRef, useState } from 'react'
import { contactName, imageFileToAvatar, normalizeNumber } from './phoneService'
import {
  ServiceIcon,
  AirDropIcon,
  ChevronLeftIcon,
  MessageIcon,
  PhoneIcon,
  ShareIcon,
  StarIcon,
} from './PhoneIcons'

/* =========================================
   AVATAR : photo ou initiales sur fond gris
   ========================================= */

// picture : photo de profil ou Memoji envoyé par le serveur (passe avant celle du contact)
export function Avatar({ contact, picture, size = 40 }) {
  const photo = picture || contact?.photo
  const initials = `${contact?.firstName?.[0] || ''}${contact?.lastName?.[0] || ''}`.toUpperCase()
  if (contact?.service) {
    return (
      <span className={`ph-avatar is-${contact.service}`} style={{ width: size, height: size }}>
        <ServiceIcon service={contact.service} size={size * 0.58} />
      </span>
    )
  }
  return (
    <span className="ph-avatar" style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {photo ? (
        <img src={photo} alt="" />
      ) : initials ? (
        initials
      ) : (
        <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} aria-hidden="true">
          <circle cx="12" cy="8.5" r="4.5" fill="currentColor" />
          <path d="M3.5 22c1-4.6 4.4-7 8.5-7s7.5 2.4 8.5 7Z" fill="currentColor" />
        </svg>
      )}
    </span>
  )
}

/* =========================================
   FICHE CONTACT (aussi utilisée pour « Ma fiche »)
   ========================================= */

export function ContactDetail({
  contact,
  isMe = false,
  backLabel,
  onBack,
  onEdit,
  onCall,
  onToggleFavorite,
  onAirDrop,
  onMessage,
}) {
  return (
    <div className="ph-detail">
      <div className="ph-detail-nav">
        <button type="button" className="ph-back-button" onClick={onBack}>
          <ChevronLeftIcon /> {backLabel}
        </button>
        <button type="button" className="ph-text-button" onClick={onEdit}>
          Modifier
        </button>
      </div>

      <div className="ph-detail-hero">
        <Avatar contact={contact} size={104} />
        <h1 className="ph-detail-name">
          {isMe && contactName(contact) === contact.phone ? 'Ma fiche' : contactName(contact)}
        </h1>
        {contact.company && <span className="ph-detail-company">{contact.company}</span>}
      </div>

      {!isMe && (
        <div className="ph-detail-actions">
          <button
            type="button"
            onClick={() => onMessage(contact.phone)}
          >
            <MessageIcon />
            <span>message</span>
          </button>
          <button type="button" onClick={() => onCall(contact.phone)}>
            <PhoneIcon size={22} />
            <span>appel</span>
          </button>
          <button type="button" onClick={onAirDrop}>
            <ShareIcon />
            <span>partager</span>
          </button>
        </div>
      )}

      <div className="ph-card">
        <button
          type="button"
          className="ph-field"
          onClick={() => !isMe && onCall(contact.phone)}
          disabled={isMe}
        >
          <span className="ph-field-label">{isMe ? 'mon numéro' : 'mobile'}</span>
          <span className="ph-field-value is-link">{contact.phone}</span>
        </button>
      </div>

      {contact.email && (
        <div className="ph-card">
          <div className="ph-field">
            <span className="ph-field-label">e-mail</span>
            <span className="ph-field-value is-link">{contact.email}</span>
          </div>
        </div>
      )}

      {contact.address && (
        <div className="ph-card">
          <div className="ph-field">
            <span className="ph-field-label">adresse</span>
            <span className="ph-field-value">{contact.address}</span>
          </div>
        </div>
      )}

      <div className="ph-card">
        {isMe && (
          <button type="button" className="ph-card-action" onClick={onAirDrop}>
            <AirDropIcon size={20} />
            Partager ma fiche (AirDrop)
          </button>
        )}
        {!isMe && (
          <button type="button" className="ph-card-action" onClick={onToggleFavorite}>
            <StarIcon size={20} filled={contact.favorite} />
            {contact.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          </button>
        )}
      </div>
    </div>
  )
}

/* =========================================
   ÉDITION / NOUVEAU CONTACT / MA FICHE
   Affiché dans une feuille qui monte du bas.
   ========================================= */

export function ContactEditor({ initial, isMe = false, isNew = false, onCancel, onSave, onDelete }) {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    address: '',
    photo: null,
    ...initial,
  })
  // Les 4 derniers chiffres du numéro (le 555 est implicite)
  const [digits, setDigits] = useState(() =>
    String(initial?.phone || '').replace(/\D/g, '').slice(-4),
  )
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [photoMenu, setPhotoMenu] = useState(false)
  const fileRef = useRef(null)

  // Sans photo : on choisit directement. Avec photo : menu Changer / Supprimer.
  const photoTap = () => (form.photo ? setPhotoMenu(true) : fileRef.current?.click())

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // permet de rechoisir la même photo
    if (!file) return
    try {
      const photo = await imageFileToAvatar(file)
      setForm((f) => ({ ...f, photo }))
    } catch {
      setError("Impossible de lire cette image")
    }
  }

  const hasContent = isMe || form.firstName || form.lastName || digits

  const save = () => {
    if (!isMe) {
      const phone = normalizeNumber(digits)
      if (!phone) {
        setError('Entrez les 4 chiffres du numéro (555-XXXX)')
        return
      }
      onSave({ ...form, phone })
    } else {
      onSave(form)
    }
  }

  return (
    <div className="ph-editor">
      <div className="ph-sheet-header">
        <button type="button" className="ph-text-button" onClick={onCancel}>
          Annuler
        </button>
        <span className="ph-sheet-title">
          {isMe ? 'Ma fiche' : isNew ? 'Nouveau contact' : ''}
        </span>
        <button
          type="button"
          className="ph-text-button is-bold"
          disabled={!hasContent}
          onClick={save}
        >
          OK
        </button>
      </div>

      <div className="ph-editor-scroll">
        <div className="ph-editor-photo">
          <button type="button" className="ph-editor-avatar" onClick={photoTap}>
            <Avatar contact={form} size={120} />
          </button>
          <button type="button" className="ph-text-button is-small" onClick={photoTap}>
            {form.photo ? 'Modifier' : 'Ajouter une photo'}
          </button>
          {/* Sur téléphone : propose l'appareil photo ou la galerie.
              Sur PC : ouvre l'explorateur de fichiers. */}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickPhoto} />
        </div>

        <div className="ph-card ph-form-card">
          <input placeholder="Prénom" value={form.firstName} onChange={set('firstName')} />
          <input placeholder="Nom" value={form.lastName} onChange={set('lastName')} />
        </div>

        <div className="ph-card ph-form-card">
          <div className="ph-form-line">
            {isMe ? (
              <span className="ph-form-readonly">{form.phone} · mon numéro</span>
            ) : (
              <>
                {/* Le préfixe 555 est fixe : on tape seulement 4 chiffres */}
                <span className="ph-form-prefix">555-</span>
                <input
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="Numéro (4 chiffres)"
                  value={digits}
                  onChange={(e) => {
                    setError('')
                    setDigits(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }}
                />
              </>
            )}
          </div>
        </div>
        {error && <p className="ph-form-error">{error}</p>}

        <div className="ph-card ph-form-card">
          <input type="email" placeholder="E-mail" value={form.email} onChange={set('email')} />
          <input placeholder="Adresse" value={form.address} onChange={set('address')} />
        </div>

        {onDelete && (
          <div className="ph-card">
            <button
              type="button"
              className="ph-card-action is-danger"
              onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
            >
              {confirmDelete ? 'Toucher encore pour confirmer' : 'Supprimer le contact'}
            </button>
          </div>
        )}
      </div>

      {/* Menu photo façon iOS : changer / supprimer / annuler */}
      {photoMenu && (
        <div className="ph-action-layer" onClick={() => setPhotoMenu(false)}>
          <div className="ph-action-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="ph-action-group">
              <button
                type="button"
                onClick={() => {
                  setPhotoMenu(false)
                  fileRef.current?.click()
                }}
              >
                Changer la photo
              </button>
              <button
                type="button"
                className="is-danger"
                onClick={() => {
                  setForm((f) => ({ ...f, photo: null }))
                  setPhotoMenu(false)
                }}
              >
                Supprimer la photo
              </button>
            </div>
            <div className="ph-action-group">
              <button type="button" className="is-bold" onClick={() => setPhotoMenu(false)}>
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* =========================================
   AIRDROP : envoyer une fiche à 555-XXXX
   ========================================= */

export function AirDropSender({ card, isMyCard, onCancel, onSend }) {
  const [digits, setDigits] = useState('')
  const valid = digits.length === 4

  return (
    <div className="ph-editor">
      <div className="ph-sheet-header">
        <button type="button" className="ph-text-button" onClick={onCancel}>
          Annuler
        </button>
        <span className="ph-sheet-title">AirDrop</span>
        <button
          type="button"
          className="ph-text-button is-bold"
          disabled={!valid}
          onClick={() => onSend(`555-${digits}`)}
        >
          Envoyer
        </button>
      </div>

      <div className="ph-airdrop">
        <div className="ph-airdrop-waves">
          <Avatar contact={card} size={84} />
        </div>
        <p className="ph-airdrop-what">
          {isMyCard ? 'Ma fiche' : contactName(card)} · {card.phone}
        </p>

        <label className="ph-airdrop-input">
          <span>555-</span>
          <input
            inputMode="numeric"
            autoFocus
            maxLength={4}
            placeholder="XXXX"
            value={digits}
            onChange={(e) => setDigits(e.target.value.replace(/\D/g, '').slice(0, 4))}
            onKeyDown={(e) => e.key === 'Enter' && valid && onSend(`555-${digits}`)}
          />
        </label>
        <p className="ph-airdrop-help">
          Entrez les 4 derniers chiffres du joueur à qui envoyer la fiche.
        </p>

      </div>
    </div>
  )
}

/* =========================================
   CHOIX D'UN CONTACT (pour les favoris)
   ========================================= */

export function ContactPicker({ contacts, onCancel, onPick }) {
  const list = contacts.filter((c) => !c.favorite)
  return (
    <div className="ph-editor">
      <div className="ph-sheet-header">
        <button type="button" className="ph-text-button" onClick={onCancel}>
          Annuler
        </button>
        <span className="ph-sheet-title">Ajouter un favori</span>
        <span />
      </div>
      <div className="ph-editor-scroll">
        {list.length === 0 ? (
          <div className="ph-empty">
            <p>Aucun contact à ajouter</p>
          </div>
        ) : (
          <ul className="ph-list ph-list-inset">
            {list.map((c) => (
              <li key={c.id} className="ph-row">
                <button type="button" className="ph-row-main" onClick={() => onPick(c)}>
                  <Avatar contact={c} size={36} />
                  <span className="ph-row-text">
                    <span className="ph-row-title">{contactName(c)}</span>
                    <span className="ph-row-sub">{c.phone}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
