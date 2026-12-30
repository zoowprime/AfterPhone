import { formatMoney } from '../../apps/Buckme/buckmeService'
import Lock from '../common/Lock'
import { Icon } from '../icons'
import { PAGES } from '../panelPages'
import { SessionCard } from '../session/Session'
import './HomePage.css'

/* =========================================
   ACCUEIL : le Memoji, le nom du personnage, le pointage, puis une tuile par menu.
   Sous le nom d'un menu : une seule info utile (argent, métier, numéro…).
   ========================================= */

// Onglets RP fermés hors session (même liste que RP_PAGES dans Panel.jsx)
const RP_IDS = ['inventory', 'jobs', 'actions']

const PHONE_NOTES = {
  character: 'Crée ton personnage',
  telephone: 'Activation en cours',
  session: 'En jeu seulement',
  lost: 'Perdu : en reprendre un',
  coma: 'Tu es dans le coma',
}

const PAD_READY = 'Ta tablette'

// place : rang dans la grille (les cadenas s'ouvrent l'un après l'autre)
// lockable : cette tuile peut être verrouillée, son cadenas est donc prêt à s'animer
function Tile({ id, place, icon, label, note, lockable = false, locked = false, onClick }) {
  return (
    <button type="button" className={`pn-tile is-${id} ${lockable ? 'is-lockable' : ''} ${locked ? 'is-locked' : ''}`} style={{ '--i': place }} onClick={onClick}>
      <span className="pn-tile-app" aria-hidden="true">
        <Icon name={icon} size={28} />
      </span>
      {lockable && <Lock closed={locked} className="pn-tile-lock" />}
      <span className="pn-tile-text">
        <strong>{label}</strong>
        <small key={note}>{note}</small>
      </span>
    </button>
  )
}

function HomePage({ me, onOpen, onPhone, onPad, pad, phoneLock, rpLocked, session }) {
  const character = me.character
  const memojiLabel = me.memoji ? 'Modifier mon Memoji' : 'Créer mon Memoji'
  const notes = {
    inventory: `${formatMoney(me.cash * 100)} sur toi`,
    jobs: me.company?.name || 'Sans métier',
    actions: 'ATM, soins, chat RP',
    map: 'Quartiers et entreprises',
    wiki: me.applications ? `${me.applications} ${me.applications > 1 ? 'demandes' : 'demande'} à lire` : 'Règlement et dossiers',
    staff: 'Outils de l’équipe',
  }

  // Téléphone perdu : l'AfterPad marche encore
  const padNote = phoneLock && phoneLock !== 'lost' ? PHONE_NOTES[phoneLock] : pad?.locked ? 'Mode perdu' : pad?.held ? PAD_READY : 'Pas sur toi'
  const menus = PAGES.filter((p) => p.id !== 'home' && (p.id !== 'staff' || me.staff))
  const first = character ? 1 : 0 // « Mes papiers » est devant

  return (
    <section className="pn-page pn-home">
      <header className="pn-home-me">
        {/* On touche le Memoji pour le créer ou le modifier */}
        <button
          type="button"
          className={`pn-memoji ${me.memoji ? '' : 'is-empty'}`}
          onClick={() => onOpen('memoji')}
          aria-label={memojiLabel}
          title={memojiLabel}
        >
          {me.memoji ? <img src={me.memoji} alt="" /> : <Icon name="user" size={52} />}
          {!me.memoji && <span className="pn-memoji-add" aria-hidden="true">+</span>}
        </button>
        <h1 className="pn-title">{character?.fullName || 'Bienvenue'}</h1>
      </header>

      {/* Pointage « En session » : le RP ne s'ouvre qu'en jeu */}
      {character && (
        <SessionCard session={session.state} hasCharacter onStart={session.start} onStop={session.stop} busy={session.busy} />
      )}

      {!character && (
        <button type="button" className="pn-create-cta" onClick={() => onOpen('character')}>
          <span className="pn-tile-app">
            <Icon name="idcard" size={28} />
          </span>
          <span className="pn-tile-text">
            <strong>Crée ton personnage</strong>
            <small>Carte d’identité, permis de conduire… et ton téléphone se débloque.</small>
          </span>
          <Icon name="chevron" size={20} />
        </button>
      )}

      <nav className="pn-tiles" aria-label="Menus">
        {character && <Tile id="character" place={0} icon="idcard" label="Mes papiers" note="Identité et permis" onClick={() => onOpen('character')} />}
        {menus.map((p, index) => {
          const locked = rpLocked && RP_IDS.includes(p.id)
          return (
            <Tile
              key={p.id}
              id={p.id}
              place={first + index}
              icon={p.icon}
              label={p.label}
              note={locked ? 'En jeu seulement' : notes[p.id]}
              lockable={RP_IDS.includes(p.id)}
              locked={locked}
              onClick={() => onOpen(p.id)}
            />
          )
        })}
        <Tile
          id="phone"
          place={first + menus.length}
          lockable
          icon="phone"
          label="Téléphone"
          note={phoneLock ? PHONE_NOTES[phoneLock] : me.phone}
          locked={Boolean(phoneLock)}
          onClick={onPhone}
        />
        {pad && (
          <Tile
            id="pad"
            place={first + menus.length + 1}
            lockable
            icon="pad"
            label="AfterPad"
            note={padNote}
            locked={padNote !== PAD_READY}
            onClick={onPad}
          />
        )}
      </nav>
    </section>
  )
}

export default HomePage
