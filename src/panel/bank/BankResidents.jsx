import { useEffect, useState } from 'react'
import { avatarDataUrl } from '../../apps/Settings/avatar'
import { Avatar, Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { bankResidentAct, bankResidents } from '../panelApi'
import { formatMoney } from './bankText'

/* =========================================
   HABITANTS (PNJ de Leonida) qui ont un compte à la banque : AfterBot src/npc/accounts.js
   Ils viennent d'eux-mêmes : la demande arrive en carte à l'écran du banquier en jeu.
   Ici : geler, débloquer ou clôturer. Leur argent leur appartient, il ne passe pas par le coffre.
   ========================================= */

const ASK = {
  freeze: { title: 'Geler le compte', label: 'Geler', text: 'L’argent du compte est bloqué. L’habitant vit avec son liquide.' },
  close: { title: 'Clôturer le compte', label: 'Clôturer', text: 'L’habitant récupère tout son argent en liquide. Il pourra redemander un compte plus tard.' },
}

export default function BankResidents({ access, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState(null) // { op, p, note, error }
  useEffect(() => {
    bankResidents()
      .then(setData)
      .catch((e) => setError(e.message))
  }, [])
  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>

  const act = async (id, op, note) => {
    const out = await bankResidentAct(id, op, note)
    setData(out)
    onToast(out.message)
  }
  const confirm = () =>
    act(asking.p.id, asking.op, asking.note)
      .then(() => setAsking(null))
      .catch((e) => setAsking((a) => ({ ...a, error: e.message })))

  return (
    <section className="pn-staff-card">
      <header><h3><Icon name="users" size={20} /> Comptes des habitants ({data.clients.length})</h3></header>
      <p className="pn-muted">
        {formatMoney(data.deposits)} déposés. {data.without} habitants n’ont pas encore de compte : quand la banque est ouverte et que tu es en jeu, ils viennent t’en demander un.
      </p>
      <ul className="pn-staff-items pn-bank-residents">
        {data.clients.map((p) => (
          <li key={p.id}>
            <Avatar src={avatarDataUrl(p.avatar)} name={p.name} size={44} />
            <span className="pn-player-names">
              <strong>{p.name}</strong>
              <small>{formatMoney(p.balance)}, n° {p.account}</small>
              <small>{p.job}</small>
            </span>
            {p.status === 'frozen' && <span className="pn-plan-pill is-frozen">Gelé</span>}
            {access.can.operate && (
              <span className="pn-bank-resident-actions">
                {p.status === 'frozen'
                  ? <button type="button" className="pn-mini" onClick={() => act(p.id, 'unfreeze', '').catch((e) => onToast(e.message))}>Débloquer</button>
                  : <button type="button" className="pn-mini" onClick={() => setAsking({ op: 'freeze', p, note: '' })}>Geler</button>}
                <button type="button" className="pn-mini is-danger" onClick={() => setAsking({ op: 'close', p, note: '' })}>Clôturer</button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {asking && (
        <Dialog title={`${ASK[asking.op].title} de ${asking.p.name}`} icon="lock" onClose={() => setAsking(null)}
          footer={<button type="button" className="pn-button" disabled={asking.note.trim().length < 3} onClick={confirm}>{ASK[asking.op].label}</button>}>
          <p>{ASK[asking.op].text}</p>
          <input className="pn-input" maxLength={200} value={asking.note} placeholder="Motif" aria-label="Motif" onChange={(e) => setAsking((a) => ({ ...a, note: e.target.value }))} />
          {asking.error && <p className="pn-dialog-error" role="alert">{asking.error}</p>}
        </Dialog>
      )}
    </section>
  )
}
