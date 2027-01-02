import { useState } from 'react'
import { Icon } from '../icons'
import { CATEGORIES, GROUPS, colorOf, glyphSvg } from './categories'

/* =========================================
   CARTE : LE HUD, posé sur la carte en verre
   - MapRail : les catégories, à gauche. Rien n'est coché à l'ouverture.
       Un bouton = toute la catégorie ; « Détail » = le choix icône par icône ; en haut = tout d'un coup.
       Tout en haut, pour le staff et les groupes illégaux : montrer ou cacher les territoires (zones).
   - MapReticle : le viseur au centre, et la fiche courte de ce qu'il vise
   - MapActions : la liste d'actions, en bas à droite, avec leurs touches (mapControls.js)
   ========================================= */

const Glyph = ({ icon, detail, className = '' }) => <i className={`pn-hud-glyph ${className}`} dangerouslySetInnerHTML={{ __html: glyphSvg(icon, detail) }} />

// shown : Set des catégories affichées, plus « links » pour les icônes reliées à une entreprise
const keysOf = (group) => (group.links ? ['links', ...group.cats] : group.cats)
const EVERYTHING = GROUPS.flatMap(keysOf)

export const isAll = (shown) => EVERYTHING.every((key) => shown.has(key))

export function MapRail({ shown, onChange, open, onOpen, disabled, zones }) {
  const [label, setLabel] = useState(null)
  const all = isAll(shown)
  const flip = (keys, on) => {
    const next = new Set(shown)
    keys.forEach((key) => (on ? next.add(key) : next.delete(key)))
    onChange(next, on)
  }
  const item = (id, text, props, children) => (
    <button
      key={id}
      type="button"
      disabled={disabled}
      aria-label={text}
      onPointerEnter={(event) => event.pointerType === 'mouse' && setLabel(id)}
      onPointerLeave={() => setLabel(null)}
      onFocus={(event) => event.currentTarget.matches(':focus-visible') && setLabel(id)}
      onBlur={() => setLabel(null)}
      {...props}
    >
      {children}
      {label === id && !open && <span className="pn-hud-label">{text}</span>}
    </button>
  )

  return (
    <div className="pn-hud-left">
      <div className="pn-hud-rail" role="group" aria-label="Icônes de la carte">
        {zones && item('zones', zones.on ? 'Cacher les territoires' : 'Voir les territoires', { className: zones.on ? 'is-on' : '', 'aria-pressed': zones.on, onClick: zones.flip }, <Glyph icon="zone" />)}
        {item('all', all ? 'Tout masquer' : 'Tout afficher', { className: all ? 'is-on' : '', 'aria-pressed': all, onClick: () => flip(EVERYTHING, !all) }, <Glyph icon="map" />)}
        <hr />
        {GROUPS.map((group) => {
          const keys = keysOf(group)
          const count = keys.filter((key) => shown.has(key)).length
          const on = count === keys.length
          return item(
            group.id,
            group.label,
            { className: on ? 'is-on' : count ? 'is-part' : '', 'aria-pressed': on, onClick: () => flip(keys, !on), style: { '--group': group.color } },
            <Glyph icon={group.icon} />,
          )
        })}
        <hr />
        {item('detail', open ? 'Fermer le détail' : 'Choisir en détail', { className: open ? 'is-open' : '', 'aria-expanded': open, onClick: () => onOpen(!open) }, <Icon name={open ? 'close' : 'plus'} size={18} />)}
      </div>

      {open && (
        <div className="pn-hud-legend" role="group" aria-label="Choix des icônes">
          <header>
            <h3>Légende</h3>
            <button type="button" onClick={() => flip(EVERYTHING, !all)}>
              {all ? 'Tout décocher' : 'Tout cocher'}
            </button>
          </header>
          {GROUPS.map((group) => {
            const keys = keysOf(group)
            const on = keys.every((key) => shown.has(key))
            return (
              <section key={group.id} style={{ '--group': group.color }}>
                <button type="button" className="pn-hud-group" aria-pressed={on} onClick={() => flip(keys, !on)}>
                  {group.label}
                </button>
                <div>
                  {group.links && (
                    <button type="button" className="pn-hud-cat" aria-pressed={shown.has('links')} onClick={() => flip(['links'], !shown.has('links'))}>
                      <Glyph icon="users" /> Entreprises des joueurs
                    </button>
                  )}
                  {group.cats.map((cat) => (
                    <button key={cat} type="button" className="pn-hud-cat" aria-pressed={shown.has(cat)} onClick={() => flip([cat], !shown.has(cat))}>
                      <Glyph icon={CATEGORIES[cat].icon} /> {CATEGORIES[cat].label}
                    </button>
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}

const STATES = { open: 'Ouvert', closed: 'Fermé' }

// distance : élément rempli directement par MapPage à chaque mouvement
export function MapReticle({ aimed, distance, hideCard }) {
  const item = aimed?.item
  const cat = item?.category || item?.cat
  return (
    <div className={`pn-hud-aim ${aimed ? 'is-locked' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 48 48" width="48" height="48">
        <circle cx="24" cy="24" r="17" />
      </svg>
      <span ref={distance} className="pn-hud-distance" />
      {item && !hideCard && (
        <div key={`${aimed.type}-${item.id}`} className="pn-hud-card" style={{ '--group': aimed.type === 'mark' ? '#ff6b9d' : colorOf(cat) }}>
          <h3>
            {aimed.type !== 'mark' && <Glyph icon={CATEGORIES[cat].icon} detail={colorOf(cat)} />}
            {aimed.type === 'mark' ? (item.goal ? 'Ta destination' : 'Ton repère') : item.name}
          </h3>
          {aimed.type === 'mark' ? (
            <p>{item.goal ? 'Entrée pour l’enlever' : 'F pour l’enlever'}</p>
          ) : (
            <>
              <p>{[CATEGORIES[cat].label, item.area].filter(Boolean).join(', ')}</p>
              {(item.description || item.activity) && <p className="pn-hud-text">{item.description || item.activity}</p>}
              {item.state && (
                <p className="pn-hud-row">
                  Statut <b className={`is-${item.state}`}>{STATES[item.state]}</b>
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function MapActions({ actions }) {
  return (
    <ul className="pn-hud-actions">
      {actions.map(({ id, label, hint, icon, run, off }) => (
        <li key={id}>
          <button type="button" onClick={run} disabled={off} title={label}>
            <span>{label}</span>
            <kbd>{hint}</kbd>
            <Icon name={icon} size={19} />
          </button>
        </li>
      ))}
    </ul>
  )
}
