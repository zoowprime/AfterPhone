/* =========================================
   DONNÉES DU PANEL
   Même serveur et même cookie de connexion Discord que le téléphone.
   Le panel demande en plus le rôle whitelist (vérifié par le serveur).
   ========================================= */

const OUTDATED_BOT =
  'Le bot n’est pas à jour : redémarre-le (Ctrl+C puis npm start dans C:\\AfterBot), puis recharge la page.'

// Le serveur ne répond plus (coupure, redémarrage) : voir common/useServerLink.js
export const LINK_LOST = 'pn-link-lost'
export const isDown = (error) => error.status === 0 || (error.status >= 502 && error.status <= 504)
const linkLost = () => window.dispatchEvent(new CustomEvent(LINK_LOST))

// Entraînement du staff (staff/staffTraining.js) : répond à la place du serveur.
// Renvoie undefined pour laisser passer l'appel.
let practice = null
export const setPractice = (fn) => {
  practice = fn
}

// Appel au serveur. En cas d'échec : Error avec .status (401, 403…) et .code
export async function panelFetch(path, { method = 'GET', body, signal, base = '/api/panel' } = {}) {
  const trained = practice?.(`${base}${path}`, method, body)
  if (trained !== undefined) return trained
  let response
  try {
    response = await fetch(`${base}${path}`, {
      method,
      credentials: 'same-origin',
      // Une image part telle quelle, le reste en JSON
      headers: body ? { 'Content-Type': body instanceof Blob ? body.type : 'application/json' } : undefined,
      body: body instanceof Blob ? body : body ? JSON.stringify(body) : undefined,
      signal,
    })
  } catch {
    if (!signal?.aborted) linkLost()
    throw Object.assign(new Error('Pas de connexion au serveur. Réessaie.'), { status: 0 })
  }
  const data = await response.json().catch(() => ({}))
  // Adresse que le bot ne connaît pas : il tourne avec une ancienne version
  if (response.status === 404 && (!data.error || data.error === 'Adresse inconnue.')) {
    throw Object.assign(new Error(OUTDATED_BOT), { status: 404, code: 'outdated_bot' })
  }
  // Verrou RP : le joueur n'est plus pointé « en jeu » (dépointé automatiquement…)
  // ou il vient d'être mis en cellule, menotté, ou dans le coma
  if (response.status === 423 && ['not_in_session', 'in_jail', 'cuffed', 'coma'].includes(data.code)) {
    window.dispatchEvent(new CustomEvent('pn-session-lost'))
  }
  if (isDown(response)) linkLost()
  if (!response.ok) {
    const fallback = response.status === 413 ? 'Photo trop lourde.' : 'Erreur du serveur, réessaie.'
    throw Object.assign(new Error(data.error || fallback), {
      status: response.status,
      code: data.code,
      fields: data.fields, // formulaire : { champ: message }
      // ATM : session expirée, essais restants, blocage
      expired: Boolean(data.expired),
      left: data.left,
      lockedMinutes: data.lockedMinutes,
    })
  }
  return data
}

// Personnage, téléphone, compte Buckme, entreprise, liquide
export const loadPanelMe = () => panelFetch('/me')

/* ---------- Pointage « En session » (faim et soif ne baissent qu'en session) ---------- */
export const loadSession = () => panelFetch('/session')
export const startSession = () => panelFetch('/session/start', { method: 'POST', body: {} })
export const stopSession = () => panelFetch('/session/stop', { method: 'POST', body: {} })
export const confirmSession = () => panelFetch('/session/confirm', { method: 'POST', body: {} })

// Memoji : { config, url, kind } ; image = photo JPEG faite par l'éditeur
export const loadMemoji = () => panelFetch('/memoji')
export const saveMemoji = (memoji) => panelFetch('/memoji', { method: 'POST', body: memoji })
export const deleteMemoji = () => panelFetch('/memoji', { method: 'DELETE' })

// Inventaire : cases, poids (grammes), liquide ($)
export const loadPanelInventory = () => panelFetch('/inventory')
// Photo du personnage détouré, à la place de la silhouette : { photo } (adresse ou null)
export const saveBodyPhoto = (image) => panelFetch('/body-photo', { method: 'POST', body: { image } })
export const deleteBodyPhoto = () => panelFetch('/body-photo', { method: 'DELETE' })

// Aperçu des papiers (rien n'est enregistré) : { idCard, licence } en images
export const previewCharacter = (fields) => panelFetch('/character/preview', { method: 'POST', body: fields })

// Création du personnage (une seule fois) : renvoie le nouveau profil du panel
export const createCharacter = (fields) => panelFetch('/character', { method: 'POST', body: fields })

/* ---------- Actions sur l'inventaire (renvoient { message, inventory }) ---------- */

// Joueurs à qui donner : nom RP, pseudo du serveur ou nom d'utilisateur Discord
export const searchPlayers = (q = '') => panelFetch(`/players?q=${encodeURIComponent(q)}`)
export const giveItem = (slotId, quantity, toId) =>
  panelFetch('/inventory/give', { method: 'POST', body: { slotId, quantity, toId } })
export const dropItem = (slotId, quantity) => panelFetch('/inventory/drop', { method: 'POST', body: { slotId, quantity } })
export const useItem = (slotId) => panelFetch('/inventory/use', { method: 'POST', body: { slotId } })
// Silhouette : porter un objet de l'inventaire, ou retirer celui d'un emplacement (tete, visage, torse, dos)
export const equipItem = (slotId) => panelFetch('/inventory/equip', { method: 'POST', body: { slotId } })
export const unequipItem = (slot, to) => panelFetch('/inventory/unequip', { method: 'POST', body: { slot, to } })
// Changer un objet de case (to : numéro de la case ; si elle est occupée, les deux objets échangent)
export const moveItem = (slotId, to) => panelFetch('/inventory/move', { method: 'POST', body: { slotId, to } })
export const moveBagItem = (bagSlotId, to) => panelFetch('/inventory/bag/move', { method: 'POST', body: { bagSlotId, to } })
// Renommer (from : inv, bag ou worn ; id : la case, ou l'emplacement porté ; nom vide : nom d'origine)
export const renameItem = (from, id, name) => panelFetch('/inventory/rename', { method: 'POST', body: { from, id, name } })
// Sac de sport porté : ranger, ressortir, tout déposer dans le stockage de son entreprise
export const putInBag = (slotId, quantity, to) => panelFetch('/inventory/bag/put', { method: 'POST', body: { slotId, quantity, to } })
export const takeFromBag = (bagSlotId, quantity, to) =>
  panelFetch('/inventory/bag/take', { method: 'POST', body: { bagSlotId, quantity, to } })
