import OfficialDocument, { DocSection, DocText, hasHeadings } from '../documents/OfficialDocument'

/* Une loi de Leonida en document officiel. l : une loi du bot (laws.js lawOut), ou un brouillon { title, body, fine, jail, codeLabel } */

const longDay = (ms) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ')
const usd = (n) => `${n.toLocaleString('fr-FR')}\u00a0$`

/* Une raison écrite à la main, avec un seul point final. */
export const sentence = (s) => (s ? `${s.replace(/[.\s]+$/, '')}.` : '')

export default function LawDocument({ l }) {
  const penalty = [l.fine > 0 && `une amende de ${usd(l.fine)}`, l.jail > 0 && `${l.jail} minutes de cellule`].filter(Boolean).join(' et ')
  const signed = Boolean(l.signedAt)
  // Celui qui écrit ses propres « Section 1 » garde sa numérotation
  const own = hasHeadings(l.body)
  const label = (n) => (own ? '' : `Section ${n}`)
  const replaced = l.endedAt && l.endedReason?.startsWith('Remplacée')
  return (
    <OfficialDocument
      issuer="Recueil officiel des lois"
      left={l.codeLabel}
      right={l.number ? `Loi ${l.number}` : 'Projet de loi'}
      title={l.title || 'Titre de la loi'}
      summary={`Acte inscrit au ${l.codeLabel.toLowerCase()}${penalty ? ', prévoyant une peine' : ''} et fixant sa date d’effet.`}
      enacting="Il est décrété par le gouvernement de l’État de Leonida :"
      signature={signed ? { intro: `${l.official ? 'Publiée' : 'Approuvée et signée'} le ${longDay(l.signedAt)}.`, name: l.official ? '' : l.signedBy, role: l.official ? 'Par autorité de l’État de Leonida' : 'Pour le gouvernement de Leonida' } : null}
      stamp={l.endedAt ? { label: replaced ? 'REMPLACÉE' : 'ABROGÉE' } : signed ? null : { label: 'PROJET', tone: 'blue' }}
      note={l.endedAt ? `Cette loi ne s’applique plus depuis le ${longDay(l.endedAt)}. ${sentence(l.endedReason)}` : ''}
      footer={`${l.codeLabel} de Leonida${l.number ? `, loi ${l.number}` : ''}`}
    >
      <DocSection label={label(1)} title={own ? '' : 'Dispositions'}><DocText text={l.body || 'Le texte de la loi s’affiche ici.'} /></DocSection>
      {penalty && <DocSection label={label(2)} title="Peine"><p className="od-par">Toute personne qui enfreint la présente loi encourt {penalty}.</p></DocSection>}
      <DocSection label={label(penalty ? 3 : 2)} title="Date d’effet">
        <p className="od-par">{signed ? `La présente loi est entrée en vigueur le ${longDay(l.signedAt)}.` : 'La présente loi entre en vigueur dès sa signature.'}</p>
      </DocSection>
    </OfficialDocument>
  )
}
