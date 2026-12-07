import { useEffect, useState } from 'react'
import { ConfirmDialog, Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { bankPlans, bankResetPlan, bankUpdatePlan } from '../panelApi'
import { PLAN_FIELDS, PLAN_TONES, formatMoney, planValue } from './bankText'

/* =========================================
   FORMULES DE LA BANQUE
   Les chiffres de départ viennent du guide de la banque. Le Directeur peut
   tout changer (le bot applique tout de suite les plafonds du compte et du livret).
   ========================================= */

function BankPlans({ access, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [resetting, setResetting] = useState(null)

  const load = () =>
    bankPlans()
      .then(setData)
      .catch((e) => setError(e.message))
  useEffect(() => {
    load()
  }, [])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>

  return (
    <>
      <p className="pn-muted pn-bank-hint">
        Particuliers : Buck Me → Premium → Impérial. Entreprises : Pro (petits commerces) et Corporate. Les plafonds du compte et du
        livret s’appliquent tout de suite. Abonnements, frais et intérêts seront prélevés par le rituel du dimanche (prochain lot).
      </p>
      <div className="pn-bank-plans">
        {data.order.map((key) => {
          const plan = data.plans[key]
          return (
            <article key={key} className={`pn-bank-plan ${PLAN_TONES[key]}`}>
              <header>
                <span className="pn-bank-plan-kind">{plan.business ? 'Entreprises' : 'Particuliers'}</span>
                <h3>{plan.label}</h3>
                <p>{plan.tagline}</p>
              </header>
              <div className={`pn-bank-cardart ${PLAN_TONES[key]}`} aria-hidden="true">
                <span className="pn-bank-cardart-brand">{plan.business && key === 'corporate' ? 'WINCHESTER' : 'BUCK ME'}</span>
                <span className="pn-bank-cardart-name">{plan.card.name}</span>
                <span className="pn-bank-cardart-chip" />
              </div>
              <dl className="pn-staff-facts">
                {PLAN_FIELDS.filter((f) => !(plan.business && f.key.startsWith('savings')) && !(plan.business && f.key === 'noticeHours')).map(
                  (f) => (
                    <FieldRow key={f.key} label={f.label} value={planValue(plan[f.key], f.unit, f.zero)} />
                  ),
                )}
              </dl>
              <p className="pn-bank-plan-note">
                <strong>Carte {plan.card.name}</strong> : {formatMoney(plan.card.payLimit * 100)} de paiements et{' '}
                {formatMoney(plan.card.withdrawLimit * 100)} de retraits sur 30 jours.
              </p>
              <p className="pn-bank-plan-note">
                <strong>Banquier</strong> : {plan.banker}
              </p>
              {access.can.plans && (
                <div className="pn-staff-buttons pn-staff-buttons-top">
                  <button type="button" className="pn-mini" onClick={() => setEditing(key)}>
                    <Icon name="grid" size={16} /> Modifier
                  </button>
                  <button type="button" className="pn-mini" onClick={() => setResetting(key)}>
                    <Icon name="undo" size={16} /> Valeurs de départ
                  </button>
                </div>
              )}
            </article>
          )
        })}
      </div>

      {editing && (
        <EditPlan
          plan={data.plans[editing]}
          onClose={() => setEditing(null)}
          onSave={async (changes) => {
            const out = await bankUpdatePlan(editing, changes)
            setEditing(null)
            onToast(out.message)
            load()
          }}
        />
      )}
      {resetting && (
        <ConfirmDialog
          title={`Remettre ${data.plans[resetting].label} par défaut`}
          icon="undo"
          confirmLabel="Remettre"
          onClose={() => setResetting(null)}
          onConfirm={async () => {
            const out = await bankResetPlan(resetting)
            setResetting(null)
            onToast(out.message)
            load()
          }}
        >
          <p>Tous les chiffres de cette formule reviennent à ceux du guide de la banque.</p>
        </ConfirmDialog>
      )}
    </>
  )
}

function FieldRow({ label, value }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  )
}

function EditPlan({ plan, onSave, onClose }) {
  const fields = PLAN_FIELDS.filter((f) => !(plan.business && (f.key.startsWith('savings') || f.key === 'noticeHours')))
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.key, String(plan[f.key]).replace('.', ',')])))
  const [card, setCard] = useState({ name: plan.card.name, payLimit: String(plan.card.payLimit), withdrawLimit: String(plan.card.withdrawLimit) })
  const [text, setText] = useState({ tagline: plan.tagline, banker: plan.banker })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const save = async () => {
    setBusy(true)
    setError('')
    try {
      await onSave({ ...values, ...text, card })
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  const input = (label, value, onChange, unit) => (
    <label className="pn-input-wrap" key={label}>
      <span className="pn-input-label">
        {label}
        {unit && ` (${unit})`}
      </span>
      <input className="pn-input" value={value} inputMode={unit ? 'decimal' : undefined} onChange={(e) => onChange(e.target.value)} />
    </label>
  )

  return (
    <Dialog
      title={`Modifier ${plan.label}`}
      icon="grid"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={save} disabled={busy}>
            {busy ? 'Un instant…' : 'Enregistrer'}
          </button>
        </>
      }
    >
      <div className="pn-bank-form">
        {fields.map((f) => input(f.label, values[f.key], (v) => setValues((o) => ({ ...o, [f.key]: v })), f.unit))}
        {input('Nom de la carte', card.name, (v) => setCard((o) => ({ ...o, name: v })))}
        {input('Plafond de paiement de la carte (30 jours)', card.payLimit, (v) => setCard((o) => ({ ...o, payLimit: v })), '$')}
        {input('Plafond de retrait de la carte (30 jours)', card.withdrawLimit, (v) => setCard((o) => ({ ...o, withdrawLimit: v })), '$')}
        {input('Phrase de présentation', text.tagline, (v) => setText((o) => ({ ...o, tagline: v })))}
        {input('Banquier', text.banker, (v) => setText((o) => ({ ...o, banker: v })))}
      </div>
      {error && (
        <p className="pn-dialog-error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  )
}

export default BankPlans