export const emptyBag = () => panelFetch('/inventory/bag/empty', { method: 'POST', body: {} })
// Papiers : les montrer à un joueur, et voir ceux qu'on me montre
export const showDocument = (slotId, toId) => panelFetch('/inventory/show', { method: 'POST', body: { slotId, toId } })
export const loadShown = () => panelFetch('/shown')
export const dismissShown = (id) => panelFetch(`/shown/${encodeURIComponent(id)}/dismiss`, { method: 'POST', body: {} })
export const recoverDrop = (dropId) => panelFetch('/inventory/recover', { method: 'POST', body: { dropId } })

/* ---------- Carte de Leonida (staff et patrons ; chaque action renvoie { message, map }) ---------- */
export const loadMap = () => panelFetch('/map')
export const addMapPoint = (point) => panelFetch('/map/points', { method: 'POST', body: point })
export const editMapPoint = (id, changes) => panelFetch(`/map/points/${id}`, { method: 'POST', body: changes })
export const deleteMapPoint = (id) => panelFetch(`/map/points/${id}/delete`, { method: 'POST', body: {} })
export const removeMapPhoto = (id) => panelFetch(`/map/points/${id}/photo/remove`, { method: 'POST', body: {} })
export const hideMapPlace = (place, on) => panelFetch('/map/hidden', { method: 'POST', body: { id: place.id, name: place.name, on } })
// Territoires en couleur (staff) : zone = { name, color, factionId, ring } ; avec un id, on la modifie
export const saveTerritory = (id, zone) => panelFetch(`/map/territories${id ? `/${id}` : ''}`, { method: 'POST', body: zone })
export const deleteTerritory = (id) => panelFetch(`/map/territories/${id}/delete`, { method: 'POST', body: {} })
export async function sendMapPhoto(id, file) {
  const small = await shrinkPhoto(file, 1920)
  return panelFetch(`/map/points/${id}/photo`, { method: 'POST', body: await (await fetch(small)).blob() })
}

/* ---------- Téléphone perdu ou volé ---------- */
// { status, price ($), cash ($), buckme (centimes, null = compte fermé) }
export const loadPhoneOffer = () => panelFetch('/phone')
// pay : 'cash' | 'buckme'
export const replacePhone = (pay) => panelFetch('/phone/replace', { method: 'POST', body: { pay } })

/* ---------- Onglet Staff (le serveur revérifie le grade à chaque appel) ---------- */

export const staffSearch = (q = '') => panelFetch(`/staff/players?q=${encodeURIComponent(q)}`)
export const staffPlayer = (id) => panelFetch(`/staff/players/${encodeURIComponent(id)}`)
export const staffCatalogue = () => panelFetch('/staff/catalogue')
export const staffHistory = (target) => panelFetch(`/staff/history${target ? `?target=${encodeURIComponent(target)}` : ''}`)
export const staffBans = () => panelFetch('/staff/bans')
// action : 'inventory/add', 'phone/reset', 'bank/move', 'ban'…
// Entreprise RP (consultation Modérateur+, actions Resp. staff+)
export const staffCompany = (id) => panelFetch(`/staff/companies/${encodeURIComponent(id)}`)
export const staffCompanyAction = (id, action, body = {}) =>
  panelFetch(`/staff/companies/${encodeURIComponent(id)}/${action}`, { method: 'POST', body })
// Accueil du staff : ce qui attend l'équipe, liste des entreprises, tous les réglages (pour la recherche)
export const staffHome = () => panelFetch('/staff/home')
export const staffCompanies = () => panelFetch('/staff/companies')
export const staffSettingsList = () => panelFetch('/staff/settings')
export const staffSectors = () => panelFetch('/staff/sectors')
export const staffAction = (id, action, body = {}) =>
  panelFetch(`/staff/players/${encodeURIComponent(id)}/${action}`, { method: 'POST', body })

// Icône d'un objet servie par AfterBot (même icône que dans Discord)
// Le navigateur garde les icônes en mémoire : augmenter ce numéro quand les images changent
const ICONS_VERSION = 4
export const itemIconUrl = (iconId) => `/api/panel/icons/${encodeURIComponent(iconId)}.png?v=${ICONS_VERSION}`

// Carte d'identité / permis du joueur, dessinés par le bot
export const documentUrl = (kind, version) => `/api/panel/documents/${kind}?v=${version || 0}`

// 1860 => « 1,86 kg »
export function formatKg(grams) {
  return `${(grams / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} kg`
}

// 1500 => « 1 500 »
export const formatCount = (n) => Number(n).toLocaleString('fr-FR')

// Réduit une photo dans le navigateur (JPEG, 900 px max) avant l'envoi
export function shrinkPhoto(file, maxSide = 900) {
  return new Promise((resolve, reject) => {
    if (!file?.type?.startsWith('image/')) {
      reject(new Error('Choisis une image (PNG, JPG ou WebP).'))
      return
    }
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', 0.86))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Impossible de lire cette image. Essaie avec une autre (PNG ou JPG).'))
    }
    img.src = url
  })
}

/* ---------- Catégorie Banque (le serveur revérifie le rang à chaque appel) ---------- */

// Deux portes : Métiers (mon poste à la banque) ou Staff (mon grade, même hors jeu).
// BankPage choisit la sienne en s'ouvrant.
let bankDoor = ''
export const openBankDoor = (staff) => {
  bankDoor = staff ? '/staff' : ''
}
const bankFetch = (path, options) => panelFetch(`${bankDoor}${path}`, options)

export const bankOverview = () => bankFetch('/bank/overview')
export const bankClients = (q = '', filter = 'all') =>
  bankFetch(`/bank/clients?q=${encodeURIComponent(q)}&filter=${encodeURIComponent(filter)}`)
export const bankClient = (id) => bankFetch(`/bank/clients/${encodeURIComponent(id)}`)
// action : open, close, savings, plan, freeze, move, pro, pro-code, imperial
export const bankClientAction = (id, action, body = {}) =>
  bankFetch(`/bank/clients/${encodeURIComponent(id)}/${action}`, { method: 'POST', body })
export const bankResidents = () => bankFetch('/bank/residents')
export const bankResidentAct = (id, op, note) => bankFetch(`/bank/residents/${Number(id)}/${op}`, { method: 'POST', body: { note } })
export const bankFirmLoan = (id, amount) => bankFetch(`/bank/firms/${Number(id)}/loan`, { method: 'POST', body: { amount } })
export const bankPlans = () => bankFetch('/bank/plans')
export const bankUpdatePlan = (plan, changes) => bankFetch(`/bank/plans/${plan}`, { method: 'POST', body: { changes } })
export const bankResetPlan = (plan) => bankFetch(`/bank/plans/${plan}/reset`, { method: 'POST', body: {} })
export const bankAudit = (target = '', before = 0) =>
  bankFetch(`/bank/audit?target=${encodeURIComponent(target)}&before=${before || 0}`)
