import { useEffect, useRef, useState } from 'react'
import './Settings.css'
import { contactName, getMyCard, saveMyCard } from '../Phone/phoneService'
import * as settings from './settingsService'
import { CUSTOM_ID, WALLPAPERS, customWallpaper, wallpaperById } from './wallpapers'
import WallpaperCropper from './WallpaperCropper'
import { RINGTONES, playRingtone } from './ringtones'
import { DEFAULT_AVATAR, OPTIONS, avatarDataUrl, avatarToPng, randomAvatar } from './avatar'

/* ---------- Petites icônes ---------- */

const Chevron = () => (
  <svg className="st-chevron" viewBox="0 0 8 14" aria-hidden="true">
    <path d="M1 1l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const BackButton = ({ onClick, label = 'Réglages' }) => (
  <button type="button" className="st-back" onClick={onClick}>
    <svg viewBox="0 0 12 20" aria-hidden="true">
      <path d="M10 2L2 10l8 8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    {label}
  </button>
)

const ICONS = {
  wallpaper: (
    <svg viewBox="0 0 24 24"><path d="M4 18l5-6 4 4 3-3 4 5z" fill="#fff" /><circle cx="15.5" cy="8" r="2" fill="#fff" /></svg>
  ),
  avatar: (
    <svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="4" fill="#fff" /><path d="M4.5 20c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5z" fill="#fff" /></svg>
  ),
  sounds: (
    <svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff" /><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" /></svg>
  ),
}

function Row({ icon, color, label, value, onClick }) {
  return (
    <button type="button" className="st-row" onClick={onClick}>
      <span className="st-row-icon" style={{ background: color }}>{icon}</span>
      <span className="st-row-label">{label}</span>
      {value && <span className="st-row-value">{value}</span>}
      <Chevron />
    </button>
  )
}

/* ---------- Aperçu d'un écran (mini téléphone) ---------- */

function ScreenPreview({ wallpaper, kind, onClick, label }) {
  return (
    <button type="button" className="st-preview" onClick={onClick}>
      <span className="st-preview-screen" style={{ backgroundImage: `url("${wallpaper.url}")` }}>
        {kind === 'lock' ? (
          <span className="st-preview-time">9:41</span>
        ) : (
          <span className="st-preview-apps">
            {Array.from({ length: 8 }, (_, i) => <i key={i} />)}
          </span>
        )}
      </span>
      <span className="st-preview-label">{label}</span>
    </button>
  )
}

/* ---------- Page : Fond d'écran ---------- */

