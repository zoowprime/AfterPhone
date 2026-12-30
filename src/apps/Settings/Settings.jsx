import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import './Settings.css'
import { contactName, deleteMemoji, getMyCard, loadMemoji, saveMemoji, subscribe } from '../Phone/phoneService'
import * as settings from './settingsService'
import { CUSTOM_ID, WALLPAPERS, customWallpaper, wallpaperById } from './wallpapers'
import WallpaperCropper from './WallpaperCropper'
import { PAD_COLORS, useMyPad } from '../../system/tablet'
import { PAD_OPEN, isPad, tellPanel } from '../../system/handset'
import { RINGTONES, playRingtone } from './ringtones'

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
  pad: (
    <svg viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2.6" fill="none" stroke="#fff" strokeWidth="1.9" /><path d="M9.5 16h5" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" /></svg>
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

/* ---------- Page : Mon Memoji ---------- */

// L'éditeur 3D n'est chargé que quand on ouvre la page
const MemojiEditor = lazy(() => import('../../memoji/MemojiEditor'))

function MemojiPage() {
  const [memoji, setMemoji] = useState(null) // { config, url, kind }
  const [error, setError] = useState(null)
  const load = () => {
    setError(null)
    loadMemoji().then(setMemoji).catch((e) => setError(e.message))
  }
  useEffect(load, [])

  if (error) {
    return (
      <div className="st-page-inner">
        <p className="st-footnote st-center">{error}</p>
        <button type="button" className="st-primary" onClick={load}>Réessayer</button>
      </div>
    )
  }
  const waiting = <p className="st-footnote st-center">Chargement…</p>
  if (!memoji) return waiting
  return (
    <Suspense fallback={waiting}>
      <MemojiEditor theme="light" initial={memoji.config} saveLabel="Utiliser" onSave={saveMemoji} onDelete={deleteMemoji} />
    </Suspense>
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

/* ---------- Page : Mon AfterPad ---------- */

const padState = (tablet) => (!tablet ? 'Aucun' : tablet.locked ? 'Mode perdu' : tablet.held ? 'Sur toi' : 'Pas sur toi')

function PadPage({ pad, onOpenApp, onToast }) {
  const [busy, setBusy] = useState(false)
  const tablet = pad.offer.tablet

  const toggle = async () => {
    setBusy(true)
    try {
      await pad.setLocked(!tablet.locked)
      onToast(tablet.locked ? 'AfterPad réactivé' : 'AfterPad verrouillé')
    } catch (error) {
      onToast(error.message)
    } finally {
      setBusy(false)
    }
  }

  if (!tablet) {
    return (
      <div className="st-page-inner">
        <p className="st-footnote st-center st-pad-none">Tu n’as pas encore d’AfterPad. Il affiche tout ton AfterPhone sur un grand écran.</p>
        <button type="button" className="st-primary" onClick={() => onOpenApp?.('afterstore')}>Voir dans l’After Store</button>
      </div>
    )
  }
  return (
    <div className="st-page-inner">
      <div className="st-group">
        <p className="st-row st-row-plain"><span className="st-row-label">État</span><span className="st-row-value">{padState(tablet)}</span></p>
        <p className="st-row st-row-plain"><span className="st-row-label">Couleur</span><span className="st-row-value">{PAD_COLORS[tablet.color]}</span></p>
        {tablet.held && !tablet.locked && !isPad && (
          <button type="button" className="st-row st-row-plain" onClick={() => tellPanel(PAD_OPEN)}><span className="st-row-label st-link">Ouvrir mon AfterPad</span></button>
        )}
      </div>
      <div className="st-group">
        <button type="button" className="st-row st-row-plain" role="switch" aria-checked={tablet.locked} disabled={busy} onClick={toggle}>
          <span className="st-row-label">Mode perdu</span>
          <span className="st-switch" />
        </button>
      </div>
      <p className="st-footnote">
        L’AfterPad se verrouille à distance : celui qui l’a ne peut plus l’ouvrir. Tes données restent sur ton AfterPhone, et tu peux le réactiver quand tu veux.
        {isPad && !tablet.locked && ' Attention : tu es dessus, il va se fermer. Tu le réactiveras depuis ton AfterPhone.'}
      </p>
    </div>
  )
}

/* ---------- Application ---------- */

const PAGES = {
  wallpaper: 'Fond d’écran',
  avatar: 'Mon Memoji',
  sounds: 'Sons et sonneries',
  pad: 'Mon AfterPad',
}

function Settings({ onOpenApp }) {
  const pad = useMyPad()
  const [myCard, setMyCard] = useState(getMyCard)
  // Photo changée ici, dans Téléphone ou depuis le panel
  useEffect(() => subscribe(() => setMyCard(getMyCard())), [])
  const [choice, setChoice] = useState(settings.getWallpaperChoice)
  const [ringtone, setRingtoneState] = useState(settings.getRingtone)
  const [page, setPage] = useState(isPad ? 'wallpaper' : null) // AfterPad : la page de droite n'est jamais vide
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
              <span className="st-profile-sub">{myCard.phone} · Créer mon Memoji</span>
            </span>
            <Chevron />
          </button>
        </div>

        <div className="st-group">
          <Row icon={ICONS.wallpaper} color="#32ade6" label="Fond d’écran" onClick={() => openPage('wallpaper')} />
          <Row icon={ICONS.avatar} color="#af52de" label="Mon Memoji" onClick={() => openPage('avatar')} />
          <Row icon={ICONS.sounds} color="#ff375f" label="Sons et sonneries" value={ringName} onClick={() => openPage('sounds')} />
        </div>

        {pad.offer && (
          <div className="st-group">
            <Row icon={ICONS.pad} color="#5e5ce6" label="Mon AfterPad" value={padState(pad.offer.tablet)} onClick={() => openPage('pad')} />
          </div>
        )}

        <p className="st-footnote st-center">{isPad ? 'AfterPad' : 'After Phone'} · After Story</p>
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
          <div className={`st-page-scroll ${page === 'avatar' ? 'is-memoji' : ''}`}>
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
            {page === 'avatar' && <MemojiPage />}
            {page === 'pad' && pad.offer && <PadPage pad={pad} onOpenApp={onOpenApp} onToast={setToast} />}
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
