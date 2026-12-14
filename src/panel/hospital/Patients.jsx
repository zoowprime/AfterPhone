import { useCallback, useEffect, useMemo, useState } from 'react'
import { Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { hospitalOpenFile, hospitalPatient, hospitalPatientAction, hospitalBill, hospitalPatients, hospitalPeople, hospitalPharmacy, hospitalSurgery, hospitalSurgeryOp, hospitalSurgeryStart } from '../panelApi'
import SurgeryGame from './SurgeryGame'
import { formatMoney } from '../bank/bankText'
import { formatWhen } from '../staff/staffText'
import VitalsMonitor from './VitalsMonitor'

/* =========================================
   PATIENTS DE L'HÔPITAL
   - Tableau : dossiers ouverts, du plus grave au moins grave, avec le temps
     restant avant que l'état empire (compte à rebours en direct).
   - Dossier : moniteur de constantes, kit de diagnostic, gestes, chronologie.
   Les boutons dépendent du poste (me.actions, calculé par le bot).
   ========================================= */

const STATE_TONE = { stable: 'is-stable', unstable: 'is-unstable', critical: 'is-critical', dead: 'is-dead' }
const TRIAGE_CHOICES = [
  { id: 'minor', label: 'Mineur', text: 'Peut attendre : douleur supportable, constantes normales.' },
  { id: 'moderate', label: 'Modéré', text: 'À voir rapidement : douleur forte, constantes un peu dérangées.' },
  { id: 'critical', label: 'Critique', text: 'Urgence vitale : saignement, inconscience, constantes mauvaises.' },
]
const GESTURES = ['Compression', 'Immobilisation', 'Perfusion', 'Oxygène', 'Position latérale de sécurité', 'Réchauffement']
const SEVERITY = { minor: 'Mineure', major: 'Majeure', fatal: 'Mortelle' }

function useNow(active = true) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!active) return undefined
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [active])
  return now
}

