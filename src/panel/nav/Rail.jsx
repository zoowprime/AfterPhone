import Lock from '../common/Lock'
import { Icon } from '../icons'

/* =========================================
   BARRE DE VIGNETTES : tous les menus, toujours à portée de clic dans les pages.
   En haut sur ordinateur, en bas sur téléphone. Cachée à l'accueil (les cartes suffisent).
   menus : { id, label, art, frame, lockable, locked, badge, onOpen, hint } (voir Panel.jsx)
   ========================================= */
export default function Rail({ menus, active, onHome }) {
  return (
    <nav className="pn-rail" aria-label="Navigation du panel">
      <button type="button" className={`pn-rail-item is-home ${active === 'home' ? 'is-active' : ''}`} aria-label="Accueil" aria-current={active === 'home' ? 'page' : undefined} title="Accueil" onClick={onHome}>
        <span className="pn-rail-face is-icon">
          <Icon name="home" size={23} />
        </span>
        <span className="pn-rail-name">Accueil</span>
      </button>
      {menus.map((m) => (
        <button
          key={m.id}
          type="button"
          className={`pn-rail-item ${m.id === active ? 'is-active' : ''} ${m.locked ? 'is-locked' : ''}`}
          aria-label={m.label}
          aria-current={m.id === active ? 'page' : undefined}
          title={m.hint || m.label}
          disabled={m.busy}
          onClick={m.onOpen}
        >
          <span className="pn-rail-slot" style={{ '--vt': `pn-m-${m.id}` }}>
            <span className="pn-rail-face" style={m.frame}>
              <img className="pn-rail-scene" src={`/portal/${m.art}-fond.webp`} alt="" draggable="false" />
              <img className="pn-rail-who" src={`/portal/${m.art}.webp`} alt="" draggable="false" />
            </span>
            {m.lockable && <Lock closed={m.locked} className="pn-rail-lock" />}
            {m.badge && !m.locked && (
              <b className={`pn-menu-badge ${m.badge.tone || ''}`} title={m.badge.title}>
                {m.badge.count}
              </b>
            )}
          </span>
          <span className="pn-rail-name">{m.label}</span>
        </button>
      ))}
    </nav>
  )
}
