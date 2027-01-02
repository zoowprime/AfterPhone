/* =========================================
   LES LIVRES D'HISTOIRE DU WIKI
   Un dossier par livre dans wiki/lore/, un fichier par chapitre (format : wiki/LISEZMOI.md).
   chapitre = { title, dates, style, spreads } ; double page = { pages: [blocs…], wide }
   bloc = { kind: 'texte', text } ou { kind, info, body } (lettre, journal, photo…)
   ========================================= */

const FILES = import.meta.glob('/wiki/lore/*/[0-9]*.md', { query: '?raw', import: 'default', eager: true })
const IMAGES = import.meta.glob('/wiki/lore/*/images/*.webp', { query: '?url', import: 'default', eager: true })

// Un nom d'image ne sert qu'une fois, tous livres confondus
const BY_NAME = Object.fromEntries(Object.entries(IMAGES).map(([path, url]) => [path.split('/').pop(), url]))

export const imageOf = (name) => BY_NAME[name]

function readInfo(source) {
  const info = {}
  for (const line of source.split('\n')) {
    const at = line.indexOf(':')
    if (at > 0) info[line.slice(0, at).trim()] = line.slice(at + 1).trim()
  }
  return info
}

function readBlocks(source) {
  return source
    .split(/^:::([a-z]+)\n([\s\S]*?)\n:::$/m)
    .reduce((blocks, part, i, all) => {
      if (i % 3 === 0 && part.trim()) blocks.push({ kind: 'texte', text: part.trim() })
      if (i % 3 === 1) {
        const [head, ...rest] = all[i + 1].split(/^---$/m)
        const body = rest.join('---').trim()
        // Une affiche n'a pas d'en-tête : tout est du texte
        blocks.push(part === 'affiche' ? { kind: part, info: {}, body: head.trim() } : { kind: part, info: readInfo(head), body })
      }
      return blocks
    }, [])
}

// Espaces insécables : une ponctuation ne part jamais seule à la ligne
const tidy = (source) => source.replace(/\r\n/g, '\n').replace(/« /g, '«\u00a0').replace(/ ([»?!;:%$])/g, '\u00a0$1')

function readChapter(source) {
  const [, head, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(tidy(source))
  const { titre: title, dates, style } = readInfo(head)
  const spreads = []
  // « === » : page suivante ; « === double » : page qui prend toute la largeur
  const parts = (body.trimStart().startsWith('===') ? body.trimStart() : `===\n${body}`).split(/^===(.*)$/m).slice(1)
  for (let i = 0; i < parts.length; i += 2) {
    const page = readBlocks(parts[i + 1])
    const wide = parts[i].trim() === 'double'
    const last = spreads.at(-1)
    if (wide) spreads.push({ pages: [page], wide })
    else if (last && !last.wide && last.pages.length < 2) last.pages.push(page)
    else spreads.push({ pages: [page] })
  }
  return { title, dates, style, spreads }
}

const numberOf = (path) => parseInt(path.split('/').pop(), 10)

function readBook(id) {
  const chapters = Object.keys(FILES)
    .filter((path) => path.startsWith(`/wiki/lore/${id}/`))
    .sort((a, b) => numberOf(a) - numberOf(b))
    .map((path) => readChapter(FILES[path]))
  // Toutes les doubles pages à la suite ; first : ouverture de chapitre
  const spreads = chapters.flatMap((chapter, number) => chapter.spreads.map((spread, i) => ({ ...spread, chapter, number, first: i === 0 })))
  return { chapters, spreads }
}

// place : nom du marque-page gardé sur l'appareil
export const books = [
  { id: 'leonida', name: 'Leonida', place: 'as-lore-page', ...readBook('leonida') },
  {
    id: 'belleshore',
    name: 'Belleshore',
    place: 'as-lore-page-belleshore',
    note: 'Pas besoin de connaître cette histoire pour jouer. Ce livre est un clin d’œil aux anciens joueurs du serveur Red Dead Old Town Western.',
    ...readBook('belleshore'),
  },
]
