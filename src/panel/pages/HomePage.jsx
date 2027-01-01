import { Icon } from '../icons'
import MenuCards from '../nav/MenuCards'
import { SessionCard } from '../session/Session'
import './HomePage.css'

/* =========================================
   ACCUEIL : le Memoji, le nom du personnage et le pointage sur une ligne, puis une
   grande carte par menu (nav/MenuCards.jsx). Sous le nom d'un menu : une seule info utile.
   ========================================= */

function HomePage({ me, menus, lastMenu, onOpen, session }) {
  const character = me.character
  const memojiLabel = me.memoji ? 'Modifier mon Memoji' : 'Créer mon Memoji'

  return (
    <section className={`pn-page pn-home ${menus.length > 6 ? 'is-wide' : ''} ${character ? '' : 'is-new'}`}>
      <header className="pn-home-me">
        {/* On touche le Memoji pour le créer ou le modifier */}
        <button
          type="button"
          className={`pn-memoji ${me.memoji ? '' : 'is-empty'}`}
          onClick={() => onOpen('memoji')}
          aria-label={memojiLabel}
          title={memojiLabel}
        >
          {me.memoji ? <img src={me.memoji} alt="" /> : <Icon name="user" size={34} />}
          {!me.memoji && <span className="pn-memoji-add" aria-hidden="true">+</span>}
        </button>
        <div className="pn-home-name">
          <h1 className="pn-title">{character?.fullName || 'Bienvenue'}</h1>
          {character && (
            <button type="button" className="pn-home-papers" onClick={() => onOpen('character')}>
              Mes papiers
            </button>
          )}
        </div>
        {/* Pointage « En session » : le RP ne s'ouvre qu'en jeu */}
        {character && (
          <SessionCard session={session.state} hasCharacter onStart={session.start} onStop={session.stop} busy={session.busy} />
        )}
      </header>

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

      <MenuCards menus={menus} start={lastMenu} />

      <p className="pn-home-keys" aria-hidden="true">
        <span><kbd>←</kbd><kbd>→</kbd> Choisir</span>
        <span><kbd>Entrée</kbd> Ouvrir</span>
        <span><kbd>Échap</kbd> Retour à l’accueil</span>
      </p>
    </section>
  )
}

export default HomePage
