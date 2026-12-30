import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { ConfirmDialog, Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { comaForm, comaPut } from '../panelApi'
import './ComaPanel.css'

// La carte est lourde : chargée seulement quand on place l'endroit
const TripMap = lazy(() => import('../map/TripMap'))
const NO_TRIP = { from: null, to: null, line: null }

/* =========================================
   ACTIONS → METTRE DANS LE COMA
   1. L'endroit exact sur la carte (obligatoire : les médecins y sont envoyés)
   2. Le joueur, puis la raison : la cause, l'endroit touché, des précisions
   Les médecins ne voient pas la raison ; elle sert à leur donner des indices au réveil.
   Règles : AfterBot src/hospital/coma.js, causes dans clues.js.
   ========================================= */

function Step({ n, title, done, locked, children }) {
  return (
    <section className={`pn-staff-card pn-coma-step ${done ? 'is-done' : ''} ${locked ? 'is-locked' : ''}`} inert={locked}>
      <header>
        <h3>
          <span className="pn-coma-n" aria-hidden="true">{n}</span> {title}
        </h3>
      </header>
      {children}
    </section>
  )
}

function Choices({ label, items, value, onPick }) {
  return (
    <div className="pn-coma-choices" role="radiogroup" aria-label={label}>
      {items.map((i) => (
        <button key={i.id} type="button" role="radio" aria-checked={value === i.id} onClick={() => onPick(i.id)}>
          {i.label}
        </button>
      ))}
    </div>
  )
}

export default function ComaPanel({ onToast }) {
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [picking, setPicking] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [query, setQuery] = useState('')
  const [spot, setSpot] = useState(null)
  const [victim, setVictim] = useState(null)
  const [cause, setCause] = useState('')
  const [zone, setZone] = useState('')
  const [detail, setDetail] = useState('')

  const load = useCallback(() => {
    comaForm()
      .then((d) => {
        setForm(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(() => {
    load()
    const t = setInterval(load, 15000)
    return () => clearInterval(t)
  }, [load])

  if (error && !form) return <div className="pn-notice"><p>{error}</p></div>
  if (!form) return <p className="pn-loading">Chargement…</p>

  const chosen = form.causes.find((c) => c.id === cause)
  const needsWords = cause === 'other'
  const ready = spot && victim && chosen && (!needsWords || detail.trim().length >= 5)
  const found = form.people.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()))

  const send = async () => {
    const out = await comaPut({ targetId: victim.id, spot, cause, zone: chosen.zone ? zone : '', detail })
    setConfirming(false)
    setVictim(null)
    setCause('')
    setZone('')
    setDetail('')
    setSpot(null)
    onToast(out.message)
    load()
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="pn-coma-form">
      <Step n={1} title="Où ça se passe" done={Boolean(spot)}>
        <button type="button" className={`pn-coma-spot ${spot ? 'is-set' : ''}`} onClick={() => setPicking(true)}>
          <Icon name="map" size={26} />
          <span>
            <strong>{spot ? spot.name : 'Placer l’endroit sur la carte'}</strong>
            <small>{spot ? 'Touche pour le changer' : 'Les médecins seront envoyés exactement ici'}</small>
          </span>
        </button>
      </Step>

      <Step n={2} title="Qui tombe dans le coma" done={Boolean(victim)} locked={!spot}>
        {form.people.length > 8 && (
          <label className="pn-search">
            <Icon name="search" size={18} />
            <input className="pn-input" type="search" value={query} placeholder="Nom du joueur en jeu…" onChange={(e) => setQuery(e.target.value)} aria-label="Chercher un joueur en jeu" />
          </label>
        )}
        {found.length === 0 && <p className="pn-muted">{form.people.length ? 'Aucun joueur en jeu à ce nom.' : 'Aucun autre joueur n’est en jeu pour l’instant.'}</p>}
        <Choices label="Joueur" items={found.map((p) => ({ id: p.id, label: p.name }))} value={victim?.id} onPick={(id) => setVictim(form.people.find((p) => p.id === id))} />
      </Step>

      <Step n={3} title="Pour quelle raison" done={Boolean(chosen)} locked={!spot || !victim}>
        <p className="pn-muted">Les médecins ne la voient pas. Au réveil, ils reçoivent seulement des indices tirés de ce que tu mets ici.</p>
        <Choices label="Raison" items={form.causes} value={cause} onPick={setCause} />
        {chosen?.zone && (
          <>
            <span className="pn-input-label">Endroit touché (facultatif)</span>
            <Choices label="Endroit touché" items={form.zones} value={zone} onPick={(id) => setZone(id === zone ? '' : id)} />
          </>
        )}
        {chosen && (
          <label className="pn-input-wrap">
            <span className="pn-input-label">{needsWords ? 'Explique ce qui s’est passé' : 'Précisions (facultatif)'}</span>
            <textarea className="pn-input" rows={2} maxLength={form.detailMax} value={detail} placeholder="Exemple : deux balles de pistolet pendant une fuite" onChange={(e) => setDetail(e.target.value)} />
          </label>
        )}
        <button type="button" className="pn-button" disabled={!ready} onClick={() => setConfirming(true)}>
          Mettre dans le coma
        </button>
      </Step>

      {picking && (
        <Dialog title="Où est la victime ?" icon="pin" onClose={() => setPicking(false)}>
          <p>Mets la pointe de l’épingle à l’endroit exact du jeu où la personne est au sol.</p>
          <div className="pn-coma-map">
            <Suspense fallback={<p className="pn-loading">Ouverture de la carte…</p>}>
              <TripMap
                trip={{ ...NO_TRIP, from: spot }}
                pick="coma"
                onCancel={() => setPicking(false)}
                onPick={(at) => {
                  setSpot(at)
                  setPicking(false)
                }}
              />
            </Suspense>
          </div>
        </Dialog>
      )}
      {confirming && (
        <ConfirmDialog title={`Mettre ${victim.name} dans le coma ?`} icon="bed" confirmLabel="Confirmer" onClose={() => setConfirming(false)} onConfirm={send}>
          <p>
            {spot.name}. {chosen.label}
            {chosen.zone && zone ? `, ${form.zones.find((z) => z.id === zone).label.toLowerCase()}` : ''}.
          </p>
          <p className="pn-muted">Son téléphone et ses actions sont bloqués 15 minutes, ou jusqu’à l’arrivée d’un médecin. À faire seulement si la scène a vraiment été jouée : le staff voit chaque coma.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