export const bankBankers = () => bankFetch('/bank/bankers')
export const bankPlayers = (q = '') => bankFetch(`/bank/players?q=${encodeURIComponent(q)}`)
export const bankAddBanker = (id, role, note) => bankFetch('/bank/bankers', { method: 'POST', body: { id, role, note } })
export const bankBankerAction = (id, action, body = {}) =>
  bankFetch(`/bank/bankers/${encodeURIComponent(id)}/${action}`, { method: 'POST', body })
export const bankVault = () => bankFetch('/bank/vault')
export const bankVaultCash = (body) => bankFetch('/bank/vault/cash', { method: 'POST', body })
export const bankMyCode = () => bankFetch('/bank/my-code', { method: 'POST', body: {} })
export const bankLoans = (filter = 'current') => bankFetch(`/bank/loans?filter=${encodeURIComponent(filter)}`)
export const bankLoan = (id) => bankFetch(`/bank/loans/${Number(id)}`)
export const bankSimulate = (body) => bankFetch('/bank/simulate', { method: 'POST', body })
export const bankCreateLoan = (body) => bankFetch('/bank/loans', { method: 'POST', body })
export const bankLoanAction = (id, action, body = {}) => bankFetch(`/bank/loans/${Number(id)}/${action}`, { method: 'POST', body })
export const bankBlacklist = () => bankFetch('/bank/blacklist')
export const bankRitual = () => bankFetch('/bank/ritual')
export const bankRunRitual = (body) => bankFetch('/bank/ritual', { method: 'POST', body })
export const bankServices = () => bankFetch('/bank/business')
export const bankBusiness = (key) => bankFetch(`/bank/business/${encodeURIComponent(key)}`)
export const bankBusinessAction = (key, service, body) => bankFetch(`/bank/business/${encodeURIComponent(key)}/${service}`, { method: 'POST', body })
export const bankEscrow = (body) => bankFetch('/bank/escrow', { method: 'POST', body })
export const bankEscrowAction = (id, op, body = {}) => bankFetch(`/bank/escrow/${Number(id)}/${op}`, { method: 'POST', body })
export const bankPilot = (all = false) => bankFetch(`/bank/pilot${all ? '?all=1' : ''}`)
export const bankCrisis = (body) => bankFetch('/bank/pilot/crisis', { method: 'POST', body })
export const bankThresholds = (body) => bankFetch('/bank/pilot/thresholds', { method: 'POST', body })
export const bankDismissAlert = (body) => bankFetch('/bank/pilot/alerts/dismiss', { method: 'POST', body })
export const bankSetScore = (id, body) => bankFetch(`/bank/clients/${encodeURIComponent(id)}/score`, { method: 'POST', body })
export const bankSendStatement = (id) => bankFetch(`/bank/clients/${encodeURIComponent(id)}/statement`, { method: 'POST', body: {} })

/* ---------- Métiers (entreprises, banque, candidatures) ---------- */
export const jobsList = () => panelFetch('/jobs')
export const jobsCompany = (id) => panelFetch(`/jobs/companies/${id}`)
export const jobsAction = (id, action, body = {}) => panelFetch(`/jobs/companies/${id}/${action}`, { method: 'POST', body })
export const jobsApply = (body) => panelFetch('/jobs/apply', { method: 'POST', body })
export const jobsWithdrawApplication = (id) => panelFetch(`/jobs/applications/${id}/withdraw`, { method: 'POST', body: {} })
export const jobsDecide = (id, body) => panelFetch(`/jobs/applications/${id}/decide`, { method: 'POST', body })

/* ---------- Hôpital (entreprise du secteur « hospital ») ---------- */
export const hospitalOverview = (companyId) => panelFetch(`/hospital/${Number(companyId)}`)
export const hospitalSetRole = (companyId, memberId, role) =>
  panelFetch(`/hospital/${Number(companyId)}/role`, { method: 'POST', body: { memberId, role } })

export const hospitalPatients = (companyId) => panelFetch(`/hospital/${Number(companyId)}/patients`)
export const hospitalPatient = (companyId, fileId) => panelFetch(`/hospital/${Number(companyId)}/patients/${Number(fileId)}`)
export const hospitalPeople = (companyId, q) => panelFetch(`/hospital/${Number(companyId)}/people?q=${encodeURIComponent(q)}`)
export const hospitalOpenFile = (companyId, body) => panelFetch(`/hospital/${Number(companyId)}/patients`, { method: 'POST', body })
export const hospitalPharmacy = (companyId) => panelFetch(`/hospital/${Number(companyId)}/pharmacy`)
export const hospitalPharmacyMove = (companyId, op, body) =>
  panelFetch(`/hospital/${Number(companyId)}/pharmacy/${op === 'withdraw' ? 'withdraw' : 'deposit'}`, { method: 'POST', body })
export const hospitalPharmacyOp = (companyId, op, body = {}) =>
  panelFetch(`/hospital/${Number(companyId)}/pharmacy/${encodeURIComponent(op)}`, { method: 'POST', body })
export const hospitalRegistrySign = (companyId, ids) =>
  panelFetch(`/hospital/${Number(companyId)}/registry/sign`, { method: 'POST', body: { ids } })
export const hospitalFinance = (companyId) => panelFetch(`/hospital/${Number(companyId)}/finance`)
export const hospitalFinanceOp = (companyId, op, body = {}) =>
  panelFetch(`/hospital/${Number(companyId)}/finance/${encodeURIComponent(op)}`, { method: 'POST', body })
export const hospitalBill = (companyId, body) => panelFetch(`/hospital/${Number(companyId)}/bills`, { method: 'POST', body })
export const hospitalBillCancel = (companyId, billId) =>
  panelFetch(`/hospital/${Number(companyId)}/bills/${Number(billId)}/cancel`, { method: 'POST', body: {} })
export const careOverview = () => panelFetch('/care')
export const carePayBill = (billId) => panelFetch(`/care/bills/${Number(billId)}/pay`, { method: 'POST', body: {} })
// Ferme (secteur « farm ») : AfterBot src/api/panelFarmRoutes.js
export const farmOverview = (companyId) => panelFetch(`/farm/${Number(companyId)}`)
export const farmCompostStart = (companyId) => panelFetch(`/farm/${Number(companyId)}/compost/start`, { method: 'POST', body: {} })
export const farmCompostOp = (companyId, id, op, body = {}) =>
  panelFetch(`/farm/${Number(companyId)}/compost/${Number(id)}/${encodeURIComponent(op)}`, { method: 'POST', body })
