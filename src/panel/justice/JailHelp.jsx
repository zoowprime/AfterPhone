import { useEffect, useState } from 'react'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { justiceCustody, justiceCustodyOp } from '../panelApi'
import { Btn, usd } from './pieces'

/* EN CELLULE : demander un avocat, payer la caution fixée par un juge (AfterBot src/justice/custody.js). onFree : caution payée */

export default function JailHelp({ onFree }) {
  const [c, setC] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let alive = true
    const load = () => justiceCustody().then((d) => alive && setC(d.custody)).catch(() => {})
    load()
    const t = setInterval(load, 8000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [])
  if (!c) return null
  const go = async (op, body) => {
    setBusy(true)
    setError('')
    try {
      const out = await justiceCustodyOp(op, body)
      if (out.custody) setC(out.custody)
      else onFree()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  const cost = (c.bail?.dollars || 0) * 100
  return (
    <div className="jc jc-jail">
      {c.sentence && <p>Tu purges une peine du tribunal. Ton avocat peut faire appel pour toi.</p>}
      {c.call ? <p>{c.call.lawyer ? <><strong>Me {c.call.lawyer}</strong> arrive pour te défendre.</> : 'Les avocats sont prévenus. Attends qu’un avocat réponde.'}</p>
        : c.lawyers > 0 ? <Btn tone="is-main" disabled={busy} onClick={() => go('lawyer')}>Demander un avocat</Btn> : <p>Aucun avocat n’est en jeu pour le moment.</p>}
      {c.bail && (
        <section>
          <p>Le juge {c.bail.judge} a fixé ta caution à <strong>{usd(c.bail.dollars)}</strong>. Paie-la pour sortir tout de suite. Un juge décide ensuite si elle t’est rendue.</p>
          <div className="jc-buttons">
            <Btn disabled={busy || c.bail.options.cash < cost} onClick={() => go('bail', { method: 'cash' })}>En liquide ({formatMoney(c.bail.options.cash)})</Btn>
            {c.bail.options.accounts.map((a) => <Btn key={a.key} disabled={busy || a.frozen || a.balance < cost} onClick={() => go('bail', { method: a.key })}>{a.label} ({a.frozen ? 'bloqué' : formatMoney(a.balance)})</Btn>)}
          </div>
        </section>
      )}
      {error && <p className="jc-error" role="alert">{error}</p>}
    </div>
  )
}
