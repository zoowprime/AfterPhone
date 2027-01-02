import { itemsForTraining } from './trainingItems'

/* =========================================
   MODE ENTRAÎNEMENT DU STAFF
   Répond à la place du serveur (setPractice, panelApi.js) tant qu'il est actif :
   - joueurs, entreprises, bannis et historique : fictifs, gardés en mémoire dans le navigateur
   - les autres pages montrent les vraies données, mais tout envoi y est bloqué
   Rien ne part vers le serveur : recharger la page efface l'exercice.
   ========================================= */

const DONE = 'C’est le bon geste. En entraînement, rien n’a été enregistré.'
const MIN = 60_000
const DAY = 24 * 60 * MIN
const fail = (message, code) => Object.assign(new Error(message), { status: 400, code })
const clone = (x) => JSON.parse(JSON.stringify(x))

const item = (itemId, name, quantity, weight, more) => ({ id: `${itemId}-${Math.random().toString(36).slice(2, 7)}`, itemId, name, icon: itemId, quantity, weight: weight * quantity, ...more })

function player(id, first, age, more = {}) {
  const now = Date.now()
  const name = `${first} Essai`
  return {
    id, rpName: name, displayName: name, username: `${first.toLowerCase()}.essai`, avatar: null, onServer: true, grade: null, ban: null,
    session: { active: true, since: now - 35 * MIN, needs: { hunger: 72, thirst: 64, weakened: false }, custody: { jail: null, cuffed: null }, coma: null },
    character: { fullName: name, sex: 'Non précisé', age, nationality: 'Américaine', birthplace: 'Vice City', createdAt: now - 9 * DAY },
    phone: { number: `555-00${id.slice(-1)}0`, holder: name, account: `00000000000${id.slice(-1)}`, buckmeUnlocked: true, savingsUnlocked: false, currentBalance: 245_000, savingsBalance: 0, createdAt: now - 9 * DAY },
    buckmePro: null, company: null, licences: { doctor: null, nurse: null }, healthOfficial: false, illegalManager: false,
    items: [
      item('carte_identite', 'Carte d’identité', 1, 5, { document: true }),
      item('argent', 'Argent', 850, 0, { cash: true }),
      item('burger', 'Burger', 2, 250),
    ],
    history: [], ...more,
  }
}

