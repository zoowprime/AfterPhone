import { useCallback, useEffect, useMemo, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Avatar, ConfirmDialog, Dialog, QuantityField } from '../common/Dialog'
import TabGlider from '../common/TabGlider'
import { Icon } from '../icons'
import { formatCount, formatKg, itemIconUrl, staffAction, staffCatalogue, staffPlayer } from '../panelApi'
import StaffCompany from './StaffCompany'
import StaffHistory from './StaffHistory'
import SectorPicker from './SectorPicker'
import { useSectors } from './sectors'
import { DELETE_CHOICES, formatWhen } from './staffText'

/* =========================================
   FICHE JOUEUR (onglet Staff)
   Les sections et boutons dépendent du grade (can = permissions renvoyées
   par le bot). Le bot revérifie le grade à chaque action.
   Toute action qui modifie quelque chose passe par une confirmation.
   ========================================= */

const spaced = (n) => String(n).match(/.{1,2}/g).join(' ')
const amountText = (item, qty) => (item.cash ? formatMoney(qty * 100) : `${formatCount(qty)} × ${item.name}`)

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

/* ---------- Donner un objet (catalogue) ---------- */
function GiveItemDialog({ player, onRun, onClose }) {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [item, setItem] = useState(null)
  const [quantity, setQuantity] = useState(1)
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    staffCatalogue()
      .then((data) => setItems(data.items))
      .catch((e) => setError(e.message))
  }, [])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (items || []).filter((i) => !q || i.name.toLowerCase().includes(q) || i.category.toLowerCase().includes(q))
  }, [items, query])

  if (confirming && item) {
    const qty = Number(quantity) || 1
    return (
      <ConfirmDialog
        title="Donner un objet"
        icon="plus"
        confirmLabel="Donner"
        motif="required"
        onClose={() => setConfirming(false)}
        onConfirm={(motif) => onRun('inventory/add', { itemId: item.id, quantity: qty, motif })}
      >
        <p>
          Ajouter <strong>{amountText(item, qty)}</strong> dans l’inventaire de <strong>{player.rpName || player.displayName}</strong> ?
        </p>
      </ConfirmDialog>
    )
  }

  return (
    <Dialog
      title="Donner un objet"
      icon="plus"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose}>
            Annuler
          </button>
          <button type="button" className="pn-button" disabled={!item} onClick={() => setConfirming(true)}>
            Continuer
          </button>
        </>
      }
    >
      <label className="pn-search">
        <Icon name="search" size={18} />
        <input
          className="pn-input"
          type="search"
          value={query}
          placeholder="Chercher un objet ou une catégorie…"
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
      </label>
      {error && <p className="pn-dialog-error">{error}</p>}
      {!items && !error && <p className="pn-muted">Chargement du catalogue…</p>}
      {items && (
        <ul className="pn-staff-catalogue">
          {shown.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                className={`pn-player-row ${item?.id === i.id ? 'is-selected' : ''}`}
                onClick={() => {
                  setItem(i)
                  setQuantity(1)
                }}
              >
                <ItemThumb item={i} />
                <span className="pn-player-names">
                  <strong>{i.name}</strong>
                  <small>
                    {i.category}
                    {!i.cash && ` · ${formatKg(i.weight)}`}
                  </small>
                </span>
              </button>
            </li>
          ))}
          {shown.length === 0 && <p className="pn-muted pn-empty-line">Aucun objet trouvé.</p>}
        </ul>
      )}
      {item && (
        <QuantityField
          label={item.cash ? 'Montant ($)' : item.stackable ? 'Quantité' : 'Nombre (une case chacun)'}
          value={quantity}
          onChange={setQuantity}
        />
      )}
    </Dialog>
  )
}

