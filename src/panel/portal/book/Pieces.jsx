import RichText from '../RichText'
import { imageOf } from './bookContent'

/* Pièces d'archives glissées dans les pages du livre */

const cells = (line) => line.split('|').map((c) => c.trim())

function Letter({ info, body }) {
  return (
    <>
      <p className="lb-letter-place">
        {info.lieu}
        <br />
        {info.date}
      </p>
      <RichText source={body} />
      <p className="lb-letter-sign">{info.signature}</p>
      {info.cachet && <i className={`lb-seal is-${info.cachet}`} aria-hidden="true" />}
    </>
  )
}

function Memoir({ info, body }) {
  return (
    <>
      <h3>{info.titre}</h3>
      <small>{info.auteur}</small>
      <RichText source={body} />
    </>
  )
}

function Newspaper({ info, body }) {
  return (
    <>
      <p className="lb-news-name">{info.nom}</p>
      <p className="lb-news-line">
        <span>{info.date}</span>
        <span>{info.prix}</span>
      </p>
      <h3>{info.titre}</h3>
      {info.soustitre && <p className="lb-news-sub">{info.soustitre}</p>}
      <div className="lb-news-text">
        <RichText source={body} />
      </div>
    </>
  )
}

function Ledger({ info, body }) {
  return (
    <table>
      <caption>{info.titre}</caption>
      <thead>
        <tr>
          {cells(info.colonnes).map((c) => (
            <th key={c} scope="col">{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {body.split('\n').map((line, i) => (
          <tr key={i}>
            {cells(line).map((c, n) => (
              <td key={n}>{c.startsWith('*') ? <em>{c.replaceAll('*', '')}</em> : c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Poster({ body }) {
  return body.split('\n').map((line, i) => {
    const [, mark = '', text] = /^(#{0,2}) ?(.*)$/.exec(line)
    const italic = text.startsWith('*')
    return (
      <p key={i} className={mark ? `is-h${mark.length}` : undefined}>
        {italic ? <em>{text.replaceAll('*', '')}</em> : text}
      </p>
    )
  })
}

function Telegram({ info, body }) {
  return (
    <>
      <p className="lb-news-line">
        <strong>{info.bureau}</strong>
        <span>{info.date}</span>
      </p>
      <RichText source={body} />
    </>
  )
}

function Report({ info, body }) {
  return (
    <>
      <h3>{info.titre}</h3>
      <small>{info.date}</small>
      <RichText source={body} />
      {info.tampon && <b className="lb-stamp">{info.tampon}</b>}
    </>
  )
}

function Picture({ info }) {
  return (
    <>
      <img src={imageOf(info.image)} alt={info.legende} />
      <figcaption>{info.legende}</figcaption>
    </>
  )
}

function Feed({ info, body }) {
  return (
    <>
      <h3>{info.titre}</h3>
      <ul>
        {body.split('\n').map((line) => {
          const [who, when, text] = cells(line)
          return (
            <li key={line}>
              <strong>{who}</strong> <small>{when}</small>
              <p>{text}</p>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function Article({ info, body }) {
  return (
    <>
      {info.image && <img src={imageOf(info.image)} alt="" />}
      <small>
        {info.source}, {info.date}
      </small>
      <h3>{info.titre}</h3>
      <RichText source={body} />
    </>
  )
}

const KINDS = { lettre: Letter, memoire: Memoir, journal: Newspaper, registre: Ledger, affiche: Poster, telegramme: Telegram, rapport: Report, photo: Picture, carte: Picture, fil: Feed, article: Article }

export default function Piece({ block }) {
  if (block.kind === 'texte') {
    return (
      <div className="lb-text">
        <RichText source={block.text} />
      </div>
    )
  }
  const Kind = KINDS[block.kind]
  if (!Kind) return null
  const Tag = Kind === Picture ? 'figure' : 'div'
  return (
    <Tag className={`lb-piece is-${block.kind} ${block.info.forme ? `is-${block.info.forme}` : ''}`}>
      <Kind info={block.info} body={block.body} />
    </Tag>
  )
}
