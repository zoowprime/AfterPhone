import { useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { ConfirmDialog, Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { formatCount, itemIconUrl, jobsApply, jobsDecide, jobsWithdrawApplication, loadPanelInventory } from '../panelApi'
import { formatWhen } from '../staff/staffText'

/* =========================================
   MÉTIERS : liste de CV et fenêtres (postuler, décider, activité, stock)
   ========================================= */

/* ---------- Liste de CV ---------- */
export function ApplicationList({ list, onDecide }) {
  return (
    <ul className="pn-job-cvs">
      {list.map((a) => (
        <li key={a.id}>
          <header>
            <strong>{a.name}</strong>
            <small>Reçue le {formatWhen(a.createdAt)}</small>
          </header>
          <p>{a.motivation}</p>
          {a.experience && (
            <p>
              <span className="pn-input-label">Expérience</span> {a.experience}
            </p>
          )}
          {a.availability && (
            <p>
              <span className="pn-input-label">Disponibilités</span> {a.availability}
            </p>
          )}
          <div className="pn-staff-buttons">
            <button type="button" className="pn-mini" onClick={() => onDecide(a, true)}>
              <Icon name="check" size={16} /> Embaucher
            </button>
            <button type="button" className="pn-mini is-danger" onClick={() => onDecide(a, false)}>
              Refuser
            </button>
          </div>
        </li>
      ))}
    </ul>
  )
}

/* ---------- Fenêtres : postuler, retirer, décider ---------- */
export function JobDialogs({ dialog, onClose, onDone }) {
  if (dialog.kind === 'apply') return <ApplyDialog entry={dialog.entry} onClose={onClose} onDone={onDone} />
  if (dialog.kind === 'withdraw') {
    return (
      <ConfirmDialog title="Retirer ma candidature" icon="undo" confirmLabel="Retirer" onClose={onClose} onConfirm={async () => onDone((await jobsWithdrawApplication(dialog.a.id)).message)}>
        <p>Ta candidature chez {dialog.a.targetName} sera retirée.</p>
      </ConfirmDialog>
    )
  }
  if (dialog.kind === 'decide') {
    const { a, accept } = dialog
    return (
      <ConfirmDialog
        title={accept ? `Embaucher ${a.name}` : `Refuser ${a.name}`}
        icon={accept ? 'check' : 'ban'}
        tone={accept ? '' : 'danger'}
        confirmLabel={accept ? 'Embaucher' : 'Refuser'}
        motif={accept ? 'optional' : 'required'}
        motifLabel="Réponse au candidat"
        motifPlaceholder={accept ? 'Un mot d’accueil (envoyé en MP)' : 'Pourquoi ? (envoyé en MP au candidat)'}
        onClose={onClose}
        onConfirm={async (answer) => {
          const out = await jobsDecide(a.id, { accept, answer })
          onDone(out.code ? `${out.message} Code : ${out.code}` : out.message)
        }}
      >
        <p>
          {accept
            ? a.target === 'bank'
              ? `${a.name} devient Conseiller à la Banque Winchester et reçoit son code banquier en MP.`
              : `${a.name} rejoint ${a.targetName}. Ses autres candidatures sont closes.`
            : `${a.name} est prévenu(e) en MP.`}
        </p>
      </ConfirmDialog>
    )
  }
  return null
}

function ApplyDialog({ entry, onClose, onDone }) {
  const [motivation, setMotivation] = useState('')
  const [experience, setExperience] = useState('')
  const [availability, setAvailability] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const send = async () => {
    setBusy(true)
    setError('')
    try {
      const out = await jobsApply({ target: entry.key, motivation, experience, availability })
      onDone(out.message)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={`Postuler · ${entry.name}`}
      icon="idcard"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-mini" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={send} disabled={busy || motivation.trim().length < 20}>
            Envoyer ma candidature
          </button>
        </>
      }
    >
      <label className="pn-input-wrap">
        <span className="pn-input-label">Motivation (obligatoire)</span>
        <textarea className="pn-input" rows={5} maxLength={800} value={motivation} autoFocus placeholder="Pourquoi veux-tu travailler ici ?" onChange={(e) => setMotivation(e.target.value)} />
      </label>
      <label className="pn-input-wrap">
        <span className="pn-input-label">Expérience</span>
        <textarea className="pn-input" rows={3} maxLength={500} value={experience} onChange={(e) => setExperience(e.target.value)} />
      </label>
      <label className="pn-input-wrap">
        <span className="pn-input-label">Disponibilités</span>
        <input className="pn-input" maxLength={200} value={availability} placeholder="Ex. le soir et le week-end" onChange={(e) => setAvailability(e.target.value)} />
      </label>
      <p className="pn-muted">Le patron reçoit ta candidature (le staff pour la banque) et te répond en MP.</p>
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}

export function ActivityDialog({ c, onClose, onSave }) {
  const [value, setValue] = useState(c.activity)
  return (
    <ConfirmDialog
      title="Activité affichée dans l’annuaire"
      icon="briefcase"
      confirmLabel="Enregistrer"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={() => onSave(value)}
      extra={
        <label className="pn-input-wrap">
          <span className="pn-input-label">Une phrase (140 caractères)</span>
          <input className="pn-input" maxLength={140} autoFocus value={value} onChange={(e) => setValue(e.target.value)} />
        </label>
      }
    >
      <p className="pn-muted">Tous les joueurs la voient dans l’onglet Métiers.</p>
    </ConfirmDialog>
  )
}

export function QuantityDialog({ title, max, stackable, onClose, onSave }) {
  const [qty, setQty] = useState('1')
  return (
    <ConfirmDialog
      title={title}
      icon="bag"
      confirmLabel="Valider"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={() => onSave(Number(qty) || 1)}
      extra={
        stackable !== false && max > 1 ? (
          <label className="pn-input-wrap">
            <span className="pn-input-label">Quantité (max {formatCount(max)})</span>
            <input className="pn-input" inputMode="numeric" autoFocus value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d]/g, ''))} />
          </label>
        ) : null
      }
    >
      <p className="pn-muted">L’objet va dans ton inventaire (selon le poids que tu peux porter).</p>
    </ConfirmDialog>
  )
}

