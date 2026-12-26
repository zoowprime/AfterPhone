/* =========================================
   ALLER DIRECTEMENT À UNE ACTION, depuis n'importe où dans le panel
   openAction('surgery', { fileId }) ouvre l'onglet Actions sur cette action.
   openMap({ companyId }) ouvre la carte de Leonida sur cette entreprise (le patron la place si elle n'y est pas).
   openMap({ spot: { x, y, name } }) l'ouvre sur un point précis.
   openMap({ alertId }) l'ouvre sur une alerte du VDPD (agents).
   shareSpot({ x, y, name }) ouvre Messages sur le téléphone, pour choisir à qui envoyer ce point.
   Panel.jsx écoute l'événement ; ActionsPage.jsx connaît les identifiants.
   ========================================= */

export const OPEN_ACTION = 'pn-open-action'
export const openAction = (id, params = {}) => window.dispatchEvent(new CustomEvent(OPEN_ACTION, { detail: { id, params } }))

export const OPEN_MAP = 'pn-open-map'
export const openMap = (target = {}) => window.dispatchEvent(new CustomEvent(OPEN_MAP, { detail: target }))

export const SHARE_SPOT = 'pn-share-spot'
export const shareSpot = (spot) => window.dispatchEvent(new CustomEvent(SHARE_SPOT, { detail: spot }))