export const farmFieldOp = (companyId, slot, op, body = {}) =>
  panelFetch(`/farm/${Number(companyId)}/fields/${Number(slot)}/${encodeURIComponent(op)}`, { method: 'POST', body })
export const farmBakeStart = (companyId) => panelFetch(`/farm/${Number(companyId)}/bake/start`, { method: 'POST', body: {} })
export const farmGameOp = (companyId, id, op, body = {}) =>
  panelFetch(`/farm/${Number(companyId)}/games/${Number(id)}/${encodeURIComponent(op)}`, { method: 'POST', body })
export const staffFarm = () => panelFetch('/staff/farm')
export const staffFarmSettings = (values) => panelFetch('/staff/farm/settings', { method: 'POST', body: { values } })
export const staffFarmAnimals = (body) => panelFetch('/staff/farm/animals', { method: 'POST', body })
export const farmAnimalOp = (companyId, species, op) => panelFetch(`/farm/${Number(companyId)}/animals/${encodeURIComponent(species)}/${encodeURIComponent(op)}`, { method: 'POST', body: {} })
export const farmButcher = (companyId, animalId) => panelFetch(`/farm/${Number(companyId)}/animals/butcher/${Number(animalId)}`, { method: 'POST', body: {} })
export const farmHerdOp = (companyId, id, op, body = {}) => panelFetch(`/farm/${Number(companyId)}/herd/${Number(id)}/${encodeURIComponent(op)}`, { method: 'POST', body })
export const staffFarmPrices = (values) => panelFetch('/staff/farm/prices', { method: 'POST', body: { values } })
export const farmSales = (companyId) => panelFetch(`/farm/${Number(companyId)}/sales`)
export const farmInvoiceCreate = (companyId, body) => panelFetch(`/farm/${Number(companyId)}/invoices`, { method: 'POST', body })
export const farmInvoiceCancel = (companyId, id) => panelFetch(`/farm/${Number(companyId)}/invoices/${Number(id)}/cancel`, { method: 'POST', body: {} })
export const farmPayout = (companyId, amount) => panelFetch(`/farm/${Number(companyId)}/payout`, { method: 'POST', body: { amount } })
// Métallurgie (secteur « metallurgy ») : AfterBot src/api/panelMetalRoutes.js
const metalPost = (companyId, path, body = {}) => panelFetch(`/metal/${Number(companyId)}/${path}`, { method: 'POST', body })
export const metalOverview = (companyId) => panelFetch(`/metal/${Number(companyId)}`)
export const metalStart = (companyId, body) => metalPost(companyId, 'jobs', body)
export const metalJobOp = (companyId, id, op, body) => metalPost(companyId, `jobs/${Number(id)}/${encodeURIComponent(op)}`, body)
export const metalAssemble = (companyId, packId, quantity) => metalPost(companyId, `packs/${encodeURIComponent(packId)}`, { quantity })
export const metalLead = (companyId, period) => panelFetch(`/metal/${Number(companyId)}/lead?period=${encodeURIComponent(period)}`)
export const metalVault = (companyId, op, itemId, quantity) => metalPost(companyId, `vault/${encodeURIComponent(op)}`, { itemId, quantity })
export const metalDeputy = (companyId, memberId, on) => metalPost(companyId, 'deputies', { memberId, on })
export const metalPrices = (companyId, values) => metalPost(companyId, 'prices', { values })
export const metalSales = (companyId) => panelFetch(`/metal/${Number(companyId)}/sales`)
export const metalInvoiceCreate = (companyId, body) => metalPost(companyId, 'invoices', body)
export const metalInvoiceCancel = (companyId, id) => metalPost(companyId, `invoices/${Number(id)}/cancel`)
export const metalPayout = (companyId, amount) => metalPost(companyId, 'payout', { amount })
export const staffMetal = () => panelFetch('/staff/metal')
export const staffMetalSettings = (values) => panelFetch('/staff/metal/settings', { method: 'POST', body: { values } })
// Fast-food (secteur « fastfood ») : AfterBot src/api/panelFastfoodRoutes.js
const kitchenPost = (companyId, path, body = {}) => panelFetch(`/fastfood/${Number(companyId)}/${path}`, { method: 'POST', body })
export const kitchenOverview = (companyId) => panelFetch(`/fastfood/${Number(companyId)}`)
export const kitchenStart = (companyId, itemId, quantity) => kitchenPost(companyId, 'jobs', { itemId, quantity })
export const kitchenJobOp = (companyId, id, op, body) => kitchenPost(companyId, `jobs/${Number(id)}/${encodeURIComponent(op)}`, body)
export const kitchenPrep = (companyId, itemId, quantity) => kitchenPost(companyId, 'prep', { itemId, quantity })
export const staffFastfood = () => panelFetch('/staff/fastfood')
export const staffFastfoodSettings = (values) => panelFetch('/staff/fastfood/settings', { method: 'POST', body: { values } })
export const staffMetalPrices = (values) => panelFetch('/staff/metal/prices', { method: 'POST', body: { values } })
// Concessionnaire (secteur « dealership ») : AfterBot src/api/panelDealershipRoutes.js
const dealerPath = (companyId, path = '') => `/dealership/${Number(companyId)}${path}`
const dealerPost = (companyId, path, body = {}) => panelFetch(dealerPath(companyId, path), { method: 'POST', body })
export const dealerCatalogue = (companyId) => panelFetch(dealerPath(companyId, '/catalogue'))
export const dealerWork = (companyId) => panelFetch(dealerPath(companyId))
export const dealerEdit = (companyId, modelId, body) => dealerPost(companyId, `/catalogue/${encodeURIComponent(modelId)}`, body)
export const dealerOrder = (companyId, modelId, quantity) => dealerPost(companyId, '/orders', { modelId, quantity })
export const dealerOrderCancel = (companyId, id) => dealerPost(companyId, `/orders/${Number(id)}/cancel`)
export const dealerSell = (companyId, body) => dealerPost(companyId, '/sales', body)
export const dealerSaleCancel = (companyId, invoiceId) => dealerPost(companyId, `/invoices/${Number(invoiceId)}/cancel`)
export const dealerRegistry = (companyId, q = '') => panelFetch(dealerPath(companyId, `/registry?q=${encodeURIComponent(q)}`))
export const dealerCash = (companyId) => panelFetch(dealerPath(companyId, '/cash'))
export const dealerCashMove = (companyId, op, body) => dealerPost(companyId, `/cash/${encodeURIComponent(op)}`, body)
export const dealerManager = (companyId, memberId, on) => dealerPost(companyId, '/managers', { memberId, on })
export const staffDealership = () => panelFetch('/staff/dealership')
export const staffDealershipSettings = (values) => panelFetch('/staff/dealership/settings', { method: 'POST', body: { values } })
export const staffDealershipPrices = (values) => panelFetch('/staff/dealership/prices', { method: 'POST', body: { values } })
export const staffDealershipRegistry = (q = '') => panelFetch(`/staff/dealership/registry?q=${encodeURIComponent(q)}`)
// Tablette des entreprises (tous les secteurs) : AfterBot src/api/panelTradeRoutes.js
const tradePath = (companyId, path = '') => `/trade/${Number(companyId)}${path}`
const tradePost = (companyId, path, body = {}) => panelFetch(tradePath(companyId, path), { method: 'POST', body })
export const tradeCatalogue = (companyId) => panelFetch(tradePath(companyId, '/catalogue'))
export const tradeWork = (companyId) => panelFetch(tradePath(companyId))
export const tradeEdit = (companyId, itemId, body) => tradePost(companyId, `/catalogue/${encodeURIComponent(itemId)}`, body)
export const tradeOrder = (companyId, body) => tradePost(companyId, '/orders', body)
export const tradeOrderCancel = (companyId, id) => tradePost(companyId, `/orders/${Number(id)}/cancel`)
export const tradeRequest = (companyId, id, op, body) => tradePost(companyId, `/requests/${Number(id)}/${encodeURIComponent(op)}`, body)
// Commandes des clients (app Vitrine), toutes les tablettes : AfterBot src/api/vitrineRoutes.js
export const clientOrder = (companyId, id, op, body = {}) => panelFetch(`/vitrine/${Number(companyId)}/orders/${Number(id)}/${encodeURIComponent(op)}`, { method: 'POST', body })
export const tradeStock = (companyId, op, body) => tradePost(companyId, `/stock/${encodeURIComponent(op)}`, body)
export const tradeSell = (companyId, body) => tradePost(companyId, '/sales', body)
export const tradeSaleCancel = (companyId, id) => tradePost(companyId, `/sales/${Number(id)}/cancel`)
// Factures libres (services), tous les métiers : AfterBot src/trade/billing.js
export const tradeBills = (companyId) => panelFetch(tradePath(companyId, '/invoices'))
export const tradeBill = (companyId, body) => tradePost(companyId, '/invoices', body)
export const tradeBillCancel = (companyId, id) => tradePost(companyId, `/invoices/${Number(id)}/cancel`)
export const tradeCash = (companyId) => panelFetch(tradePath(companyId, '/cash'))
export const tradeCashMove = (companyId, op, body) => tradePost(companyId, `/cash/${encodeURIComponent(op)}`, body)
// Compte bancaire de l'entreprise (app Buckme) : AfterBot src/trade/account.js
export const companyAccount = (companyId) => panelFetch(tradePath(companyId, '/account'))
export const companyAccountHolder = (companyId, number) => panelFetch(tradePath(companyId, `/account/holder/${encodeURIComponent(number)}`))
export const companyAccountPost = (companyId, path, body) => tradePost(companyId, `/account${path}`, body)
export const tradeManager = (companyId, memberId, on) => tradePost(companyId, '/managers', { memberId, on })
export const tradeWorkshop = (companyId) => panelFetch(tradePath(companyId, '/workshop'))
export const tradeCraftStart = (companyId, itemId) => tradePost(companyId, '/workshop', { itemId })
export const tradeCraftOp = (companyId, id, op, body) => tradePost(companyId, `/workshop/${Number(id)}/${encodeURIComponent(op)}`, body)
// Customs du garage : AfterBot src/api/panelGarageRoutes.js
const garagePath = (companyId, path = '') => `/garage/${Number(companyId)}${path}`
export const garageWork = (companyId) => panelFetch(garagePath(companyId))
export const garageModels = (companyId) => panelFetch(garagePath(companyId, '/models'))
export const garageModel = (companyId, modelId) => panelFetch(garagePath(companyId, `/models/${encodeURIComponent(modelId)}`))
export const garagePlate = (companyId, plate) => panelFetch(garagePath(companyId, `/plates/${encodeURIComponent(plate)}`))
export const garageJob = (companyId, body) => panelFetch(garagePath(companyId, '/jobs'), { method: 'POST', body })
export const garageCancel = (companyId, id) => panelFetch(garagePath(companyId, `/jobs/${Number(id)}/cancel`), { method: 'POST', body: {} })
export const garagePrices = (companyId, values) => panelFetch(garagePath(companyId, '/prices'), { method: 'POST', body: { values } })

