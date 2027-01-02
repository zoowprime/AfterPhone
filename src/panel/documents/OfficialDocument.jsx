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
   « Section 1 », « Article 2 » ou une ligne TOUT EN MAJUSCULES : intertitre ; « 1. » ou « (1) » : alinéa ; « a) » ou « - » : sous-alinéa */
const HEADING = /^(section|article|art\.|chapitre|titre)\s+(\d+|[ivxlc]+)\b/i
const KINDS = [
  { kind: 'one', re: /^(\(\d{1,3}\)|\d{1,3}[.)°])\s+/ },
  { kind: 'two', re: /^(\([a-z]\)|[a-z][.)])\s+/i },
  { kind: 'two', re: /^([-•–*])\s+/, mark: '•' },
]
const isCaps = (s) => s.length <= 80 && /\p{L}{3}/u.test(s) && s === s.toUpperCase()
export const hasHeadings = (text) => String(text || '').split('\n').some((l) => HEADING.test(l.trim()))

export function DocText({ text }) {
  return String(text || '').split('\n').map((l) => l.trim()).filter(Boolean).map((line, i) => {
    if (HEADING.test(line) || isCaps(line)) return <h4 key={i} className="od-heading">{line}</h4>
    const found = KINDS.find((k) => k.re.test(line))
    if (!found) return <p key={i} className="od-par">{line}</p>
    const mark = line.match(found.re)[1]
    return <p key={i} className={`od-item is-${found.kind}`}><b>{found.mark || mark}</b><span>{line.replace(found.re, '')}</span></p>
  })
}
