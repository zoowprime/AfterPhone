import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../icons'
import { useExitFade } from './motion'
import './Dialog.css'

/* =========================================
   FENÊTRES DU PANEL (au-dessus de tout, fond flouté)
   - Dialog : la fenêtre elle-même (Échap ou clic à côté pour fermer)
   - ConfirmDialog : « Es-tu sûr ? » avec motif (facultatif ou obligatoire)
   - QuantityField : quantité avec − / + / Tout
   - Avatar : photo Discord (ou initiales)
   ========================================= */

export function Dialog({ title, icon, tone = '', onClose, children, footer, busy = false, wide = false }) {
  const layer = useRef(null)
  useExitFade(layer)
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, busy])

  // Rendu à la racine du panel : toujours au-dessus de la barre de navigation
  return createPortal(
    <div ref={layer} className="pn-dialog-layer" role="presentation" onClick={() => !busy && onClose()}>
      <div
        className={`pn-dialog ${tone ? `is-${tone}` : ''} ${wide ? 'is-wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="pn-dialog-head">
          <h2>
            {icon && <Icon name={icon} size={22} />}
            {title}
          </h2>
          <button type="button" className="pn-dialog-x" onClick={onClose} disabled={busy} aria-label="Fermer">
            <Icon name="close" size={18} />
          </button>
        </header>
        <div className="pn-dialog-body">{children}</div>
        {footer && <footer className="pn-dialog-foot">{footer}</footer>}
      </div>
    </div>,
    document.querySelector('.pn-root') || document.body,
  )
}

// motif : 'none' | 'optional' | 'required' (3 caractères minimum)
export function ConfirmDialog({
  title,
  icon = 'warning',
  tone = '',
  confirmLabel = 'Confirmer',
  motif = 'none',
  motifLabel = 'Motif',
  motifPlaceholder = 'Pourquoi ? (visible dans les logs)',
  children,
  extra,
  // false quand « extra » a déjà son propre champ à remplir en premier (montant…)
  motifAutoFocus = true,
  onConfirm,
  onClose,
}) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const missing = motif === 'required' && text.trim().length < 3

  const confirm = async () => {
    if (missing) return setError('Indique un motif (3 caractères minimum).')
    setBusy(true)
    setError('')
    try {
      await onConfirm(text.trim())
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <Dialog
      title={title}
      icon={icon}
      tone={tone}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button
            type="button"
            className={`pn-button ${tone === 'danger' ? 'pn-button-danger' : ''}`}
            onClick={confirm}
            disabled={busy || missing}
          >
            {busy ? 'Un instant…' : confirmLabel}
          </button>
        </>
      }
    >
      {children}
      {extra}
      {motif !== 'none' && (
        <label className="pn-input-wrap">
          <span className="pn-input-label">
            {motifLabel}
            {motif === 'required' ? ' (obligatoire)' : ' (facultatif)'}
          </span>
          <textarea
            className="pn-input"
            rows={3}
            maxLength={200}
            value={text}
            placeholder={motifPlaceholder}
            onChange={(e) => setText(e.target.value)}
            autoFocus={motifAutoFocus}
          />
        </label>
      )}
      {error && (
        <p className="pn-dialog-error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  )
}

export function QuantityField({ value, max, onChange, label = 'Quantité', unit = '' }) {
  const clamp = (n) => Math.max(1, Math.min(max ?? Infinity, Math.floor(Number(n) || 1)))
  return (
    <div className="pn-input-wrap">
      <span className="pn-input-label">{label}</span>
      <div className="pn-qty">
        <button type="button" className="pn-qty-step" onClick={() => onChange(clamp(value - 1))} aria-label="Moins">
          <Icon name="minus" size={16} />
        </button>
        <input
          className="pn-input"
          inputMode="numeric"
          value={value}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '')
            onChange(digits ? clamp(digits) : '')
          }}
          onBlur={() => onChange(clamp(value))}
          aria-label={label}
        />
        <button type="button" className="pn-qty-step" onClick={() => onChange(clamp(Number(value) + 1))} aria-label="Plus">
          <Icon name="plus" size={16} />
        </button>
        {max != null && (
          <button type="button" className="pn-chip" onClick={() => onChange(max)}>
            Tout ({max.toLocaleString('fr-FR')}
            {unit})
          </button>
        )}
      </div>
    </div>
  )
}

export function Avatar({ src, name, size = 40 }) {
  const [broken, setBroken] = useState(false)
  const initials = (name || '?')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <span className="pn-avatar" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {src && !broken ? <img src={src} alt="" onError={() => setBroken(true)} /> : initials}
    </span>
  )
}
