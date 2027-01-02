import { useCallback, useEffect, useState } from 'react'
import { ConfirmDialog } from '../common/Dialog'
import { Icon } from '../icons'
import HallForm from './HallForm'
import RichText from './RichText'
import { Banner } from './Story'
import { deleteLegend, loadHall, moveLegend } from './portalApi'

/* Hall of Fame du wiki. Les fiches viennent du bot : tout le monde les lit, même sans connexion ;
   le staff (modérateur et plus) les ajoute, les modifie, les range et les retire ici. */

export function LegendPhoto({ legend }) {
  return (
    <div className="pn-legend-photo">
      {legend.photo ? (
        <img src={legend.photo} alt={legend.name} loading="lazy" style={{ objectPosition: `${legend.focus[0]}% ${legend.focus[1]}%` }} />
      ) : (
        <Icon name="user" size={72} />
      )}
    </div>
  )
}

export default function HallOfFame() {
  const [hall, setHall] = useState(null) // { people, staff, ends, limits }
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState(null) // { edit: fiche | null } ou { remove: fiche }
  const [moving, setMoving] = useState(false)

  const load = useCallback(() => {
    loadHall()
      .then((next) => {
        setHall(next)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(() => load(), [load])

  const close = () => setDialog(null)
  const move = async (id, up) => {
    setMoving(true)
    setError('')
    try {
      setHall(await moveLegend(id, up))
    } catch (e) {
      setError(e.message)
    }
    setMoving(false)
  }

  const people = hall?.people || []
  return (
    <>
      <Banner art="hall" title="Hall of Fame">
        Les personnages qui ont marqué le RP, et dont l’histoire est terminée.
      </Banner>

      {error && (
        <div className="pn-notice" role="alert">
          <p>{error}</p>
          <button type="button" className="pn-ghost-button" onClick={load}>
            Réessayer
          </button>
        </div>
      )}
      {!hall && !error && <p className="pn-loading">Chargement…</p>}

      {hall?.staff && (
        <div className="pn-hall-bar">
          <p>Tu fais partie du staff : tu peux ajouter et modifier les fiches.</p>
          <button type="button" className="pn-button" onClick={() => setDialog({ edit: null })}>
            <Icon name="plus" size={18} />
            Ajouter un personnage
          </button>
        </div>
      )}

      {people.length > 0 && (
        <ul className="pn-legends">
          {people.map((l, i) => (
            <li key={l.id} className="pn-glass-card pn-legend">
              <LegendPhoto legend={l} />
              <div className="pn-legend-text">
                <h2>{l.name}</h2>
                <small>{[l.role, l.end].filter(Boolean).join(' · ')}</small>
                <div className="pn-article-block">
                  <RichText source={l.text} />
                </div>
                {hall.staff && (
                  <div className="pn-legend-tools">
                    <button type="button" className="pn-ghost-button" onClick={() => setDialog({ edit: l })} disabled={moving}>
                      Modifier
                    </button>
                    {people.length > 1 && (
                      <>
                        <button type="button" className="pn-ghost-button" onClick={() => move(l.id, true)} disabled={moving || i === 0}>
                          Monter
                        </button>
                        <button type="button" className="pn-ghost-button" onClick={() => move(l.id, false)} disabled={moving || i === people.length - 1}>
                          Descendre
                        </button>
                      </>
                    )}
                    <button type="button" className="pn-ghost-button" onClick={() => setDialog({ remove: l })} disabled={moving}>
                      Retirer
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {hall && !people.length && (
        <div className="pn-glass-card pn-wiki-soon">
          <Icon name="star" size={44} />
          <h2>Bientôt</h2>
          <p>Les premiers personnages entreront ici.</p>
        </div>
      )}

      {dialog && 'edit' in dialog && <HallForm legend={dialog.edit} ends={hall.ends} limits={hall.limits} onSaved={setHall} onClose={close} />}
      {dialog?.remove && (
        <ConfirmDialog
          title="Retirer du Hall of Fame"
          icon="trash"
          tone="danger"
          confirmLabel="Retirer"
          onClose={close}
          onConfirm={async () => {
            setHall(await deleteLegend(dialog.remove.id))
            close()
          }}
        >
          <p>
            La fiche de <strong>{dialog.remove.name}</strong>, avec sa photo et sa description, sera effacée pour de bon.
          </p>
        </ConfirmDialog>
      )}
    </>
  )
}
