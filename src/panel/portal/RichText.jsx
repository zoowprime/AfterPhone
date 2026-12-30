/* Texte du règlement (dossier reglement/ d'AfterBot), affiché mot pour mot.
   Compris : # titres, - listes, > citations, !! phrase importante, -# petit texte, **gras**, *italique*, `code`. */

function inline(text) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`)/).map((part, i) => {
    if (part.startsWith('**') && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>
    if (part.startsWith('`') && part.length > 2) return <code key={i}>{part.slice(1, -1)}</code>
    if (part.startsWith('*') && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>
    return part
  })
}

const KINDS = [
  ['alert', /^!! /],
  ['small', /^-# /],
  ['heading', /^#{1,3} /],
  ['quote', /^> ?/],
  ['item', /^- /],
]

// Lignes qui se suivent et de même sorte : un seul bloc
function group(source) {
  const groups = []
  let open = false
  for (const line of source.split('\n')) {
    if (!line.trim()) {
      open = false
      continue
    }
    const [kind, mark] = KINDS.find(([, re]) => re.test(line)) || ['text', null]
    const text = mark ? line.replace(mark, '') : line
    const last = groups.at(-1)
    if (open && last.kind === kind && kind !== 'heading' && kind !== 'alert') last.lines.push(text)
    else groups.push({ kind, lines: [text] })
    open = true
  }
  return groups
}

export default function RichText({ source }) {
  return group(source).map(({ kind, lines }, i) => {
    if (kind === 'item') return <ul key={i}>{lines.map((l, n) => <li key={n}>{inline(l)}</li>)}</ul>
    if (kind === 'heading') return <h4 key={i}>{inline(lines[0])}</h4>
    const Tag = kind === 'quote' ? 'blockquote' : 'p'
    return (
      <Tag key={i} className={kind === 'alert' ? 'pn-rule-alert' : kind === 'small' ? 'pn-rule-small' : undefined}>
        {lines.map((l, n) => (
          <span key={n}>
            {n > 0 && <br />}
            {inline(l)}
          </span>
        ))}
      </Tag>
    )
  })
}
