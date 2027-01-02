import { useCallback, useEffect, useState } from 'react'
import { Dialog } from '../common/Dialog'
import PlayerPicker from '../common/PlayerPicker'
import { Icon } from '../icons'
import { staffBans, staffCompanies, staffSearch } from '../panelApi'
import { sectorIcon } from './sectors'
import { useStaff } from './staffContext'
import { actionOf, plain } from './staffMap'

/* Première étape d'une action lancée sans cible : choisir le joueur ou l'entreprise.
   Sa fiche s'ouvre ensuite avec la bonne fenêtre déjà affichée. */
export default function StaffTarget({ actionId, preset, onClose }) {
  const { act } = useStaff()
  const action = actionOf(actionId)
  const pick = (target) => {
    onClose()
    act(actionId, { ...target, preset })
  }
  // Débannir : seuls les bannis sont proposés
  const load = useCallback(async (q) => {
    if (actionId !== 'unban') return staffSearch(q)
    const words = plain(q)
    return { players: (await staffBans()).bans.filter((b) => plain(`${b.rpName || ''} ${b.username}`).includes(words)) }
  }, [actionId])
  return (
    <Dialog title={action.name} icon={action.icon} onClose={onClose}>
      <p className="pn-muted">{action.on === 'player' ? 'Pour quel joueur ?' : 'Pour quelle entreprise ?'}</p>
      {action.on === 'player' ? (
        <PlayerPicker load={load} onPick={(p) => pick({ player: p.id })} placeholder="Nom RP, pseudo, numéro ou ID" empty={actionId === 'unban' ? 'Personne n’est banni.' : 'Aucun joueur.'} />
      ) : (
        <CompanyPicker onPick={(c) => pick({ company: c.id })} />
      )}
    </Dialog>
  )
}

export function CompanyPicker({ onPick }) {
  const [list, setList] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  useEffect(() => {
    staffCompanies().then((d) => setList(d.companies)).catch((e) => setError(e.message))
  }, [])
  if (error) return <p className="pn-dialog-error">{error}</p>
  if (!list) return <p className="pn-loading">Chargement…</p>
  const words = plain(query.trim())
  const shown = list.filter((c) => plain(`${c.name} ${c.sectorLabel} ${c.boss}`).includes(words))
  return (
    <div className="pn-input-wrap">
      <label className="pn-search">
        <Icon name="search" size={18} />
        <input className="pn-input" type="search" value={query} placeholder="Nom, métier ou patron" aria-label="Rechercher une entreprise" onChange={(e) => setQuery(e.target.value)} />
      </label>
      {!shown.length && <p className="pn-muted">{list.length ? 'Aucune entreprise à ce nom.' : 'Aucune entreprise pour le moment.'}</p>}
      <ul className="pn-player-list sx-companies">
        {shown.map((c) => (
          <li key={c.id}>
            <button type="button" className="pn-player-row" onClick={() => onPick(c)}>
              <Icon name={sectorIcon(c.sector)} size={38} app />
              <span className="pn-player-names">
                <strong>{c.name}</strong>
                <small>
                  {c.sectorLabel || 'Entreprise classique'}. Patron : {c.boss}. {c.employees} {c.employees > 1 ? 'employés' : 'employé'}
                </small>
              </span>
              {c.open && <span className="pn-badge is-good">Ouverte</span>}
              <Icon name="chevron" size={18} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