// Courses, compteur, tarifs et classement de Rydeme : AfterBot src/api/taxiRoutes.js
const taxiPath = (companyId, path = '') => `/taxi/${Number(companyId)}${path}`
const taxiPost = (companyId, path, body = {}) => panelFetch(taxiPath(companyId, path), { method: 'POST', body })
export const taxiWork = (companyId) => panelFetch(taxiPath(companyId))
export const taxiRanking = (companyId) => panelFetch(taxiPath(companyId, '/ranking'))
export const taxiQuote = (companyId, trip) => taxiPost(companyId, '/quote', trip)
export const taxiDuty = (companyId, on, vehicleId) => taxiPost(companyId, '/duty', { on, vehicleId })
export const taxiFares = (companyId, values) => taxiPost(companyId, '/fares', { values })
export const taxiMeter = (companyId, body) => taxiPost(companyId, '/rides', body)
export const taxiStep = (companyId, id, op) => taxiPost(companyId, `/rides/${Number(id)}/${op}`)

/* ---------- VDPD (tablette, carte et radio des agents) : AfterBot src/api/policeRoutes.js ---------- */
const policePost = (path, body = {}) => panelFetch(`/police${path}`, { method: 'POST', body })
export const policeHome = () => panelFetch('/police')
export const policeSearch = (q) => panelFetch(`/police/search?q=${encodeURIComponent(q)}`)
export const policeProfile = (id) => panelFetch(`/police/people/${encodeURIComponent(id)}`)
export const policePhotoUrl = (id) => `/api/panel/police/people/${encodeURIComponent(id)}/photo`
export const policePerson = (id, op, body) => policePost(`/people/${encodeURIComponent(id)}/${op}`, body)
export const policeErase = (recordId) => policePost(`/records/${Number(recordId)}/erase`)
export const policeValidate = (alertId) => policePost(`/alerts/${encodeURIComponent(alertId)}/validate`)
export const policeDepot = () => panelFetch('/police/evidence')
export const policeDeposit = (body) => policePost('/evidence', body)
export const policeEvidence = (id, op) => policePost(`/evidence/${Number(id)}/${op}`)
export const policeLocker = (op, id, quantity) => policePost(`/locker/${op}`, { id, quantity })
export const policeRank = (memberId, rank) => policePost('/ranks', { memberId, rank })
export const policeTransfer = (body) => policePost('/transfer', body)
export const policeTrace = (number) => policePost('/trace', { number })
export const policeTraceOp = (id, op) => policePost(`/trace/${encodeURIComponent(id)}/${op}`)
export const policeRadio = ({ session, after, known }, signal) =>
  panelFetch(`/police/radio?session=${encodeURIComponent(session)}&after=${after}&known=${known}`, { signal })
