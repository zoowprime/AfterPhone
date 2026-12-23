import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Icon } from '../icons'
import { PAGES } from '../panelPages'
import { SessionCard } from '../session/Session'
import './HomePage.css'

/* =========================================
   ACCUEIL : salutation, puces (numéro, métier…) et une carte par section
   ========================================= */

const ROLE_LABELS = { boss: 'Patron', employee: 'Employé' }

// Onglets RP fermés hors session (même liste que RP_PAGES dans Panel.jsx)
const RP_IDS = ['inventory', 'jobs', 'actions']

function HomePage({ me, onOpen, onPhone, phoneLock, rpLocked, session }) {
  const character = me.character
  const firstName = character?.firstName || ''

  return (
    <section className="pn-page">
      <header className="pn-hero">
        <p className="pn-kicker">
          <Icon name="spark" size={16} />
          Bienvenue sur After Story
        </p>
        <div className="pn-hello">
          {/* Son Memoji : on touche le rond pour le créer ou le modifier */}
          <button
            type="button"
            className={`pn-memoji ${me.memoji ? '' : 'is-empty'}`}
            onClick={() => onOpen('memoji')}
            aria-label={me.memoji ? 'Modifier mon Memoji' : 'Créer mon Memoji'}
            title={me.memoji ? 'Modifier mon Memoji' : 'Créer mon Memoji'}
          >
            {me.memoji ? <img src={me.memoji} alt="" /> : <Icon name="user" size={30} />}
            {!me.memoji && <span className="pn-memoji-add" aria-hidden="true">+</span>}
          </button>
          <div>
            <h1 className="pn-title">
              Salut{firstName ? ', ' : ' !'}
              {firstName && <span className="pn-glow-text">{firstName}</span>}
            </h1>
            {!me.memoji && (
              <button type="button" className="pn-memoji-link" onClick={() => onOpen('memoji')}>
                Crée ton Memoji
              </button>
            )}
          </div>
        </div>

        <div className="pn-chips">
          {me.phone && (
            <span className="pn-chip">
              <Icon name="call" size={16} />
              {me.phone}
            </span>
          )}
          <span className="pn-chip">
            <Icon name="briefcase" size={16} />
            {me.company ? `${me.company.name} · ${ROLE_LABELS[me.company.role] || me.company.role}` : 'Sans métier'}
          </span>
          <span className="pn-chip">
            <Icon name="cash" size={16} />
            {formatMoney(me.cash * 100)} en liquide
          </span>
          {/* Buckme : seulement une fois le compte ouvert par un banquier */}
          {me.account?.unlocked && (
            <span className="pn-chip">
              <Icon name="card" size={16} />
              Buckme {formatMoney(me.account.currentBalance)}
            </span>
          )}
        </div>

        {character && (
          <p className="pn-identity">
            {character.fullName} · {character.age} ans · {character.nationality} · né(e) à {character.birthplace}
          </p>
        )}
      </header>

      {/* Pointage « En session » : le RP ne s'ouvre qu'en jeu */}
      <SessionCard
        session={session.state}
        hasCharacter={Boolean(character)}
        onStart={session.start}
        onStop={session.stop}
        busy={session.busy}
      />

      {!character && (
        <button type="button" className="pn-create-cta" onClick={() => onOpen('character')}>
          <span className="pn-card-icon">
            <Icon name="idcard" size={30} />
          </span>
          <span className="pn-card-text">
            <strong>Crée ton personnage</strong>
            <span>Carte d’identité, permis de conduire… et ton téléphone se débloque.</span>
          </span>
          <Icon name="chevron" size={20} className="pn-card-arrow" />
        </button>
      )}

      <div className="pn-cards">
        {character && (
          <button type="button" className="pn-card" onClick={() => onOpen('character')}>
            <span className="pn-card-icon">
              <Icon name="idcard" size={26} />
            </span>
            <span className="pn-card-text">
              <strong>Mes papiers</strong>
              <span>Ta carte d’identité et ton permis de conduire.</span>
            </span>
            <Icon name="chevron" size={18} className="pn-card-arrow" />
          </button>
        )}
        {PAGES.filter((p) => p.id !== 'home' && (p.id !== 'staff' || me.staff)).map((p) => {
          const locked = rpLocked && RP_IDS.includes(p.id)
          return (
            <button key={p.id} type="button" className={`pn-card ${locked ? 'is-locked' : ''}`} onClick={() => onOpen(p.id)}>
              <span className="pn-card-icon">
                <Icon name={locked ? 'lock' : p.icon} size={26} />
              </span>
              <span className="pn-card-text">
                <strong>{p.label}</strong>
                <span>{locked ? 'Verrouillé : clique sur « Je suis en jeu ».' : p.text}</span>
              </span>
              <Icon name="chevron" size={18} className="pn-card-arrow" />
            </button>
          )
        })}
        <button type="button" className={`pn-card ${phoneLock ? 'is-locked' : ''}`} onClick={onPhone}>
          <span className="pn-card-icon">
            <Icon name={phoneLock ? 'lock' : 'phone'} size={26} />
          </span>
          <span className="pn-card-text">
            <strong>Téléphone</strong>
            <span>
              {phoneLock === 'character' && 'Verrouillé : crée d’abord ton personnage.'}
              {phoneLock === 'telephone' && 'En cours d’activation : recharge la page.'}
              {phoneLock === 'session' && 'Verrouillé : clique sur « Je suis en jeu ».'}
              {phoneLock === 'lost' && 'Tu ne l’as plus sur toi. Touche pour en obtenir un nouveau.'}
              {!phoneLock && 'Messages, appels, Snapmatic et tes apps.'}
            </span>
          </span>
          <Icon name="chevron" size={18} className="pn-card-arrow" />
        </button>
      </div>
    </section>
  )
}

export default HomePage