function WallpaperPage({ choice, onChoose, onChoiceChange, onToast }) {
  // Fond touché : on demande où l'appliquer
  const [picked, setPicked] = useState(null)
  const [custom, setCustom] = useState(customWallpaper)
  const [cropSrc, setCropSrc] = useState(null) // photo en cours de recadrage
  const fileRef = useRef(null)

  const apply = (where) => {
    onChoose(where, picked.id)
    setPicked(null)
  }

  // Libère la photo d'origine quand on ferme le recadrage
  useEffect(() => () => cropSrc && URL.revokeObjectURL(cropSrc), [cropSrc])

  const pickFile = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      onToast('Ce fichier n’est pas une image')
      return
    }
    setPicked(null)
    setCropSrc(URL.createObjectURL(file))
  }

  const saveCrop = (dataUrl) => {
    setCropSrc(null)
    if (!settings.setCustomWallpaper(dataUrl)) {
      onToast('Stockage plein : photo non enregistrée')
      return
    }
    const next = customWallpaper()
    setCustom(next)
    setPicked(next)
  }

  const removeCustom = () => {
    settings.setCustomWallpaper(null)
    setCustom(null)
    setPicked(null)
    // Les écrans qui l'utilisaient reprennent le fond After Story
    let next = settings.getWallpaperChoice()
    if (next.lock === CUSTOM_ID) next = settings.setWallpaper('lock', 'after-story')
    if (next.home === CUSTOM_ID) next = settings.setWallpaper('home', 'after-story')
    onChoiceChange(next)
    onToast('Photo supprimée')
  }

  const list = custom ? [custom, ...WALLPAPERS] : WALLPAPERS

  return (
    <div className="st-page-inner">
      <div className="st-previews">
        <ScreenPreview kind="lock" label="Verrouillé" wallpaper={wallpaperById(choice.lock)} />
        <ScreenPreview kind="home" label="Accueil" wallpaper={wallpaperById(choice.home)} />
      </div>

      <div className="st-group">
        <button type="button" className="st-row st-row-plain" onClick={() => fileRef.current?.click()}>
          <span className="st-row-label st-link">{custom ? 'Changer ma photo' : 'Choisir une photo…'}</span>
          <Chevron />
        </button>
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickFile} />

      <p className="st-section-title">Choisir un fond</p>
      <div className="st-wall-grid">
        {list.map((w) => (
          <button
            type="button"
            key={w.id}
            className={`st-wall ${choice.lock === w.id || choice.home === w.id ? 'is-used' : ''}`}
            onClick={() => setPicked(w)}
          >
            <span className="st-wall-image" style={{ backgroundImage: `url("${w.url}")` }} />
            <span className="st-wall-name">{w.name}</span>
          </button>
        ))}
      </div>
      <p className="st-footnote">
        Les dessins ajoutés dans le dossier des fonds d’écran apparaissent ici automatiquement.
      </p>

      {picked && (
        <div className="st-action-layer">
          <div className="st-action-backdrop" onClick={() => setPicked(null)} />
          <div className="st-action-sheet">
            <div className="st-action-group">
              <p className="st-action-title">Utiliser « {picked.name} » pour…</p>
              <button type="button" onClick={() => apply('lock')}>Écran verrouillé</button>
              <button type="button" onClick={() => apply('home')}>Écran d’accueil</button>
              <button type="button" onClick={() => apply('both')}>Les deux</button>
            </div>
            {picked.id === CUSTOM_ID && (
              <div className="st-action-group">
                <button type="button" className="is-danger" onClick={removeCustom}>Supprimer ma photo</button>
              </div>
            )}
            <div className="st-action-group">
              <button type="button" className="is-bold" onClick={() => setPicked(null)}>Annuler</button>
            </div>
          </div>
        </div>
      )}

      {cropSrc && <WallpaperCropper src={cropSrc} onCancel={() => setCropSrc(null)} onDone={saveCrop} />}
    </div>
  )
}

/* ---------- Page : Avatar ---------- */

const AVATAR_TABS = [
  { key: 'face', label: 'Visage' },
  { key: 'skin', label: 'Peau', colors: true },
  { key: 'hair', label: 'Cheveux' },
  { key: 'hairColor', label: 'Couleur', colors: true },
  { key: 'eyes', label: 'Yeux' },
  { key: 'mouth', label: 'Bouche' },
  { key: 'accessory', label: 'Accessoires' },
  { key: 'background', label: 'Fond', colors: true },
]

