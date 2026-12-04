import { useEffect, useState } from 'react'
import { PASSCODE_LENGTH } from './systemService'

/* Clavier de code façon iOS (écran verrouillé et premier lancement).
   onComplete(code) renvoie true si le code est bon, false pour faire
   trembler les points et recommencer. */

const KEYS = [
  ['1', ''], ['2', 'ABC'], ['3', 'DEF'],
  ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'],
  ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'],
]

function PasscodePad({ title, subtitle = '', onComplete, onCancel, cancelLabel = 'Annuler' }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState(false)

  useEffect(() => {
    if (code.length !== PASSCODE_LENGTH) return undefined
    const t = setTimeout(() => {
      if (onComplete(code) === false) {
        setError(true)
        setCode('')
      }
    }, 180)
    return () => clearTimeout(t)
  }, [code, onComplete])

  const press = (digit) => {
    setError(false)
    setCode((c) => (c.length < PASSCODE_LENGTH ? c + digit : c))
  }

  return (
    <div className="sys-passcode">
      <p className="sys-passcode-title">{title}</p>
      <p className="sys-passcode-sub">{subtitle || ' '}</p>

      <div className={`sys-passcode-dots ${error ? 'is-error' : ''}`}>
        {Array.from({ length: PASSCODE_LENGTH }, (_, i) => (
          <span key={i} className={i < code.length ? 'is-filled' : ''} />
        ))}
      </div>

      <div className="sys-passcode-keys">
        {KEYS.map(([digit, letters]) => (
          <button key={digit} type="button" className="sys-key" onClick={() => press(digit)}>
            <strong>{digit}</strong>
            <small>{letters}</small>
          </button>
        ))}
        <span />
        <button type="button" className="sys-key" onClick={() => press('0')}>
          <strong>0</strong>
        </button>
        <span />
      </div>

      <div className="sys-passcode-actions">
        {onCancel ? (
          <button type="button" onClick={onCancel}>{cancelLabel}</button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => setCode((c) => c.slice(0, -1))}
          disabled={!code.length}
        >
          Effacer
        </button>
      </div>
    </div>
  )
}

export default PasscodePad
