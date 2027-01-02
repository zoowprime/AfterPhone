import { useState } from 'react'
import { CaseState, useHome } from '../justice/pieces'
import { policeJustice, policeJusticeOp } from '../panelApi'
import { AccuseSheet, PendingSentences, WarrantRow, WarrantSheet } from './CourtApps'
import { Empty, Group, Segments } from './ui'

/* VDPD, APP JUSTICE : mandats, peines à purger, dossiers transmis au procureur (AfterBot src/justice/) */

export default function PoliceJustice({ run }) {
  const { home, error, act } = useHome(policeJustice, run)
  const [view, setView] = useState('warrants')
  const [form, setForm] = useState('')
  if (!home) return error ? <Empty title={error} /> : <p className="dt-note">Chargement…</p>
  if (!home.court) return <Empty title="Pas encore de cour de justice">Quand elle existera, tu pourras demander des mandats et transmettre tes dossiers au procureur.</Empty>
  const op = (name, body) => act(() => policeJusticeOp(name, body))
  const going = home.warrants.filter((w) => ['asked', 'signed'].includes(w.status))
  const past = home.warrants.filter((w) => !going.includes(w))
  return (
    <>
      <header className="dt-head">
        <div><h1>Justice</h1><p>Mandats, peines et dossiers pour le procureur</p></div>
        <div className="dt-buttons is-flat">
          {home.can.transmit && <button type="button" className="dt-button" onClick={() => setForm('case')}>Transmettre un dossier</button>}
          {home.can.warrant && <button type="button" className="dt-button is-soft" onClick={() => setForm('warrant')}>Demander un mandat</button>}
        </div>
      </header>
      {!home.can.warrant && <p className="dt-note">Dossiers et peines : à partir d’Officer. Mandats : à partir de Detective.</p>}
      <div className="dt-tools"><Segments value={view} onChange={setView} options={[{ id: 'warrants', label: 'Mandats', count: going.filter((w) => w.status === 'signed').length }, { id: 'sentences', label: 'Peines', count: home.pending.length }, { id: 'sent', label: 'Mes dossiers' }]} /></div>
      {view === 'warrants' && (
        <>
          <Group title="En cours">
            {!going.length && <p className="dt-note">Aucun mandat.</p>}
            {going.map((w) => <WarrantRow key={w.id} w={w} offset={home.offset}>{w.status === 'signed' && home.can.warrant && <div className="dt-buttons"><button type="button" className="dt-button is-soft" onClick={() => op('done', { id: w.id })}>Mandat exécuté</button></div>}</WarrantRow>)}
          </Group>
          {past.length > 0 && <Group title="Passés">{past.map((w) => <WarrantRow key={w.id} w={w} offset={home.offset} />)}</Group>}
        </>
      )}
      {view === 'sentences' && <PendingSentences list={home.pending} can={home.can.serve} onServe={(id) => op('serve', { id })} />}
      {view === 'sent' && (
        <Group title="Dossiers transmis">
          {!home.sent.length && <p className="dt-note">Tu n’as encore rien transmis.</p>}
          {home.sent.map((c) => <div key={c.id} className="dt-row is-wrap"><span className="dt-row-text"><strong>{c.defendant} : {c.title}</strong><small>{c.number}{c.closeReason ? `. ${c.closeReason}` : ''}</small></span><CaseState c={c} /></div>)}
        </Group>
      )}
      {form === 'case' && <AccuseSheet title="Transmettre un dossier" note="Le procureur décide de poursuivre ou de classer." limits={home.limits} send="Envoyer au procureur" onSend={(body) => op('transmit', body)} onClose={() => setForm('')} />}
      {form === 'warrant' && <WarrantSheet onSend={(body) => op('warrant', body)} onClose={() => setForm('')} />}
    </>
  )
}