function AvatarPage({ onSaved }) {
  const [config, setConfig] = useState(() => settings.getAvatarConfig() || DEFAULT_AVATAR)
  const [tab, setTab] = useState('face')
  const [saving, setSaving] = useState(false)
  const current = AVATAR_TABS.find((t) => t.key === tab)
  const set = (key, value) => setConfig((c) => ({ ...c, [key]: value }))

  const useAsPhoto = async () => {
    setSaving(true)
    try {
      const photo = await avatarToPng(config)
      settings.saveAvatarConfig(config)
      saveMyCard({ photo })
      onSaved()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="st-page-inner st-avatar-page">
      <div className="st-avatar-stage">
        <img className="st-avatar-big" src={avatarDataUrl(config)} alt="Aperçu de l’avatar" />
        <button type="button" className="st-dice" onClick={() => setConfig(randomAvatar())}>
          🎲 Au hasard
        </button>
      </div>

      <div className="st-avatar-tabs" role="tablist">
        {AVATAR_TABS.map((t) => (
          <button
            type="button"
            role="tab"
            key={t.key}
            aria-selected={tab === t.key}
            className={tab === t.key ? 'is-active' : ''}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {current.colors ? (
        <div className="st-swatches">
          {OPTIONS[tab].map((color) => (
            <button
              type="button"
              key={color}
              className={`st-swatch ${config[tab] === color ? 'is-selected' : ''}`}
              style={{ background: color }}
              onClick={() => set(tab, color)}
              aria-label={color}
            />
          ))}
        </div>
      ) : (
        <div className="st-choices">
          {OPTIONS[tab].map((option) => (
            <button
              type="button"
              key={option.id}
              className={`st-choice ${config[tab] === option.id ? 'is-selected' : ''}`}
              onClick={() => set(tab, option.id)}
            >
              <img src={avatarDataUrl({ ...config, [tab]: option.id })} alt="" />
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      )}

      <button type="button" className="st-primary" onClick={useAsPhoto} disabled={saving}>
        {saving ? 'Enregistrement…' : 'Utiliser comme photo de Ma fiche'}
      </button>
      <p className="st-footnote">
        L’avatar devient ta photo dans Téléphone (Ma fiche) et sera envoyé avec ta fiche par AirDrop.
      </p>
    </div>
  )
}

/* ---------- Page : Sons ---------- */

function SoundsPage({ ringtone, onChoose }) {
  const stopRef = useRef(null)
  useEffect(() => () => stopRef.current?.(), [])

  const choose = (id) => {
    stopRef.current?.()
    stopRef.current = playRingtone(id)
    onChoose(id)
  }

  return (
    <div className="st-page-inner">
      <p className="st-section-title">Sonnerie</p>
      <div className="st-group">
        {RINGTONES.map((r) => (
          <button type="button" key={r.id} className="st-row st-row-plain" onClick={() => choose(r.id)}>
            <span className="st-row-label">{r.name}</span>
            {ringtone === r.id && <span className="st-check">✓</span>}
          </button>
        ))}
      </div>
      <p className="st-footnote">
        Touche une sonnerie pour l’écouter. Le son ne peut jouer que lorsque After Phone est ouvert
        dans le navigateur.
      </p>
    </div>
  )
}

/* ---------- Application ---------- */

const PAGES = {
  wallpaper: 'Fond d’écran',
  avatar: 'Avatar',
  sounds: 'Sons et sonneries',
}

function Settings() {
  const [myCard, setMyCard] = useState(getMyCard)
  const [choice, setChoice] = useState(settings.getWallpaperChoice)
  const [ringtone, setRingtoneState] = useState(settings.getRingtone)
  const [page, setPage] = useState(null)
  const [leaving, setLeaving] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    if (!toast) return undefined
    const id = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(id)
  }, [toast])

  const openPage = (name) => {
    setLeaving(false)
    setPage(name)
  }

  const name = contactName(myCard) === myCard.phone ? 'Ma fiche' : contactName(myCard)
  const ringName = RINGTONES.find((r) => r.id === ringtone)?.name

  return (
    <div className="st-app">
      <div className="st-scroll">
        <h1 className="st-large-title">Réglages</h1>

        <div className="st-group">
          <button type="button" className="st-profile" onClick={() => openPage('avatar')}>
            <span className="st-profile-photo">
              {myCard.photo ? <img src={myCard.photo} alt="" /> : ICONS.avatar}
            </span>
            <span className="st-profile-text">
              <span className="st-profile-name">{name}</span>
              <span className="st-profile-sub">{myCard.phone} · Créer mon avatar</span>
            </span>
            <Chevron />
          </button>
        </div>

        <div className="st-group">
          <Row icon={ICONS.wallpaper} color="#32ade6" label="Fond d’écran" onClick={() => openPage('wallpaper')} />
          <Row icon={ICONS.avatar} color="#af52de" label="Avatar" onClick={() => openPage('avatar')} />
          <Row icon={ICONS.sounds} color="#ff375f" label="Sons et sonneries" value={ringName} onClick={() => openPage('sounds')} />
        </div>

        <p className="st-footnote st-center">After Phone · After Story</p>
      </div>

      {page && (
        <div
          className={`st-page ${leaving ? 'is-leaving' : ''}`}
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget && leaving) setPage(null)
          }}
        >
          <div className="st-nav">
            <BackButton onClick={() => setLeaving(true)} />
            <span className="st-nav-title">{PAGES[page]}</span>
          </div>
          <div className="st-page-scroll">
            {page === 'wallpaper' && (
              <WallpaperPage
                choice={choice}
                onChoose={(where, id) => {
                  setChoice(settings.setWallpaper(where, id))
                  setToast('Fond d’écran appliqué')
                }}
                onChoiceChange={setChoice}
                onToast={setToast}
              />
            )}
            {page === 'avatar' && (
              <AvatarPage
                onSaved={() => {
                  setMyCard(getMyCard())
                  setToast('Photo de Ma fiche mise à jour')
                }}
              />
            )}
            {page === 'sounds' && (
              <SoundsPage
                ringtone={ringtone}
                onChoose={(id) => {
                  settings.setRingtone(id)
                  setRingtoneState(id)
                }}
              />
            )}
          </div>
        </div>
      )}

      {toast && <div className="st-toast" key={toast}>{toast}</div>}
    </div>
  )
}

export default Settings
