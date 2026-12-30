import { useEffect, useState } from 'react'
import { avatarDataUrl } from '../../apps/Settings/avatar'
import { Avatar, Dialog } from '../common/Dialog'
import { Icon } from '../icons'
import { formatWhen } from '../staff/staffText'
import { bankFirmLoan, bankResidentAct, bankResidents } from '../panelApi'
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
  const confirm = () => {
    setAsking((a) => ({ ...a, busy: true, error: '' }))
    act(asking.p.id, asking.op, asking.note)
      .then(() => setAsking(null))
      .catch((e) => setAsking((a) => a && { ...a, busy: false, error: e.message })) // fenêtre peut-être déjà fermée
  }

  return (
    <>
    {data.firm && !data.firm.closed && <FirmLoan key={`${data.firm.id}-${data.firm.raised}`} f={data.firm} can={access.can.operate} onDone={(out) => { setData(out); onToast(out.message) }} />}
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
          footer={<button type="button" className="pn-button" disabled={asking.busy || asking.note.trim().length < 3} onClick={confirm}>{ASK[asking.op].label}</button>}>
          <p>{ASK[asking.op].text}</p>
          <input className="pn-input" maxLength={200} value={asking.note} placeholder="Motif" aria-label="Motif" onChange={(e) => setAsking((a) => ({ ...a, note: e.target.value }))} />
          {asking.error && <p className="pn-dialog-error" role="alert">{asking.error}</p>}
        </Dialog>
      )}
    </section>
    </>
  )
}

// Une entreprise de PNJ au bord de la faillite demande un prêt (AfterBot src/npc/firms.js)
function FirmLoan({ f, can, onDone }) {
  const [amount, setAmount] = useState(String(Math.ceil((f.need - f.raised) / 100)))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const send = () => {
    setBusy(true)
    bankFirmLoan(f.id, Number(amount))
      .then(onDone)
      .catch((e) => setError(e.message))
      .finally(() => setBusy(false))
  }
  return (
    <section className="pn-staff-card">
      <header><h3><Icon name="building" size={20} /> {f.name} demande un prêt</h3></header>
      <p className="pn-muted">
        {formatMoney(f.raised)} réunis sur {formatMoney(f.need)}, avant le {formatWhen(f.until)}. Le prêt sort du coffre. Elle rembourse un peu chaque jour, avec 5 % d’intérêt. Si elle fait faillite, la banque perd le reste.
      </p>
      {can && (
        <div className="pn-staff-buttons pn-npc-set">
          <input className="pn-input" type="number" min="1" max={f.helpMax} value={amount} aria-label="Montant du prêt ($)" onChange={(e) => setAmount(e.target.value)} />
          <button type="button" className="pn-mini" disabled={busy || !Number(amount)} onClick={send}>Prêter</button>
        </div>
      )}
      {error && <p className="pn-dialog-error" role="alert">{error}</p>}
    </section>
  )
}
