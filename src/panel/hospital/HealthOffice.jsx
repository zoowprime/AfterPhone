import { useCallback, useEffect, useState } from 'react'
import { ConfirmDialog } from '../common/Dialog'
import { Icon } from '../icons'
import { healthFlagClose, healthLicence, healthList } from '../panelApi'
import { formatWhen } from '../staff/staffText'
import './Hospital.css'

/* =========================================
   DÉPARTEMENT DE LA SANTÉ (agents du gouvernement, nommés par le staff)
   Chercher un citoyen, voir ses licences médicales, les délivrer,
   suspendre, rétablir ou retirer. Le bot revérifie tout.
   ========================================= */

const KINDS = [
  { id: 'doctor', title: 'Licence d’exercer la médecine', who: 'Médecin · chirurgien' },
  { id: 'nurse', title: 'Autorisation d’exercer', who: 'Infirmier(e)' },
]
const TONE = { active: 'is-good', suspended: 'is-warn', revoked: 'is-danger' }
const ACTIONS = {
  issue: { title: 'Délivrer', label: 'Délivrer', motif: 'none', text: 'Le document officiel est ajouté à ses papiers : il peut exercer.' },
  suspend: { title: 'Suspendre', label: 'Suspendre', tone: 'danger', motif: 'required', text: 'Le papier porte le tampon « SUSPENDUE » : il ne peut plus soigner jusqu’à ce que la licence soit rétablie.' },
  restore: { title: 'Rétablir', label: 'Rétablir', motif: 'optional', text: 'La licence redevient valide.' },
  revoke: { title: 'Retirer', label: 'Retirer', tone: 'danger', motif: 'required', text: 'Le document est confisqué. Une nouvelle licence pourra être délivrée plus tard.' },
}

export default function HealthOffice({ onToast }) {
  const [q, setQ] = useState('')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(null)

  const load = useCallback((query) => {
    healthList(query)
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(() => {
    const t = setTimeout(() => load(q.trim()), q ? 300 : 0)
    return () => clearTimeout(t)
  }, [q, load])

  return (
    <div className="pn-hosp">
      <section className="pn-staff-card pn-hosp-me">
        <div className="pn-hosp-me-icon">
          <Icon name="medical" size={30} />
        </div>
        <div className="pn-hosp-me-text">
          <small>Gouvernement</small>
          <h3>Département de la Santé</h3>
          <p className="pn-muted">
            Tu reconnais les soignants aptes à exercer. Une licence peut être suspendue ou retirée pour faute grave, mort par négligence ou trafic de
            médicaments.
          </p>
        </div>
      </section>

      {data?.flags?.length > 0 && (
        <section className="pn-staff-card pn-hosp-flags">
          <header>
            <h3>
              <Icon name="warning" size={20} /> Signalements à examiner
            </h3>
          </header>
          <ul className="pn-ph-registry">
            {data.flags.map((f) => (
              <li key={f.id} className="is-unsigned">
                <span className="pn-player-names">
                  <strong>
                    {f.kindLabel} · {f.hospital}
                  </strong>
                  <small>
                    {f.note}
                    {f.actor ? ` · par ${f.actor}` : ''} · {formatWhen(f.at)}
                  </small>
                </span>
                <button
                  type="button"
                  className="pn-mini"
                  onClick={async () => {
                    try {
                      const out = await healthFlagClose(f.id)
                      setData((d) => ({ ...d, flags: out.flags }))
                      onToast?.(out.message)
                    } catch (e) {
                      onToast?.(e.message)
                    }
                  }}
                >
                  Classer
                </button>
              </li>
            ))}
          </ul>
          <p className="pn-muted pn-staff-hint">Une transaction suspecte a laissé une trace. À toi d’enquêter (registre, témoins) avant de suspendre ou retirer une licence.</p>
        </section>
      )}

      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="search" size={20} /> {q.trim().length >= 2 ? 'Résultats' : 'Titulaires d’une licence'}
          </h3>
        </header>
        <input className="pn-input" placeholder="Nom ou prénom du citoyen…" value={q} onChange={(e) => setQ(e.target.value)} />
        {error && <p className="pn-dialog-error">{error}</p>}
        {!data && !error && <p className="pn-loading">Chargement…</p>}
        {data && data.players.length === 0 && <p className="pn-muted pn-empty-line">Personne à afficher.</p>}
        {data && (
          <ul className="pn-hosp-citizens">
            {data.players.map((p) => (
              <li key={p.id}>
                <strong>{p.name}</strong>
                {KINDS.map((k) => {
                  const lic = p.licences[k.id]
                  const live = lic && lic.status !== 'revoked'
                  const self = p.id === data.me
                  const act = (action) => setPending({ player: p, kind: k, action, lic })
                  return (
                    <div key={k.id} className="pn-hosp-licence">
                      <span>
                        {k.title}
                        <small>{lic ? `N° ${lic.number} · ${formatWhen(lic.issuedAt)}${lic.reason ? ` · ${lic.reason}` : ''}` : k.who}</small>
                      </span>
                      {lic ? <span className={`pn-badge ${TONE[lic.status]}`}>{lic.statusLabel}</span> : <span className="pn-badge is-dim">Aucune</span>}
                      {!self && (
                        <span className="pn-staff-card-actions">
                          {!live && <button type="button" className="pn-mini" onClick={() => act('issue')}>Délivrer</button>}
                          {lic?.status === 'active' && <button type="button" className="pn-mini" onClick={() => act('suspend')}>Suspendre</button>}
                          {lic?.status === 'suspended' && <button type="button" className="pn-mini" onClick={() => act('restore')}>Rétablir</button>}
                          {live && <button type="button" className="pn-mini is-danger" onClick={() => act('revoke')}>Retirer</button>}
                        </span>
                      )}
                    </div>
                  )
                })}
              </li>
            ))}
          </ul>
        )}
      </section>

      {pending && (
        <ConfirmDialog
          title={`${ACTIONS[pending.action].title} · ${pending.kind.title}`}
          icon="medical"
          tone={ACTIONS[pending.action].tone}
          confirmLabel={ACTIONS[pending.action].label}
          motif={ACTIONS[pending.action].motif}
          onClose={() => setPending(null)}
          onConfirm={async (motif) => {
            const out = await healthLicence(pending.player.id, { kind: pending.kind.id, action: pending.action, ...(motif ? { motif } : {}) })
            setPending(null)
            onToast?.(out.message)
            load(q.trim())
          }}
        >
          <p>
            Citoyen : <strong>{pending.player.name}</strong>
          </p>
          <p className="pn-muted">{ACTIONS[pending.action].text}</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
