import { useCallback, useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { ConfirmDialog, Dialog } from '../common/Dialog'
import PlayerPicker from '../common/PlayerPicker'
import { Icon } from '../icons'
import { formatCount, formatKg, itemIconUrl, staffCompany, staffCompanyAction, staffSearch } from '../panelApi'
import SectorPicker from './SectorPicker'
import { useSectors } from './sectors'
import { COMPANY_LOG_LABELS, formatWhen } from './staffText'

/* =========================================
   ENTREPRISE RP EN DÉTAIL (fiche joueur, onglet Entreprise)
   - Consultation (Modérateur et +) : patron, équipe, stockage, journal
   - Actions (Resp. staff et +, can.company) : embaucher, licencier, fermer
     (fermer = /entreprise fermer : stock supprimé, employés licenciés)
   ========================================= */

function Thumb({ slot }) {
  const [broken, setBroken] = useState(false)
  return (
    <span className="pn-staff-thumb">
      {slot.icon && !broken ? (
        <img src={itemIconUrl(slot.icon)} alt="" loading="lazy" onError={() => setBroken(true)} />
      ) : (
        slot.name.slice(0, 2).toUpperCase()
      )}
    </span>
  )
}

function Block({ icon, title, actions, children }) {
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

const initials = (name) =>
  String(name)
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase()

function logLine(log) {
  const what = COMPANY_LOG_LABELS[log.action] || log.action
  const parts = [what]
  if (log.item) parts.push(`${log.item}${log.quantity ? ` x${formatCount(log.quantity)}` : ''}`)
  if (log.target && !['create'].includes(log.action)) parts.push(log.target)
  return parts.join(' · ')
}

function StaffCompany({ companyId, can, onToast, onChanged }) {
  const [company, setCompany] = useState(null)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState(null)

  const load = useCallback(() => {
    staffCompany(companyId)
      .then((data) => {
        setCompany(data)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [companyId])
  useEffect(() => {
    setCompany(null)
    load()
  }, [load])

  const run = async (action, body) => {
    const result = await staffCompanyAction(companyId, action, body)
    setDialog(null)
    onToast(result.message)
    if (action === 'close') return onChanged?.()
    load()
    onChanged?.()
  }

  if (error) return <p className="pn-dialog-error">{error}</p>
  if (!company) return <p className="pn-loading">Chargement de l’entreprise…</p>

  const { stock } = company
  const full = company.employees.length >= company.maxEmployees

  return (
    <>
      <Block
        icon="user"
        title={`Équipe · ${company.employees.length}/${company.maxEmployees} employés`}
        actions={
          can.company && (
            <button
              type="button"
              className="pn-mini"
              disabled={full}
              title={full ? 'Équipe complète' : undefined}
              onClick={() => setDialog({ kind: 'hire' })}
            >
              <Icon name="plus" size={16} /> Embaucher
            </button>
          )
        }
      >
        <ul className="pn-staff-items">
          <li>
            <span className="pn-staff-thumb pn-company-boss">
              <Icon name="briefcase" size={18} />
            </span>
            <span className="pn-player-names">
              <strong>{company.boss.name}</strong>
              <small>Patron · depuis le {formatWhen(company.createdAt)}</small>
            </span>
          </li>
          {company.employees.map((e) => (
            <li key={e.id}>
              <span className="pn-staff-thumb">{initials(e.name)}</span>
              <span className="pn-player-names">
                <strong>{e.name}</strong>
                <small>
                  Employé · embauché le {formatWhen(e.hiredAt)}
                  {e.hiredBy && ` par ${e.hiredBy}`}
                </small>
              </span>
              {can.company && (
                <button
                  type="button"
                  className="pn-mini is-danger"
                  onClick={() => setDialog({ kind: 'fire', employee: e })}
                  aria-label={`Licencier ${e.name}`}
                >
                  <Icon name="minus" size={16} />
                </button>
              )}
            </li>
          ))}
        </ul>
        {company.employees.length === 0 && <p className="pn-muted pn-empty-line">Aucun employé pour le moment.</p>}
        <p className="pn-muted pn-staff-hint">
          Retraits du stockage par les employés : {company.withdrawOpen ? 'ouverts' : 'fermés par le patron'}.
        </p>
      </Block>

      <Block
        icon="bag"
        title={`Stockage · ${formatKg(stock.weight)} / ${formatKg(stock.maxWeight)} · ${stock.slots.length} case(s)`}
      >
        <div className="pn-company-gauge" aria-hidden="true">
          <span style={{ width: `${Math.min(100, (stock.weight / stock.maxWeight) * 100)}%` }} />
        </div>
        {stock.slots.length === 0 ? (
          <p className="pn-muted">Stockage vide.</p>
        ) : (
          <ul className="pn-staff-items">
            {stock.slots.map((slot) => (
              <li key={slot.id}>
                <Thumb slot={slot} />
                <span className="pn-player-names">
                  <strong>{slot.name}</strong>
                  <small>
                    {slot.cash ? formatMoney(slot.quantity * 100) : `x${formatCount(slot.quantity)}`} · {formatKg(slot.weight)}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block icon="history" title="Journal de l’entreprise">
        {company.logs.length === 0 ? (
          <p className="pn-muted pn-empty-line">Rien pour le moment.</p>
        ) : (
          <ul className="pn-company-logs">
            {company.logs.map((log) => (
              <li key={log.id}>
                <span className="pn-company-log-when">{formatWhen(log.at)}</span>
                <span>
                  <strong>{logLine(log)}</strong>
                  <small>
                    {log.actor ? `par ${log.actor}` : ''}
                    {log.note && log.action !== 'create' ? `${log.actor ? ' · ' : ''}${log.note}` : ''}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Block>

      {can.company && (
        <Block icon="briefcase" title="Gérer l’entreprise">
          <p className="pn-muted">
            Secteur : <strong>{company.sectorLabel || 'Entreprise classique'}</strong>. Renommer l’entreprise, changer son secteur ou
            confier la direction à un autre joueur (prévenus en MP).
          </p>
          <div className="pn-staff-buttons">
            <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'rename' })}>
              <Icon name="idcard" size={16} /> Renommer
            </button>
            <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'sector' })}>
              <Icon name="briefcase" size={16} /> Changer de secteur
            </button>
            <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'boss' })}>
              <Icon name="user" size={16} /> Changer de patron
            </button>
          </div>
        </Block>
      )}

      {can.company && (
        <Block icon="trash" title="Fermer l’entreprise">
          <p className="pn-muted">
            Le stockage est supprimé, tous les employés sont licenciés (prévenus en MP avec le patron).
            Irréversible.
          </p>
          <button type="button" className="pn-mini is-danger" onClick={() => setDialog({ kind: 'close' })}>
            <Icon name="trash" size={16} /> Fermer « {company.name} »
          </button>
        </Block>
      )}

      {dialog?.kind === 'hire' && <HireDialog company={company} onRun={run} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'fire' && (
        <ConfirmDialog
          title="Licencier"
          icon="minus"
          tone="danger"
          confirmLabel="Licencier"
          motif="required"
          motifPlaceholder="Motif (envoyé à l’employé en MP et visible dans les logs)"
          onClose={() => setDialog(null)}
          onConfirm={(motif) => run('fire', { employeeId: dialog.employee.id, motif })}
        >
          <p>
            Retirer <strong>{dialog.employee.name}</strong> de l’entreprise <strong>{company.name}</strong> ?
          </p>
        </ConfirmDialog>
      )}
      {dialog?.kind === 'close' && <CloseDialog company={company} onRun={run} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'rename' && <RenameDialog company={company} onRun={run} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'sector' && <SectorDialog company={company} onRun={run} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'boss' && <BossDialog company={company} onRun={run} onClose={() => setDialog(null)} />}
    </>
  )
}

/* ---------- Embaucher : choisir un joueur puis confirmer ---------- */
function HireDialog({ company, onRun, onClose }) {
  const [picked, setPicked] = useState(null)
  if (picked) {
    return (
      <ConfirmDialog
        title="Embaucher"
        icon="plus"
        confirmLabel="Embaucher"
        onClose={() => setPicked(null)}
        onConfirm={() => onRun('hire', { employeeId: picked.id })}
      >
        <p>
          Ajouter <strong>{picked.rpName || picked.displayName}</strong> à l’entreprise <strong>{company.name}</strong> ? Il est
          prévenu en MP.
        </p>
      </ConfirmDialog>
    )
  }
  return (
    <Dialog
      title={`Embaucher chez ${company.name}`}
      icon="plus"
      onClose={onClose}
      footer={
        <button type="button" className="pn-ghost-button" onClick={onClose}>
          Annuler
        </button>
      }
    >
      <PlayerPicker load={staffSearch} onPick={setPicked} placeholder="Nom RP, pseudo, @ ou ID…" empty="Aucun joueur." />
    </Dialog>
  )
}

/* ---------- Renommer ---------- */
function RenameDialog({ company, onRun, onClose }) {
  const [name, setName] = useState(company.name)
  return (
    <ConfirmDialog
      title="Renommer l’entreprise"
      icon="idcard"
      confirmLabel="Renommer"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={() => onRun('rename', { name: name.trim() })}
      extra={
        <label className="pn-input-wrap">
          <span className="pn-input-label">Nouveau nom</span>
          <input className="pn-input" value={name} maxLength={40} autoFocus onChange={(e) => setName(e.target.value)} />
        </label>
      }
    >
      <p className="pn-muted">Le nouveau nom apparaît tout de suite dans l’onglet Métiers.</p>
    </ConfirmDialog>
  )
}

/* ---------- Changer de secteur (ex. entreprise créée avant que son secteur existe) ---------- */
function SectorDialog({ company, onRun, onClose }) {
  const [sector, setSector] = useState(company.sector || '')
  const sectors = useSectors()
  return (
    <ConfirmDialog
      title="Changer de secteur"
      icon="briefcase"
      confirmLabel="Changer"
      motifAutoFocus={false}
      onClose={onClose}
      onConfirm={() => {
        if (sector === (company.sector || '')) throw new Error('Choisis un autre secteur que l’actuel.')
        return onRun('sector', { sector })
      }}
      extra={<SectorPicker sectors={sectors} value={sector} onChange={setSector} />}
    >
      <p className="pn-muted">
        Le patron, l’équipe et le stock ne changent pas. Quitter le secteur Hôpital masque son espace (les données restent).
      </p>
    </ConfirmDialog>
  )
}

/* ---------- Changer de patron : choisir un joueur, garder l'ancien ou non ---------- */
function BossDialog({ company, onRun, onClose }) {
  const [picked, setPicked] = useState(null)
  const [keep, setKeep] = useState(true)
  if (picked) {
    return (
      <ConfirmDialog
        title="Changer de patron"
        icon="user"
        confirmLabel="Confirmer"
        motifAutoFocus={false}
        onClose={() => setPicked(null)}
        onConfirm={() => onRun('boss', { bossId: picked.id, keepOldBoss: keep })}
        extra={
          <label className="pn-check">
            <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> {company.boss.name} reste employé
          </label>
        }
      >
        <p>
          <strong>{picked.rpName || picked.displayName}</strong> dirige maintenant <strong>{company.name}</strong>.
        </p>
      </ConfirmDialog>
    )
  }
  return (
    <Dialog
      title={`Nouveau patron · ${company.name}`}
      icon="user"
      onClose={onClose}
      footer={
        <button type="button" className="pn-ghost-button" onClick={onClose}>
          Annuler
        </button>
      }
    >
      <PlayerPicker load={staffSearch} onPick={setPicked} placeholder="Nom RP, pseudo, @ ou ID…" empty="Aucun joueur." />
    </Dialog>
  )
}

/* ---------- Fermer : nom recopié + motif obligatoire ---------- */
function CloseDialog({ company, onRun, onClose }) {
  const [typed, setTyped] = useState('')
  const matches = typed.trim().toLowerCase() === company.name.toLowerCase()
  return (
    <ConfirmDialog
      title="Fermer l’entreprise"
      icon="trash"
      tone="danger"
      confirmLabel="Fermer définitivement"
      motif="required"
      motifPlaceholder="Motif (envoyé au patron en MP et visible dans les logs)"
      onClose={onClose}
      onConfirm={(motif) => {
        if (!matches) throw new Error('Recopie exactement le nom de l’entreprise pour confirmer.')
        return onRun('close', { motif, confirmName: typed.trim() })
      }}
      extra={
        <label className="pn-input-wrap">
          <span className="pn-input-label">
            Recopie le nom : <strong>{company.name}</strong>
          </span>
          <input className="pn-input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoFocus />
        </label>
      }
    >
      <p className="pn-staff-warning">
        <Icon name="warning" size={18} />
        <span>
          « {company.name} » sera supprimée : {company.stock.slots.length} case(s) de stockage perdue(s) ({formatKg(company.stock.weight)}),{' '}
          {company.employees.length} employé(s) licencié(s). Irréversible.
        </span>
      </p>
    </ConfirmDialog>
  )
}

export default StaffCompany
