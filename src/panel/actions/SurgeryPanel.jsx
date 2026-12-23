import { useCallback, useEffect, useState } from 'react'
import { Icon } from '../icons'
import SurgeryGame from '../hospital/SurgeryGame'
import { hospitalSurgeryOp, hospitalSurgeryStart, hospitalTheatre, rpPeople } from '../panelApi'

/* =========================================
   ACTIONS → BLOC OPÉRATOIRE (médecins licenciés)
   1. Le patient (dossier ouvert, anesthésié).  2. L'opération.
   3. Qui peut regarder en direct : le patient est proposé d'office.
   Chaque invité choisit sur son panel ; ses gestes partent alors en direct.
   ========================================= */

function blockedBy(p) {
  if (p.current) return ''
  if (p.operated) return 'Déjà opéré'
  if (!p.anesthetized) return 'Pas encore anesthésié'
  return ''
}

export default function SurgeryPanel({ companyId, onToast, params }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [picked, setPicked] = useState(params?.fileId || null)
  const [operation, setOperation] = useState(null)
  const [people, setPeople] = useState([])
  const [guests, setGuests] = useState(null) // null : choix d'office (le patient s'il est en jeu)
  const [busy, setBusy] = useState(false)
  const [game, setGame] = useState(null) // { id, operation, params, patient, live }

  const load = useCallback(() => {
    hospitalTheatre(companyId)
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
    rpPeople()
      .then((d) => setPeople(d.people))
      .catch(() => {})
  }, [companyId])
  useEffect(() => {
    load()
    const t = setInterval(load, 15000)
    return () => clearInterval(t)
  }, [load])

  if (error && !data) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Préparation du bloc…</p>

  const patient = data.patients.find((p) => p.fileId === picked) || null
  const blocked = patient ? blockedBy(patient) : ''
  const chosen = guests || (patient?.inGame ? [patient.patientId] : [])
  const others = people.filter((p) => p.id !== patient?.patientId)
  const toggle = (id) => setGuests(chosen.includes(id) ? chosen.filter((g) => g !== id) : [...chosen, id])
  const pick = (p) => {
    setPicked(p.fileId)
    setOperation(null)
    setGuests(null)
    setError('')
  }

  const enter = async () => {
    setBusy(true)
    setError('')
    try {
      const s = patient.current || (await hospitalSurgeryStart(companyId, patient.fileId, operation))
      let live = null
      if (chosen.length) {
        // Une invitation refusée par le serveur n'empêche pas d'opérer
        try {
          const out = await hospitalSurgeryOp(companyId, s.id, 'invite', { playerIds: chosen })
          if (out.guests.length) live = { companyId, surgeryId: s.id, guests: out.guests }
          if (out.skipped.length) onToast(`Plus en jeu : ${out.skipped.join(', ')}.`)
        } catch (e) {
          onToast(e.message)
        }
      }
      setGame({ id: s.id, operation: s.operation, params: s.params, patient: patient.name, live })
    } catch (e) {
      setError(e.message)
      load()
    } finally {
      setBusy(false)
    }
  }
  const leave = () => {
    setGame(null)
    setOperation(null)
    setGuests(null)
    load()
  }
  const abandon = () =>
    hospitalSurgeryOp(companyId, game.id, 'abandon')
      .then((o) => onToast(o.message))
      .catch((e) => onToast(e.message))
      .finally(leave)

  return (
    <div className="pn-hosp pn-surg">
      <section className="pn-staff-card">
        <header>
          <h3>1. Le patient</h3>
        </header>
        {data.patients.length === 0 && <p className="pn-muted pn-empty-line">Aucun dossier ouvert. Les dossiers s’ouvrent dans Métiers, onglet Hôpital.</p>}
        <div className="pn-surg-list" role="radiogroup" aria-label="Patient">
          {data.patients.map((p) => {
            const why = blockedBy(p)
            return (
              <button key={p.fileId} type="button" role="radio" aria-checked={picked === p.fileId} className={`pn-sector ${picked === p.fileId ? 'is-active' : ''}`} onClick={() => pick(p)}>
                <span>
                  <strong>{p.name}</strong>
                  <small>
                    {p.stateLabel} · {p.diagnosis || 'sans diagnostic'}
                  </small>
                </span>
                <span className={`pn-badge ${p.current ? 'is-warn' : why ? 'is-dim' : 'is-good'}`}>{p.current ? 'Opération en cours' : why || 'Prêt'}</span>
              </button>
            )
          })}
        </div>
      </section>

      {patient && blocked && (
        <p className="pn-staff-warning">
          <Icon name="warning" size={18} />
          <span>{patient.operated ? `${patient.name} a déjà été opéré.` : `${patient.name} n’a pas reçu d’anesthésiant : administre-le depuis son dossier (Métiers, onglet Hôpital).`}</span>
        </p>
      )}

      {patient && !blocked && (
        <>
          <section className="pn-staff-card">
            <header>
              <h3>2. L’opération</h3>
            </header>
            {patient.current ? (
              <p className="pn-muted">{patient.current.operation.name} : opération en cours. Les phases recommencent depuis le début.</p>
            ) : (
              <>
                <p className="pn-muted">Choisis d’après ton diagnostic{patient.diagnosis ? ` (${patient.diagnosis})` : ''}. Une opération qui ne correspond pas à son mal l’affaiblit.</p>
                <div className="pn-surg-list" role="radiogroup" aria-label="Opération">
                  {data.options.map((o) => (
                    <button key={o.id} type="button" role="radio" aria-checked={operation === o.id} className={`pn-sector ${operation === o.id ? 'is-active' : ''}`} onClick={() => setOperation(o.id)}>
                      <span>
                        <strong>{o.name}</strong>
                        <small>{o.text}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>

          <section className="pn-staff-card">
            <header>
              <h3>3. Qui peut regarder en direct ?</h3>
              <span className="pn-badge is-dim">
                {chosen.length} / {data.maxGuests}
              </span>
            </header>
            <p className="pn-muted">Chaque joueur choisi reçoit une demande sur son panel. S’il accepte, il voit tes gestes en temps réel.</p>
            <div className="pn-surg-guests">
              {[...(patient.inGame ? [{ id: patient.patientId, name: `${patient.name} (patient)` }] : []), ...others].map((p) => {
                const on = chosen.includes(p.id)
                return (
                  <button key={p.id} type="button" aria-pressed={on} className={on ? 'is-on' : ''} disabled={!on && chosen.length >= data.maxGuests} onClick={() => toggle(p.id)}>
                    {on && <Icon name="check" size={14} />} {p.name}
                  </button>
                )
              })}
            </div>
            {!patient.inGame && <p className="pn-muted">{patient.name} n’est pas en jeu : impossible de lui proposer de regarder.</p>}
          </section>

          {error && <p className="pn-dialog-error" role="alert">{error}</p>}
          <button type="button" className="pn-button pn-surg-go" disabled={busy || (!patient.current && !operation)} onClick={enter}>
            {busy ? 'Un instant…' : patient.current ? 'Reprendre l’opération' : 'Entrer au bloc'}
          </button>
        </>
      )}

      {game && (
        <SurgeryGame
          patient={game.patient}
          operation={game.operation}
          params={game.params}
          live={game.live}
          onFinish={async (inputs) => (await hospitalSurgeryOp(companyId, game.id, 'finish', inputs)).result}
          onAbandon={abandon}
          onClose={({ failed }) => (failed ? abandon() : leave())}
        />
      )}
    </div>
  )
}
