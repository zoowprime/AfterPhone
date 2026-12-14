import { useCallback, useEffect, useState } from 'react'
import { Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { hospitalPharmacy, hospitalPharmacyMove, hospitalPharmacyOp, hospitalRegistrySign } from '../panelApi'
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
        {(data.canReserve || data.canDesk) && (
          <button type="button" className={tab === 'registry' ? 'is-active' : ''} onClick={() => setTab('registry')}>
            Registre des stupéfiants {data.unsigned > 0 && <span className="pn-ph-dot">{data.unsigned}</span>}
          </button>
        )}
        {data.canDesk && (
          <button type="button" className={tab === 'moves' ? 'is-active' : ''} onClick={() => setTab('moves')}>
            Mouvements et sécurité
          </button>
        )}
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
                <div key={m.id} className={`pn-ph-med ${m.total || m.locked ? '' : 'is-empty'} ${m.locked ? 'is-locked' : ''}`}>
                  <div className="pn-ph-med-head">
                    <strong>{m.name}</strong>
                    {m.reserve && <Icon name="lock" size={14} />}
                    {m.low && <span className="pn-badge is-warn">Stock bas</span>}
                    {m.narcotic && <span className="pn-badge is-danger">Stupéfiant</span>}
                  </div>
                  <small>{m.category}</small>
                  {m.locked ? (
                    <p className="pn-ph-locked">Réserve sécurisée : directeur, médecins et infirmiers.</p>
                  ) : (
                  <div className="pn-ph-q">
                    {Q.map(([q, label]) => (
                      <button
                        key={q}
                        type="button"
                        className={`is-${q}`}
                        disabled={!m.byQuality[q] || !me.role}
                        title="Prendre (va dans ton inventaire, noté au journal)"
                        onClick={() => setDialog({ kind: 'withdraw', item: m, quality: q, max: m.byQuality[q] })}
                      >
                        <b>{m.byQuality[q]}</b> {label}
                      </button>
                    ))}
                  </div>
                  )}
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
                <button
                  key={i.id}
                  type="button"
                  className={i.locked ? 'is-locked' : i.quantity ? '' : 'is-empty'}
                  disabled={i.locked || !i.quantity || !me.role}
                  title={i.locked ? 'Réserve sécurisée' : 'Prendre (va dans ton inventaire, noté au journal)'}
                  onClick={() => setDialog({ kind: 'withdraw', item: i, max: i.quantity })}
                >
                  <strong>{i.locked ? <Icon name="lock" size={14} /> : i.quantity}</strong>
                  <span>{i.name}</span>
                  {i.sensitive && <small>Réserve</small>}
                </button>
              ))}
            </div>
            <p className="pn-muted pn-staff-hint">Les ingrédients servent à produire les médicaments. Pavot, éphédra, alcool médical et stupéfiants sont dans la réserve sécurisée. Tout ce qui sort est noté au nom de celui qui le prend.</p>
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
            <p className="pn-muted pn-empty-line">Aucun mouvement de stupéfiant pour l’instant.</p>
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

      {tab === 'moves' && data.canDesk && (
        <Security
          data={data}
          onApply={apply}
          onToast={onToast}
          onTheft={() => setDialog({ kind: 'theft' })}
          stock={(op) => hospitalPharmacyOp(companyId, op)}
        />
      )}

      {dialog?.kind === 'theft' && (
        <TheftDialog
          data={data}
          onClose={() => setDialog(null)}
          onSave={async (body) => apply(await hospitalPharmacyOp(companyId, 'theft', body))}
        />
      )}

      {dialog && dialog.kind !== 'theft' && (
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

/* ---------- Mouvements, inventaire, vols (secrétariat et direction) ---------- */
function Security({ data, onApply, onToast, onTheft, stock }) {
  const [check, setCheck] = useState(null)
  const [busy, setBusy] = useState(false)
  const runCheck = async () => {
    setBusy(true)
    try {
      const out = await stock('stocktake')
      setCheck(out.stocktake)
      onApply(out)
    } catch (e) {
      onToast?.(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="shield" size={20} /> Sécurité de la pharmacie
          </h3>
          <div className="pn-staff-card-actions">
            <button type="button" className="pn-mini" onClick={runCheck} disabled={busy}>
              Faire l’inventaire
            </button>
            <button type="button" className="pn-mini is-danger" onClick={onTheft}>
              Déclarer un vol
            </button>
          </div>
        </header>
        <p className="pn-muted">
          L’inventaire compare les stupéfiants en stock avec le registre. Un écart veut dire qu’un produit est entré ou sorti sans être noté : vol, oubli ou
          marché noir.
        </p>
        {check && (
          <ul className="pn-fi-list">
            {check.map((r) => (
              <li key={r.id} className={r.gap ? 'is-unpaid' : ''}>
                <span className="pn-player-names">
                  <strong>{r.name}</strong>
                  <small>
                    Registre : {r.expected} · En stock : {r.actual}
                  </small>
                </span>
                <span className={`pn-badge ${r.gap ? 'is-danger' : 'is-good'}`}>{r.gap ? `Écart ${r.gap > 0 ? '+' : ''}${r.gap}` : 'Conforme'}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="pn-staff-card">
        <header>
          <h3>
            <Icon name="history" size={20} /> Journal des mouvements
          </h3>
        </header>
        {data.moves.length === 0 ? (
          <p className="pn-muted pn-empty-line">Aucun mouvement pour l’instant.</p>
        ) : (
          <ul className="pn-ph-registry">
            {data.moves.map((m) => (
              <li key={m.id} className={m.kind === 'theft' ? 'is-unsigned' : ''}>
                <span className={`pn-ph-dir is-${m.kind === 'deposit' ? 'in' : 'out'}`}>{m.kindLabel}</span>
                <span className="pn-player-names">
                  <strong>
                    {m.item ? `${m.quantity} × ${m.item}` : m.note}
                    {m.quality && <small> ({m.quality})</small>}
                    {m.reserve && <small> · réserve</small>}
                  </strong>
                  <small>
                    {m.actor} · {formatWhen(m.at)}
                    {m.item && m.note ? ` · ${m.note}` : ''}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

function TheftDialog({ data, onClose, onSave }) {
  const options = [
    ...data.meds.flatMap((m) => Q.filter(([q]) => m.byQuality[q] > 0).map(([q, label]) => ({ key: `${m.id}:${q}`, itemId: m.id, quality: q, label: `${m.name} (${label.toLowerCase()})`, max: m.byQuality[q] }))),
    ...data.ingredients.filter((i) => i.quantity > 0).map((i) => ({ key: i.id, itemId: i.id, quality: 'standard', label: i.name, max: i.quantity })),
  ]
  const [qty, setQty] = useState({})
  const [note, setNote] = useState('')
  const [suspect, setSuspect] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const items = options.filter((o) => Number(qty[o.key]) > 0).map((o) => ({ itemId: o.itemId, quality: o.quality, quantity: Math.min(o.max, Number(qty[o.key])) }))
  const save = async () => {
    setBusy(true)
    try {
      await onSave({ items, note, suspect })
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title="Déclarer un vol"
      icon="warning"
      tone="danger"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={save} disabled={busy || !items.length || note.trim().length < 5}>
            {busy ? 'Un instant…' : 'Déclarer et porter plainte'}
          </button>
        </>
      }
    >
      <span className="pn-input-label">Produits disparus</span>
      <div className="pn-ph-theft">
        {options.map((o) => (
          <label key={o.key}>
            <span>{o.label}</span>
            <input className="pn-input" type="number" min={0} max={o.max} placeholder="0" value={qty[o.key] || ''} onChange={(e) => setQty((q) => ({ ...q, [o.key]: e.target.value }))} />
            <small>/ {o.max}</small>
          </label>
        ))}
      </div>
      <label className="pn-input-wrap">
        <span className="pn-input-label">Ce qui s’est passé</span>
        <textarea className="pn-input" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Quand, où, comment le vol a été découvert…" />
      </label>
      <label className="pn-input-wrap">
        <span className="pn-input-label">Suspect (facultatif)</span>
        <input className="pn-input" maxLength={80} value={suspect} onChange={(e) => setSuspect(e.target.value)} placeholder="Nom, description…" />
      </label>
      <p className="pn-muted">Les produits sortent du stock, le registre est mis à jour et la plainte part aux autorités (Département de la Santé et équipe du serveur).</p>
      {error && <p className="pn-dialog-error">{error}</p>}
    </Dialog>
  )
}
