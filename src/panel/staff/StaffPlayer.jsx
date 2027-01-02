import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Avatar, ConfirmDialog, Dialog, QuantityField } from '../common/Dialog'
import TabGlider from '../common/TabGlider'
import { Icon } from '../icons'
import { formatCount, formatKg, itemIconUrl, staffAction, staffPlayer } from '../panelApi'
import StaffButton from './StaffButton'
import StaffHistory from './StaffHistory'
import GiveItemDialog from './GiveItemDialog'
import SectorPicker from './SectorPicker'
import { useSectors } from './sectors'
import { useStaff } from './staffContext'
import { LOCKED, PLAYER_ACTIONS, actionOf, allowed, isHeld } from './staffMap'
import { DELETE_CHOICES, formatWhen } from './staffText'

/* =========================================
   FICHE JOUEUR (onglet Staff)
   Première partie : « Que veux-tu faire ? », les actions rangées par besoin (staffMap.js).
   Les sections et boutons dépendent du grade (can = permissions renvoyées
   par le bot). Le bot revérifie le grade à chaque action.
   Toute action qui modifie quelque chose passe par une confirmation.
   ========================================= */

const spaced = (n) => String(n).match(/.{1,2}/g).join(' ')

function ItemThumb({ item }) {
  const [broken, setBroken] = useState(false)
  return (
    <span className="pn-staff-thumb">
      {item.icon && !broken ? (
        <img src={itemIconUrl(item.icon)} alt="" loading="lazy" onError={() => setBroken(true)} />
      ) : (
        item.name.slice(0, 2).toUpperCase()
      )}
    </span>
  )
}

function Section({ icon, title, children, actions }) {
  return (
    <section className="pn-staff-card">
      <header>
        <h3>
          <Icon name={icon} size={20} />
          {title}
        </h3>
        {actions && <div className="pn-staff-card-actions">{actions}</div>}
      </header>
      {children}
    </section>
  )
}