export function startTraining() {
  const now = Date.now()
  const players = [
    player('essai-1', 'Tony', 29),
    player('essai-2', 'Lina', 34, {
      session: { active: true, since: now - 80 * MIN, needs: { hunger: 41, thirst: 38, weakened: false }, custody: { jail: { endsAt: now + 45 * MIN }, cuffed: null }, coma: null },
    }),
    player('essai-3', 'Marco', 41, {
      ban: { reason: 'Exemple de motif : insultes répétées' },
      session: { active: false, since: null, needs: { hunger: 90, thirst: 90, weakened: false }, custody: { jail: null, cuffed: null }, coma: null },
    }),
  ]
  const companies = [{
    id: 900001, name: 'Garage Essai', sector: 'garage', sectorLabel: 'Garage', createdAt: now - 6 * DAY, boss: { id: 'essai-2', name: 'Lina Essai' }, employees: [], maxEmployees: 10, withdrawOpen: true,
    stock: { weight: 12_000, maxWeight: 4_000_000, slots: [item('kit_reparation', 'Kit de réparation', 6, 2000)] },
    logs: [{ id: 1, action: 'create', actor: 'Staff', at: now - 6 * DAY }],
  }]
  let history = []
  let nextCompany = 900002

  const find = (id) => players.find((p) => p.id === id) || (() => { throw fail('Pendant l’entraînement, seuls les joueurs fictifs sont ouverts. Arrête l’entraînement pour voir ce joueur.') })()
  const company = (id) => companies.find((c) => c.id === Number(id)) || (() => { throw fail('Pendant l’entraînement, seules les entreprises fictives sont ouvertes.') })()
  const jobOf = (id) => {
    const c = companies.find((x) => x.boss.id === id || x.employees.some((e) => e.id === id))
    return c ? { id: c.id, name: c.name, role: c.boss.id === id ? 'boss' : 'employee', employees: c.employees.length, createdAt: c.createdAt, sector: c.sector, sectorLabel: c.sectorLabel } : null
  }
  const row = (p) => ({ id: p.id, rpName: p.character ? p.rpName : null, displayName: p.displayName, username: p.username, avatar: null, onServer: !p.ban })
  const sheet = (p) => clone({
    ...p, ...row(p), licences: p.character ? p.licences : null, company: jobOf(p.id), history: history.filter((h) => h.targetId === p.id),
    inventory: { items: p.items, cash: p.items.find((i) => i.cash)?.quantity || 0, weight: p.items.reduce((n, i) => n + i.weight, 0), maxWeight: 30_000, slots: p.items.length, maxSlots: 24 },
  })
  const note = (action, p, details) => {
    history = [{ id: Date.now() + Math.random(), action, targetId: p?.id || null, targetName: p?.rpName || null, details, staffName: 'toi (entraînement)', at: Date.now() }, ...history]
  }
  const motifOf = (body) => {
    if (String(body?.motif || body?.reason || '').trim().length < 3) throw fail('Indique un motif (3 caractères minimum).')
    return String(body.motif || body.reason).trim()
  }
  const leave = (id, reason) => {
    for (const c of [...companies]) {
      if (c.boss.id === id) companies.splice(companies.indexOf(c), 1)
      else c.employees = c.employees.filter((e) => e.id !== id)
    }
    return reason
  }

  const ON_PLAYER = {
    'inventory/add': async (p, b) => {
      const motif = motifOf(b)
      const model = (await itemsForTraining()).find((i) => i.id === b.itemId)
      if (!model) throw fail('Objet inconnu.')
      const own = model.stackable || model.cash ? p.items.find((i) => i.itemId === model.id) : null
      if (own) {
        own.quantity += b.quantity
        own.weight += model.weight * b.quantity
      } else p.items.push({ ...item(model.id, model.name, b.quantity, model.weight, { cash: model.cash }), icon: model.icon })
      note('inventory_add', p, `${b.quantity} × ${model.name} · ${motif}`)
      return `${b.quantity} × ${model.name} pour ${p.rpName}.`
    },
    'inventory/remove': (p, b) => {
      const motif = motifOf(b)
      const own = p.items.find((i) => i.itemId === b.itemId)
      if (!own) throw fail('Il n’a plus cet objet.')
      const n = Math.min(own.quantity, b.quantity)
      own.weight -= (own.weight / own.quantity) * n
      own.quantity -= n
      if (!own.quantity) p.items = p.items.filter((i) => i !== own)
      note('inventory_remove', p, `${n} × ${own.name} · ${motif}`)
      return `${n} × ${own.name} retiré(s).`
    },
    'inventory/clear': (p, b) => {
      note('inventory_clear', p, motifOf(b))
      p.items = p.items.filter((i) => i.document)
      return 'Inventaire vidé, sauf les papiers.'
    },
    'custody/release': (p, b) => {
      note('custody_release', p, motifOf(b))
      p.session.custody = { jail: null, cuffed: null }
      p.session.coma = null
      return `${p.rpName} est libre.`
    },
    'phone/reset': (p, b) => {
      note('phone_reset', p, motifOf(b))
      p.phone = { ...p.phone, number: '555-0099', currentBalance: 0, savingsBalance: 0, buckmeUnlocked: false, createdAt: Date.now() }
      return 'Téléphone remis à zéro.'
    },
    'character/reset': (p, b) => {
      note('character_reset', p, motifOf(b))
      p.character = null
      p.items = p.items.filter((i) => !i.document)
      leave(p.id)
      return 'Personnage réinitialisé : le joueur peut en recréer un.'
    },
    'company/create': (p, b) => {
      const name = String(b.name || '').trim()
      if (companies.some((c) => c.name.toLowerCase() === name.toLowerCase())) throw fail('Une entreprise porte déjà ce nom.')
      companies.push({
        id: nextCompany++, name, sector: b.sector || '', sectorLabel: b.sector ? 'Secteur choisi' : '', createdAt: Date.now(), boss: { id: p.id, name: p.rpName }, employees: [], maxEmployees: 10, withdrawOpen: true,
        stock: { weight: 0, maxWeight: 4_000_000, slots: [] }, logs: [{ id: 1, action: 'create', actor: 'Staff', at: Date.now() }],
      })
      note('company_create', p, name)
      return `« ${name} » est créée. ${p.rpName} en est le patron.`
    },
    licences: (p, b) => {
      const now = Date.now()
      const states = { issue: ['active', 'Valide'], suspend: ['suspended', 'Suspendue'], restore: ['active', 'Valide'], revoke: ['revoked', 'Retirée'] }
      const [status, statusLabel] = states[b.action]
      if (['suspend', 'revoke'].includes(b.action)) motifOf(b)
      p.licences[b.kind] = { ...(p.licences[b.kind] || { number: 'ESSAI-1', issuedAt: now }), status, statusLabel, reason: b.motif || '' }
      return 'Licence mise à jour.'
    },
    'health-official': (p, b) => {
      p.healthOfficial = b.on
      return b.on ? `${p.rpName} est agent de la Santé.` : `${p.rpName} n’est plus agent de la Santé.`
    },
    'illegal-manager': (p, b) => {
      p.illegalManager = b.on
      return b.on ? `${p.rpName} est gérant illégal.` : `${p.rpName} n’est plus gérant illégal.`
    },
    ban: (p, b) => {
      const reason = motifOf(b)
      p.ban = { reason }
      p.session.active = false
      note('ban', p, reason)
      return `${p.rpName} est banni.`
    },
    unban: (p, b) => {
      note('unban', p, motifOf(b))
      p.ban = null
      return `${p.rpName} est débanni.`
    },
  }

  const ON_COMPANY = {
    hire: (c, b) => {
      const p = find(b.employeeId)
      if (jobOf(p.id)) throw fail('Ce joueur a déjà une entreprise.')
      c.employees.push({ id: p.id, name: p.rpName, hiredAt: Date.now(), hiredBy: 'le staff' })
      return `${p.rpName} rejoint ${c.name}.`
    },
    fire: (c, b) => {
      motifOf(b)
      c.employees = c.employees.filter((e) => e.id !== b.employeeId)
      return 'Employé licencié.'
    },
    rename: (c, b) => {
      if (String(b.name).trim().length < 2) throw fail('Nom trop court.')
      c.name = b.name.trim()
      return `Nouveau nom : ${c.name}.`
    },
    sector: (c, b) => {
      c.sector = b.sector
      c.sectorLabel = b.sector ? 'Nouveau secteur' : ''
      return 'Secteur changé.'
    },
    boss: (c, b) => {
      const p = find(b.bossId)
      const job = jobOf(p.id)
      if (job && job.id !== c.id) throw fail('Ce joueur a déjà une entreprise.')
      const old = c.boss
      c.employees = c.employees.filter((e) => e.id !== p.id)
      if (b.keepOldBoss && old.id !== p.id) c.employees.push({ ...old, hiredAt: Date.now(), hiredBy: '' })
      c.boss = { id: p.id, name: p.rpName }
      return `${p.rpName} dirige maintenant ${c.name}.`
    },
    close: (c, b) => {
      motifOf(b)
      companies.splice(companies.indexOf(c), 1)
      return `« ${c.name} » est fermée.`
    },
  }

  const answer = async (url, method, body) => {
    const path = url.split('?')[0].replace('/api/panel/staff', '')
    const q = new URLSearchParams(url.split('?')[1] || '')
    const [, kind, id, ...rest] = path.split('/')
    if (path === '/players') {
      const words = (q.get('q') || '').toLowerCase()
      return { players: players.filter((p) => `${p.rpName} ${p.username} ${p.phone?.number}`.toLowerCase().includes(words)).map(row) }
    }
    if (path === '/companies') return { companies: companies.map((c) => ({ id: c.id, name: c.name, sector: c.sector, sectorLabel: c.sectorLabel, boss: c.boss.name, employees: c.employees.length, open: true })) }
    if (path === '/bans') return { bans: players.filter((p) => p.ban).map((p) => ({ ...row(p), reason: p.ban.reason })) }
    if (path === '/history') return { actions: history }
    const target = kind === 'players' ? find(decodeURIComponent(id)) : company(id)
    if (method === 'GET') return kind === 'players' ? sheet(target) : clone(target)
    const run = (kind === 'players' ? ON_PLAYER : ON_COMPANY)[rest.join('/')]
    if (!run) throw fail(DONE, 'training')
    return { ok: true, message: `Entraînement : ${await run(target, body || {})}` }
  }

  return (url, method, body) => {
    if (/^\/api\/panel\/staff\/(players|companies|bans|history)\b/.test(url)) return answer(url, method, body)
    // Lecture, ou envoi qui n'a rien à voir avec le staff : on laisse passer
    if (method === 'GET' || !/^\/api\/(panel\/(staff|illegal)|portal\/staff|hall)\b/.test(url)) return undefined
    return Promise.reject(fail(DONE, 'training'))
  }
}
