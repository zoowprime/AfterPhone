import { useEffect, useState } from 'react'
import { ConfirmDialog } from '../common/Dialog'
import { Icon } from '../icons'
import { bankCrisis, bankDismissAlert, bankPilot, bankSetScore, bankThresholds } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import { PLAN_SHORT, formatMoney } from './bankText'

/* =========================================
   PILOTAGE (catégorie Banque)
   Le bot calcule, la direction décide : diagnostic (règles 60 % / 20 %),
   retards, revenus, taux conseillés, alertes de mouvements suspects,
   mode crise et Score Buck de chaque client.
   ========================================= */

const pct = (n) => `${Math.round((n || 0) * 100)} %`
const rate = (n) => `${String(n).replace('.', ',')} %`

const RULE_ICONS = { big: 'cash', fanin: 'user', pass: 'refresh', atm: 'bank' }

const PART_LABELS = {
  punctuality: 'Ponctualité des crédits',
  balance: 'Solde moyen',
  seniority: 'Ancienneté',
  volume: 'Activité du compte',
  incidents: 'Incidents (gel, liste noire)',
}

export default function BankPilot({ access, onOpenClient, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [dialog, setDialog] = useState(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    bankPilot(showAll)
      .then(setData)
      .catch((e) => setError(e.message))
  }, [version, showAll])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Le bot fait le point…</p>

  const d = data.diagnostic
  const reload = (message) => {
    setDialog(null)
    if (message) onToast(message)
    setVersion((v) => v + 1)
  }

  return (
    <div className="pn-bank-overview">
      {/* ---------- Mode crise ---------- */}
      <div className={`pn-bank-total ${d.crisis.on ? 'is-crisis' : d.crisisSuggested ? 'is-todo' : ''}`}>
        <span>{d.crisis.on ? 'Mode crise actif' : 'Santé de la banque'}</span>
        <strong>
          {formatMoney(d.outstanding)} prêtés sur {formatMoney(d.deposits)} de dépôts
        </strong>
        <small>
          {d.crisis.on
            ? `Depuis le ${formatWhen(d.crisis.at)} par ${d.crisis.by} : ${d.crisis.note}. Nouveaux crédits et tirages de trésorerie réservés aux Directeurs.`
            : d.crisisSuggested
              ? 'Le bot conseille le mode crise : trop de prêts par rapport aux dépôts ou trop de retards.'
              : `La banque peut encore prêter ${formatMoney(d.room)} avant la limite des 60 %.`}
        </small>
        {access.can.plans && (
          <div className="pn-staff-buttons">
            <button type="button" className={`pn-mini ${d.crisis.on ? '' : 'is-danger'}`} onClick={() => setDialog({ kind: 'crisis', on: !d.crisis.on })}>
              <Icon name="warning" size={16} /> {d.crisis.on ? 'Lever le mode crise' : 'Activer le mode crise'}
            </button>
          </div>
        )}
      </div>

      {/* ---------- Diagnostic ---------- */}
      <section className="pn-staff-card pn-bank-card">
        <header>
          <h3>
            <Icon name="shield" size={20} /> Diagnostic
          </h3>
        </header>
        <ul className="pn-bank-checks">
          {d.checks.map((c) => (
            <li key={c.label} className={c.tone}>
              <span className="pn-bank-dot" />
              <span>
                <strong>{c.label}</strong>
                <small>{c.detail}</small>
              </span>
            </li>
          ))}
        </ul>
        <div className="pn-bank-stats">
          <Stat label="Réserve (dépôts non prêtés)" value={pct(d.reserve)} />
          <Stat label="Prêts / dépôts" value={d.ratio === null ? '∞' : pct(d.ratio)} alert={d.ratio === null || d.ratio > 0.6} />
          <Stat label="En retard" value={formatMoney(d.lateAmount)} alert={d.lateAmount > 0} />
          <Stat label="Revenus sur 30 jours" value={formatMoney(d.revenue.total)} />
        </div>
        <p className="pn-muted pn-bank-hint">
          Revenus : abonnements {formatMoney(d.revenue.fees)} · intérêts et frais des crédits soldés {formatMoney(d.revenue.loans)} · séquestres{' '}
          {formatMoney(d.revenue.escrow)}. La banque n’a pas de coffre à elle : un crédit crée de l’argent, les frais et remboursements en retirent.
        </p>
        {d.top.length > 0 && (
          <>
            <span className="pn-input-label">Plus gros emprunteurs</span>
            <ul className="pn-bank-ops">
              {d.top.map((c) => (
                <li key={c.clientId}>
                  <span>
                    <button type="button" className="pn-link" onClick={() => onOpenClient(c.clientId)}>
                      {c.clientName}
                    </button>{' '}
                    · {formatMoney(c.amount)}
                  </span>
                  <small className={c.share > 0.2 ? 'pn-bank-warn-text' : ''}>{pct(c.share)} des prêts</small>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* ---------- Alertes ---------- */}
      <section className="pn-staff-card pn-bank-card">
        <header>
          <h3>
            <Icon name="eye" size={20} /> Mouvements suspects
          </h3>
          <span className="pn-badge">{data.alerts.open}</span>
        </header>
        {data.alerts.list.length === 0 && <p className="pn-muted pn-empty-line">Rien de suspect sur les 7 derniers jours.</p>}
        <ul className="pn-bank-ops">
          {data.alerts.list.map((a) => (
            <li key={a.key} className={a.dismissed ? 'is-off' : ''}>
              <span>
                <Icon name={RULE_ICONS[a.rule] || 'warning'} size={16} /> <strong>{a.label}</strong> ·{' '}
                {a.ownerId ? (
                  <button type="button" className="pn-link" onClick={() => onOpenClient(a.ownerId)}>
                    {a.accountName}
                  </button>
                ) : (
                  a.accountName
                )}
                <small>
                  {a.detail} · {formatWhen(a.at)}
                </small>
                {a.dismissed && (
                  <small>
                    Classée par {a.dismissed.by} : {a.dismissed.note}
                  </small>
                )}
              </span>
              {access.can.operate && (
                <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'alert', a })}>
                  {a.dismissed ? 'Rouvrir' : 'Classer'}
                </button>
              )}
            </li>
          ))}
        </ul>
        <div className="pn-staff-buttons">
          <label className="pn-check">
            <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
            <span>Voir aussi les alertes classées</span>
          </label>
          {access.can.plans && (
            <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'thresholds' })}>
              <Icon name="grid" size={16} /> Seuils
            </button>
          )}
        </div>
      </section>

      {/* ---------- Taux conseillés ---------- */}
      <section className="pn-staff-card pn-bank-card">
        <header>
          <h3>
            <Icon name="spark" size={20} /> Taux conseillés
          </h3>
          <span className="pn-badge">{d.rates.adj > 0 ? `+${rate(d.rates.adj)}` : d.rates.adj < 0 ? `−${rate(-d.rates.adj)}` : 'Normaux'}</span>
        </header>
        <p className="pn-muted">
          {d.rates.reasons.length ? d.rates.reasons.join(' · ') : 'La banque est saine : les taux des formules conviennent.'} Le taux exact est
          ajusté au Score Buck du client dans le simulateur de crédit.
        </p>
        <ul className="pn-bank-ops">
          {d.rates.rows.map((r) => (
            <li key={`${r.product}-${r.plan}`}>
              <span>
                {r.label} <small>{PLAN_SHORT[r.plan] || r.plan}</small>
              </span>
              <small>
                {rate(r.base)} par semaine → <strong>{rate(r.suggested)}</strong>
              </small>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------- Score Buck ---------- */}
      <section className="pn-staff-card pn-bank-card">
        <header>
          <h3>
            <Icon name="user" size={20} /> Score Buck des clients
          </h3>
        </header>
        <p className="pn-muted">
          Du plus fragile au plus solide. Calcul : ponctualité {data.weights.punctuality} %, solde moyen {data.weights.balance} %, ancienneté{' '}
          {data.weights.seniority} %, activité {data.weights.volume} %, incidents {data.weights.incidents} %. Modifiable depuis la fiche du client.
        </p>
        <ul className="pn-bank-ops">
          {data.scores.map((s) => (
            <li key={s.id}>
              <span>
                <button type="button" className="pn-link" onClick={() => onOpenClient(s.id)}>
                  {s.name}
                </button>
                {s.overridden && <small>corrigé par un banquier</small>}
              </span>
              <span className={`pn-plan-pill ${s.grade.tone}`}>
                {s.value} · {s.grade.letter}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {dialog?.kind === 'crisis' && (
        <ConfirmDialog
          title={dialog.on ? 'Activer le mode crise' : 'Lever le mode crise'}
          icon="warning"
          tone={dialog.on ? 'is-danger' : ''}
          confirmLabel={dialog.on ? 'Activer' : 'Lever'}
          motif="required"
          onClose={() => setDialog(null)}
          onConfirm={async (note) => reload((await bankCrisis({ on: dialog.on, note })).message)}
        >
          <p>
            {dialog.on
              ? 'Tant que le mode crise est actif, seuls les Directeurs peuvent verser un nouveau crédit ou un tirage de trésorerie, et les taux conseillés montent d’un point.'
              : 'Les Banquiers seniors pourront de nouveau verser des crédits.'}
          </p>
        </ConfirmDialog>
      )}
      {dialog?.kind === 'alert' && (
        <ConfirmDialog
          title={dialog.a.dismissed ? 'Rouvrir l’alerte' : 'Classer l’alerte'}
          icon="eye"
          confirmLabel={dialog.a.dismissed ? 'Rouvrir' : 'Classer'}
          motif={dialog.a.dismissed ? 'none' : 'required'}
          onClose={() => setDialog(null)}
          onConfirm={async (note) =>
            reload((await bankDismissAlert({ key: dialog.a.key, ownerId: dialog.a.ownerId, note, restore: Boolean(dialog.a.dismissed) })).message)
          }
        >
          <p>
            {dialog.a.label} · {dialog.a.accountName} : {dialog.a.detail}
          </p>
        </ConfirmDialog>
      )}
      {dialog?.kind === 'thresholds' && <ThresholdsDialog current={data.alerts.thresholds} onClose={() => setDialog(null)} onDone={reload} />}
    </div>
  )
}

function ThresholdsDialog({ current, onClose, onDone }) {
  const [v, setV] = useState({
    bigMovement: String(current.bigMovement / 100),
    passThrough: String(current.passThrough / 100),
    fanInCount: String(current.fanInCount),
    atmCount: String(current.atmCount),
    atmTotal: String(current.atmTotal / 100),
  })
  const field = (key, label) => (
    <label className="pn-input-wrap" key={key}>
      <span className="pn-input-label">{label}</span>
      <input className="pn-input" inputMode="decimal" value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value.replace(/[^\d.,]/g, '') })} />
    </label>
  )
  return (
    <ConfirmDialog
      title="Seuils des alertes"
      icon="grid"
      confirmLabel="Enregistrer"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={async () => onDone((await bankThresholds({ thresholds: v })).message)}
      extra={
        <>
          {field('bigMovement', 'Gros mouvement à partir de ($)')}
          {field('passThrough', 'Argent qui transite à partir de ($)')}
          {field('fanInCount', 'Expéditeurs différents en 24 h')}
          {field('atmCount', 'Dépôts au distributeur en 24 h')}
          {field('atmTotal', '… pour un total d’au moins ($)')}
        </>
      }
    >
      <p className="pn-muted">Une alerte n’empêche rien : elle signale un mouvement à regarder de plus près.</p>
    </ConfirmDialog>
  )
}

