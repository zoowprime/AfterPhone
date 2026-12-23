import { useEffect, useState } from 'react'
import { Icon } from '../icons'
import { Avatar } from './Dialog'

/* =========================================
   CHOIX D'UN JOUEUR : liste + recherche
   Recherche par nom RP, pseudo du serveur Discord ou nom d'utilisateur Discord.
   load(q) renvoie { players: [{ id, rpName, displayName, username, avatar }] }
   ========================================= */

function PlayerPicker({ load, selectedId, onPick, placeholder = 'Nom RP, pseudo ou @ Discord…', empty }) {
  const [query, setQuery] = useState('')
  const [players, setPlayers] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Petite attente pendant la frappe : une seule recherche quand on s'arrête
  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(
      () => {
        setLoading(true)
        load(query.trim())
          .then((data) => {
            if (cancelled) return
            setPlayers(data.players)
            setError('')
          })
          .catch((e) => !cancelled && setError(e.message))
          .finally(() => !cancelled && setLoading(false))
      },
      query ? 300 : 0,
    )
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query, load])

  return (
    <div className="pn-input-wrap">
      <label className="pn-search">
        <Icon name="search" size={18} />
        <input
          className="pn-input"
          type="search"
          value={query}
          placeholder={placeholder}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Rechercher un joueur"
          // Sur téléphone, le clavier cacherait la liste : on attend que le joueur touche le champ
          autoFocus={window.matchMedia('(pointer: fine)').matches}
        />
      </label>
      {error && <p className="pn-dialog-error">{error}</p>}
      {!players && !error && <p className="pn-muted">Chargement…</p>}
      {players && players.length === 0 && (
        <p className="pn-muted">
          {loading ? 'Recherche…' : query.trim().length >= 2 ? 'Aucun joueur trouvé.' : empty || 'Aucun joueur pour le moment.'}
        </p>
      )}
      {players && players.length > 0 && (
        <ul className="pn-player-list" aria-busy={loading}>
          {players.map((p) => {
            const discord = [p.displayName, p.username && `@${p.username}`].filter(Boolean).join(' · ')
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className={`pn-player-row ${p.id === selectedId ? 'is-selected' : ''}`}
                  onClick={() => onPick(p)}
                  aria-pressed={p.id === selectedId}
                >
                  <Avatar src={p.avatar} name={p.rpName || p.displayName || p.username} />
                  <span className="pn-player-names">
                    <strong>{p.rpName || p.displayName || p.username || p.id}</strong>
                    <small>{discord || 'Pas sur le serveur Discord'}</small>
                  </span>
                  <Icon name={p.id === selectedId ? 'check' : 'chevron'} size={18} />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export default PlayerPicker