/* ---------- Ban Discord ---------- */
function BanDialog({ player, onRun, onClose }) {
  const [deleteSeconds, setDeleteSeconds] = useState(0)
  return (
    <ConfirmDialog
      title="Bannir du serveur Discord"
      icon="gavel"
      tone="danger"
      confirmLabel="Bannir"
      motif="required"
      motifPlaceholder="Motif du ban (envoyé au joueur en MP et visible dans les logs)"
      onClose={onClose}
      onConfirm={(reason) => onRun('ban', { reason, deleteMessageSeconds: deleteSeconds })}
      extra={
        <label className="pn-input-wrap">
          <span className="pn-input-label">Supprimer ses messages</span>
          <select className="pn-input" value={deleteSeconds} onChange={(e) => setDeleteSeconds(Number(e.target.value))}>
            {DELETE_CHOICES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      }
    >
      <div className="pn-staff-target">
        <Avatar src={player.avatar} name={player.rpName || player.displayName} size={46} />
        <span className="pn-player-names">
          <strong>{player.displayName || player.username || player.id}</strong>
          <small>
            {player.username && `@${player.username}`}
            {player.rpName && ` · ${player.rpName}`}
          </small>
        </span>
      </div>
      <p>
        Vrai <strong>ban du serveur Discord</strong> (comme /ban). Il perd l’accès au panel ; ses données (personnage, téléphone,
        inventaire) sont gardées. Réversible avec « Débannir ».
      </p>
    </ConfirmDialog>
  )
}

// start : action demandée avant d'ouvrir la fiche (recherche, accueil…) ; preset : champs déjà remplis
// Une action de la fiche : ce qu'elle fait, et un cadenas si le grade ne suffit pas
export function ActionRow({ action, ok, onClick }) {
  return (
    <button type="button" className={`sx-action ${ok ? '' : 'sx-locked'} ${action.danger ? 'is-danger' : ''}`} onClick={onClick} title={ok ? undefined : LOCKED}>
      <Icon name={action.icon} size={32} app />
      <span>
        <strong>{action.label || action.name}</strong>
        <small>{action.text}</small>
      </span>
      {!ok && <Icon name="lock" size={17} />}
    </button>
  )
}

function StaffPlayer({ playerId, can, start, preset, onToast }) {
  const { staff, go, toast } = useStaff()
  const [player, setPlayer] = useState(null)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState(null)
  const [tab, setTab] = useState('actions')

  const load = useCallback(() => {
    staffPlayer(playerId)
      .then((data) => {
        setPlayer(data)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [playerId])
  useEffect(load, [load])

  // Lance une action staff ; l'erreur reste dans la fenêtre (ConfirmDialog l'affiche)
  const run = async (action, body) => {
    const result = await staffAction(playerId, action, body)
    setDialog(null)
    onToast(result.message)
    load()
  }

  // La fiche vient d'arriver : l'action demandée s'ouvre toute seule, une seule fois
  const [started, setStarted] = useState(false)
  if (player && start && !started) {
    setStarted(true)
    const action = actionOf(start)
    if (action && (!action.fits || action.fits(player)) && allowed(staff, action)) open(action.id, preset)
    else if (action) setDialog({ kind: 'refused', title: action.name, text: allowed(staff, action) ? action.no : LOCKED })
  }

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!player) return <p className="pn-loading">Chargement de la fiche…</p>

  const name = player.rpName || player.displayName || player.username || player.id
  const phone = player.phone
  const inv = player.inventory
  const rpCompany = player.company
  const held = isHeld(player)
  const hasDoc = (id) => inv.items.some((i) => i.itemId === id)
  const confirm = (options) => setDialog({ kind: 'confirm', ...options })

  // Fenêtre de chaque action (staffMap.js)
  function open(id, given) {
    const who = player.rpName || player.displayName || player.username || player.id
    const rp = player.company
    const windows = {
      give: { kind: 'give' },
      ban: { kind: 'ban' },
      cocreate: { kind: 'company', preset: given },
      clear: {
        title: 'Vider l’inventaire', icon: 'trash', tone: 'danger', confirmLabel: 'Tout vider', motif: 'required', action: 'inventory/clear',
        text: 'Tout est retiré sauf les papiers (carte d’identité, permis). Les objets jetés disparaissent aussi.',
      },
      free: {
        title: 'Libérer ce joueur', icon: 'key', confirmLabel: 'Libérer', motif: 'required', action: 'custody/release',
        text: `${who} sort de cellule ou du coma et n’a plus de menottes. À utiliser en cas de problème : normalement, c’est le VDPD ou l’hôpital qui s’en charge.`,
      },
      phone: {
        title: 'Réinitialiser le téléphone', icon: 'phone', tone: 'danger', confirmLabel: 'Réinitialiser', motif: 'required', action: 'phone/reset',
        text: `Le numéro ${player.phone?.number}, le compte Buckme, son historique et sa place dans le Buckme Pro sont effacés. Le joueur reste connecté au panel et reçoit un nouveau numéro à sa prochaine connexion.`,
        warning: player.phone && `${can.bank ? `${formatMoney(player.phone.currentBalance + player.phone.savingsBalance)} en banque seront perdus.` : 'Tout son argent en banque sera perdu.'} C’est définitif.`,
      },
      char: {
        title: 'Réinitialiser le personnage', icon: 'idcard', tone: 'danger', confirmLabel: 'Réinitialiser', motif: 'required', action: 'character/reset',
        text: `${player.character?.fullName} sera supprimé avec sa carte d’identité et son permis. Le joueur pourra recréer un personnage. L’inventaire et le téléphone restent.`,
        // Ce que la réinitialisation fera à son entreprise
        warning: rp && (rp.role === 'boss' ? `Son entreprise « ${rp.name} » sera aussi fermée (${rp.employees} employé(s) libéré(s), stock perdu).` : `Il sera aussi retiré de l’entreprise « ${rp.name} ».`),
      },
      health: {
        title: player.healthOfficial ? 'Retirer de la Santé' : 'Nommer agent de la Santé', icon: 'medical', confirmLabel: player.healthOfficial ? 'Retirer' : 'Nommer', action: 'health-official', body: { on: !player.healthOfficial },
        text: player.healthOfficial ? 'Il ne pourra plus délivrer ni retirer de licences.' : 'Agent du gouvernement (Département de la Santé) : il délivre, suspend et retire les licences médicales depuis l’onglet Métiers.',
      },
      mgr: {
        title: player.illegalManager ? 'Retirer le gérant illégal' : 'Nommer gérant illégal', icon: 'ban', confirmLabel: player.illegalManager ? 'Retirer' : 'Nommer', action: 'illegal-manager', body: { on: !player.illegalManager },
        text: player.illegalManager ? 'Il ne pourra plus commander ni vendre de tablettes. Ses livraisons déjà payées restent récupérables.' : 'Il commande des tablettes à l’étranger (payées en liquide, livrées après un délai) et les revend aux joueurs depuis Métiers → Illégal.',
      },
      unban: {
        title: 'Débannir du serveur Discord', icon: 'check', confirmLabel: 'Débannir', motif: 'required', action: 'unban',
        text: `${who} pourra revenir sur le serveur. L’invitation n’est pas automatique : pense à la lui envoyer.`,
      },
    }
    // Ces deux-là se choisissent dans une liste
    if (id === 'take') return setTab('inventory')
    if (id === 'lic') return setTab('infos')
    return setDialog({ kind: 'confirm', ...windows[id] })
  }

  const actions = PLAYER_ACTIONS.filter((a) => !a.fits || a.fits(player))
  const glance = [
    player.session && { label: 'En jeu', value: player.session.active ? 'Oui' : 'Non', on: player.session.active },
    { label: 'Liquide', value: formatMoney(inv.cash * 100) },
    can.bank && phone && { label: 'En banque', value: formatMoney(phone.currentBalance + phone.savingsBalance) },
    { label: 'Entreprise', value: rpCompany?.name || 'Aucune' },
  ].filter(Boolean)
  const tabs = [
    { id: 'actions', label: 'Que veux-tu faire ?', icon: 'wrench' },
    { id: 'inventory', label: 'Inventaire', icon: 'bag', count: inv.items.length },
    { id: 'infos', label: 'Informations', icon: 'idcard' },
    { id: 'history', label: 'Historique', icon: 'history', count: player.history.length },
  ]
  const releases = player.session?.custody?.jail ? `En cellule jusqu’au ${formatWhen(player.session.custody.jail.endsAt)}` : player.session?.custody?.cuffed ? 'Menotté' : 'Dans le coma'

  return (
    <div className="pn-staff-fiche">
      <header className="pn-staff-id">
        <Avatar src={player.avatar} name={name} size={64} />
        <div className="pn-staff-id-text">
          <h2>{name}</h2>
          <p>
            {player.displayName || 'Pas sur le serveur'}
            {player.username && <span> · @{player.username}</span>}
          </p>
          <div className="pn-staff-badges">
            {player.grade && <span className="pn-badge is-staff">{player.grade.label}</span>}
            {player.illegalManager && <span className="pn-badge is-staff">Gérant illégal</span>}
            {player.healthOfficial && <span className="pn-badge is-staff">Agent de la Santé</span>}
            {player.ban && <span className="pn-badge is-danger">Banni de Discord</span>}
            {!player.onServer && !player.ban && <span className="pn-badge">Hors du serveur</span>}
            <span className="pn-badge is-dim">ID {player.id}</span>
          </div>
        </div>
      </header>

      {held && (
        <div className="sx-notice">
          <Icon name="warning" size={20} />
          <span>
            <strong>{releases}.</strong> Si c’est un bug ou un abus, tu peux le libérer.
          </span>
          <StaffButton need="phone" onClick={() => open('free')}>
            <Icon name="key" size={16} /> Libérer
          </StaffButton>
        </div>
      )}
      {player.ban && (
        <div className="pn-staff-ban">
          <Icon name="gavel" size={20} />
          <span>
            <strong>Banni du serveur Discord.</strong> {player.ban.reason && <>Motif : {player.ban.reason}</>}
          </span>
        </div>
      )}

      <dl className="sx-glance">
        {glance.map((g) => (
          <div key={g.label} className={g.on ? 'is-on' : ''}>
            <dt>{g.label}</dt>
            <dd>{g.value}</dd>
          </div>
        ))}
      </dl>

      <nav className="pn-fiche-tabs sx-fiche-tabs" aria-label="Parties de la fiche">
        <TabGlider animateBelow />
        {tabs.map((t) => (
          <button key={t.id} type="button" className={`pn-fiche-tab ${tab === t.id ? 'is-active' : ''}`} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            <Icon name={t.icon} size={18} />
            <span>{t.label}</span>
            {t.count > 0 && <em>{t.count}</em>}
          </button>
        ))}
      </nav>

      {tab === 'actions' && (
        <div className="sx-actions">
          {[...new Set(actions.map((a) => a.group))].map((group) => (
            <section key={group} className="pn-staff-card">
              <h3>{group}</h3>
              {actions.filter((a) => a.group === group).map((a) => (
                <ActionRow key={a.id} action={a} ok={allowed(staff, a)} onClick={() => (allowed(staff, a) ? open(a.id) : toast(LOCKED))} />
              ))}
            </section>
          ))}
        </div>
      )}

      {tab === 'inventory' && (
        <div className="pn-fiche-panel">
          <Section
            icon="bag"
            title={`Inventaire · ${formatKg(inv.weight)} / ${formatKg(inv.maxWeight)} · ${inv.slots}/${inv.maxSlots} cases`}
            actions={
              <StaffButton need="inventory" onClick={() => open('give')}>
                <Icon name="plus" size={16} /> Donner un objet
              </StaffButton>
            }
          >
            {can.inventory && inv.items.some((i) => !i.document) && <p className="pn-muted sx-gap">Pour retirer un objet, appuie sur le − à côté de lui.</p>}
            {inv.items.length === 0 ? (
              <p className="pn-muted">Inventaire vide.</p>
            ) : (
              <ul className="pn-staff-items">
                {inv.items.map((item) => (
                  <li key={item.id}>
                    <ItemThumb item={item} />
                    <span className="pn-player-names">
                      <strong>{item.name}</strong>
                      <small>
                        {item.cash ? formatMoney(item.quantity * 100) : `x${formatCount(item.quantity)}`} · {formatKg(item.weight)}
                      </small>
                    </span>
                    {can.inventory && !item.document && (
                      <button type="button" className="pn-mini is-danger" onClick={() => setDialog({ kind: 'remove', item })} aria-label={`Retirer ${item.name}`}>
                        <Icon name="minus" size={16} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      )}

      {tab === 'infos' && (
        <div className="pn-fiche-panel">
          <div className="sx-infos">
            <Section icon="idcard" title="Personnage">
              {player.character ? (
                <dl className="pn-staff-facts">
                  <dt>Nom</dt>
                  <dd>{player.character.fullName}</dd>
                  <dt>Sexe · âge</dt>
                  <dd>
                    {player.character.sex} · {player.character.age} ans
                  </dd>
                  <dt>Nationalité</dt>
                  <dd>{player.character.nationality}</dd>
                  <dt>Né(e) à</dt>
                  <dd>{player.character.birthplace}</dd>
                  <dt>Créé le</dt>
                  <dd>{formatWhen(player.character.createdAt)}</dd>
                  <dt>Papiers</dt>
                  <dd>
                    {hasDoc('carte_identite') ? 'Carte d’identité' : 'Pas de carte'} · {hasDoc('permis') ? 'Permis' : 'Pas de permis'}
                  </dd>
                  {player.session && (
                    <>
                      <dt>En jeu</dt>
                      <dd>{player.session.active ? `Oui, depuis ${formatWhen(player.session.since)}` : 'Non'}</dd>
                      <dt>Faim · soif</dt>
                      <dd>
                        {player.session.needs.hunger} % · {player.session.needs.thirst} %{player.session.needs.weakened ? ' (affaibli)' : ''}
                      </dd>
                    </>
                  )}
                </dl>
              ) : (
                <p className="pn-muted">Pas encore de personnage.</p>
              )}
            </Section>
            <Section icon="phone" title="Téléphone">
              {phone ? (
                <dl className="pn-staff-facts">
                  <dt>Numéro</dt>
                  <dd>{phone.number}</dd>
                  <dt>Titulaire</dt>
                  <dd>{phone.holder}</dd>
                  <dt>Activé le</dt>
                  <dd>{formatWhen(phone.createdAt)}</dd>
                </dl>
              ) : (
                <p className="pn-muted">Pas encore de téléphone.</p>
              )}
            </Section>
            <Section
              icon="bank"
              title="Banque"
              actions={
                staff.bank && (
                  <button type="button" className="pn-mini" onClick={() => go('bank')}>
                    Ouvrir la banque
                  </button>
                )
              }
            >
              {!can.bank ? (
                <p className="pn-muted">Le détail des comptes est réservé aux Resp. staff et aux Admins.</p>
              ) : phone ? (
                <dl className="pn-staff-facts">
                  <dt>Compte</dt>
                  <dd>{spaced(phone.account)}</dd>
                  <dt>Buckme</dt>
                  <dd>{phone.buckmeUnlocked ? 'Ouvert' : 'Verrouillé'}</dd>
                  <dt>Courant</dt>
                  <dd>{formatMoney(phone.currentBalance)}</dd>
                  <dt>Épargne</dt>
                  <dd>
                    {formatMoney(phone.savingsBalance)} ({phone.savingsUnlocked ? 'ouverte' : 'verrouillée'})
                  </dd>
                  {player.buckmePro && (
                    <>
                      <dt>Buckme Pro</dt>
                      <dd>
                        {player.buckmePro.name}, {player.buckmePro.role === 'boss' ? 'patron' : 'membre'}
                      </dd>
                      <dt>Compte Pro</dt>
                      <dd>
                        {spaced(player.buckmePro.account)}, {formatMoney(player.buckmePro.balance)}
                      </dd>
                    </>
                  )}
                </dl>
              ) : (
                <p className="pn-muted">Pas de compte : le joueur n’a pas encore de téléphone.</p>
              )}
            </Section>
            <Section
              icon="briefcase"
              title="Entreprise"
              actions={
                rpCompany && (
                  <button type="button" className="pn-mini" onClick={() => go('companies', { company: rpCompany.id })}>
                    Fiche de l’entreprise
                  </button>
                )
              }
            >
              {rpCompany ? (
                <dl className="pn-staff-facts">
                  <dt>Nom</dt>
                  <dd>
                    {rpCompany.name} <span className="pn-muted">#{rpCompany.id}</span>
                  </dd>
                  <dt>Secteur</dt>
                  <dd>{rpCompany.sectorLabel || 'Entreprise classique'}</dd>
                  <dt>Rôle</dt>
                  <dd>{rpCompany.role === 'boss' ? 'Patron' : 'Employé'}</dd>
                  <dt>Employés</dt>
                  <dd>{rpCompany.employees}</dd>
                  {rpCompany.createdAt && (
                    <>
                      <dt>Créée le</dt>
                      <dd>{formatWhen(rpCompany.createdAt)}</dd>
                    </>
                  )}
                </dl>
              ) : (
                <p className="pn-muted">Ce joueur ne fait partie d’aucune entreprise.</p>
              )}
            </Section>
          </div>
          {player.licences && <LicencesSection licences={player.licences} can={can} confirm={confirm} />}
        </div>
      )}

      {tab === 'history' && (
        <div className="pn-fiche-panel">
          <Section icon="history" title="Ce que le staff a fait pour ce joueur">
            <StaffHistory actions={player.history} showTarget={false} />
          </Section>
        </div>
      )}

      {/* ---------- Fenêtres ---------- */}
      {dialog?.kind === 'confirm' && (
        <ConfirmDialog
          title={dialog.title}
          icon={dialog.icon}
          tone={dialog.tone}
          confirmLabel={dialog.confirmLabel}
          motif={dialog.motif || 'none'}
          onClose={() => setDialog(null)}
          onConfirm={(motif) => run(dialog.action, { ...(dialog.body || {}), ...(motif ? { motif } : {}) })}
        >
          <p>
            Joueur : <strong>{name}</strong>
          </p>
          <p className="pn-muted">{dialog.text}</p>
          {dialog.warning && (
            <p className="pn-staff-warning">
              <Icon name="warning" size={18} />
              <span>{dialog.warning}</span>
            </p>
          )}
        </ConfirmDialog>
      )}
      {dialog?.kind === 'refused' && (
        <Dialog
          title={dialog.title}
          icon="lock"
          onClose={() => setDialog(null)}
          footer={
            <button type="button" className="pn-button" onClick={() => setDialog(null)}>
              Voir la fiche
            </button>
          }
        >
          <p>
            <strong>{name}</strong> : {dialog.text}
          </p>
        </Dialog>
      )}
      {dialog?.kind === 'give' && <GiveItemDialog player={player} onRun={run} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'remove' && (
        <RemoveDialog item={dialog.item} name={name} onRun={run} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'company' && <CompanyDialog name={name} preset={dialog.preset} onRun={run} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'ban' && <BanDialog player={player} onRun={run} onClose={() => setDialog(null)} />}
    </div>
  )
}

function RemoveDialog({ item, name, onRun, onClose }) {
  const [quantity, setQuantity] = useState(item.quantity)
  return (
    <ConfirmDialog
      title={`Retirer : ${item.name}`}
      icon="minus"
      tone="danger"
      confirmLabel="Retirer"
      motif="required"
      onClose={onClose}
      onConfirm={(motif) => onRun('inventory/remove', { itemId: item.itemId, quantity: Number(quantity) || 1, motif })}
      extra={
        item.quantity > 1 && (
          <QuantityField label={item.cash ? 'Montant ($)' : 'Quantité'} value={quantity} max={item.quantity} onChange={setQuantity} />
        )
      }
    >
      <p>
        Retirer de l’inventaire de <strong>{name}</strong>.
      </p>
    </ConfirmDialog>
  )
}

/* ---------- Licences médicales (délivrées au nom du gouvernement) ---------- */
const LICENCE_KINDS = [
  { id: 'doctor', title: 'Licence d’exercer la médecine', who: 'Médecin · chirurgien' },
  { id: 'nurse', title: 'Autorisation d’exercer', who: 'Infirmier(e)' },
]
const LICENCE_TONE = { active: 'is-good', suspended: 'is-warn', revoked: 'is-danger' }

function LicencesSection({ licences, can, confirm }) {
  const act = (kind, action, lic) => {
    const k = LICENCE_KINDS.find((x) => x.id === kind)
    const texts = {
      issue: { title: 'Délivrer la licence', confirmLabel: 'Délivrer', motif: 'none', text: `${k.title} : le document officiel est ajouté à ses papiers et il peut exercer comme ${k.who.toLowerCase()}.` },
      suspend: { title: 'Suspendre la licence', confirmLabel: 'Suspendre', tone: 'danger', motif: 'required', text: 'Le papier reste mais porte le tampon « SUSPENDUE ». Il ne peut plus soigner jusqu’à ce que la licence soit rétablie.' },
      restore: { title: 'Rétablir la licence', confirmLabel: 'Rétablir', motif: 'optional', text: `La licence n° ${lic?.number} redevient valide.` },
      revoke: { title: 'Retirer la licence', confirmLabel: 'Retirer', tone: 'danger', motif: 'required', text: 'Le document est confisqué (retiré de l’inventaire). Une nouvelle licence pourra être délivrée plus tard.' },
    }[action]
    confirm({ ...texts, icon: 'medical', action: 'licences', body: { kind, action } })
  }
  return (
    <Section
      icon="medical"
      title="Licences médicales"
    >
      <ul className="pn-staff-items">
        {LICENCE_KINDS.map((k) => {
          const lic = licences[k.id]
          const live = lic && lic.status !== 'revoked'
          return (
            <li key={k.id}>
              <span className="pn-staff-thumb">
                <Icon name="medical" size={18} />
              </span>
              <span className="pn-player-names">
                <strong>{k.title}</strong>
                <small>
                  {lic ? `N° ${lic.number} · délivrée le ${formatWhen(lic.issuedAt)}${lic.reason ? ` · ${lic.reason}` : ''}` : `Aucune · ${k.who}`}
                </small>
              </span>
              {lic && <span className={`pn-badge ${LICENCE_TONE[lic.status] || ''}`}>{lic.statusLabel}</span>}
              {can.company && (
                <span className="pn-staff-card-actions">
                  {!live && (
                    <button type="button" className="pn-mini" onClick={() => act(k.id, 'issue', lic)}>
                      Délivrer
                    </button>
                  )}
                  {lic?.status === 'active' && (
                    <button type="button" className="pn-mini" onClick={() => act(k.id, 'suspend', lic)}>
                      Suspendre
                    </button>
                  )}
                  {lic?.status === 'suspended' && (
                    <button type="button" className="pn-mini" onClick={() => act(k.id, 'restore', lic)}>
                      Rétablir
                    </button>
                  )}
                  {live && (
                    <button type="button" className="pn-mini is-danger" onClick={() => act(k.id, 'revoke', lic)}>
                      Retirer
                    </button>
                  )}
                </span>
              )}
            </li>
          )
        })}
      </ul>
      <p className="pn-muted pn-staff-hint">
        Les licences sont délivrées par le staff ou par un agent du gouvernement à la Santé. Soigner sans licence valide est un exercice illégal de la médecine.
      </p>
    </Section>
  )
}

/* ---------- Créer une entreprise RP, avec son secteur d'activité ---------- */
function CompanyDialog({ name, preset, onRun, onClose }) {
  const [company, setCompany] = useState(preset?.name || '')
  const [sector, setSector] = useState(preset?.sector || '')
  const sectors = useSectors()
  return (
    <ConfirmDialog
      title="Créer une entreprise"
      icon="briefcase"
      confirmLabel="Créer"
      onClose={onClose}
      onConfirm={() => {
        if (company.trim().length < 2) throw new Error('Indique le nom de l’entreprise (2 caractères minimum).')
        return onRun('company/create', { name: company.trim(), sector })
      }}
      extra={
        <>
          <label className="pn-input-wrap">
            <span className="pn-input-label">Nom de l’entreprise</span>
            <input className="pn-input" maxLength={40} value={company} onChange={(e) => setCompany(e.target.value)} autoFocus />
          </label>
          <SectorPicker sectors={sectors} value={sector} onChange={setSector} />
        </>
      }
    >
      <p>
        <strong>{name}</strong> en sera le patron : stockage de 4 t, recrutement et gestion dans l’onglet Métiers du panel. Il est prévenu en MP.
      </p>
    </ConfirmDialog>
  )
}

export default StaffPlayer
