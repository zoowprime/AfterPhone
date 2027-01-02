import { useState } from 'react'
import CaseFile from '../justice/CaseFile'
import { CaseRow, useHome } from '../justice/pieces'
import { lawyerHome, lawyerOp } from '../panelApi'
import { Empty, Group, left, usd } from './ui'
import './GovApps.css'

/* APPS DES CABINETS D'AVOCATS : Clients (demandes, gardes à vue), Dossiers (mes affaires), Barreau (mon inscription). AfterBot src/justice/bar.js */

export default function LawyerApps({ app, run }) {
  const { home, error, act, load } = useHome(lawyerHome, run)
  const [open, setOpen] = useState(null)
  if (!home) return error ? <Empty title={error} /> : <p className="dt-note">Chargement…</p>
  if (open) return <CaseFile key={open} id={open} send={run} onChange={load} onBack={() => setOpen(null)} />
  const op = (name, body) => act(() => lawyerOp(name, body))
  if (app === 'barlist' || home.bar?.status !== 'active') return <Membership home={home} op={op} />
  if (app === 'files') {
    const going = home.cases.filter((c) => ['open', 'scheduled', 'hearing'].includes(c.status))
    const done = home.cases.filter((c) => !going.includes(c))
    return (
      <>
        <Head title="Dossiers" text="Les affaires que tu défends. Facture tes clients dans l’app Factures." />
        <div className="jc">
          {!home.cases.length && <Empty title="Aucun dossier">Accepte un client dans l’app Clients.</Empty>}
          {going.map((c) => <CaseRow key={c.id} c={c} onOpen={setOpen} />)}
          {done.length > 0 && <h3>Terminés</h3>}
          {done.map((c) => <CaseRow key={c.id} c={c} onOpen={setOpen} />)}
        </div>
      </>
    )
  }
  const now = Date.now() + home.offset
  return (
    <>
      <Head title="Clients" text="Ceux qui demandent un avocat" />
      <Group title="En garde à vue au VDPD" note="Prends l’appel, puis rejoins la personne au poste.">
        {!home.calls.length && <p className="dt-note">Personne n’attend.</p>}
        {home.calls.map((c) => (
          <div key={c.id} className="dt-row is-wrap">
            <span className="dt-row-text"><strong>{c.name}</strong><small>{c.reason}. Encore {left(c.endsAt - now)}</small></span>
            {c.mine ? <span className="dt-state is-paid">Tu t’en occupes</span> : <button type="button" className="dt-button is-soft" onClick={() => op('call', { id: c.id })}>J’y vais</button>}
          </div>
        ))}
      </Group>
      <Group title="Affaires" note={`Commis d’office : la cour te verse ${usd(home.fee)} au jugement.`}>
        {!home.requests.length && <p className="dt-note">Aucune demande.</p>}
        {home.requests.map((r) => (
          <div key={r.id} className="dt-order">
            <header><span><strong>{r.client}</strong><small>{r.case.number}, {r.case.versus}</small></span><span className="dt-state">{r.office ? 'Commis d’office' : 'T’a choisi'}</span></header>
            <p>{r.case.title}</p>
            <div className="dt-buttons">
              <button type="button" className="dt-button" onClick={() => op('counsel', { id: r.id, accept: true })}>Défendre</button>
              {!r.office && <button type="button" className="dt-button is-soft" onClick={() => op('counsel', { id: r.id, accept: false })}>Refuser</button>}
            </div>
          </div>
        ))}
      </Group>
    </>
  )
}

const Head = ({ title, text }) => <header className="dt-head"><div><h1>{title}</h1><p>{text}</p></div></header>

const STATE = {
  asked: 'Ta demande est chez le juge en chef.',
  active: 'Tu peux défendre des clients et parler aux audiences.',
  refused: 'Ta demande a été refusée. Tu peux la refaire.',
  suspended: 'Tu es suspendu : seul le juge en chef peut te rétablir.',
}
function Membership({ home, op }) {
  const b = home.bar
  return (
    <>
      <Head title="Barreau" text="L’ordre des avocats de Leonida" />
      <section className="gv-law">
        <header><span><strong>{b?.number ? `Avocat ${b.number}` : 'Ton inscription'}</strong><small>{b ? STATE[b.status] : 'Il faut être inscrit pour défendre quelqu’un. Le juge en chef décide.'}</small></span>{b && <span className={`dt-state ${b.status === 'active' ? 'is-paid' : b.status === 'asked' ? 'is-pending' : 'is-red'}`}>{b.statusLabel}</span>}</header>
        {b?.reason && <p className="gv-text">Motif : {b.reason}</p>}
        {(!b || b.status === 'refused') && (home.court ? <button type="button" className="dt-button" onClick={() => op('bar')}>Demander mon inscription</button> : <p className="dt-note">Leonida n’a pas encore de cour de justice.</p>)}
      </section>
      <Group title="Avocats inscrits">
        {!home.lawyers.length && <p className="dt-note">Aucun pour l’instant.</p>}
        {home.lawyers.map((l) => <div key={l.id} className="dt-row"><span className="dt-row-text"><strong>Me {l.name}</strong><small>{l.number}, {l.firm}</small></span>{l.onDuty && <span className="dt-state is-paid">En jeu</span>}</div>)}
      </Group>
    </>
  )
}