export const policeRadioOp = (op, body) => policePost(`/radio/${op}`, body)

// PNJ de Leonida : AfterBot src/api/panelNpcRoutes.js
export const staffNpcs = () => panelFetch('/staff/npcs')
export const staffNpc = (id) => panelFetch(`/staff/npcs/${Number(id)}`)
export const staffNpcAct = (op, body = {}) => panelFetch(`/staff/npcs/${op}`, { method: 'POST', body })
// Répondre à un habitant : accept, refuse, counter { price }, finish, drop
export const npcRequest = (id, op, body = {}) => panelFetch(`/npc-requests/${Number(id)}/${op}`, { method: 'POST', body })
export const staffTrade = () => panelFetch('/staff/trade')
export const staffTradeSettings = (values) => panelFetch('/staff/trade/settings', { method: 'POST', body: { values } })
export const staffTradePrices = (sector, values) => panelFetch('/staff/trade/prices', { method: 'POST', body: { sector, values } })
// Immobilier (secteur « realestate ») : AfterBot src/api/panelRealestateRoutes.js
const estatePath = (companyId, path = '') => `/realestate/${Number(companyId)}${path}`
const estatePost = (companyId, path, body = {}) => panelFetch(estatePath(companyId, path), { method: 'POST', body })
export const estateCatalogue = (companyId) => panelFetch(estatePath(companyId, '/catalogue'))
export const estateAsk = (companyId, body) => estatePost(companyId, '/ask', body)
export const estateWork = (companyId) => panelFetch(estatePath(companyId))
export const estateBuy = (companyId, id, total) => estatePost(companyId, `/state/${Number(id)}`, { total })
export const estateListing = (companyId, id, body) => estatePost(companyId, `/listing/${Number(id)}`, body)
export const estateNotice = (companyId, id, on) => estatePost(companyId, `/notice/${Number(id)}`, { on })
export const estateServices = (companyId, body) => estatePost(companyId, '/services', body)
export const estateDeal = (companyId, body) => estatePost(companyId, '/deals', body)
export const estateDealAct = (companyId, id, op, body) => estatePost(companyId, `/deals/${Number(id)}/${encodeURIComponent(op)}`, body)
export const estateManager = (companyId, memberId, on) => estatePost(companyId, '/managers', { memberId, on })
export const staffEstate = () => panelFetch('/staff/realestate')
export const staffEstateSettings = (values) => panelFetch('/staff/realestate/settings', { method: 'POST', body: { values } })
export const staffEstateSave = (body) => panelFetch('/staff/realestate/properties', { method: 'POST', body })
export const staffEstateTakeBack = (id, motif) => panelFetch(`/staff/realestate/properties/${Number(id)}/take-back`, { method: 'POST', body: { motif } })

// Mes propriétés : stockage, loyer, clés, affaires laissées
export const loadProperties = () => panelFetch('/properties')
export const loadProperty = (id) => panelFetch(`/properties/${Number(id)}`)
export const movePropertyItem = (id, body) => panelFetch(`/properties/${Number(id)}/move`, { method: 'POST', body })
export const propertyAct = (id, op, body = {}) => panelFetch(`/properties/${Number(id)}/${encodeURIComponent(op)}`, { method: 'POST', body })
export const cancelPropertyAsk = (id) => panelFetch(`/properties/deals/${Number(id)}/cancel`, { method: 'POST', body: {} })
export const takeLeftItem = (id, quantity) => panelFetch(`/properties/left/${Number(id)}`, { method: 'POST', body: { quantity } })

// Mes véhicules et leur coffre : AfterBot src/api/panelVehicleRoutes.js
export const loadVehicles = () => panelFetch('/vehicles')
export const loadVehicle = (id) => panelFetch(`/vehicles/${Number(id)}`)
export const openTrunk = (id, open) => panelFetch(`/vehicles/${Number(id)}/open`, { method: 'POST', body: { open } })
export const moveTrunkItem = (id, body) => panelFetch(`/vehicles/${Number(id)}/move`, { method: 'POST', body })
// Factures reçues (acheteur)
export const loadInvoices = () => panelFetch('/invoices')
export const payInvoice = (id, method) => panelFetch(`/invoices/${Number(id)}/pay`, { method: 'POST', body: { method } })
export const dismissInvoice = (id) => panelFetch(`/invoices/${Number(id)}/dismiss`, { method: 'POST', body: {} })
export const hospitalLab = (companyId) => panelFetch(`/hospital/${Number(companyId)}/lab`)
export const hospitalLabStart = (companyId, medId) => panelFetch(`/hospital/${Number(companyId)}/lab/start`, { method: 'POST', body: { medId } })
export const hospitalLabOp = (companyId, sessionId, op, body = {}) =>
  panelFetch(`/hospital/${Number(companyId)}/lab/${Number(sessionId)}/${encodeURIComponent(op)}`, { method: 'POST', body })
export const hospitalSurgery = (companyId, fileId) => panelFetch(`/hospital/${Number(companyId)}/patients/${Number(fileId)}/surgery`)
export const hospitalSurgeryStart = (companyId, fileId, operation) =>
  panelFetch(`/hospital/${Number(companyId)}/patients/${Number(fileId)}/surgery/start`, { method: 'POST', body: { operation } })
export const hospitalSurgeryOp = (companyId, surgeryId, op, body = {}) =>
  panelFetch(`/hospital/${Number(companyId)}/surgery/${Number(surgeryId)}/${encodeURIComponent(op)}`, { method: 'POST', body })
export const hospitalPatientAction = (companyId, fileId, action, body = {}) =>
  panelFetch(`/hospital/${Number(companyId)}/patients/${Number(fileId)}/${action}`, { method: 'POST', body })

// Département de la Santé (agents du gouvernement) : licences médicales
export const healthList = (q = '') => panelFetch(`/health?q=${encodeURIComponent(q)}`)
export const healthFlagClose = (id) => panelFetch(`/health/flags/${Number(id)}/close`, { method: 'POST', body: {} })
export const healthLicence = (id, body) => panelFetch(`/health/players/${encodeURIComponent(id)}/licences`, { method: 'POST', body })

