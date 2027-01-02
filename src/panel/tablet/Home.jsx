import { useState } from 'react'
import ItemImage from '../items/ItemImage'
import { TabIcon } from './ui'

/* =========================================
   ACCUEIL D'UNE TABLETTE, le même partout
   todo   ce qui attend : [{ key, item | face | icon, title, text, label, go }] ; le bouton fait l'action
   want   « Je veux » : [{ icon, title, text, go }]
   facts  « En bref » : [{ label, value, text, go }]
   ========================================= */

const Picture = ({ t }) => {
  if (t.item) return <span className="dt-thumb"><ItemImage id={t.item} category={t.category} /></span>
  if (t.face) return <span className="dt-face">{t.face.slice(0, 1)}</span>
  return <span className="dt-logo"><TabIcon>{t.icon}</TabIcon></span>
}

const SHOWN = 4 // au-delà, « Voir tout » : « Je veux » reste à l'écran

export function TabletHome({ todo, want, facts, first }) {
  const [all, setAll] = useState(false)
  const rest = all ? 0 : Math.max(0, todo.length - SHOWN)
  return (
    <div className="dt-home">
      <header className="dt-title-bar">
        <div>
          <h1>{first ? `Salut ${first}` : 'Accueil'}</h1>
          <p>{todo.length ? `${todo.length} chose${todo.length > 1 ? 's' : ''} à faire maintenant.` : 'Rien d’urgent. Choisis ce que tu veux faire.'}</p>
        </div>
      </header>
      <section data-tour="todo">
        <h2>À faire</h2>
        {!todo.length && <p className="dt-done">Tout est fait.</p>}
        {todo.length > 0 && (
          <ul className="dt-todo">
            {todo.slice(0, todo.length - rest).map((t) => (
              <li key={t.key}>
                <Picture t={t} />
                <span className="dt-row-text">
                  <strong>{t.title}</strong>
                  {t.text && <small>{t.text}</small>}
                </span>
                <button type="button" className="dt-button" onClick={t.go}>{t.label}</button>
              </li>
            ))}
          </ul>
        )}
        {rest > 0 && <button type="button" className="dt-link" onClick={() => setAll(true)}>Voir {rest > 1 ? `les ${rest} autres` : 'la dernière'}</button>}
      </section>
      {want.length > 0 && (
        <section data-tour="want">
          <h2>Je veux</h2>
          <div className="dt-want">
            {want.map((w) => (
              <button key={w.title} type="button" onClick={w.go}>
                <TabIcon>{w.icon}</TabIcon>
                <span>
                  <strong>{w.title}</strong>
                  <small>{w.text}</small>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
      <section>
        <h2>En bref</h2>
        <div className="dt-brief">
          {facts.map((f) => (
            <button key={f.label} type="button" onClick={f.go}>
              <small>{f.label}</small>
              <strong>{f.value}</strong>
              <small>{f.text}</small>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
