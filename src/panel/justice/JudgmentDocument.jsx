import OfficialDocument, { DocSection, DocText } from '../documents/OfficialDocument'
import { usd } from './pieces'

/* Un jugement du tribunal en document officiel de Leonida. j : judgments.js out() */

const longDay = (ms) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ')
const AGAINST = ['guilty', 'plea', 'granted']
const PAID = { paid: ' (payée)', unpaid: ' (à payer)' }

export default function JudgmentDocument({ j }) {
  const penal = j.kind === 'penal'
  const against = AGAINST.includes(j.verdict)
  const counsel = (side) => j.counsel.filter((c) => c.side === side).map((c) => `Me ${c.name}`).join(', ')
  const decision = {
    guilty: `${j.defendant} est reconnu coupable des faits retenus.`,
    plea: `${j.defendant} a plaidé coupable. Le tribunal valide l’accord conclu avec le procureur.`,
    acquitted: `${j.defendant} est acquitté de toutes les charges.`,
    granted: `La demande de ${j.plaintiff} est acceptée.`,
    denied: `La demande de ${j.plaintiff} est rejetée.`,
  }[j.verdict]
  const orders = [
    j.fine > 0 && `une amende de ${usd(j.fine)}, à verser à la cour${PAID[j.finePaid] || ''}`,
    j.jail > 0 && `${j.jail} minutes de prison${j.jailState === 'pending' ? ' (à purger)' : ''}`,
    j.damages > 0 && `${usd(j.damages)} de dommages et intérêts, à verser à ${j.plaintiff}${j.damagesPaid === 'paid' ? ' (payés)' : j.damagesPaid === 'unpaid' ? ' (à payer)' : ''}`,
  ].filter(Boolean)
  const sections = [
    ['Parties', [
      penal ? `L’État de Leonida${j.prosecutor ? `, représenté par ${j.prosecutor}, procureur` : ''}` : `${j.plaintiff}, plaignant${counsel('plaintiff') ? `, assisté de ${counsel('plaintiff')}` : ''}`,
      `Contre ${j.defendant}${counsel('defense') ? `, assisté de ${counsel('defense')}` : ', sans avocat'}`,
      penal && j.plaintiff && `Victime : ${j.plaintiff}${counsel('plaintiff') ? `, assistée de ${counsel('plaintiff')}` : ''}`,
    ].filter(Boolean)],
    j.charges.length > 0 && ['Charges', j.charges.map((c) => [c.number, c.title].filter(Boolean).join(' '))],
    ['Motifs', null],
    ['Décision', null],
  ].filter(Boolean)
  return (
    <OfficialDocument
      issuer="Tribunal de Leonida"
      left={penal ? 'Chambre pénale' : 'Chambre civile'}
      right={`Jugement ${j.number}`}
      title={j.versus}
      summary={`Affaire ${j.caseNumber} : ${j.title}`}
      enacting="Au nom du peuple de Leonida, le tribunal rend le jugement suivant :"
      signature={{ intro: `Rendu le ${longDay(j.at)}.`, name: j.judge, role: 'Juge au tribunal de Leonida' }}
      stamp={j.cancelled ? { label: 'ANNULÉ' } : { label: j.verdictLabel.toUpperCase(), tone: against ? 'red' : 'blue' }}
      note={j.cancelled ? `${j.cancelledReason}.` : j.appeal === 'asked' ? 'Un appel est en cours d’examen.' : ''}
      footer={`Tribunal de Leonida, jugement ${j.number}`}
    >
      {sections.map(([title, lines], i) => (
        <DocSection key={title} label={`Section ${i + 1}`} title={title}>
          {title === 'Motifs' ? <DocText text={j.reasons} /> : title === 'Décision' ? (
            <>
              <p className="od-par">{decision}</p>
              {orders.length > 0 && <p className="od-par">{j.defendant} est condamné à :</p>}
              {orders.map((o, n) => <p key={o} className="od-item is-one"><b>{n + 1}.</b><span>{o}</span></p>)}
              {j.extra && <p className="od-par">Le tribunal ordonne en outre : {j.extra}</p>}
            </>
          ) : lines.map((l, n) => <p key={l} className="od-item is-one"><b>{n + 1}.</b><span>{l}</span></p>)}
        </DocSection>
      ))}
    </OfficialDocument>
  )
}