/* ---------- Actions : ce que j'ai le droit de voir, chat RP, opération en direct ---------- */
export const actionsAccess = () => panelFetch('/actions')
// Répond dès qu'il y a du nouveau (25 s max) : messages /me et /do, invitations au bloc
export const rpLive = (after, signal) => panelFetch(`/rp/live${after ? `?after=${encodeURIComponent(after)}` : ''}`, { signal })
export const rpPeople = () => panelFetch('/rp/people')
export const rpSay = (body) => panelFetch('/rp/messages', { method: 'POST', body })
// Objet reçu d'un autre joueur : la croix de « Un tel t'a donné … » (la liste arrive par rpLive)
export const closeReceived = (id) => panelFetch(`/received/${Number(id)}/close`, { method: 'POST', body: {} })
// Fouille : demander, voir l'inventaire (après accord), accept | decline | close | take | look
export const friskAsk = (targetId) => panelFetch('/frisk', { method: 'POST', body: { targetId } })
export const friskView = (id) => panelFetch(`/frisk/${Number(id)}`)
export const friskOp = (id, op, body = {}) => panelFetch(`/frisk/${Number(id)}/${op}`, { method: 'POST', body })
// Coma : AfterBot src/api/panelComaRoutes.js. La liste des urgences arrive par rpLive
export const comaForm = () => panelFetch('/coma')
export const comaPut = (body) => panelFetch('/coma', { method: 'POST', body })
export const emergencyTake = (id) => panelFetch(`/emergencies/${Number(id)}/take`, { method: 'POST', body: {} })
export const emergencyWake = (id, text) => panelFetch(`/emergencies/${Number(id)}/wake`, { method: 'POST', body: { text } })
export const hospitalTheatre = (companyId) => panelFetch(`/hospital/${Number(companyId)}/theatre`)
export const theatreWatch = (id, { after = '', step = -1, from = 0 }, signal) =>
  panelFetch(`/theatre/${Number(id)}?after=${after}&step=${step}&from=${from}`, { signal })
export const theatreAnswer = (id, op) => panelFetch(`/theatre/${Number(id)}/${op}`, { method: 'POST', body: {} })

/* ---------- Actions → ATM Buckme (mêmes règles que l'ancienne commande /atm) ---------- */
export const atmState = () => panelFetch('/atm')
export const atmUnlock = (pin) => panelFetch('/atm/unlock', { method: 'POST', body: { pin } })
export const atmTransactions = (session, account) => panelFetch(`/atm/${session}/transactions?account=${encodeURIComponent(account)}`)
export const atmMove = (session, body) => panelFetch(`/atm/${session}/move`, { method: 'POST', body })
export const atmLogout = (session) => panelFetch(`/atm/${session}/logout`, { method: 'POST', body: {} })

/* ---------- Actions → Carte bancaire (remplace /carte) ---------- */
export const cardsList = () => panelFetch('/cards')
export const cardsPay = (body) => panelFetch('/cards/pay', { method: 'POST', body })
export const cardsWithdraw = (body) => panelFetch('/cards/withdraw', { method: 'POST', body })

/* ---------- Métiers → Illégal : la tablette (gérant illégal, tablettes) ---------- */
export const illegalOverview = () => panelFetch('/illegal')
export const illegalPeople = (q = '') => panelFetch(`/illegal/people?q=${encodeURIComponent(q)}`)
// itemId : contact ou outil ; sans itemId, des tablettes
export const illegalOrder = (quantity, itemId) => panelFetch('/illegal/orders', { method: 'POST', body: { quantity, itemId } })
export const illegalCollect = (orderId, to) => panelFetch(`/illegal/orders/${Number(orderId)}/collect`, { method: 'POST', body: { to } })
export const illegalOffer = (buyerId, price) => panelFetch('/illegal/offers', { method: 'POST', body: { buyerId, price } })
export const illegalOfferOp = (offerId, op) => panelFetch(`/illegal/offers/${Number(offerId)}/${encodeURIComponent(op)}`, { method: 'POST', body: {} })
// Staff : gérants, réglages, journal
export const staffIllegal = () => panelFetch('/staff/illegal')
export const staffIllegalSettings = (values) => panelFetch('/staff/illegal/settings', { method: 'POST', body: { values } })
// Factions (tablette) : créer, recruter, rôles, business attribué par le gérant
export const illegalFactionCreate = (name) => panelFetch('/illegal/faction', { method: 'POST', body: { name } })
export const illegalFactionInvite = (playerId) => panelFetch('/illegal/faction/invites', { method: 'POST', body: { playerId } })
export const illegalInviteOp = (inviteId, op) => panelFetch(`/illegal/faction/invites/${Number(inviteId)}/${encodeURIComponent(op)}`, { method: 'POST', body: {} })
export const illegalMemberOp = (memberId, op, body = {}) =>
  panelFetch(`/illegal/faction/members/${encodeURIComponent(memberId)}/${encodeURIComponent(op)}`, { method: 'POST', body })