function clock(ms) {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// Compte à rebours avant l'aggravation (null = l'état n'empirera plus)
function Countdown({ deadline, stepMs, now }) {
  if (!deadline) return <span className="pn-pt-count is-calm">État figé</span>
  const left = deadline - now
  const ratio = Math.max(0, Math.min(1, left / stepMs))
  return (
    <span className={`pn-pt-count ${left < 3 * 60_000 ? 'is-urgent' : ''}`} title="Avant que l’état empire sans soins">
      <span className="pn-pt-bar"><span style={{ width: `${ratio * 100}%` }} /></span>
      {left > 0 ? clock(left) : 'Aggravation…'}
    </span>
  )
}

/* ---------- Tableau des patients ---------- */
export default function Patients({ companyId, me, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [fetchedAt, setFetchedAt] = useState(0)
  const [openId, setOpenId] = useState(null)
  const [creating, setCreating] = useState(false)
  const now = useNow(Boolean(data?.open.length))

  const load = useCallback(() => {
    hospitalPatients(companyId)
      .then((d) => {
        setData(d)
        setFetchedAt(Date.now())
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [companyId])
  useEffect(() => {
    load()
    const t = setInterval(load, 20_000)
    return () => clearInterval(t)
  }, [load])

  if (openId) {
    return (
      <PatientFile
        companyId={companyId}
        fileId={openId}
        me={me}
        meta={data}
        onBack={() => {
          setOpenId(null)
          load()
        }}
        onToast={onToast}
      />
    )
  }
  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement des patients…</p>
  const stepMs = data.stepMinutes * 60_000

  return (
    <>
      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="medical" size={20} /> Patients en charge
          </h3>
          <div className="pn-staff-card-actions">
            {me.actions.open && (
              <button type="button" className="pn-mini" onClick={() => setCreating(true)}>
                <Icon name="plus" size={16} /> Ouvrir un dossier
              </button>
            )}
          </div>
        </header>
        {data.open.length === 0 ? (
          <p className="pn-muted pn-empty-line">Aucun patient pour l’instant. À l’arrivée d’un patient (ambulance ou à pied), ouvre son dossier.</p>
        ) : (
          <div className="pn-pt-grid">
            {data.open.map((p) => (
              <button key={p.id} type="button" className={`pn-pt-card ${STATE_TONE[p.state]}`} onClick={() => setOpenId(p.id)}>
                <span className="pn-pt-state">{p.stateLabel}</span>
                <strong>{p.name}</strong>
                <small>
                  N° {p.id} · {p.arrivalLabel} · {p.circumstance}
                </small>
                <span className="pn-pt-tags">
                  {p.triageLabel ? <span className="pn-badge">Triage : {p.triageLabel}</span> : <span className="pn-badge is-warn">À trier</span>}
                  {p.diagnosis ? <span className="pn-badge is-good">{p.diagnosis.name}</span> : <span className="pn-badge is-dim">Sans diagnostic</span>}
                </span>
                <Countdown deadline={p.nextChangeIn == null ? null : fetchedAt + p.nextChangeIn} stepMs={stepMs} now={now} />
              </button>
            ))}
          </div>
        )}
        <p className="pn-muted pn-staff-hint">
          Sans soins, un patient s’aggrave toutes les {data.stepMinutes} minutes (Stable → Instable → Critique → Décès). Stabiliser remet le compteur à zéro.
        </p>
      </section>

      {data.closed.length > 0 && (
        <section className="pn-staff-card">
          <header>
            <h3>
              <Icon name="history" size={20} /> Dossiers clos
            </h3>
          </header>
          <ul className="pn-staff-items">
            {data.closed.map((p) => (
              <li key={p.id} className="pn-pt-closed" onClick={() => setOpenId(p.id)}>
                <span className={`pn-pt-dot ${STATE_TONE[p.status === 'dead' ? 'dead' : 'stable']}`} />
                <span className="pn-player-names">
                  <strong>{p.name}</strong>
                  <small>
                    N° {p.id} · {p.statusLabel} · {formatWhen(p.closedAt)}
                  </small>
                </span>
                <Icon name="chevron" size={16} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {creating && (
        <OpenFileDialog
          companyId={companyId}
          me={me}
          circumstances={data.circumstances}
          onClose={() => setCreating(false)}
          onDone={(out) => {
            setCreating(false)
            onToast?.(out.message)
            setOpenId(out.file.id)
          }}
        />
      )}
    </>
  )
}

/* ---------- Ouvrir un dossier ---------- */
function OpenFileDialog({ companyId, me, circumstances, onClose, onDone }) {
  const [q, setQ] = useState('')
  const [people, setPeople] = useState([])
  const [patient, setPatient] = useState(null)
  const [arrival, setArrival] = useState(me.role === 'paramedic' ? 'ambulance' : 'walk')
  const [circumstance, setCircumstance] = useState('')
  const [reason, setReason] = useState('')
  const [report, setReport] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (q.trim().length < 2) {
      setPeople([])
      return undefined
    }
    const t = setTimeout(() => {
      hospitalPeople(companyId, q.trim())
        .then((d) => setPeople(d.people))
        .catch(() => setPeople([]))
    }, 250)
    return () => clearTimeout(t)
  }, [q, companyId])

  const save = async () => {
    if (!patient) return setError('Choisis le patient.')
    if (!circumstance) return setError('Indique les circonstances.')
    setBusy(true)
    setError('')
    try {
      onDone(await hospitalOpenFile(companyId, { patientId: patient.id, arrival, circumstance, reason, report }))
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <Dialog
      title="Nouveau dossier patient"
      icon="medical"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={save} disabled={busy}>
            {busy ? 'Un instant…' : 'Ouvrir le dossier'}
          </button>
        </>
      }
    >
      <span className="pn-input-label">Patient</span>
      {patient ? (
        <div className="pn-pt-picked">
          <strong>{patient.name}</strong>
          <small>
            {patient.sex} · {patient.age} ans
          </small>
          <button type="button" className="pn-link" onClick={() => setPatient(null)}>
            Changer
          </button>
        </div>
      ) : (
        <>
          <input className="pn-input" placeholder="Nom ou prénom…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          <ul className="pn-pt-people">
            {people.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => setPatient(p)}>
                  <strong>{p.name}</strong>
                  <small>
                    {p.sex} · {p.age} ans
                  </small>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <span className="pn-input-label">Arrivée</span>
      <div className="pn-pt-seg">
        {[
          ['ambulance', 'En ambulance'],
          ['walk', 'À pied'],
        ].map(([id, label]) => (
          <button key={id} type="button" className={arrival === id ? 'is-active' : ''} onClick={() => setArrival(id)}>
            {label}
          </button>
        ))}
      </div>

      <span className="pn-input-label">Circonstances</span>
      <div className="pn-pt-chips">
        {circumstances.map((c) => (
          <button key={c.id} type="button" className={circumstance === c.id ? 'is-active' : ''} onClick={() => setCircumstance(c.id)}>
            {c.label}
          </button>
        ))}
      </div>

      <label className="pn-input-wrap">
        <span className="pn-input-label">Ce que dit le patient (facultatif)</span>
        <textarea className="pn-input" rows={2} maxLength={400} value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      {arrival === 'ambulance' && (
        <label className="pn-input-wrap">
          <span className="pn-input-label">Bilan de l’ambulancier</span>
          <textarea
            className="pn-input"
            rows={3}
            maxLength={400}
            placeholder="Ce que tu as constaté et fait sur place. Un bilan précis fait gagner 5 minutes."
            value={report}
            onChange={(e) => setReport(e.target.value)}
          />
        </label>
      )}
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}

/* ---------- Dossier d'un patient ---------- */
function PatientFile({ companyId, fileId, me, meta, onBack, onToast }) {
  const [file, setFile] = useState(null)
  const [fetchedAt, setFetchedAt] = useState(0)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState(null)
  const [busy, setBusy] = useState('')
  const [surgery, setSurgery] = useState(null) // { id, operation, params }
  const open = file?.status === 'open'
  const now = useNow(open)

  const load = useCallback(() => {
    hospitalPatient(companyId, fileId)
      .then((d) => {
        setFile(d.file)
        setFetchedAt(Date.now())
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [companyId, fileId])
  useEffect(() => {
    load()
    const t = setInterval(load, 20_000)
    return () => clearInterval(t)
  }, [load])

  // Les fenêtres affichent l'erreur elles-mêmes ; les boutons directs la montrent en bulle (quick)
  const run = async (action, body = {}) => {
    setBusy(action)
    try {
      const out = await hospitalPatientAction(companyId, fileId, action, body)
      setFile(out.file)
      setFetchedAt(Date.now())
      setDialog(null)
      onToast?.(out.message)
    } finally {
      setBusy('')
    }
  }
  const quick = (action) => run(action).catch((e) => onToast?.(e.message))

  const pathologies = useMemo(() => meta?.pathologies || [], [meta])
  if (error) return <><BackLink onBack={onBack} /><div className="pn-notice"><p>{error}</p></div></>
  if (!file) return <p className="pn-loading">Chargement du dossier…</p>
  const a = open ? me.actions : {}
  const stepMs = (meta?.stepMinutes || 15) * 60_000
  const vitals = file.exams.vitals?.data

  return (
    <div className="pn-pt-file">
      <BackLink onBack={onBack} />
      <header className={`pn-pt-head ${STATE_TONE[file.state]}`}>
        <div>
          <small>
            Dossier n° {file.id} · ouvert le {formatWhen(file.openedAt)} par {file.openedBy}
          </small>
          <h2>{file.name}</h2>
          <p className="pn-muted">
            {file.arrivalLabel} · {file.circumstance}
            {file.triageLabel ? ` · triage ${file.triageLabel.toLowerCase()}` : ''}
          </p>
          {/* Faim et soif du patient (pointage « En session ») : affaibli à 0 % */}
          {file.condition && (file.condition.weakened || file.condition.low) && (
            <p className={`pn-pt-condition ${file.condition.weakened ? 'is-weak' : ''}`}>
              {file.condition.label} · faim {file.condition.hunger} %, soif {file.condition.thirst} %
            </p>
          )}
        </div>
        <div className="pn-pt-head-state">
          <span className="pn-pt-state">{open ? file.stateLabel : file.statusLabel}</span>
          {open && <Countdown deadline={file.nextChangeIn == null ? null : fetchedAt + file.nextChangeIn} stepMs={stepMs} now={now} />}
        </div>
      </header>

      <div className="pn-pt-layout">
        <div className="pn-pt-main">
          <VitalsMonitor vitals={vitals} dead={file.state === 'dead'} />
          {vitals && (
            <p className="pn-muted pn-pt-measured">
              Mesuré {formatWhen(file.exams.vitals.at)} par {file.exams.vitals.actor}
            </p>
          )}

          {open && (
            <div className="pn-pt-actions">
              {a.vitals && <ActionButton icon="refresh" label="Relever les constantes" busy={busy === 'vitals'} onClick={() => quick('vitals')} />}
              {a.stabilize && <ActionButton icon="medical" label="Stabiliser" onClick={() => setDialog('stabilize')} />}
              {a.triage && <ActionButton icon="grid" label={file.triage ? 'Revoir le triage' : 'Trier'} onClick={() => setDialog('triage')} />}
              {a.scan && <ActionButton icon="search" label="Scanner" busy={busy === 'scan'} onClick={() => quick('scan')} />}
              {a.interview && <ActionButton icon="user" label="Interrogatoire" busy={busy === 'interview'} onClick={() => quick('interview')} />}
              {a.administer && <ActionButton icon="use" label="Administrer" onClick={() => setDialog('administer')} />}
              {a.resuscitate && file.state === 'critical' && (
                <ActionButton icon="bolt" label="Réanimer" busy={busy === 'resuscitate'} onClick={() => quick('resuscitate')} />
              )}
              {a.operate && <ActionButton icon="spark" label="Opérer" onClick={() => setDialog('operate')} />}
              {a.diagnose && <ActionButton icon="check" label={file.diagnosis ? 'Revoir le diagnostic' : 'Poser le diagnostic'} onClick={() => setDialog('diagnose')} />}
              {a.report && <ActionButton icon="idcard" label="Bilan" onClick={() => setDialog('report')} />}
              {a.note && <ActionButton icon="history" label="Note" onClick={() => setDialog('note')} />}
              {a.discharge && <ActionButton icon="logout" label="Sortie" onClick={() => setDialog('discharge')} />}
            </div>
          )}

          <div className="pn-pt-exams">
            <ExamCard title="Scanner" icon="search" exam={file.exams.scan}>
              {file.exams.scan && <p>{file.exams.scan.data.finding}</p>}
            </ExamCard>
            <ExamCard title="Interrogatoire" icon="user" exam={file.exams.interview}>
              {file.exams.interview && (
                <ul>
                  {file.exams.interview.data.complaints.map((c) => (
                    <li key={c}>« {c} »</li>
                  ))}
                </ul>
              )}
            </ExamCard>
          </div>

          {(file.reason || file.report) && (
            <section className="pn-staff-card pn-pt-notes">
              {file.reason && (
                <p>
                  <strong>Le patient :</strong> {file.reason}
                </p>
              )}
              {file.report && (
                <p>
                  <strong>Bilan ambulancier :</strong> {file.report}
                </p>
              )}
            </section>
          )}
        </div>

        <aside className="pn-pt-side">
          <section className="pn-staff-card">
            <header>
              <h3>
                <Icon name="check" size={18} /> Diagnostic
              </h3>
            </header>
            {file.diagnosis ? (
              <>
                <p className="pn-pt-diag">{file.diagnosis.name}</p>
                <p className="pn-muted">
                  Par {file.diagnosedBy} · {formatWhen(file.diagnosedAt)}
                </p>
                <span className="pn-input-label">Protocole de soins</span>
                <ul className="pn-pt-protocol">
                  {file.protocol.map((t, i) => (
                    <li key={i}>
                      {t.label}
                      {t.note && <small> ({t.note})</small>}
                    </li>
                  ))}
                </ul>
                {file.given.length > 0 && (
                  <>
                    <span className="pn-input-label">Déjà donné</span>
                    <div className="pn-hosp-chips">
                      {file.given.map((g) => (
                        <span key={g.id} className="pn-badge">
                          {g.count} × {g.name}
                        </span>
                      ))}
                      {file.actsDone.map((t) => (
                        <span key={t} className="pn-badge is-good">
                          {t}
                        </span>
                      ))}
                    </div>
                  </>
                )}
                {file.treated && <p className="pn-pt-cured">Traitement complet : le patient se rétablit. Il peut sortir.</p>}
              </>
            ) : (
              <p className="pn-muted">Pas encore de diagnostic. Le médecin examine le patient puis conclut.</p>
            )}
          </section>

          {(file.bill || me.canBill) && (
            <section className="pn-staff-card">
              <header>
                <h3>
                  <Icon name="card" size={18} /> Facture
                </h3>
              </header>
              {file.bill ? (
                <p className="pn-pt-bill">
                  <strong>{formatMoney(file.bill.amount)}</strong>
                  <span className={`pn-badge ${file.bill.status === 'paid' ? 'is-good' : 'is-warn'}`}>{file.bill.statusLabel}</span>
                  <small className="pn-muted">{file.bill.motif}</small>
                </p>
              ) : (
                <>
                  <p className="pn-muted">Tarif conseillé d’après les soins : {formatMoney(file.suggestedBill)}.</p>
                  <button type="button" className="pn-mini" onClick={() => setDialog('bill')}>
                    Facturer le patient
                  </button>
                </>
              )}
            </section>
          )}

          <section className="pn-staff-card">
            <header>
              <h3>
                <Icon name="history" size={18} /> Chronologie
              </h3>
            </header>
            <ol className="pn-pt-timeline">
              {[...file.events].reverse().map((e) => (
                <li key={e.id} className={`is-${e.kind}`}>
                  <span>{eventText(e)}</span>
                  <small>
                    {formatWhen(e.at)}
                    {e.actor ? ` · ${e.actor}` : ''}
                  </small>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>

      {dialog === 'triage' && (
        <ChoiceDialog
          title="Triage"
          choices={TRIAGE_CHOICES.map((t) => ({ id: t.id, label: t.label, text: t.text }))}
          initial={file.triage}
          confirm="Enregistrer"
          onClose={() => setDialog(null)}
          onSave={(id) => run('triage', { triage: id })}
        />
      )}
      {dialog === 'stabilize' && (
        <ChoiceDialog
          title="Stabiliser le patient"
          choices={GESTURES.map((g) => ({ id: g, label: g }))}
          note={file.state === 'critical' ? 'Patient critique : la stabilisation ne fait gagner que la moitié du temps. Il lui faut un traitement.' : 'Remet le compteur d’aggravation à zéro, sans guérir.'}
          confirm="Stabiliser"
          onClose={() => setDialog(null)}
          onSave={(id) => run('stabilize', { gesture: id })}
        />
      )}
      {dialog === 'diagnose' && (
        <ChoiceDialog
          title="Poser le diagnostic"
          choices={pathologies.map((p) => ({ id: p.id, label: p.name, text: `${p.group} · ${SEVERITY[p.severity]}` }))}
          initial={file.diagnosis?.id}
          note="Appuie-toi sur les constantes, le scanner et l’interrogatoire. Un mauvais diagnostic mène à un mauvais traitement."
          confirm="Conclure"
          onClose={() => setDialog(null)}
          onSave={(id) => run('diagnose', { pathology: id })}
        />
      )}
      {(dialog === 'note' || dialog === 'report') && (
        <TextDialog
          title={dialog === 'note' ? 'Ajouter une note' : 'Bilan de l’ambulancier'}
          placeholder={dialog === 'note' ? 'Soins donnés, observation, consigne…' : 'Ce que tu as constaté et fait sur place.'}
          onClose={() => setDialog(null)}
          onSave={(text) => run(dialog, { text })}
        />
      )}
      {dialog === 'operate' && (
        <OperateDialog
          companyId={companyId}
          file={file}
          onClose={() => setDialog(null)}
          onStart={(s) => {
            setDialog(null)
            setSurgery(s)
          }}
        />
      )}
      {surgery && (
        <SurgeryGame
          patient={file.name}
          operation={surgery.operation}
          params={surgery.params}
          onFinish={async (inputs) => {
            const out = await hospitalSurgeryOp(companyId, surgery.id, 'finish', inputs)
            setFile(out.file)
            setFetchedAt(Date.now())
            onToast?.(out.message)
            return out.result
          }}
          onAbandon={() => {
            hospitalSurgeryOp(companyId, surgery.id, 'abandon')
              .then((o) => onToast?.(o.message))
              .catch((e) => onToast?.(e.message))
              .finally(load)
            setSurgery(null)
          }}
          onClose={() => {
            setSurgery(null)
            load()
          }}
        />
      )}
      {dialog === 'bill' && (
        <BillDialog
          file={file}
          onClose={() => setDialog(null)}
          onSave={async (body) => {
            const out = await hospitalBill(companyId, { fileId: file.id, ...body })
            setFile((f) => ({ ...f, bill: out.bill }))
            setDialog(null)
            onToast?.(out.message)
          }}
        />
      )}
      {dialog === 'administer' && (
        <AdministerDialog
          companyId={companyId}
          file={file}
          role={me.role}
          onClose={() => setDialog(null)}
          onSave={(body) => run('administer', body)}
        />
      )}
      {dialog === 'discharge' && <DischargeDialog stable={file.state === 'stable'} canPrescribe={Boolean(me.actions.diagnose)} onClose={() => setDialog(null)} onSave={(body) => run('discharge', body)} />}
    </div>
  )
}

function eventText(e) {
  const d = e.data || {}
  switch (e.kind) {
    case 'open':
      return `Dossier ouvert (${d.arrival}, ${d.circumstance}), état ${String(d.state).toLowerCase()}`
    case 'report':
      return `Bilan ambulancier${d.bonus ? ` (${d.bonus})` : ''} : ${d.text}`
    case 'triage':
      return `Triage : ${d.label}`
    case 'vitals':
      return d.hr ? `Constantes : FC ${d.hr}, SpO₂ ${d.spo2} %, TA ${d.sys}/${d.dia}, ${d.temp} °C` : 'Constantes : aucun signe vital'
    case 'stabilize':
      return `Stabilisation : ${d.gesture}${d.partial ? ' (effet réduit, patient critique)' : ''}`
    case 'scan':
      return 'Scanner réalisé'
    case 'interview':
      return 'Interrogatoire'
    case 'diagnose':
      return `Diagnostic : ${d.name}`
    case 'note':
      return d.text
    case 'administer':
      return `${d.name} (${String(d.quality).toLowerCase()}) : ${String(d.effect).toLowerCase()}`
    case 'act':
      return d.text || d.act
    case 'cured':
      return d.text || 'Traitement complet'
    case 'state':
      return `État : ${({ stable: 'stable', unstable: 'instable', critical: 'critique', dead: 'décès' })[d.to] || d.to}${d.cause ? ` (${d.cause.toLowerCase()})` : ''}`
    case 'close':
      return d.status === 'dead' ? `Décès${d.note ? ` : ${d.note}` : ''}` : d.status === 'left' ? `Sortie contre avis médical : ${d.note}` : `Sortie${d.note ? ` : ${d.note}` : ''}`
    default:
      return e.kind
  }
}

function BackLink({ onBack }) {
  return (
    <button type="button" className="pn-mini pn-job-back" onClick={onBack}>
      <span className="pn-job-back-arrow">
        <Icon name="chevron" size={16} />
      </span>
      Patients
    </button>
  )
}

function ActionButton({ icon, label, onClick, busy }) {
  return (
    <button type="button" className="pn-pt-action" onClick={onClick} disabled={busy}>
      <Icon name={icon} size={20} />
      {busy ? 'Un instant…' : label}
    </button>
  )
}

function ExamCard({ title, icon, exam, children }) {
  return (
    <section className={`pn-staff-card pn-pt-exam ${exam ? '' : 'is-empty'}`}>
      <header>
        <h3>
          <Icon name={icon} size={18} /> {title}
        </h3>
        {exam && <small className="pn-muted">{formatWhen(exam.at)}</small>}
      </header>
      {exam ? children : <p className="pn-muted">Pas encore fait.</p>}
    </section>
  )
}

function ChoiceDialog({ title, choices, initial, note, confirm, onClose, onSave }) {
  const [choice, setChoice] = useState(initial || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const save = async () => {
    if (!choice) return setError('Fais un choix.')
    setBusy(true)
    try {
      await onSave(choice)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={title}
      icon="medical"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={save} disabled={busy || !choice}>
            {busy ? 'Un instant…' : confirm}
          </button>
        </>
      }
    >
      {note && <p className="pn-muted">{note}</p>}
      <div className="pn-sector-pick">
        {choices.map((c) => (
          <button key={c.id} type="button" className={`pn-sector ${choice === c.id ? 'is-active' : ''}`} onClick={() => setChoice(c.id)}>
            <span>
              <strong>{c.label}</strong>
              {c.text && <small>{c.text}</small>}
            </span>
          </button>
        ))}
      </div>
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}

function TextDialog({ title, placeholder, onClose, onSave }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const save = async () => {
    setBusy(true)
    try {
      await onSave(text)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={title}
      icon="history"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={save} disabled={busy || text.trim().length < 3}>
            {busy ? 'Un instant…' : 'Enregistrer'}
          </button>
        </>
      }
    >
      <textarea className="pn-input" rows={4} maxLength={400} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}

function DischargeDialog({ stable, canPrescribe, onClose, onSave }) {
  const [against, setAgainst] = useState(!stable)
  const [note, setNote] = useState('')
  const [prescription, setPrescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const save = async () => {
    setBusy(true)
    try {
      await onSave({ againstAdvice: against, note, prescription })
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title="Sortie du patient"
      icon="logout"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={save} disabled={busy || (against && note.trim().length < 3)}>
            {busy ? 'Un instant…' : 'Clore le dossier'}
          </button>
        </>
      }
    >
      <div className="pn-pt-seg">
        <button type="button" className={!against ? 'is-active' : ''} disabled={!stable} onClick={() => setAgainst(false)}>
          Sortie autorisée
        </button>
        <button type="button" className={against ? 'is-active' : ''} onClick={() => setAgainst(true)}>
          Contre avis médical
        </button>
      </div>
      {!stable && <p className="pn-muted">Le patient n’est pas stable : seule une sortie contre avis médical est possible.</p>}
      <label className="pn-input-wrap">
        <span className="pn-input-label">{against ? 'Pourquoi part-il ?' : 'Consignes de sortie (facultatif)'}</span>
        <textarea className="pn-input" rows={3} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {canPrescribe && !against && (
        <label className="pn-input-wrap">
          <span className="pn-input-label">Ordonnance (facultatif)</span>
          <textarea
            className="pn-input"
            rows={3}
            maxLength={400}
            placeholder="Ex. : antalgique 3 fois par jour pendant 5 jours, repos, revenir si fièvre."
            value={prescription}
            onChange={(e) => setPrescription(e.target.value)}
          />
        </label>
      )}
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}

/* ---------- Administrer un médicament (stock de la pharmacie) ---------- */
const Q_ORDER = [
  ['excellent', 'Excellent'],
  ['standard', 'Standard'],
  ['poor', 'Médiocre'],
]

function AdministerDialog({ companyId, file, role, onClose, onSave }) {
  const [stock, setStock] = useState(null)
  const [error, setError] = useState('')
  const [pick, setPick] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    hospitalPharmacy(companyId)
      .then((d) => setStock(d.meds))
      .catch((e) => setError(e.message))
  }, [companyId])

  const prescribed = new Set((file.protocol || []).map((t) => t.med).filter(Boolean))
  const meds = (stock || [])
    .filter((m) => (role === 'paramedic' ? m.id === 'serum' : true))
    .sort((x, y) => Number(prescribed.has(y.id)) - Number(prescribed.has(x.id)) || y.total - x.total)
  const save = async () => {
    setBusy(true)
    try {
      await onSave({ itemId: pick.id, quality: pick.quality })
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title="Administrer un médicament"
      icon="medical"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={save} disabled={busy || !pick}>
            {busy ? 'Un instant…' : 'Administrer'}
          </button>
        </>
      }
    >
      {!stock && !error && <p className="pn-loading">Ouverture de la pharmacie…</p>}
      {stock && (
        <div className="pn-pt-admin">
          {meds.map((m) => (
            <div key={m.id} className={`pn-pt-admin-row ${prescribed.has(m.id) ? 'is-prescribed' : ''}`}>
              <span className="pn-player-names">
                <strong>
                  {m.name} {m.narcotic && <small className="pn-badge is-danger">Stupéfiant</small>}
                </strong>
                <small>{prescribed.has(m.id) ? 'Prescrit par le protocole' : m.category}</small>
              </span>
              <div className="pn-ph-q">
                {Q_ORDER.map(([q, label]) => (
                  <button
                    key={q}
                    type="button"
                    className={`is-${q} ${pick?.id === m.id && pick.quality === q ? 'is-active' : ''}`}
                    disabled={!m.byQuality[q]}
                    onClick={() => setPick({ id: m.id, quality: q })}
                  >
                    <b>{m.byQuality[q]}</b> {label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="pn-muted">Une dose sort de la pharmacie. Un produit médiocre soigne moins bien et peut faire empirer l’état ; un stupéfiant est inscrit au registre.</p>
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}

/* ---------- Facturer un dossier ---------- */
function BillDialog({ file, onClose, onSave }) {
  const [amount, setAmount] = useState(Math.round((file.suggestedBill || 0) / 100))
  const [motif, setMotif] = useState(file.diagnosis ? `Soins : ${file.diagnosis.name}` : 'Consultation')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const save = async () => {
    setBusy(true)
    try {
      await onSave({ amount: Number(amount), motif })
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={`Facturer · ${file.name}`}
      icon="card"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={save} disabled={busy || !(Number(amount) > 0)}>
            {busy ? 'Un instant…' : 'Envoyer la facture'}
          </button>
        </>
      }
    >
      <label className="pn-input-wrap">
        <span className="pn-input-label">Montant ($) · conseillé {formatMoney(file.suggestedBill)}</span>
        <input className="pn-input" type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <label className="pn-input-wrap">
        <span className="pn-input-label">Motif</span>
        <input className="pn-input" maxLength={140} value={motif} onChange={(e) => setMotif(e.target.value)} />
      </label>
      <p className="pn-muted">Le patient reçoit la facture en message privé et la paie depuis le panel (Actions → Soins et factures). L’argent arrive dans la caisse de l’hôpital.</p>
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}

/* ---------- Bloc opératoire : choix du type d'opération ---------- */
function OperateDialog({ companyId, file, onClose, onStart }) {
  const [data, setData] = useState(null)
  const [pick, setPick] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    hospitalSurgery(companyId, file.id)
      .then(setData)
      .catch((e) => setError(e.message))
  }, [companyId, file.id])
  const anesthetized = file.given.some((g) => g.id === 'anesthesiant')
  const go = async () => {
    setBusy(true)
    try {
      const out = await hospitalSurgeryStart(companyId, file.id, pick)
      onStart({ id: out.id, operation: out.operation, params: out.params })
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={`Bloc opératoire · ${file.name}`}
      icon="medical"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          {data?.current ? (
            <button type="button" className="pn-button" onClick={() => onStart(data.current)}>
              Reprendre l’opération
            </button>
          ) : (
            <button type="button" className="pn-button" onClick={go} disabled={busy || !pick || !anesthetized}>
              {busy ? 'Un instant…' : 'Entrer au bloc'}
            </button>
          )}
        </>
      }
    >
      {!anesthetized && (
        <p className="pn-staff-warning">
          <Icon name="warning" size={18} />
          <span>Le patient n’a pas reçu d’anesthésiant : administre-le d’abord.</span>
        </p>
      )}
      {data?.current && <p className="pn-muted">Une opération est en cours ({data.current.operation.name}). Les phases recommencent.</p>}
      {!data && !error && <p className="pn-loading">Préparation du bloc…</p>}
      {data && !data.current && (
        <div className="pn-sector-pick">
          {data.options.map((o) => (
            <button key={o.id} type="button" className={`pn-sector ${pick === o.id ? 'is-active' : ''}`} onClick={() => setPick(o.id)}>
              <span>
                <strong>{o.name}</strong>
                <small>{o.text}</small>
              </span>
            </button>
          ))}
        </div>
      )}
      <p className="pn-muted">Choisis l’opération d’après ton diagnostic. Une opération qui ne correspond pas à son mal ne le soigne pas et l’affaiblit.</p>
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}