export function DepositDialog({ onClose, onSave }) {
  const [items, setItems] = useState(null)
  const [pick, setPick] = useState(null)
  const [qty, setQty] = useState('1')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    loadPanelInventory()
      .then((d) => setItems(d.items.filter((i) => !i.document)))
      .catch((e) => setError(e.message))
  }, [])
  const save = async () => {
    setBusy(true)
    setError('')
    try {
      await onSave(pick.id, pick.stackable ? Number(qty) || 1 : 1)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title="Déposer au stock"
      icon="plus"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-mini" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" disabled={!pick || busy} onClick={save}>
            Déposer
          </button>
        </>
      }
    >
      {!items && !error && <p className="pn-loading">Chargement de ton inventaire…</p>}
      {items?.length === 0 && <p className="pn-muted pn-empty-line">Rien à déposer.</p>}
      {items && items.length > 0 && (
        <ul className="pn-staff-items pn-job-pick">
          {items.map((i) => (
            <li key={i.id}>
              <button type="button" className={`pn-job-pick-item ${pick?.id === i.id ? 'is-active' : ''}`} onClick={() => { setPick(i); setQty(String(i.quantity)) }}>
                <span className="pn-staff-thumb">{i.icon ? <img src={itemIconUrl(i.icon)} alt="" loading="lazy" /> : i.name.slice(0, 2).toUpperCase()}</span>
                <span className="pn-player-names">
                  <strong>{i.name}</strong>
                  <small>{i.cash ? formatMoney(i.quantity * 100) : `x${formatCount(i.quantity)}`}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {pick?.stackable && pick.quantity > 1 && (
        <label className="pn-input-wrap">
          <span className="pn-input-label">Quantité (max {formatCount(pick.quantity)})</span>
          <input className="pn-input" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d]/g, ''))} />
        </label>
      )}
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}
