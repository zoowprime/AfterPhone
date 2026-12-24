import { Suspense, useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import BrandField, { brandReady } from './BrandField'
import { Workbench } from '../../minigames/lazy'
import {
  illegalFactionCreate,
  illegalFactionDissolve,
  illegalFactionInvite,
  illegalFactionLeave,
  illegalInviteOp,
  illegalMemberOp,
  illegalPeople,
  illegalSetBusiness,
  illegalCraftOp,
  illegalCraftStart,
} from '../panelApi'
import { openAction } from '../panelNav'
import { FactionOrders } from './SupplyApps'

/* =========================================
   TABLETTE — apps Faction (tout détenteur de tablette) et Réseau (gérant)
   Faction : créer sa faction, invitations reçues, membres, recrutement,
   business et recettes, activité (commandes / ventes : étapes suivantes).
   Chef : nomme les co-chefs, passe la main, dissout. Chef et co-chefs : recrutent.
   Réseau : le gérant attribue un business à chaque faction.
   ========================================= */

const clock = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const initials = (name) => name.split(' ').map((w) => w[0]).join('').slice(0, 2)

/* ---------- Recherche d'un joueur (nom RP) ---------- */
export function PlayerSearch({ picked, onPick, placeholder = 'Nom du joueur' }) {
  const [q, setQ] = useState('')
  const [people, setPeople] = useState([])
  useEffect(() => {
    if (q.trim().length < 2) {
      setPeople([])
      return undefined
    }
    let alive = true
    const t = setTimeout(() => {
      illegalPeople(q.trim())
        .then((d) => alive && setPeople(d.people))
        .catch(() => alive && setPeople([]))
    }, 300)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [q])

  return (
    <>
      <label className="tb-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 015.2 10.4l4.4 4.4-1.4 1.4-4.4-4.4A6.5 6.5 0 1110.5 4zm0 2a4.5 4.5 0 100 9 4.5 4.5 0 000-9z" /></svg>
        <input
          value={picked ? picked.name : q}
          onChange={(e) => {
            onPick(null)
            setQ(e.target.value)
          }}
          placeholder={placeholder}
        />
      </label>
      {!picked &&
        people.map((p) => (
          <button key={p.id} type="button" className="tb-row tb-pick" onClick={() => onPick(p)}>
            <span className="tb-avatar">{initials(p.name)}</span>
            <span>{p.name}</span>
          </button>
        ))}
    </>
  )
}

/* ---------- Pas encore de faction : invitations + création ---------- */
function NoFaction({ data, run }) {
  const [name, setName] = useState('')
  return (
    <>
      <h1 className="tb-large">Faction</h1>
      <p className="tb-sub">Crée ta faction pour recruter tes membres. Chacun doit avoir sa propre tablette.</p>
      {data.invites.length > 0 && (
        <>
          <h2 className="tb-section">Invitations reçues</h2>
          <div className="tb-group">
            {data.invites.map((i) => (
              <div key={i.id} className="tb-row">
                <span>
                  <strong>{i.faction}</strong>
                  <small>Par {i.by} · expire à {clock(i.expiresAt)}</small>
                </span>
                <span className="tb-actions">
                  <button type="button" className="tb-pill" onClick={() => run(() => illegalInviteOp(i.id, 'accept'))}>
                    Rejoindre
                  </button>
                  <button type="button" className="tb-pill is-ghost" onClick={() => run(() => illegalInviteOp(i.id, 'decline'))}>
                    Refuser
                  </button>
                </span>
              </div>
            ))}
          </div>
        </>
      )}
      <h2 className="tb-section">Nouvelle faction</h2>
      <div className="tb-group">
        <label className="tb-row tb-field">
          <span>Nom</span>
          <input value={name} maxLength={32} onChange={(e) => setName(e.target.value)} placeholder="Ex. Bikers du Nord" />
        </label>
        <button type="button" className="tb-cta" disabled={name.trim().length < 3} onClick={() => run(() => illegalFactionCreate(name.trim()))}>
          Créer ma faction
        </button>
      </div>
    </>
  )
}

const TABS = [
  { id: 'members', label: 'Membres' },
  { id: 'business', label: 'Business' },
  { id: 'activity', label: 'Commandes' },
]

/* ---------- Membres ---------- */
function Members({ faction, run }) {
  const [who, setWho] = useState(null)
  const can = faction.can
  return (
    <>
      <div className="tb-group">
        {faction.members.map((m) => {
          const mine = m.id === faction.meId
          return (
            <div key={m.id} className="tb-row">
              <span className="tb-member">
                <span className="tb-avatar">{initials(m.name)}</span>
                <span>
                  <strong>{m.name}{mine ? ' (toi)' : ''}</strong>
                  <small>{m.roleLabel}</small>
                </span>
              </span>
              {!mine && m.role !== 'lead' && (
                <span className="tb-actions">
                  {can.lead && (
                    <button type="button" className="tb-pill is-ghost" onClick={() => run(() => illegalMemberOp(m.id, 'role', { role: m.role === 'colead' ? 'member' : 'colead' }))}>
                      {m.role === 'colead' ? 'Retirer co-chef' : 'Co-chef'}
                    </button>
                  )}
                  {can.lead && (
                    <button type="button" className="tb-pill is-ghost" onClick={() => run(() => illegalMemberOp(m.id, 'lead'))}>
                      Passer chef
                    </button>
                  )}
                  {(can.lead || (can.manage && m.role === 'member')) && (
                    <button type="button" className="tb-pill is-danger" onClick={() => run(() => illegalMemberOp(m.id, 'kick'))}>
                      Exclure
                    </button>
                  )}
                </span>
              )}
            </div>
          )
        })}
      </div>

      {can.manage && (
        <>
          <h2 className="tb-section">Recruter</h2>
          <div className="tb-group">
            <PlayerSearch picked={who} onPick={setWho} placeholder="Nom du joueur (il doit avoir sa tablette)" />
            <button
              type="button"
              className="tb-cta"
              disabled={!who}
              onClick={() =>
                run(async () => {
                  const out = await illegalFactionInvite(who.id)
                  setWho(null)
                  return out
                })
              }
            >
              Envoyer l’invitation
            </button>
          </div>
          {faction.invites.length > 0 && (
            <div className="tb-group">
              {faction.invites.map((i) => (
                <div key={i.id} className="tb-row">
                  <span>
                    {i.player}
                    <small>Invité par {i.by} · expire à {clock(i.expiresAt)}</small>
                  </span>
                  <button type="button" className="tb-pill is-ghost" onClick={() => run(() => illegalInviteOp(i.id, 'cancel'))}>
                    Annuler
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
}

/* ---------- Business et recettes ---------- */
/* ---------- Établi : lance le mini-jeu par-dessus l'écran de la tablette ---------- */
function Bench({ craft, run, onClose }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const screen = document.querySelector('.tb-screen')
  const finish = useCallback(
    async (score) => {
      setBusy(true)
      setError('')
      try {
        const out = await illegalCraftOp(craft.id, 'finish', { score })
        await new Promise((r) => setTimeout(r, 1300))
        onClose()
        run(async () => out)
      } catch (e) {
        setError(e.message)
      } finally {
        setBusy(false)
      }
    },
    [craft.id, run, onClose],
  )
  const cancel = () => {
    onClose()
    run(() => illegalCraftOp(craft.id, 'cancel'))
  }
  if (!screen) return null
  return createPortal(
    <Suspense fallback={null}>
      <Workbench craft={craft} busy={busy} error={error} onFinish={finish} onCancel={cancel} />
    </Suspense>,
    screen,
  )
}

// test : le staff en mode test garde l'établi dans la tablette ; les joueurs fabriquent dans Actions
function Business({ faction, run, test }) {
  const business = faction.business
  const [open, setOpen] = useState(false)
  const [brands, setBrands] = useState({})
  const have = faction.have || {}
  const close = useCallback(() => setOpen(false), [])
  if (!business) {
    return (
      <div className="tb-group">
        <div className="tb-row is-note">Aucun business pour l’instant. Seul le gérant illégal peut en confier un à ta faction.</div>
      </div>
    )
  }
  return (
    <>
      <p className="tb-sub">
        <strong>{business.name}</strong> · {business.summary}
      </p>
      {faction.craft && !open && (
        <div className="tb-group tb-bench-banner">
          <div className="tb-row">
            <span>
              <strong>Fabrication en cours : {faction.craft.name}</strong>
              <small>Les matières sont sur l’établi.</small>
            </span>
            <span className="tb-actions-row">
              <button type="button" className="tb-pill" onClick={() => (test ? setOpen(true) : openAction('craft'))}>
                Reprendre
              </button>
              <button type="button" className="tb-pill is-danger" onClick={() => run(() => illegalCraftOp(faction.craft.id, 'cancel'))}>
                Annuler
              </button>
            </span>
          </div>
        </div>
      )}
      {open && faction.craft && <Bench craft={faction.craft} run={run} onClose={close} />}
      {business.recipes.map((r, i) => (
        <div key={r.id}>
        {r.group !== business.recipes[i - 1]?.group && <h2 className="tb-section">{r.group}</h2>}
        <div className="tb-group tb-recipe">
          <div className="tb-row">
            <strong>{r.name}</strong>
            <span className="tb-tag">{r.place}</span>
          </div>
          <div className="tb-row">
            <span className="tb-recipe-io">
              {r.inputs.map((i) => (
                <span key={i.itemId} className={`tb-chip ${(have[i.itemId] || 0) >= i.quantity ? 'is-have' : 'is-miss'}`}>
                  {i.quantity} × {i.name} <em>({have[i.itemId] || 0})</em>
                </span>
              ))}
              <b>→</b>
              {r.outputs.map((o) => (
                <span key={o.itemId} className="tb-chip is-out">{o.quantity} × {o.name}</span>
              ))}
            </span>
          </div>
          <div className="tb-row is-note">
            {r.note ? `${r.note} · ` : ''}
            {r.members} membre(s) en jeu minimum ({faction.inGame} en jeu) · lieu : {r.place}
          </div>
          {test && r.named && (
            <div className="tb-row">
              <BrandField value={brands[r.id]} names={faction.brands?.[r.outputs[0].itemId]} max={faction.brandMax} onChange={(name) => setBrands((all) => ({ ...all, [r.id]: name }))} />
            </div>
          )}
          <div className="tb-row tb-actions-row">
            <button
              type="button"
              className="tb-pill"
              disabled={test && ((r.named && !brandReady(brands[r.id])) || Boolean(faction.craft) || r.inputs.some((i) => (have[i.itemId] || 0) < i.quantity))}
              onClick={() =>
                !test ? openAction('craft', { recipeId: r.id }) :
                run(async () => {
                  const out = await illegalCraftStart(r.id, brands[r.id])
                  setOpen(true)
                  return { ...out, message: 'Matières posées sur l’établi.' }
                })
              }
            >
              {test ? 'Fabriquer' : 'Fabriquer dans Actions'}
            </button>
          </div>
        </div>
        </div>
      ))}
      {faction.crafts?.length > 0 && (
        <>
          <h2 className="tb-section">Dernières fabrications</h2>
          <div className="tb-group">
            {faction.crafts.map((c) => (
              <div key={c.id} className="tb-row">
                <span>
                  {c.outputs.map((o) => `${o.quantity} × ${o.name}`).join(', ')}
                  <small>
                    {c.by} · {new Date(c.endedAt).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                  </small>
                </span>
                <span className="tb-tag">{c.quality}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  )
}

function Activity({ faction, run }) {
  return (
    <>
      <FactionOrders faction={faction} run={run} />
      <h2 className="tb-section">Ventes</h2>
      <div className="tb-group">
        {faction.sales.length === 0 && <div className="tb-row is-note">Aucune vente. Le marché illégal arrive bientôt.</div>}
      </div>
    </>
  )
}

/* ---------- App Faction ---------- */
export function FactionApp({ data, meId, run }) {
  const [tab, setTab] = useState('members')
  const [confirmName, setConfirmName] = useState('')
  const [danger, setDanger] = useState(false)
  if (!data.faction) return <NoFaction data={data} run={run} />
  const faction = { ...data.faction, meId }

  return (
    <>
      <h1 className="tb-large">{faction.name}</h1>
      <p className="tb-sub">
        {faction.myRoleLabel} · {faction.members.length} membre(s){faction.business ? ` · Business ${faction.business.name}` : ''}
      </p>
      <div className="tb-segment" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'members' && <Members faction={faction} run={run} />}
      {tab === 'business' && <Business faction={faction} run={run} test={data.test} />}
      {tab === 'activity' && <Activity faction={faction} run={run} />}

      <div className="tb-group tb-danger-zone">
        {!faction.can.lead && (
          <button type="button" className="tb-row tb-destructive" onClick={() => run(illegalFactionLeave)}>
            Quitter la faction
          </button>
        )}
        {faction.can.lead && !danger && (
          <button type="button" className="tb-row tb-destructive" onClick={() => setDanger(true)}>
            Dissoudre la faction
          </button>
        )}
        {faction.can.lead && danger && (
          <>
            <div className="tb-row is-note">Tous les membres seront libérés. Retape « {faction.name} » pour confirmer.</div>
            <label className="tb-row tb-field">
              <span>Nom</span>
              <input value={confirmName} onChange={(e) => setConfirmName(e.target.value)} placeholder={faction.name} />
            </label>
            <span className="tb-actions tb-row">
              <button type="button" className="tb-pill is-ghost" onClick={() => setDanger(false)}>
                Annuler
              </button>
              <button type="button" className="tb-pill is-danger" onClick={() => run(() => illegalFactionDissolve(confirmName))}>
                Dissoudre
              </button>
            </span>
          </>
        )}
      </div>
    </>
  )
}

/* ---------- App Réseau (gérant) : business des factions ---------- */
export function NetworkApp({ data, run }) {
  const list = data.factions || []
  return (
    <>
      <h1 className="tb-large">Réseau</h1>
      <p className="tb-sub">Toutes les factions de la ville. Confie un business à un groupe : ses membres verront les recettes et pourront te commander les pièces et matières.</p>
      <div className="tb-group">
        {list.length === 0 && <div className="tb-row is-note">Aucune faction pour l’instant.</div>}
        {list.map((f) => (
          <div key={f.id} className="tb-row">
            <span>
              <strong>{f.name}</strong>
              <small>Chef : {f.lead || '—'} · {f.members} membre(s)</small>
            </span>
            <select className="tb-select" value={f.business} onChange={(e) => run(() => illegalSetBusiness(f.id, e.target.value))}>
              <option value="">Aucun business</option>
              {(data.businesses || []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </>
  )
}
