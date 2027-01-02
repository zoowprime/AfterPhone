import { Suspense, useCallback, useState } from 'react'
import { createPortal } from 'react-dom'
import { Workbench } from '../../minigames/lazy'
import ItemImage from '../items/ItemImage'
import { illegalCraftOp, illegalCraftStart, illegalFactionCreate, illegalFactionDissolve, illegalFactionInvite, illegalFactionLeave, illegalInviteOp, illegalMemberOp } from '../panelApi'
import { openAction } from '../panelNav'
import { BuyerField, ConfirmSheet, Empty, Group, SearchField, Sheet, count, plain } from '../tablet/ui'
import BrandField, { brandReady } from './BrandField'
import { canMake, missingFor } from './home'
import { findPeople } from './people'

/* =========================================
   TABLETTE ILLÉGALE, côté groupe : Fabriquer et Membres (Commander : SupplyApps.jsx)
   Chef : nomme les co-chefs, passe la main, dissout. Chef et co-chefs : recrutent.
   Les joueurs fabriquent dans Actions ; le staff en mode test garde l'établi dans la tablette.
   ========================================= */

const clock = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

/* ---------- Fabriquer ---------- */
const READY = 'ready'
// onOrder(pièces qui manquent) : les ajoute à la commande
export function CraftApp({ data, run, preset, onOrder }) {
  const { faction, test } = data
  const business = faction.business
  const [filter, setFilter] = useState('')
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState(null)
  const [bench, setBench] = useState(Boolean(preset?.resume))
  const closeBench = useCallback(() => setBench(false), [])
  const [dropping, setDropping] = useState(false)
  if (!business) return <Empty title="Aucune activité pour l’instant">Le gérant illégal doit d’abord en confier une à ton groupe. Va le voir en jeu.</Empty>
  const words = plain(query.trim())
  const ready = business.recipes.filter((r) => canMake(r, faction))
  const groups = [...new Set(business.recipes.map((r) => r.group))]
  const shown = business.recipes.filter((r) => (!filter || (filter === READY ? ready.includes(r) : r.group === filter)) && plain(r.name).includes(words))
  const recipe = business.recipes.find((r) => r.id === openId)
  return (
    <>
      {faction.craft && !bench && (
        <Group title="Fabrication en cours">
          <div className="dt-row is-wrap">
            <span className="dt-row-text"><strong>{faction.craft.name}</strong><small>Les matières sont sur l’établi.</small></span>
            <button type="button" className="dt-link is-red" onClick={() => setDropping(true)}>Arrêter</button>
            <button type="button" className="dt-button" onClick={() => (test ? setBench(true) : openAction('craft'))}>Reprendre</button>
          </div>
        </Group>
      )}
      {bench && faction.craft && <Bench craft={faction.craft} run={run} onClose={closeBench} />}
      {business.recipes.length > 8 && <div className="dt-tools"><SearchField value={query} onChange={setQuery} placeholder="Quel objet veux-tu faire ?" /></div>}
      {business.recipes.length > 4 && (
        <div className="dt-chips">
          {[['', 'Tout'], [READY, `Je peux le faire (${ready.length})`], ...(groups.length > 1 ? groups.map((g) => [g, g]) : [])].map(([id, name]) => (
            <button key={id || 'all'} type="button" className={filter === id ? 'is-on' : ''} aria-pressed={filter === id} onClick={() => setFilter(id)}>{name}</button>
          ))}
        </div>
      )}
      {!shown.length && <Empty title={filter === READY ? 'Il te manque des pièces' : 'Aucun objet trouvé'}>{filter === READY ? 'Touche « Tout », ouvre un objet et ajoute ce qui manque à ta commande.' : 'Essaie un autre mot.'}</Empty>}
      <div className="dt-goods">
        {shown.map((r) => {
          const lack = missingFor(r, faction.have).length
          const out = r.outputs[0]
          return (
            <button key={r.id} type="button" className="dt-good" onClick={() => setOpenId(r.id)}>
              <ItemImage id={out.itemId} category={out.category} />
              {out.quantity > 1 && <b className="dt-count">× {count(out.quantity)}</b>}
              <span>
                <strong>{r.name}</strong>
                {lack ? <small>Il manque {lack} pièce{lack > 1 ? 's' : ''}</small> : faction.inGame < r.members ? <small className="is-low">Il faut {r.members} membres en jeu</small> : <small className="is-ok">Tu as tout</small>}
              </span>
            </button>
          )
        })}
      </div>
      {faction.crafts?.length > 0 && (
        <div className="dt-section">
          <Group title="Dernières fabrications">
            {faction.crafts.map((c) => (
              <div key={c.id} className="dt-row">
                <span className="dt-row-text">
                  <strong>{c.outputs.map((o) => `${count(o.quantity)} × ${o.name}`).join(', ')}</strong>
                  <small>{c.by}, {new Date(c.endedAt).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>
                </span>
                <span className="dt-state">{c.quality}</span>
              </div>
            ))}
          </Group>
        </div>
      )}
      {recipe && <RecipeSheet key={recipe.id} recipe={recipe} faction={faction} test={test} run={run} onOrder={onOrder} onBench={() => setBench(true)} onClose={() => setOpenId(null)} />}
      {dropping && <ConfirmSheet title="Arrêter la fabrication ?" text={`Tu arrêtes « ${faction.craft?.name || 'la fabrication'} ».`} label="Oui, arrêter" onYes={() => run(() => illegalCraftOp(faction.craft.id, 'cancel'))} onClose={() => setDropping(false)} />}
    </>
  )
}

function RecipeSheet({ recipe: r, faction, test, run, onOrder, onBench, onClose }) {
  const [brand, setBrand] = useState('')
  const have = faction.have || {}
  const missing = missingFor(r, have)
  const sold = new Set(faction.catalogue.map((i) => i.itemId))
  const buyable = missing.filter((i) => sold.has(i.itemId))
  const farm = missing.filter((i) => (faction.fromFarm || []).some((f) => f.itemId === i.itemId))
  const people = faction.inGame >= r.members
  const make = async () => {
    if (!test) return openAction('craft', { recipeId: r.id })
    const out = await run(async () => ({ ...(await illegalCraftStart(r.id, brand)), message: 'Matières posées sur l’établi.' }))
    if (!out) return undefined
    onClose()
    return onBench()
  }
  return (
    <Sheet label={r.name} onClose={onClose}>
      <div className="dt-sheet-body">
        <div className="dt-title"><h2>{r.name}</h2></div>
        <p className="dt-text">Tu obtiens {r.outputs.map((o) => `${count(o.quantity)} × ${o.name}`).join(', ')}.</p>
        <div className="dt-buttons" />
        <Group title="Il te faut" note={r.note}>
          {r.inputs.map((i) => {
            const n = have[i.itemId] || 0
            return (
              <div key={i.itemId} className="dt-row">
                <span className="dt-thumb"><ItemImage id={i.itemId} category={i.category} /></span>
                <span className="dt-row-text"><strong>{count(i.quantity)} × {i.name}</strong><small className={n >= i.quantity ? 'is-ok' : 'is-low'}>{n >= i.quantity ? `Tu en as ${count(n)}` : `Il t’en manque ${count(i.quantity - n)}`}</small></span>
              </div>
            )
          })}
          <div className="dt-row"><span className="dt-row-text">Lieu</span><strong>{r.place}</strong></div>
          <div className="dt-row"><span className="dt-row-text">Membres en jeu</span><strong className={people ? 'is-ok' : 'is-low'}>{faction.inGame}, il en faut {r.members}</strong></div>
        </Group>
        {farm.length > 0 && <p className="dt-note">À acheter dans une ferme, pas au gérant : {farm.map((i) => i.name).join(', ')}.</p>}
        {test && r.named && !missing.length && <BrandField value={brand} names={faction.brands?.[r.outputs[0].itemId]} max={faction.brandMax} onChange={setBrand} />}
        <div className="dt-buttons">
          {buyable.length > 0 && faction.can.manage && <button type="button" className="dt-button is-full" onClick={() => onOrder(buyable)}>Ajouter ce qui manque à ma commande</button>}
          {!missing.length && (
            <button type="button" className="dt-button is-full" disabled={Boolean(faction.craft) || (test ? r.named && !brandReady(brand) : !people)} onClick={make}>
              {faction.craft ? 'Finis d’abord la fabrication en cours' : 'Fabriquer'}
            </button>
          )}
        </div>
        {buyable.length > 0 && !faction.can.manage && <p className="dt-note">Seuls le chef et les co-chefs commandent : demande-leur ces pièces.</p>}
      </div>
    </Sheet>
  )
}

// Établi : le mini-jeu par-dessus l'écran de la tablette (mode test)
function Bench({ craft, run, onClose }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const screen = document.querySelector('.dt-screen')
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

/* ---------- Membres ---------- */
export function CrewApp({ data, run }) {
  return data.faction ? <Crew faction={data.faction} meId={data.me} run={run} /> : <NoGroup data={data} run={run} />
}

function NoGroup({ data, run }) {
  const [name, setName] = useState('')
  return (
    <>
      {data.invites.length > 0 && (
        <Group title="Invitations reçues">
          {data.invites.map((i) => (
            <div key={i.id} className="dt-row is-wrap">
              <span className="dt-face">{i.faction.slice(0, 1)}</span>
              <span className="dt-row-text"><strong>{i.faction}</strong><small>Par {i.by}, jusqu’à {clock(i.expiresAt)}</small></span>
              <button type="button" className="dt-link is-red" onClick={() => run(() => illegalInviteOp(i.id, 'decline'))}>Refuser</button>
              <button type="button" className="dt-button" onClick={() => run(() => illegalInviteOp(i.id, 'accept'))}>Rejoindre</button>
            </div>
          ))}
        </Group>
      )}
      <Group title="Créer mon groupe" note="Chaque membre doit avoir sa propre tablette.">
        <label className="dt-row">
          <span>Nom</span>
          <input className="dt-input is-wide" value={name} maxLength={32} onChange={(e) => setName(e.target.value)} placeholder="Bikers du Nord" />
        </label>
        <div className="dt-row">
          <button type="button" className="dt-button is-full" disabled={name.trim().length < 3} onClick={() => run(() => illegalFactionCreate(name.trim()))}>Créer mon groupe</button>
        </div>
      </Group>
    </>
  )
}

function Crew({ faction, meId, run }) {
  const { can } = faction
  const [who, setWho] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [ask, setAsk] = useState(null) // { title, text, label, go } à confirmer
  const [ending, setEnding] = useState(false)
  const member = faction.members.find((m) => m.id === openId)
  const canManage = (m) => m.id !== meId && m.role !== 'lead' && (can.lead || (can.manage && m.role === 'member'))
  const invite = async () => {
    if (await run(() => illegalFactionInvite(who.id))) setWho(null)
  }
  return (
    <>
      <Group>
        {faction.members.map((m) => (
          <div key={m.id} className="dt-row">
            <span className="dt-face">{m.name.slice(0, 1)}</span>
            <span className="dt-row-text"><strong>{m.name}{m.id === meId ? ' (toi)' : ''}</strong><small>{m.roleLabel}</small></span>
            {canManage(m) && <button type="button" className="dt-link" onClick={() => setOpenId(m.id)}>Gérer</button>}
          </div>
        ))}
      </Group>
      {can.manage && (
        <Group title="Recruter" note="La personne doit avoir sa propre tablette.">
          <BuyerField picked={who} onPick={setWho} find={findPeople} min={2} placeholder="Nom du joueur" />
          {who && <div className="dt-row"><button type="button" className="dt-button is-full" onClick={invite}>Envoyer l’invitation</button></div>}
        </Group>
      )}
      {can.manage && faction.invites.length > 0 && (
        <Group title="Invitations envoyées">
          {faction.invites.map((i) => (
            <div key={i.id} className="dt-row">
              <span className="dt-row-text"><strong>{i.player}</strong><small>Par {i.by}, jusqu’à {clock(i.expiresAt)}</small></span>
              <button type="button" className="dt-link is-red" onClick={() => run(() => illegalInviteOp(i.id, 'cancel'))}>Annuler</button>
            </div>
          ))}
        </Group>
      )}
      <button type="button" className="dt-link is-red" onClick={() => (can.lead ? setEnding(true) : setAsk({ title: 'Quitter le groupe ?', text: `Tu ne feras plus partie de ${faction.name}. Il faudra une nouvelle invitation pour revenir.`, label: 'Oui, quitter', go: illegalFactionLeave }))}>
        {can.lead ? 'Dissoudre le groupe' : 'Quitter le groupe'}
      </button>

      {member && !ask && (
        <Sheet label={member.name} onClose={() => setOpenId(null)}>
          <div className="dt-sheet-body">
            <div className="dt-title"><h2>{member.name}</h2></div>
            <p className="dt-text">{member.roleLabel}. Un co-chef commande, paie et recrute.</p>
            <div className="dt-buttons">
              {can.lead && (
                <button type="button" className="dt-button is-full" onClick={async () => { if (await run(() => illegalMemberOp(member.id, 'role', { role: member.role === 'colead' ? 'member' : 'colead' }))) setOpenId(null) }}>
                  {member.role === 'colead' ? 'Repasser membre' : 'Nommer co-chef'}
                </button>
              )}
              {can.lead && <button type="button" className="dt-button is-soft is-full" onClick={() => setAsk({ title: 'Donner ta place de chef ?', text: `${member.name} devient chef de ${faction.name}. Tu ne pourras pas reprendre ta place sans son accord.`, label: 'Oui, passer chef', go: () => illegalMemberOp(member.id, 'lead') })}>Passer chef à ma place</button>}
              <button type="button" className="dt-button is-red is-full" onClick={() => setAsk({ title: `Exclure ${member.name} ?`, text: 'Cette personne quitte le groupe tout de suite.', label: 'Oui, exclure', go: () => illegalMemberOp(member.id, 'kick') })}>Exclure du groupe</button>
            </div>
          </div>
        </Sheet>
      )}
      {ask && <ConfirmSheet {...ask} onYes={() => run(ask.go)} onClose={() => { setAsk(null); setOpenId(null) }} />}
      {ending && <EndSheet name={faction.name} run={run} onClose={() => setEnding(false)} />}
    </>
  )
}

function EndSheet({ name, run, onClose }) {
  const [typed, setTyped] = useState('')
  return (
    <Sheet label="Dissoudre le groupe" onClose={onClose}>
      <div className="dt-sheet-body">
        <div className="dt-title"><h2>Dissoudre le groupe ?</h2></div>
        <p className="dt-text">Tous les membres sont libérés, pour toujours. Écris « {name} » pour confirmer.</p>
        <div className="dt-buttons" />
        <Group><label className="dt-row"><span>Nom</span><input className="dt-input" value={typed} placeholder={name} onChange={(e) => setTyped(e.target.value)} /></label></Group>
        <button type="button" className="dt-button is-red is-full" disabled={typed.trim() !== name} onClick={async () => { if (await run(() => illegalFactionDissolve(typed))) onClose() }}>Dissoudre</button>
      </div>
    </Sheet>
  )
}
