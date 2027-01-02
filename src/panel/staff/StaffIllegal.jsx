import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Icon } from '../icons'
import { ConfirmDialog } from '../common/Dialog'
import Tablet from '../illegal/Tablet'
import { illegalOverview, staffIllegal, staffIllegalDissolve, staffIllegalPrices, staffIllegalSettings, staffIllegalTest, staffIllegalTestKit, staffIllegalTestTablet } from '../panelApi'
import NumbersCard from './NumbersCard'
import StaffButton from './StaffButton'
import { useStaff } from './staffContext'
import { formatWhen } from './staffText'

/* =========================================
   STAFF → ILLÉGAL
   - Tester la tablette (Resp. staff et +) : mode test sans attente ni paiement,
     ouverture en gérant ou en joueur, même hors session
   - Gérants illégaux (nommés depuis leur fiche joueur)
   - Factions : membres, business, dissoudre (Resp. staff et +)
   - Réglages : prix et délai des tablettes, plafonds (Resp. staff et +)
   - Journal : commandes, livraisons, ventes, offres, réglages
   ========================================= */

const usd = (dollars) => formatMoney(Number(dollars) * 100)

// view : 'groups' | 'settings' | 'log' | 'tablet'
export default function StaffIllegal({ view, can, onOpen, onToast }) {
  const { act } = useStaff()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [kit, setKit] = useState('weapons_light')
  const [busy, setBusy] = useState(false)
  const [dissolving, setDissolving] = useState(null)
  const [tablet, setTablet] = useState(null) // { data, asPlayer }

  const load = useCallback(() => {
    staffIllegal()
      .then(setData)
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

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
      {view === 'tablet' && can.company && (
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
            {!data.manager && ' Pour tester le côté gérant, nomme-toi d’abord gérant illégal (page « Groupes et gérants »).'}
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

      {view === 'groups' && (
        <>
      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="ban" size={20} /> Gérants illégaux
          </h3>
          <StaffButton onClick={() => act('mgr')}>
            <Icon name="plus" size={16} /> Nommer un gérant
          </StaffButton>
        </header>
        {data.managers.length === 0 ? (
          <p className="pn-muted pn-empty-line">Aucun gérant pour l’instant.</p>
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
                <StaffButton className="pn-mini is-danger" onClick={() => act('mgr', { player: m.id })}>
                  Retirer
                </StaffButton>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="user" size={20} /> Groupes illégaux
          </h3>
          <span className="pn-badge is-dim">{data.factions.length}</span>
        </header>
        {data.factions.length === 0 && <p className="pn-muted pn-empty-line">Aucun groupe. Un joueur avec une tablette le crée depuis l’app Faction.</p>}
        <ul className="pn-staff-items">
          {data.factions.map((f) => (
            <li key={f.id}>
              <span className="pn-player-names">
                <strong>
                  {f.name} {f.businessName && <span className="pn-badge is-staff">{f.businessName}</span>}
                </strong>
                <small>{f.list.map((m) => `${m.name} (${m.roleLabel})`).join(' · ')}</small>
              </span>
              <StaffButton className="pn-mini is-danger" onClick={() => setDissolving(f)}>
                Dissoudre
              </StaffButton>
            </li>
          ))}
        </ul>
      </section>
        </>
      )}

      {view === 'settings' && (
        <>
          <NumbersCard theme="illset" icon="wrench" title="Réglages" text="Ils s’appliquent à tout le monde dès que tu enregistres." list={data.settings.map((s) => ({ ...s, id: s.key }))}
            can={can.company} send={staffIllegalSettings} onToast={onToast} onSaved={load} />
          <NumbersCard icon="cash" title="Prix d’import (à l’étranger)" text="Ce que paie le gérant pour chaque pièce ou matière. Il revend ensuite aux groupes au prix qu’il veut." list={data.prices.map((p) => ({ id: p.itemId, label: `${p.name} ($)`, value: p.price, min: 0, default: p.default }))}
            can={can.company} send={staffIllegalPrices} onToast={onToast} onSaved={load} searchable />
        </>
      )}

      {view === 'log' && (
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
      )}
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
