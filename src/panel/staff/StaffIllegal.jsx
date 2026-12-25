import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Icon } from '../icons'
import { ConfirmDialog } from '../common/Dialog'
import Tablet from '../illegal/Tablet'
import { illegalOverview, staffIllegal, staffIllegalDissolve, staffIllegalPrices, staffIllegalSettings, staffIllegalTest, staffIllegalTestKit, staffIllegalTestTablet } from '../panelApi'
import StaffHeists from './StaffHeists'
import StaffStreet from './StaffStreet'
import { formatWhen } from './staffText'

/* =========================================
   STAFF → ILLÉGAL
   - Tester la tablette (Resp. staff et +) : mode test sans attente ni paiement,
     ouverture en gérant ou en joueur, même hors session
   - Gérants illégaux (nommés depuis la fiche joueur, onglet Entreprise)
   - Factions : membres, business, dissoudre (Resp. staff et +)
   - Réglages : prix et délai des tablettes, plafonds (Resp. staff et +)
   - Journal : commandes, livraisons, ventes, offres, réglages
   ========================================= */

const usd = (dollars) => formatMoney(Number(dollars) * 100)

export default function StaffIllegal({ can, onOpen, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [values, setValues] = useState({})
  const [prices, setPrices] = useState({})
  const [kit, setKit] = useState('weapons_light')
  const [busy, setBusy] = useState(false)
  const [dissolving, setDissolving] = useState(null)
  const [tablet, setTablet] = useState(null) // { data, asPlayer }

  const load = useCallback(() => {
    staffIllegal()
      .then((d) => {
        setData(d)
        setValues(Object.fromEntries(d.settings.map((s) => [s.key, String(s.value)])))
        setPrices(Object.fromEntries(d.prices.map((p) => [p.itemId, String(p.price)])))
      })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  const save = async () => {
    setBusy(true)
    try {
      const out = await staffIllegalSettings(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Number(v)])))
      onToast(out.message)
      load()
    } catch (e) {
      onToast(e.message)
    } finally {
      setBusy(false)
    }
  }

  const savePrices = async () => {
    setBusy(true)
    try {
      const out = await staffIllegalPrices(Object.fromEntries(Object.entries(prices).map(([k, v]) => [k, Number(v)])))
      onToast(out.message)
      load()
    } catch (e) {
      onToast(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>

  // Action de test : message, puis recharge
  const test = async (fn) => {
    setBusy(true)
    try {
      const out = await fn()
      onToast(out.message)
      load()
    } catch (e) {
      onToast(e.message)
    } finally {
      setBusy(false)
    }
  }
  const openTablet = async (asPlayer) => {
    try {
      setTablet({ data: await illegalOverview(), asPlayer })
    } catch (e) {
      onToast(e.message)
    }
  }

  return (
    <>
      {can.company && (
        <section className="pn-staff-card">
          <header>
            <h3>
              <Icon name="phone" size={20} /> Tester la tablette
            </h3>
            {data.test && <span className="pn-badge is-staff">Mode test actif</span>}
          </header>
          <p className="pn-muted">
            Mode test pour toi seul : commandes de tablettes gratuites et livrées tout de suite, tablette ouverte même hors session, matières de craft à volonté (en jeu, elles viendront de l’armurerie, d’une usine ou de fournisseurs).
            À l’arrêt, les tablettes créées en test sont retirées de ton inventaire. Tout est noté « [TEST] » au journal.
            {!data.manager && ' Pour tester le côté gérant, nomme-toi gérant illégal depuis ta fiche (onglet Entreprise).'}
          </p>
          <div className="pn-staff-card-actions pn-illegal-test">
            <button type="button" className={`pn-mini ${data.test ? 'is-danger' : ''}`} disabled={busy} onClick={() => test(() => staffIllegalTest(!data.test))}>
              {data.test ? 'Arrêter le mode test' : 'Activer le mode test'}
            </button>
            {data.test && (
              <>
                <button type="button" className="pn-mini" disabled={busy} onClick={() => test(staffIllegalTestTablet)}>
                  Me donner une tablette
                </button>
                <span className="pn-illegal-kit">
                  <select value={kit} onChange={(e) => setKit(e.target.value)} aria-label="Business">
                    {(data.businesses || []).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="pn-mini" disabled={busy || !kit} onClick={() => test(() => staffIllegalTestKit(kit))}>
                    Me donner les matières
                  </button>
                </span>
                {data.manager && (
                  <button type="button" className="pn-mini" onClick={() => openTablet(false)}>
                    Ouvrir en gérant
                  </button>
                )}
                <button type="button" className="pn-mini" onClick={() => openTablet(true)}>
                  Ouvrir en joueur
                </button>
              </>
            )}
          </div>
        </section>
      )}

      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="ban" size={20} /> Gérants illégaux
          </h3>
          <span className="pn-badge is-dim">{data.managers.length}</span>
        </header>
        {data.managers.length === 0 ? (
          <p className="pn-muted pn-empty-line">Aucun gérant. Nomme-le depuis la fiche du joueur, onglet Entreprise.</p>
        ) : (
          <ul className="pn-staff-items">
            {data.managers.map((m) => (
              <li key={m.id}>
                <span className="pn-player-names">
                  <strong>{m.name}</strong>
                  <small>Nommé le {formatWhen(m.namedAt)}</small>
                </span>
                <button type="button" className="pn-mini" onClick={() => onOpen(m.id)}>
                  Fiche
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="user" size={20} /> Factions
          </h3>
          <span className="pn-badge is-dim">{data.factions.length}</span>
        </header>
        {data.factions.length === 0 && <p className="pn-muted pn-empty-line">Aucune faction. Un joueur avec une tablette la crée depuis l’app Faction.</p>}
        <ul className="pn-staff-items">
          {data.factions.map((f) => (
            <li key={f.id}>
              <span className="pn-player-names">
                <strong>
                  {f.name} {f.businessName && <span className="pn-badge is-staff">{f.businessName}</span>}
                </strong>
                <small>{f.list.map((m) => `${m.name} (${m.roleLabel})`).join(' · ')}</small>
              </span>
              {can.company && (
                <button type="button" className="pn-mini is-danger" onClick={() => setDissolving(f)}>
                  Dissoudre
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <StaffHeists onOpen={onOpen} onToast={onToast} />
      <StaffStreet onOpen={onOpen} onToast={onToast} />

      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="wrench" size={20} /> Réglages
          </h3>
        </header>
        <div className="pn-illegal-settings">
          {data.settings.map((s) => (
            <label key={s.key}>
              <span>{s.label}</span>
              <input
                type="number"
                min={s.min}
                max={s.max}
                value={values[s.key] ?? ''}
                disabled={!can.company}
                onChange={(e) => setValues((v) => ({ ...v, [s.key]: e.target.value }))}
              />
              <small>Par défaut : {s.default}</small>
            </label>
          ))}
        </div>
        {can.company ? (
          <button type="button" className="pn-mini" disabled={busy} onClick={save}>
            Enregistrer
          </button>
        ) : (
          <p className="pn-muted pn-staff-hint">Seul un Resp. staff ou un Admin peut changer ces réglages.</p>
        )}
      </section>

      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="cash" size={20} /> Prix d’import (à l’étranger)
          </h3>
        </header>
        <p className="pn-muted">Ce que paie le gérant pour importer chaque pièce ou matière (par unité). Il revend ensuite aux factions au prix qu’il veut.</p>
        <div className="pn-illegal-settings">
          {data.prices.map((p) => (
            <label key={p.itemId}>
              <span>{p.name}</span>
              <input
                type="number"
                min={0}
                value={prices[p.itemId] ?? ''}
                disabled={!can.company}
                onChange={(e) => setPrices((v) => ({ ...v, [p.itemId]: e.target.value }))}
              />
              <small>Par défaut : {p.default} $</small>
            </label>
          ))}
        </div>
        {can.company && (
          <button type="button" className="pn-mini" disabled={busy} onClick={savePrices}>
            Enregistrer les prix
          </button>
        )}
      </section>

      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="history" size={20} /> Journal de l’illégal
          </h3>
        </header>
        {data.log.length === 0 && <p className="pn-muted pn-empty-line">Rien pour l’instant.</p>}
        <ul className="pn-staff-items">
          {data.log.map((l) => (
            <li key={l.id}>
              <span className="pn-player-names">
                <strong>
                  {l.label}
                  {l.quantity ? ` · ${l.quantity} × ${l.item}` : ''}
                  {l.amount ? ` · ${usd(l.amount)}` : ''}
                </strong>
                <small>
                  {formatWhen(l.at)}
                  {l.actor ? ` · ${l.actor}` : ''}
                  {l.target ? ` → ${l.target}` : ''}
                  {l.note ? ` · ${l.note}` : ''}
                </small>
              </span>
              {l.actorId && (
                <button type="button" className="pn-mini" onClick={() => onOpen(l.actorId)}>
                  Fiche
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
      {tablet && (
        <Tablet
          data={tablet.data}
          asPlayer={tablet.asPlayer}
          onClose={() => {
            setTablet(null)
            load()
          }}
          onChanged={(out) => (out?.manager !== undefined ? setTablet((t) => ({ ...t, data: out })) : illegalOverview().then((d) => setTablet((t) => t && { ...t, data: d })))}
        />
      )}
      {dissolving && (
        <ConfirmDialog
          title={`Dissoudre « ${dissolving.name} »`}
          icon="ban"
          tone="danger"
          confirmLabel="Dissoudre"
          motif="required"
          onConfirm={async (motif) => {
            const out = await staffIllegalDissolve(dissolving.id, motif)
            setDissolving(null)
            onToast(out.message)
            load()
          }}
          onClose={() => setDissolving(null)}
        >
          <p>Les {dissolving.list.length} membre(s) sont libérés et prévenus en MP.</p>
        </ConfirmDialog>
      )}
    </>
  )
}