export const illegalFactionLeave = () => panelFetch('/illegal/faction/leave', { method: 'POST', body: {} })
export const illegalFactionDissolve = (confirmName) => panelFetch('/illegal/faction/dissolve', { method: 'POST', body: { confirmName } })
export const illegalSetBusiness = (factionId, business) => panelFetch(`/illegal/factions/${Number(factionId)}/business`, { method: 'POST', body: { business } })
export const staffIllegalDissolve = (factionId, motif) => panelFetch(`/staff/illegal/factions/${Number(factionId)}/dissolve`, { method: 'POST', body: { motif } })
// Mode test du staff : tablette sans attente ni paiement
export const staffIllegalTest = (on) => panelFetch('/staff/illegal/test', { method: 'POST', body: { on } })
export const staffIllegalTestTablet = () => panelFetch('/staff/illegal/test/tablet', { method: 'POST', body: {} })
// Commandes des factions au gérant + caisse du gérant
export const illegalSupplyRequest = (items, note = '') => panelFetch('/illegal/supply', { method: 'POST', body: { items, note } })
export const illegalSupplyOp = (orderId, op, body = {}) => panelFetch(`/illegal/supply/${Number(orderId)}/${encodeURIComponent(op)}`, { method: 'POST', body })
export const illegalWallet = (op, amount) => panelFetch(`/illegal/wallet/${encodeURIComponent(op)}`, { method: 'POST', body: { amount } })
export const staffIllegalPrices = (values) => panelFetch('/staff/illegal/prices', { method: 'POST', body: { values } })
export const staffIllegalTestKit = (business) => panelFetch('/staff/illegal/test/kit', { method: 'POST', body: { business } })
// Fabrication (établi de la tablette)
// name : nom de la production, pour une drogue
export const illegalCraftStart = (recipeId, name) => panelFetch('/illegal/craft', { method: 'POST', body: { recipeId, name } })
/* ---------- Vente de drogue dans la rue (inventaire) ---------- */
export const streetSectors = () => panelFetch('/street')
// spot : l'endroit exact, placé sur la carte { x, y, name }
export const streetStart = (slotId, sector, spot) => panelFetch('/street', { method: 'POST', body: { slotId, sector, spot, onSite: true } })
export const streetState = (saleId) => panelFetch(`/street/${Number(saleId)}`)
export const streetFinish = (saleId) => panelFetch(`/street/${Number(saleId)}/finish`, { method: 'POST', body: {} })
export const streetCancel = (saleId) => panelFetch(`/street/${Number(saleId)}/cancel`, { method: 'POST', body: {} })
export const staffStreet = () => panelFetch('/staff/street')
export const staffStreetCells = (body) => panelFetch('/staff/street/cells', { method: 'POST', body })
export const staffStreetEvent = (body) => panelFetch('/staff/street/event', { method: 'POST', body })
/* ---------- Braquages ---------- */
export const heistState = () => panelFetch('/heist')
export const heistStart = (place) => panelFetch('/heist', { method: 'POST', body: { place, onSite: true } })
export const heistJoin = (code) => panelFetch('/heist/join', { method: 'POST', body: { code, onSite: true } })
export const heistPawn = (pawn, item, quantity) => panelFetch('/heist/pawn', { method: 'POST', body: { pawn, item, quantity, onSite: true } })
// op : search { spot } · search-end { spot } · open { target, method } · finish { target, score | code } · drop · leave
export const heistOp = (heistId, op, body = {}) => panelFetch(`/heist/${Number(heistId)}/${encodeURIComponent(op)}`, { method: 'POST', body })
export const staffHeists = () => panelFetch('/staff/heists')
export const staffHeistOp = (body) => panelFetch('/staff/heists', { method: 'POST', body }) // { stop: id }, { stopCar: id } ou { reopen: lieu }
/* ---------- Contacts : cambriolages (kind home) et véhicules volés (kind car) ---------- */
export const contactsState = () => panelFetch('/contacts')
export const contactsOrder = (kind, tier) => panelFetch('/contacts/order', { method: 'POST', body: { kind, tier } })
export const contactsAbandon = (kind) => panelFetch('/contacts/abandon', { method: 'POST', body: { kind } })
export const contactsBurgle = () => panelFetch('/contacts/burgle', { method: 'POST', body: { onSite: true } })
// op : begin { onSite } · open { method } · finish { score } · drop · deliver { onSite }
export const carOp = (op, body = {}) => panelFetch(`/contacts/car/${encodeURIComponent(op)}`, { method: 'POST', body })
export const illegalCraftOp = (craftId, op, body = {}) => panelFetch(`/illegal/craft/${Number(craftId)}/${encodeURIComponent(op)}`, { method: 'POST', body })

/* ---------- Gouvernement : AfterBot src/api/governmentRoutes.js ---------- */
const govPost = (path, body = {}) => panelFetch(`/government${path}`, { method: 'POST', body })
export const govPublic = () => panelFetch('/government/public')
export const govAsk = (body) => govPost('/requests', body)
export const govWithdraw = (id) => govPost(`/requests/${Number(id)}/withdraw`)
export const govHome = () => panelFetch('/government')
export const govPropose = (body) => govPost('/laws', body)
export const govLaw = (id, op, body) => govPost(`/laws/${Number(id)}/${op}`, body)
export const govDecide = (id, accept, answer) => govPost(`/requests/${Number(id)}/decide`, { accept, answer })
export const govPermit = (companyId, on, reason) => govPost(`/permits/${Number(companyId)}`, { on, reason })
export const govNews = (body) => govPost('/news', body)
export const govPostOf = (memberId, post) => govPost('/posts', { memberId, post })
export const govTax = (rate) => govPost('/tax', { rate })
export const govIncomeTax = (rate) => govPost('/income-tax', { rate })
export const govBudget = (sector, weekly) => govPost('/budgets', { sector, weekly })
export const govFirmHelp = (id, amount) => govPost('/firm-help', { id, amount })
export const govGrant = (sector, amount, reason) => govPost('/grants', { sector, amount, reason })
export const govSalary = (post, weekly) => govPost('/salaries', { post, weekly })
export const staffGovSettings = (values) => panelFetch('/staff/government/settings', { method: 'POST', body: { values } })
// op : run { slogan, program } · leave · vote { candidateId }
export const govElection = (op, body) => govPost(`/election/${op}`, body)
// op : open · cancel { motif } · remove { candidateId, motif } · auto { on }
export const staffGovElection = (op, body = {}) => panelFetch(`/staff/government/election/${op}`, { method: 'POST', body })
export const staffGov = () => panelFetch('/staff/government')
// { lawId?, code, title, body, fine, jail, keep, tell }
export const staffGovLaw = (body) => panelFetch('/staff/government/laws', { method: 'POST', body })
export const staffGovRepeal = (id, motif) => panelFetch(`/staff/government/laws/${Number(id)}/repeal`, { method: 'POST', body: { motif } })
export const staffGovPermit = (companyId, on, motif) => panelFetch(`/staff/government/permits/${Number(companyId)}`, { method: 'POST', body: { on, motif } })

/* ---------- Justice : AfterBot src/api/justiceRoutes.js ---------- */
const justicePost = (path, body = {}) => panelFetch(`/justice${path}`, { method: 'POST', body })
// La tablette garde « view » pour ses propres données : ici elle s'appelle « home »
const asHome = ({ view, ...out }) => ({ ...out, home: view })
export const justicePublic = () => panelFetch('/justice/public')
export const justiceComplain = (body) => justicePost('/complaints', body)
export const justiceErase = (recordId, reason) => justicePost('/erasures', { recordId, reason })
export const justiceCase = (id) => panelFetch(`/justice/cases/${Number(id)}`)
export const justiceCaseOp = (id, op, body) => justicePost(`/cases/${Number(id)}/${op}`, body)
export const justiceHearing = (id, after, signal) => panelFetch(`/justice/hearings/${Number(id)}?after=${encodeURIComponent(after)}`, { signal })
export const justiceCustody = () => panelFetch('/justice/custody')
export const justiceCustodyOp = (op, body) => justicePost(`/custody/${op}`, body)
export const courtHome = () => panelFetch('/justice')
export const courtDesk = (op, body) => justicePost(`/desk/${op}`, body)
export const lawyerHome = () => panelFetch('/justice/lawyer')
export const lawyerOp = (op, body) => justicePost(`/lawyer/${op}`, body).then(asHome)
export const policeJustice = () => panelFetch('/justice/police')
export const policeJusticeOp = (op, body) => justicePost(`/police/${op}`, body).then(asHome)
export const staffJustice = () => panelFetch('/staff/justice')
export const staffJusticeCancel = (id, motif) => panelFetch(`/staff/justice/judgments/${Number(id)}/cancel`, { method: 'POST', body: { motif } })
