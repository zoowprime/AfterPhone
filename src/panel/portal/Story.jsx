import { Icon } from '../icons'
import RichText from './RichText'
import { chapters, legends } from './wikiContent'

/* Pages Lore et Hall of Fame du wiki. Contenu : dossier wiki/. */

function Soon({ icon, title, children }) {
  return (
    <div className="pn-glass-card pn-wiki-soon">
      <Icon name={icon} size={44} />
      <h2>{title}</h2>
      <p>{children}</p>
    </div>
  )
}

export function Lore() {
  return (
    <>
      <header className="pn-portal-head">
        <h1 className="pn-title pn-title-sm">Lore</h1>
        <p>L’histoire de Leonida et de ceux qui y vivent.</p>
      </header>
      {chapters.length ? (
        <div className="pn-rule-list pn-lore">
          {chapters.map((c) => (
            <article key={c.id} className="pn-article">
              <h2>{c.title}</h2>
              <div className="pn-article-block">
                <RichText source={c.text} />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Soon icon="globe" title="Bientôt">
          Le lore du serveur sera publié ici.
        </Soon>
      )}
    </>
  )
}

export function HallOfFame() {
  return (
    <>
      <header className="pn-portal-head">
        <h1 className="pn-title pn-title-sm">Hall of Fame</h1>
        <p>Les personnages qui ont marqué le RP, et dont l’histoire est terminée.</p>
      </header>
      {legends.length ? (
        <ul className="pn-legends">
          {legends.map((l) => (
            <li key={l.id} className="pn-glass-card pn-legend">
              <div className="pn-legend-photo">{l.photo ? <img src={l.photo} alt={l.name} loading="lazy" /> : <Icon name="user" size={72} />}</div>
              <div className="pn-legend-text">
                <h2>{l.name}</h2>
                {l.end && <small>{l.end}</small>}
                <div className="pn-article-block">
                  <RichText source={l.text} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Soon icon="star" title="Bientôt">
          Les premiers personnages entreront ici.
        </Soon>
      )}
    </>
  )
}
