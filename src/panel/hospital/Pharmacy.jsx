import { useCallback, useEffect, useState } from 'react'
import { Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { hospitalPharmacy, hospitalPharmacyMove, hospitalRegistrySign } from '../panelApi'
import { formatWhen } from '../staff/staffText'

/* =========================================
   PHARMACIE DE L'HÔPITAL
   - Médicaments par qualité (Médiocre / Standard / Excellent), ingrédients.
   - Ranger ce qu'on porte sur soi ; sortir des produits (directeur).
   - Registre des stupéfiants : chaque entrée / sortie, signée par la secrétaire.
   ========================================= */

const Q = [
  ['poor', 'Médiocre'],
  ['standard', 'Standard'],
  ['excellent', 'Excellent'],
]

export default function Pharmacy({ companyId, me, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState(null)
  const [tab, setTab] = useState('stock')

  const load = useCallback(() => {
    hospitalPharmacy(companyId)
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [companyId])
  useEffect(load, [load])

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement de la pharmacie…</p>

  const apply = (out) => {
    setData(out)
    setDialog(null)
    onToast?.(out.message)
  }
  const sign = async (ids) => {
    try {
      apply(await hospitalRegistrySign(companyId, ids))
    } catch (e) {
      onToast?.(e.message)
    }
  }

  return (
    <>
      <div className="pn-pt-seg pn-ph-tabs">
        <button type="button" className={tab === 'stock' ? 'is-active' : ''} onClick={() => setTab('stock')}>
          Stock
        </button>
        <button type="button" className={tab === 'registry' ? 'is-active' : ''} onClick={() => setTab('registry')}>
          Registre des stupéfiants {data.unsigned > 0 && <span className="pn-ph-dot">{data.unsigned}</span>}
        </button>
      </div>

      {tab === 'stock' && (
        <>
          {data.carried.length > 0 && (
            <section className="pn-staff-card pn-ph-carried">
              <header>
                <h3>
                  <Icon name="bag" size={20} /> Sur toi
                </h3>
              </header>
              <div className="pn-pt-chips">
                {data.carried.map((c) => (
                  <button key={c.id} type="button" onClick={() => setDialog({ kind: 'deposit', item: c, max: c.quantity })}>
                    Ranger {c.quantity} × {c.name}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="pn-staff-card">
            <header>
              <h3>
                <Icon name="medical" size={20} /> Médicaments
              </h3>
            </header>
            <div className="pn-ph-meds">
              {data.meds.map((m) => (
                <div key={m.id} className={`pn-ph-med ${m.total ? '' : 'is-empty'}`}>
                  <div className="pn-ph-med-head">
                    <strong>{m.name}</strong>
                    {m.low && <span className="pn-badge is-warn">Stock bas</span>}
                    {m.narcotic && <span className="pn-badge is-danger">Stupéfiant</span>}
                  </div>
                  <small>{m.category}</small>
                  <div className="pn-ph-q">
                    {Q.map(([q, label]) => (
                      <button
                        key={q}
                        type="button"
                        className={`is-${q}`}
                        disabled={!m.byQuality[q] || !me.can.manage}
                        title={me.can.manage ? 'Sortir de la pharmacie' : label}
                        onClick={() => setDialog({ kind: 'withdraw', item: m, quality: q, max: m.byQuality[q] })}
                      >
                        <b>{m.byQuality[q]}</b> {label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="pn-staff-card">
            <header>
              <h3>
                <Icon name="grid" size={20} /> Ingrédients
              </h3>
            </header>
            <div className="pn-ph-ings">
              {data.ingredients.map((i) => (
                <div key={i.id} className={i.quantity ? '' : 'is-empty'}>
                  <strong>{i.quantity}</strong>
                  <span>{i.name}</span>
                  {i.sensitive && <small>Sensible</small>}
                </div>
              ))}
            </div>
            <p className="pn-muted pn-staff-hint">Les ingrédients servent à produire les médicaments. Pavot, éphédra et alcool médical sont recherchés par les trafiquants : garde-les sous clé.</p>
          </section>
        </>
      )}

      {tab === 'registry' && (
        <section className="pn-staff-card">
          <header>
            <h3>
              <Icon name="history" size={20} /> Registre des stupéfiants
            </h3>
            {me.canSign && data.unsigned > 0 && (
              <div className="pn-staff-card-actions">
                <button type="button" className="pn-mini" onClick={() => sign('all')}>
                  Tout signer ({data.unsigned})
                </button>
              </div>
            )}
          </header>
          {data.registry.length === 0 ? (
            <p className="pn-muted">Aucun mouvement de stupéfiant pour l’instant.</p>
          ) : (
            <ul className="pn-ph-registry">
              {data.registry.map((r) => (
                <li key={r.id} className={r.signed ? '' : 'is-unsigned'}>
                  <span className={`pn-ph-dir is-${r.direction}`}>{r.direction === 'in' ? 'Entrée' : 'Sortie'}</span>
                  <span className="pn-player-names">
                    <strong>
                      {r.quantity} × {r.item} <small>({r.quality})</small>
                    </strong>
                    <small>
                      {r.reason} · {r.actor} · {formatWhen(r.at)}
                    </small>
                  </span>
                  {r.signed ? (
                    <span className="pn-badge is-good" title={formatWhen(r.signedAt)}>
                      Signé · {r.signedBy}
                    </span>
                  ) : me.canSign ? (
                    <button type="button" className="pn-mini" onClick={() => sign([r.id])}>
                      Signer
                    </button>
                  ) : (
                    <span className="pn-badge is-warn">À signer</span>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="pn-muted pn-staff-hint">
            Chaque entrée et sortie de morphine, d’anesthésiant, de substitut ou d’adrénaline est notée ici. La secrétaire (ou le directeur) doit la signer.
          </p>
        </section>
      )}

      {dialog && (
        <MoveDialog
          dialog={dialog}
          onClose={() => setDialog(null)}
          onSave={async (quantity) =>
            apply(
              await hospitalPharmacyMove(companyId, dialog.kind, {
                itemId: dialog.item.id,
                quantity,
                quality: dialog.quality || 'standard',
              }),
            )
          }
        />
      )}
    </>
  )
}

function MoveDialog({ dialog, onClose, onSave }) {
  const [qty, setQty] = useState(dialog.max)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const deposit = dialog.kind === 'deposit'
  const save = async () => {
    setBusy(true)
    try {
      await onSave(Math.max(1, Math.min(dialog.max, Number(qty) || 1)))
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={deposit ? `Ranger · ${dialog.item.name}` : `Sortir · ${dialog.item.name}`}
      icon="medical"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={save} disabled={busy}>
            {busy ? 'Un instant…' : deposit ? 'Ranger' : 'Sortir'}
          </button>
        </>
      }
    >
      <label className="pn-input-wrap">
        <span className="pn-input-label">Quantité (max {dialog.max})</span>
        <input className="pn-input" type="number" min={1} max={dialog.max} value={qty} onChange={(e) => setQty(e.target.value)} />
      </label>
      {!deposit && <p className="pn-muted">Le produit va dans ton inventaire. S’il s’agit d’un stupéfiant, la sortie est inscrite au registre.</p>}
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}
