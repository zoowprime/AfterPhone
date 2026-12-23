/* =========================================
   CASES DE L'INVENTAIRE ET DU SAC
   Chaque objet a son numéro de case (« cell », 0 = en haut à gauche), gardé par le bot.
   ========================================= */

// Bot pas encore à jour (pas de numéro de case) : les objets se suivent, comme avant
const numbered = (items) => items.map((item, i) => (item.cell == null ? { ...item, cell: i } : item))

export const withCells = (inventory) => ({
  ...inventory,
  items: numbered(inventory.items),
  bag: inventory.bag && { ...inventory.bag, items: numbered(inventory.bag.items) },
})

// Les cases à afficher, dans l'ordre : l'objet ou null (case vide)
export function toCells(items, maxSlots) {
  const count = items.reduce((n, item) => Math.max(n, item.cell + 1), maxSlots)
  const cells = Array(count).fill(null)
  for (const item of items) cells[item.cell] = item
  return cells
}

// Déplace un objet ; celui qui occupe la case prend sa place
export function moveTo(items, id, to) {
  const from = items.find((item) => item.id === id)?.cell
  if (from == null) return items
  return items.map((item) => {
    if (item.id === id) return { ...item, cell: to }
    return item.cell === to ? { ...item, cell: from } : item
  })
}

// Où va se poser un objet qui arrive d'ailleurs (même règle que le bot, src/inventory/cells.js) :
// sur sa pile s'il y en a une, dans la case visée si elle est libre, sinon dans la première libre
export function landingCell(items, item, wanted) {
  const stack = item.stackable && items.find((other) => other.itemId === item.itemId)
  if (stack) return stack.cell
  const used = new Set(items.map((other) => other.cell))
  if (!used.has(wanted)) return wanted
  let cell = 0
  while (used.has(cell)) cell += 1
  return cell
}
