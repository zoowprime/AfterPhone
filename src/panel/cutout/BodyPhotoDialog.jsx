import { useEffect, useRef, useState } from 'react'
import { Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { deleteBodyPhoto, saveBodyPhoto } from '../panelApi'
import { createCutter } from './cutout'
import './BodyPhotoDialog.css'

/* =========================================
   PHOTO DU PERSONNAGE : on choisit une photo, elle est détourée toute seule,
   on regarde le résultat, puis il remplace la silhouette de l'inventaire.
   ========================================= */

const FILE_MAX = 20 * 1024 * 1024

function BodyPhotoDialog({ current, onSaved, onClose }) {
  const input = useRef(null)
  const cutter = useRef(null)
  const [step, setStep] = useState(null) // détourage en cours : { text, progress? }
  const [result, setResult] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [over, setOver] = useState(false)
  const busy = Boolean(step) || saving

  useEffect(
    () => () => {
      cutter.current?.close()
      cutter.current = null
    },
    [],
  )

  const pick = async (file) => {
    if (!file || busy) return
    setError('')
    if (file.size > FILE_MAX) return setError('Photo trop lourde (20 Mo maximum).')
    setStep({ text: 'Ouverture de la photo…' })
    try {
      cutter.current ||= createCutter()
      setResult(await cutter.current.cut(file, setStep))
    } catch (e) {
      setError(e.message)
    } finally {
      setStep(null)
    }
  }

  const send = async (request) => {
    setSaving(true)
    setError('')
    try {
      onSaved((await request()).photo)
    } catch (e) {
      setError(e.message)
      setSaving(false)
    }
  }

  const shown = result || current
  return (
    <Dialog
      title="Photo de ton personnage"
      icon="camera"
      onClose={onClose}
      busy={saving}
      footer={
        <>
          {!result && current && (
            <button type="button" className="pn-ghost-button" onClick={() => send(deleteBodyPhoto)} disabled={busy}>
              Remettre la silhouette
            </button>
          )}
          {shown && (
            <button type="button" className={result ? 'pn-ghost-button' : 'pn-button'} onClick={() => input.current?.click()} disabled={busy}>
              Changer de photo
            </button>
          )}
          {result && (
            <button type="button" className="pn-button" onClick={() => send(() => saveBodyPhoto(result))} disabled={busy}>
              {saving ? 'Enregistrement…' : 'Garder'}
            </button>
          )}
          {!shown && (
            <button type="button" className="pn-button" onClick={() => input.current?.click()} disabled={busy}>
              Choisir une photo
            </button>
          )}
        </>
      }
    >
      <p className="pn-cut-help">
        Ajoute une photo bien visible de ton personnage GTA 6 : de la tête aux pieds, seul, et bien éclairé. Le fond est enlevé
        automatiquement.
      </p>

      <button
        type="button"
        className={`pn-cut-stage ${over ? 'is-over' : ''}`}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          pick(e.dataTransfer.files?.[0])
        }}
        disabled={busy}
        aria-label={shown ? 'Changer de photo' : 'Choisir une photo'}
      >
        {shown && <img className="pn-body-photo" src={shown} alt="Ton personnage détouré" />}
        {!shown && !step && (
          <span className="pn-cut-empty">
            <Icon name="camera" size={40} />
            Choisir une photo
          </span>
        )}
        {step && (
          <span className="pn-cut-step" role="status">
            <span className="pn-cut-bar">
              <i className={step.progress === undefined ? 'is-waiting' : ''} style={{ transform: step.progress === undefined ? undefined : `scaleX(${step.progress})` }} />
            </span>
            {step.text}
          </span>
        )}
      </button>

      {step && <p className="pn-cut-note">La première fois, c’est un peu plus long : ton appareil télécharge l’outil (44 Mo).</p>}
      {error && <p className="pn-field-error" role="alert">{error}</p>}

      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(e) => {
          pick(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </Dialog>
  )
}

export default BodyPhotoDialog