function Stat({ label, value, alert = false }) {
  return (
    <div className={`pn-bank-stat ${alert ? 'is-alert' : ''}`}>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  )
}

/* ---------- Fiche client : Score Buck et capacité d'emprunt ---------- */
export function ClientScore({ client, canOperate, onToast, onReload }) {
  const [edit, setEdit] = useState(false)
  const [value, setValue] = useState('')
  const s = client.score
  const cap = client.capacity
  if (!s) return null
  return (
    <section className="pn-staff-card pn-bank-card">
      <header>
        <h3>
          <Icon name="spark" size={20} /> Score Buck
        </h3>
        <span className={`pn-plan-pill ${s.grade.tone}`}>
          {s.value} / 1000 · {s.grade.letter} {s.grade.label}
        </span>
      </header>
      <ul className="pn-bank-score">
        {Object.entries(s.parts).map(([k, v]) => (
          <li key={k}>
            <span>
              {PART_LABELS[k]} <small>({s.weights[k]} %)</small>
            </span>
            <span className="pn-bank-bar">
              <span style={{ width: `${Math.round(v * 100)}%` }} />
            </span>
            <small>{Math.round(v * s.weights[k] * 10)}</small>
          </li>
        ))}
      </ul>
      <p className="pn-muted">
        {s.details.loans} crédit(s) · solde moyen {formatMoney(s.details.averageBalance)} · client depuis {s.details.days} jour(s) ·{' '}
        {s.details.operations} opération(s) en 30 jours.
        {s.override && ` Calcul du bot : ${s.computed}. Corrigé par ${s.override.by} le ${formatWhen(s.override.at)} : ${s.override.note}.`}
      </p>
      {cap && (
        <div className="pn-bank-total">
          <span>Capacité d’emprunt conseillée</span>
          <strong>{formatMoney(cap.capacity)}</strong>
          <small>{cap.reasons.join(' ')}</small>
        </div>
      )}
      {canOperate && !client.self && (
        <div className="pn-staff-buttons">
          <button
            type="button"
            className="pn-mini"
            onClick={() => {
              setValue(String(s.value))
              setEdit(true)
            }}
          >
            Corriger le score
          </button>
          {s.override && (
            <button type="button" className="pn-mini" onClick={() => setEdit('reset')}>
              Revenir au calcul du bot
            </button>
          )}
        </div>
      )}
      {edit && (
        <ConfirmDialog
          title={edit === 'reset' ? 'Revenir au calcul du bot' : 'Corriger le Score Buck'}
          icon="spark"
          confirmLabel="Enregistrer"
          motif={edit === 'reset' ? 'optional' : 'required'}
          motifAutoFocus={edit === 'reset'}
          onClose={() => setEdit(false)}
          onConfirm={async (note) => {
            const out = await bankSetScore(client.id, { value: edit === 'reset' ? null : value, note })
            setEdit(false)
            onToast(out.message)
            onReload()
          }}
          extra={
            edit === 'reset' ? null : (
              <label className="pn-input-wrap">
                <span className="pn-input-label">Score (0 à 1000)</span>
                <input className="pn-input" inputMode="numeric" autoFocus value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d]/g, ''))} />
              </label>
            )
          }
        >
          <p className="pn-muted">
            {edit === 'reset'
              ? `Le bot reprend son calcul (${s.computed}).`
              : 'Le score corrigé reste en place jusqu’à ce qu’un banquier revienne au calcul du bot. Il change la capacité d’emprunt et le taux conseillé.'}
          </p>
        </ConfirmDialog>
      )}
    </section>
  )
}

