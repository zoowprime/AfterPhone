import { Icon } from '../icons'
import Art from '../nav/Art'
import Banner from '../nav/Banner'
import { useStaff } from './staffContext'
import { LOCKED, OFTEN, SECTIONS, actionOf, allowed, pageOf } from './staffMap'

/* =========================================
   ACCUEIL DU STAFF
   Recherche, gestes fréquents, ce qui attend l'équipe, puis les cinq rubriques.
   ========================================= */

// id : page ouverte ; need : pour qui le chiffre est utile
const TODO = [
  { id: 'applications', title: 'À lire', text: 'Candidatures et dossiers' },
  { id: 'live', title: 'En cours', text: 'Scènes illégales à vérifier' },
  { id: 'gov', title: 'À créer', text: 'Entreprises avec licence accordée', need: 'company' },
  { id: 'estate', title: 'À vérifier', text: 'Logements à visiter en jeu', need: 'company' },
]

// Lien vers une page : pastille « à traiter », cadenas si le grade ne suffit pas
export function PageLink({ page, counts, current }) {
  const { staff, go } = useStaff()
  const ok = allowed(staff, page)
  const count = ok && page.count ? counts[page.count] : 0
  return (
    <button type="button" className={`sx-link ${ok ? '' : 'sx-locked'} ${current ? 'is-active' : ''}`} title={ok ? undefined : LOCKED} aria-current={current ? 'page' : undefined} onClick={() => go(page.id)}>
      <Icon name={page.icon} size={26} app />
      <span>{page.name}</span>
      {count > 0 && <em>{count}</em>}
      {!ok && <Icon name="lock" size={15} />}
    </button>
  )
}

export default function StaffHome({ counts, onSearch, onTour, newcomer }) {
  const { staff, go, act, toast, training, train } = useStaff()
  // Un compteur inconnu (bot pas à jour) n'est pas affiché
  const todo = TODO.filter((t) => allowed(staff, t) && counts[pageOf(t.id).count] !== undefined)
  return (
    <>
      <Banner id="staff">
        <span className="pn-badge is-staff">{staff.label}</span>
      </Banner>

      <div className="sx-top">
        <button type="button" className="sx-find" data-tour="find" onClick={onSearch}>
          <Icon name="search" size={24} />
          <span>
            <strong>Que veux-tu faire ?</strong> Un joueur, une action, un réglage
          </span>
          <kbd>Ctrl K</kbd>
        </button>
        <button type="button" className={newcomer ? 'pn-button' : 'pn-ghost-button'} onClick={onTour}>
          <Icon name="book" size={18} /> Visite guidée
        </button>
        <button type="button" className="pn-ghost-button" onClick={() => train(!training)}>
          <Icon name="shield" size={18} /> {training ? 'Arrêter' : 'M’entraîner'}
        </button>
      </div>
      <div className="sx-often">
        <span className="pn-muted">Souvent utilisé :</span>
        {OFTEN.map(actionOf).map((a) => {
          const ok = allowed(staff, a)
          return (
            <button key={a.id} type="button" className={`pn-mini ${ok ? '' : 'sx-locked'}`} title={ok ? undefined : LOCKED} onClick={() => (ok ? act(a.id) : toast(LOCKED))}>
              <Icon name={a.icon} size={16} /> {a.short || a.name}
              {!ok && <Icon name="lock" size={14} />}
            </button>
          )
        })}
      </div>

      {todo.length > 0 && (
        <section className="sx-todo" data-tour="todo">
          <h2>À traiter maintenant</h2>
          <ul>
            {todo.map((t) => {
              const n = counts[pageOf(t.id).count]
              return (
                <li key={t.id}>
                  <button type="button" className={n ? '' : 'is-empty'} onClick={() => go(t.id)}>
                    <b>{n}</b>
                    <span>
                      <strong>{t.title}</strong>
                      <small>{t.text}</small>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <h2>Toutes les rubriques</h2>
      <div className="sx-sections" data-tour="sections">
        {SECTIONS.map((s) => (
          <section key={s.id} style={{ '--tone': s.tone }}>
            <div className="sx-pic">
              <Art name={s.art} />
              <h3>{s.name}</h3>
            </div>
            <p>{s.text}</p>
            <ul>
              {s.pages.map((p) => (
                <li key={p.id}>
                  <PageLink page={p} counts={counts} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
