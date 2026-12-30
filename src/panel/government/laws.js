// Lois du gouvernement : ce que partagent la tablette, la page publique et le VDPD

const plain = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export const lawPenalty = (l) => [l.fine > 0 && `Amende : ${l.fine.toLocaleString('fr-FR')} $`, l.jail > 0 && `Cellule : ${l.jail} min`].filter(Boolean).join(', ')

// Recherche : tous les mots doivent être dans la loi
export function matchLaw(l, query) {
  const text = plain(`${l.number} ${l.title} ${l.codeLabel} ${l.body || ''}`)
  return plain(query).split(/\s+/).every((w) => text.includes(w))
}