/* ---------- Dépôt / retrait sur un compte ---------- */
function MoneyDialog({ credit, player, onRun, onClose }) {
  const [amount, setAmount] = useState('')
  const [account, setAccount] = useState('player')
  const value = Number(String(amount).replace(',', '.'))
  const valid = Number.isFinite(value) && value > 0
  return (
    <ConfirmDialog
      title={credit ? 'Déposer de l’argent' : 'Retirer de l’argent'}
      icon="bank"
      tone={credit ? '' : 'danger'}
      confirmLabel={valid ? `${credit ? 'Déposer' : 'Retirer'} ${formatMoney(Math.round(value * 100))}` : credit ? 'Déposer' : 'Retirer'}
      motif="optional"
      motifLabel="Motif (visible dans l’historique du compte)"
      onClose={onClose}
      onConfirm={(reason) => {
        if (!valid) throw new Error('Indique un montant.')
        return onRun('bank/move', { credit, amount: value, reason, account: account === 'pro' ? 'pro' : undefined })
      }}
      extra={
        <>
          {player.buckmePro && (
            <div className="pn-segment-row">
              <button type="button" className={`pn-chip ${account === 'player' ? 'is-active' : ''}`} onClick={() => setAccount('player')}>
                Compte courant
              </button>
              <button type="button" className={`pn-chip ${account === 'pro' ? 'is-active' : ''}`} onClick={() => setAccount('pro')}>
                Buckme Pro · {player.buckmePro.name}
              </button>
            </div>
          )}
          <label className="pn-input-wrap">
            <span className="pn-input-label">Montant ($)</span>
            <input
              className="pn-input"
              inputMode="decimal"
              value={amount}
              placeholder="ex : 1500"
              onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))}
              autoFocus
            />
          </label>
        </>
      }
    >
      <p className="pn-muted">
        {account === 'pro' ? `Compte entreprise ${player.buckmePro?.name}` : `Compte courant de ${player.phone?.holder}`}
      </p>
    </ConfirmDialog>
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

