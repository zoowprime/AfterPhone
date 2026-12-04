/* Créer : publication (4:5), story (9:16, 24 h) ou instantané (aux personnes choisies) */

import { useEffect, useState } from 'react'
import * as service from './snapmaticService'
import { MAX_VIDEO_SECONDS, checkFile } from './mediaStore'
import { MediaPickButtons, PeoplePicker } from './SnapParts'
import { CloseIcon } from './SnapIcons'

const MODES = [
  { id: 'post', label: 'Publication' },
  { id: 'story', label: 'Story' },
  { id: 'snap', label: 'Instantané' },
]

export default function Composer({ initialMode = 'post', initialTo = [], close, onDone, notify }) {
  const [mode, setMode] = useState(initialMode)
  const [file, setFile] = useState(null)
  const [kind, setKind] = useState(null)
  const [preview, setPreview] = useState(null)
  const [caption, setCaption] = useState('')
  const [to, setTo] = useState(initialTo)
  const [step, setStep] = useState('edit') // 'edit' | 'people'
  const [busy, setBusy] = useState(false)

  // Libère l'aperçu quand on change de fichier ou qu'on ferme
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  const pick = async (picked) => {
    try {
      const info = await checkFile(picked)
      setFile(picked)
      setKind(info.kind)
      setPreview(URL.createObjectURL(picked))
    } catch (err) {
      notify(err.message)
    }
  }

  const publish = async () => {
    if (!file || busy) return
    if (mode === 'snap' && step === 'edit') {
      setStep('people')
      return
    }
    setBusy(true)
    try {
      if (mode === 'post') await service.createPost(file, caption)
      if (mode === 'story') await service.createStory(file, caption)
      if (mode === 'snap') await service.sendSnap(file, caption, to)
      notify(
        mode === 'post' ? 'Publication partagée 🎉' : mode === 'story' ? 'Story partagée (24 h)' : 'Instantané envoyé ⚡',
      )
      onDone(mode)
      close()
    } catch (err) {
      notify(err.message || 'Impossible de publier')
      setBusy(false)
    }
  }

  if (step === 'people') {
    return (
      <div className="sm-sheet-body">
        <div className="sm-form-head">
          <button type="button" className="sm-text-btn is-plain" onClick={() => setStep('edit')}>Retour</button>
          <strong>Envoyer à…</strong>
          <button type="button" className="sm-text-btn" disabled={!to.length || busy} onClick={publish}>
            {busy ? '…' : 'Envoyer'}
          </button>
        </div>
        <p className="sm-hint is-center">
          Un instantané n’apparaît pas dans le fil : seules les personnes choisies le voient, une seule fois.
        </p>
        <div className="sm-sheet-scroll">
          <PeoplePicker selected={to} onChange={setTo} />
        </div>
      </div>
    )
  }

  return (
    <div className="sm-sheet-body">
      <div className="sm-form-head">
        <button type="button" className="sm-icon-btn" onClick={close} aria-label="Fermer">
          <CloseIcon size={24} />
        </button>
        <strong>Créer</strong>
        <button type="button" className="sm-text-btn" disabled={!file || busy} onClick={publish}>
          {busy ? '…' : mode === 'snap' ? 'Suivant' : 'Partager'}
        </button>
      </div>

      <div className="sm-segment">
        {MODES.map((m) => (
          <button
            type="button"
            key={m.id}
            className={mode === m.id ? 'is-on' : ''}
            onClick={() => setMode(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="sm-sheet-scroll">
        <div className={`sm-preview is-${mode}`}>
          {preview ? (
            kind === 'video' ? (
              <video src={preview} autoPlay muted loop playsInline className="sm-media" />
            ) : (
              <img src={preview} alt="" className="sm-media" />
            )
          ) : (
            <div className="sm-preview-empty">
              <span>Choisis une photo ou une vidéo</span>
              <small>Vidéo : {MAX_VIDEO_SECONDS} s maximum</small>
            </div>
          )}
        </div>
        <MediaPickButtons onPick={pick} compact={Boolean(preview)} />
        {preview && (
          <p className="sm-hint is-center">
            {mode === 'post' ? 'Recadrée en 4:5 pour le fil' : 'Plein écran 9:16'}
          </p>
        )}
        <textarea
          className="sm-input sm-caption"
          placeholder={mode === 'post' ? 'Écris une légende…' : 'Ajoute un texte (optionnel)…'}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          maxLength={mode === 'post' ? 2200 : 120}
          rows={3}
        />
      </div>
    </div>
  )
}
