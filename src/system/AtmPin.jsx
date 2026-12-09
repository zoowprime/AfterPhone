import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import FaceId from './FaceId'
import { apiFetch } from './api'
import './AtmPin.css'

/* =========================================
   CODE ATM — le même dans Buckme, Buckme Pro et Buck Me Imperial
   Sert à l'ATM Buckme du panel (onglet Actions).
   - « Afficher » : Face ID puis le code apparaît quelques secondes
   - « Modifier » : nouveau code à 4 chiffres, tapé deux fois
   theme : 'buckme' | 'pro' | 'imperial'
   ========================================= */

const SHOW_SECONDS = 10

function AtmPin({ theme = 'buckme' }) {
  const rootRef = useRef(null)
  const [hasPin, setHasPin] = useState(null) // null = chargement
  const [pin, setPin] = useState('') // code visible (après Face ID)
  const [faceId, setFaceId] = useState(null) // ce qu'on fait une fois reconnu
  const [editing, setEditing] = useState(false)
  const [first, setFirst] = useState('')
  const [second, setSecond] = useState('')
  const [message, setMessage] = useState({ text: '', error: false })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    apiFetch('/atm')
      .then((data) => setHasPin(data.hasPin))
      .catch((error) => setMessage({ text: error.message, error: true }))
  }, [])

  // Le code se recache tout seul
  useEffect(() => {
    if (!pin) return undefined
    const timer = setTimeout(() => setPin(''), SHOW_SECONDS * 1000)
    return () => clearTimeout(timer)
  }, [pin])

  // Face ID par-dessus toute l'app, puis « run » une fois reconnu
  const faceIdRun = useRef(null)
  const withFaceId = (run) => {
    faceIdRun.current = run
    setFaceId({ layer: rootRef.current?.closest('.app-window') || document.body })
  }
  // Callback stable : l'animation Face ID ne redémarre pas à chaque rendu
  const faceIdDone = useCallback(() => {
    const run = faceIdRun.current
    faceIdRun.current = null
    setFaceId(null)
    run?.()
  }, [])

  const reveal = () =>
    withFaceId(async () => {
      try {
        const data = await apiFetch('/atm/pin')
        setPin(data.pin || '')
      } catch (error) {
        setMessage({ text: error.message, error: true })
      }
    })

  const startEdit = () =>
    withFaceId(() => {
      setEditing(true)
      setFirst('')
      setSecond('')
      setMessage({ text: '', error: false })
    })

  const save = async (event) => {
    event.preventDefault()
    if (!/^\d{4}$/.test(first)) return setMessage({ text: 'Le code doit contenir 4 chiffres.', error: true })
    if (first !== second) return setMessage({ text: 'Les deux codes ne sont pas identiques.', error: true })
    setBusy(true)
    try {
      await apiFetch('/atm/pin', { method: 'POST', body: { pin: first } })
      setHasPin(true)
      setEditing(false)
      setPin('')
      setMessage({ text: 'Code ATM enregistré. Il sert aussi pour Buckme, Buckme Pro et Imperial.', error: false })
    } catch (error) {
      setMessage({ text: error.message, error: true })
    } finally {
      setBusy(false)
    }
  }

  const digits = (value) => value.replace(/\D/g, '').slice(0, 4)

  return (
    <section ref={rootRef} className={`atm-pin atm-pin-${theme}`}>
      <div className="atm-pin-head">
        <span className="atm-pin-icon" aria-hidden="true">🏧</span>
        <div>
          <strong>Code ATM</strong>
          <small>ATM Buckme du panel (Actions) · même code pour tous vos comptes</small>
        </div>
      </div>

      {!editing && (
        <>
          <div className="atm-pin-dots" aria-label={pin ? `Code ${pin.split('').join(' ')}` : 'Code masqué'}>
            {hasPin === false
              ? <span className="atm-pin-none">Aucun code</span>
              : [0, 1, 2, 3].map((i) => (
                <span key={i} className={pin ? 'is-digit' : 'is-dot'}>{pin ? pin[i] : ''}</span>
              ))}
          </div>
          <div className="atm-pin-actions">
            {hasPin && (
              <button type="button" onClick={pin ? () => setPin('') : reveal}>
                {pin ? 'Masquer' : 'Afficher (Face ID)'}
              </button>
            )}
            {hasPin !== null && (
              <button type="button" className="is-main" onClick={startEdit}>
                {hasPin ? 'Modifier' : 'Créer mon code'}
              </button>
            )}
          </div>
        </>
      )}

      {editing && (
        <form className="atm-pin-form" onSubmit={save}>
          <label>
            Nouveau code
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={first}
              onChange={(e) => setFirst(digits(e.target.value))}
              autoFocus
            />
          </label>
          <label>
            Confirmer
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={second}
              onChange={(e) => setSecond(digits(e.target.value))}
            />
          </label>
          <div className="atm-pin-actions">
            <button type="button" onClick={() => setEditing(false)} disabled={busy}>Annuler</button>
            <button type="submit" className="is-main" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
          </div>
        </form>
      )}

      {message.text && <p className={`atm-pin-message${message.error ? ' is-error' : ''}`}>{message.text}</p>}

      {faceId && createPortal(
        <FaceId label="Face ID" onDone={faceIdDone} />,
        faceId.layer,
      )}
    </section>
  )
}

export default AtmPin
