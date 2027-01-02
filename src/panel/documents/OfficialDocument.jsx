import Seal from './Seal'
import './OfficialDocument.css'

/* =========================================
   DOCUMENT OFFICIEL DE LEONIDA (papier, sceau, sections, signature, tampon)
   Une feuille à l'américaine, à remplir : lois (government/LawDocument.jsx), et tout autre acte officiel.
   - issuer : qui publie, sous « State of Leonida » (« Recueil officiel des lois »)
   - left, right : la ligne de références (code, numéro)
   - title, summary : le titre, puis la phrase qui résume l'acte
   - enacting : la formule en gras avant le texte
   - signature : { intro, name, role } ; sans name, seul le cachet doré engage l'État
   - stamp : { label, tone: 'red' | 'blue' } en travers de la page ; note : ligne sous la signature
   Le texte se met avec <DocSection> et <DocText>.
   ========================================= */

export default function OfficialDocument({ issuer, left, right, title, summary, enacting, signature, stamp, note, footer, children }) {
  return (
    <div className="od-frame">
      <article className="od-page" aria-label={title}>
        <div className="od-inner">
          <header className="od-head">
            <Seal />
            <p className="od-state" lang="en">State of Leonida</p>
            <p className="od-issuer">{issuer}</p>
          </header>
          <p className="od-refs"><span>{left}</span><b>{right}</b></p>
          <h2 className="od-title">{title}</h2>
          {summary && <p className="od-summary">{summary}</p>}
          {enacting && <p className="od-enacting">{enacting}</p>}
          {children}
          {signature && (
            <div className="od-sign">
              <Seal tone="gold" />
              <div>
                {signature.intro && <p>{signature.intro}</p>}
                {signature.name && <p className="od-hand" aria-hidden="true">{signature.name}</p>}
                <p className={`od-signer ${signature.name ? '' : 'is-plain'}`}>{signature.name && <strong>{signature.name}</strong>}<span>{signature.role}</span></p>
              </div>
            </div>
          )}
          {note && <p className="od-note">{note}</p>}
          {footer && <footer className="od-foot">{footer}</footer>}
          {stamp && <span className={`od-stamp od-${stamp.tone || 'red'}`}>{stamp.label}</span>}
        </div>
      </article>
    </div>
  )
}

export const DocSection = ({ label, title, children }) => (
  <section className="od-section">
    <h3>{label && <span>{label}.</span>} {title}</h3>
    {children}
  </section>
)

/* Texte libre → mise en page, sans rien apprendre à celui qui écrit :
   « Article 1 », « Section 2 : Champ d'application » ou une ligne TOUT EN MAJUSCULES : intertitre
   « Article 1 : Une phrase entière. » : intertitre, puis la phrase
   « 1. » ou « (1) » : alinéa ; « a) » ou « - » : sous-alinéa */
const HEADING = /^((?:section|article|art\.|chapitre|titre)\s+(?:\d+|[ivxlc]+)(?:er)?)\s*(?:$|[.:–—-]\s*(.*)$)/i
const KINDS = [
  { re: /^(\(\d{1,3}\)|\d{1,3}[.)°])\s+/, kind: 'one' },
  { re: /^(\([a-z]\)|[a-z][.)])\s+/i, kind: 'two' },
  { re: /^([-•–*])\s+/, kind: 'two', mark: '•' },
]
const isCaps = (s) => s.length <= 80 && /\p{L}{3}/u.test(s) && s === s.toUpperCase()
const isSentence = (s) => s.length > 80 || /[.;!?]$/.test(s)
const linesOf = (text) => String(text || '').split('\n').map((l) => l.trim()).filter(Boolean)
export const hasHeadings = (text) => linesOf(text).some((l) => HEADING.test(l))

function blocksOf(line) {
  const [, label, rest] = line.match(HEADING) || []
  if (label) return rest && isSentence(rest) ? [{ tag: 'h4', text: label }, { tag: 'p', text: rest }] : [{ tag: 'h4', text: line }]
  const item = KINDS.find((k) => k.re.test(line))
  if (item) return [{ tag: 'item', kind: item.kind, mark: item.mark || line.match(item.re)[1], text: line.replace(item.re, '') }]
  return [{ tag: isCaps(line) ? 'h4' : 'p', text: line }]
}

export function DocText({ text }) {
  return linesOf(text).flatMap(blocksOf).map((b, i) => {
    if (b.tag === 'h4') return <h4 key={i} className="od-heading">{b.text}</h4>
    if (b.tag === 'item') return <p key={i} className={`od-item is-${b.kind}`}><b>{b.mark}</b><span>{b.text}</span></p>
    return <p key={i} className="od-par">{b.text}</p>
  })
}
