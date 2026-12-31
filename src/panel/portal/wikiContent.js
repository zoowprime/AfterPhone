/* =========================================
   HALL OF FAME
   Lu dans le dossier wiki/hall-of-fame/ à la construction du site (format : wiki/LISEZMOI.md).
   Le lore est à part : book/bookContent.js.
   ========================================= */

const PEOPLE = import.meta.glob('/wiki/hall-of-fame/[0-9]*.md', { query: '?raw', import: 'default', eager: true })
const PHOTOS = import.meta.glob('/wiki/hall-of-fame/[0-9]*.{webp,jpg,jpeg,png}', { query: '?url', import: 'default', eager: true })

const baseOf = (path) => path.split('/').pop().replace(/\.[^.]+$/, '')

const inOrder = (files) =>
  Object.entries(files)
    .map(([path, source]) => ({ id: baseOf(path), source: source.replace(/\r\n/g, '\n').trim() }))
    .sort((a, b) => parseInt(a.id, 10) - parseInt(b.id, 10))

const photos = Object.fromEntries(Object.entries(PHOTOS).map(([path, url]) => [baseOf(path), url]))

// En-tête « nom » et « fin » entre deux lignes ---, puis la description
export const legends = inOrder(PEOPLE).map(({ id, source }) => {
  const [, head = '', text = source] = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(source) || []
  const read = (key) => new RegExp(`^${key}\\s*:\\s*(.+)$`, 'm').exec(head)?.[1].trim() || ''
  return { id, name: read('nom') || id, end: read('fin'), text: text.trim(), photo: photos[id] || null }
})