function StaffPlayer({ playerId, can, onToast, onChanged }) {
  const [player, setPlayer] = useState(null)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState(null)
  const [code, setCode] = useState(null)
  const [tab, setTab] = useState('identity')

  const load = useCallback(() => {
    staffPlayer(playerId)
      .then((data) => {
        setPlayer(data)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [playerId])
  useEffect(() => {
    setPlayer(null)
    setTab('identity')
    load()
  }, [load])

  // Lance une action staff ; l'erreur reste dans la fenêtre (ConfirmDialog l'affiche)
  const run = async (action, body) => {
    const result = await staffAction(playerId, action, body)
    setDialog(null)
    onToast(result.message)
    if (result.code) setCode(result.code)
    load()
    onChanged?.()
  }

  // Confirmation simple (motif obligatoire ou non)
  const confirm = (options) => setDialog({ kind: 'confirm', ...options })

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!player) return <p className="pn-loading">Chargement de la fiche…</p>

  const name = player.rpName || player.displayName || player.username || player.id
  const phone = player.phone
  const inv = player.inventory
  const rpCompany = player.company
  const hasDoc = (id) => inv.items.some((i) => i.itemId === id)

  // Ce que le reset du personnage fera à son entreprise RP
  const companyWarning = !rpCompany
    ? ''
    : rpCompany.role === 'boss'
      ? ` Son entreprise « ${rpCompany.name} » sera aussi fermée (${rpCompany.employees} employé(s) libéré(s), stock perdu).`
      : ` Il sera aussi retiré de l’entreprise « ${rpCompany.name} ».`

  const tabs = [
    { id: 'identity', label: 'Identité', icon: 'idcard' },
    { id: 'phone', label: 'Téléphone', icon: 'phone' },
    can.bank && { id: 'bank', label: 'Banque', icon: 'bank' },
    { id: 'company', label: 'Entreprise', icon: 'briefcase' },
    { id: 'inventory', label: 'Inventaire', icon: 'bag', count: inv.items.length },
    can.ban && { id: 'sanctions', label: 'Sanctions', icon: 'gavel', alert: Boolean(player.ban) },
    { id: 'history', label: 'Historique', icon: 'history', count: player.history.length },
  ].filter(Boolean)
  const current = tabs.some((t) => t.id === tab) ? tab : 'identity'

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
            {player.ban && <span className="pn-badge is-danger">Banni de Discord</span>}
            {!player.onServer && !player.ban && <span className="pn-badge">Hors du serveur</span>}
            <span className="pn-badge is-dim">ID {player.id}</span>
          </div>
        </div>
      </header>

      {player.ban && (
        <div className="pn-staff-ban">
          <Icon name="gavel" size={20} />
          <span>
            <strong>Banni du serveur Discord.</strong> {player.ban.reason && <>Motif : {player.ban.reason}</>}
          </span>
        </div>
      )}

      {/* Catégories de la fiche */}
      <nav className="pn-fiche-tabs" aria-label="Catégories de la fiche">
        <TabGlider animateBelow />
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`pn-fiche-tab ${current === t.id ? 'is-active' : ''} ${t.alert ? 'is-alert' : ''}`}
            aria-current={current === t.id ? 'page' : undefined}
            onClick={() => setTab(t.id)}
          >
            <Icon name={t.icon} size={18} />
            <span>{t.label}</span>
            {t.count > 0 && <em>{t.count}</em>}
          </button>
        ))}
      </nav>

      <div className="pn-fiche-panel" key={current}>
        {current === 'identity' && (
          <Section
            icon="idcard"
            title="Personnage"
            actions={
              can.inventory &&
              player.character && (
                <button
                  type="button"
                  className="pn-mini is-danger"
                  onClick={() =>
                    confirm({
                      title: 'Réinitialiser le personnage',
                      icon: 'idcard',
                      tone: 'danger',
                      confirmLabel: 'Réinitialiser',
                      motif: 'required',
                      text: `${player.character.fullName} sera supprimé avec sa carte d’identité et son permis. Le joueur pourra recréer un personnage. L’inventaire et le téléphone restent.`,
                      warning: companyWarning.trim(),
                      action: 'character/reset',
                    })
                  }
                >
                  Réinitialiser
                </button>
              )
            }
          >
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
                      {player.session.needs.hunger} % · {player.session.needs.thirst} %
                      {player.session.needs.weakened ? ' (affaibli)' : ''}
                    </dd>
                  </>
                )}
              </dl>
            ) : (
              <p className="pn-muted">Pas encore de personnage.</p>
            )}
          </Section>
        )}

        {current === 'phone' && (
          <Section
            icon="phone"
            title="Téléphone"
            actions={
              can.phone &&
              phone && (
                <button
                  type="button"
                  className="pn-mini is-danger"
                  onClick={() =>
                    confirm({
                      title: 'Réinitialiser le téléphone',
                      icon: 'phone',
                      tone: 'danger',
                      confirmLabel: 'Réinitialiser',
                      motif: 'required',
                      text: `Comme /reset-telephone : numéro ${phone.number}, compte Buckme, soldes (${formatMoney(
                        phone.currentBalance + phone.savingsBalance,
                      )} perdus), historique et place dans le Buckme Pro sont effacés. Définitif. Le joueur reste connecté au panel ; un nouveau numéro lui est attribué à sa prochaine connexion.`,
                      action: 'phone/reset',
                    })
                  }
                >
                  Réinitialiser
                </button>
              )
            }
          >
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
              <p className="pn-muted">Pas encore de téléphone (personnage pas encore créé).</p>
            )}
          </Section>
        )}

        {current === 'bank' && (
          <>
            <Section icon="bank" title="Comptes">
              {phone ? (
                <>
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
                    <dt>Liquide</dt>
                    <dd>{formatMoney(inv.cash * 100)}</dd>
                  </dl>
                  <p className="pn-muted pn-staff-hint">Ouvrir, geler, créditer ou débiter : tout se fait dans la catégorie Banque.</p>
                </>
              ) : (
                <p className="pn-muted pn-empty-line">Pas de compte : le joueur n’a pas encore de téléphone. Liquide : {formatMoney(inv.cash * 100)}</p>
              )}
            </Section>

            {phone && (
              <Section
                icon="briefcase"
                title="Buckme Pro"
              >
                {player.buckmePro ? (
                  <dl className="pn-staff-facts">
                    <dt>Nom</dt>
                    <dd>{player.buckmePro.name}</dd>
                    <dt>Rôle</dt>
                    <dd>{player.buckmePro.role === 'boss' ? 'Patron' : 'Membre'}</dd>
                    <dt>Compte</dt>
                    <dd>{spaced(player.buckmePro.account)}</dd>
                    <dt>Solde</dt>
                    <dd>{formatMoney(player.buckmePro.balance)}</dd>
                  </dl>
                ) : (
                  <p className="pn-muted pn-empty-line">Aucun compte Buckme Pro.</p>
                )}
              </Section>
            )}
          </>
        )}

        {current === 'company' && (
          <Section
            icon="briefcase"
            title="Entreprise RP"
            actions={
              can.company &&
              !rpCompany && (
                <button
                  type="button"
                  className="pn-mini"
                  disabled={!player.character}
                  title={player.character ? undefined : 'Le joueur doit d’abord créer son personnage'}
                  onClick={() => setDialog({ kind: 'company' })}
                >
                  <Icon name="plus" size={16} /> Créer une entreprise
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
              <p className="pn-muted">
                {player.character ? 'Ce joueur ne fait partie d’aucune entreprise.' : 'Pas de personnage : pas d’entreprise possible.'}
              </p>
            )}
            <p className="pn-muted pn-staff-hint">
              Entreprise RP du serveur, sans lien avec les comptes Buckme Pro.
            </p>
          </Section>
        )}
        {current === 'company' && player.character && (
          <Section
            icon="ban"
            title="Illégal"
            actions={
              can.company && (
                <button
                  type="button"
                  className="pn-mini"
                  onClick={() =>
                    confirm({
                      title: player.illegalManager ? 'Retirer le gérant illégal' : 'Nommer gérant illégal',
                      icon: 'ban',
                      confirmLabel: player.illegalManager ? 'Retirer' : 'Nommer',
                      action: 'illegal-manager',
                      body: { on: !player.illegalManager },
                      text: player.illegalManager
                        ? 'Il ne pourra plus commander ni vendre de tablettes. Ses livraisons déjà payées restent récupérables.'
                        : 'Il commande des tablettes à l’étranger (payées en liquide, livrées après un délai) et les revend aux joueurs depuis Métiers → Illégal.',
                    })
                  }
                >
                  {player.illegalManager ? 'Retirer le gérant' : 'Nommer gérant illégal'}
                </button>
              )
            }
          >
            <p className="pn-muted">
              {player.illegalManager ? <span className="pn-badge is-staff">Gérant illégal</span> : 'Pas de rôle illégal.'}
            </p>
          </Section>
        )}
        {current === 'company' && player.licences && (
          <LicencesSection licences={player.licences} official={player.healthOfficial} can={can} confirm={confirm} />
        )}
        {current === 'company' && rpCompany && (
          <StaffCompany
            key={rpCompany.id}
            companyId={rpCompany.id}
            can={can}
            onToast={onToast}
            onChanged={() => {
              load()
              onChanged?.()
            }}
          />
        )}

        {current === 'inventory' && (
          <Section
            icon="bag"
            title={`Inventaire · ${formatKg(inv.weight)} / ${formatKg(inv.maxWeight)} · ${inv.slots}/${inv.maxSlots} cases`}
            actions={
              can.inventory && (
                <>
                  <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'give' })}>
                    <Icon name="plus" size={16} /> Donner
                  </button>
                  <button
                    type="button"
                    className="pn-mini is-danger"
                    disabled={inv.items.every((i) => i.document)}
                    onClick={() =>
                      confirm({
                        title: 'Vider l’inventaire',
                        icon: 'trash',
                        tone: 'danger',
                        confirmLabel: 'Tout vider',
                        motif: 'required',
                        text: 'Tout est retiré sauf les papiers (carte d’identité, permis). Les objets jetés disparaissent aussi.',
                        action: 'inventory/clear',
                      })
                    }
                  >
                    Vider
                  </button>
                </>
              )
            }
          >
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
                      <button
                        type="button"
                        className="pn-mini is-danger"
                        onClick={() => setDialog({ kind: 'remove', item })}
                        aria-label={`Retirer ${item.name}`}
                      >
                        <Icon name="minus" size={16} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}

        {current === 'sanctions' && (
          <Section icon="gavel" title="Ban Discord">
            {player.ban ? (
              <button
                type="button"
                className="pn-mini"
                onClick={() =>
                  confirm({
                    title: 'Débannir du serveur Discord',
                    icon: 'check',
                    confirmLabel: 'Débannir',
                    motif: 'required',
                    text: `${name} pourra revenir sur le serveur (avec une nouvelle invitation).`,
                    action: 'unban',
                  })
                }
              >
                Débannir
              </button>
            ) : (
              <button type="button" className="pn-mini is-danger" onClick={() => setDialog({ kind: 'ban' })}>
                <Icon name="gavel" size={16} /> Bannir du serveur
              </button>
            )}
            <p className="pn-muted pn-staff-hint">Impossible sur toi-même ou un staff de grade égal ou supérieur.</p>
          </Section>
        )}

        {current === 'history' && (
          <Section icon="history" title="Historique staff">
            <StaffHistory actions={player.history} showTarget={false} />
          </Section>
        )}
      </div>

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
      {dialog?.kind === 'give' && <GiveItemDialog player={player} onRun={run} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'remove' && (
        <RemoveDialog item={dialog.item} name={name} onRun={run} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'money' && (
        <MoneyDialog credit={dialog.credit} player={player} onRun={run} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'pro' && <ProDialog name={name} onRun={run} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'company' && <CompanyDialog name={name} onRun={run} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'ban' && <BanDialog player={player} onRun={run} onClose={() => setDialog(null)} />}
      {code && (
        <Dialog
          title="Code Buckme Pro"
          icon="lock"
          onClose={() => setCode(null)}
          footer={
            <button type="button" className="pn-button" onClick={() => setCode(null)}>
              C’est noté
            </button>
          }
        >
          <p>Les MP du patron sont fermés. Donne-lui ce code en privé :</p>
          <p className="pn-staff-code">{code}</p>
        </Dialog>
      )}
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

function ProDialog({ name, onRun, onClose }) {
  const [company, setCompany] = useState('')
  return (
    <ConfirmDialog
      title="Créer un compte Buckme Pro"
      icon="bank"
      confirmLabel="Créer"
      onClose={onClose}
      onConfirm={() => {
        if (company.trim().length < 2) throw new Error('Indique le nom de l’entreprise.')
        return onRun('bank/pro', { name: company.trim() })
      }}
      extra={
        <label className="pn-input-wrap">
          <span className="pn-input-label">Nom de l’entreprise</span>
          <input className="pn-input" maxLength={40} value={company} onChange={(e) => setCompany(e.target.value)} autoFocus />
        </label>
      }
    >
      <p>
        <strong>{name}</strong> en sera le patron. Le code d’accès lui est envoyé en MP.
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

function LicencesSection({ licences, official, can, confirm }) {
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
      actions={
        can.company && (
          <button
            type="button"
            className="pn-mini"
            onClick={() =>
              confirm({
                title: official ? 'Retirer de la Santé' : 'Nommer agent de la Santé',
                icon: 'medical',
                confirmLabel: official ? 'Retirer' : 'Nommer',
                action: 'health-official',
                body: { on: !official },
                text: official
                  ? 'Il ne pourra plus délivrer ni retirer de licences.'
                  : 'Agent du gouvernement (Département de la Santé) : il délivre, suspend et retire les licences médicales depuis l’onglet Métiers.',
              })
            }
          >
            {official ? 'Retirer de la Santé' : 'Nommer agent de la Santé'}
          </button>
        )
      }
    >
      {official && <p className="pn-muted"><span className="pn-badge is-staff">Agent du gouvernement · Santé</span></p>}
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
function CompanyDialog({ name, onRun, onClose }) {
  const [company, setCompany] = useState('')
  const [sector, setSector] = useState('')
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
