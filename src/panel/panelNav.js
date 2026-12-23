/* =========================================
   ALLER DIRECTEMENT À UNE ACTION, depuis n'importe où dans le panel
   openAction('surgery', { fileId }) ouvre l'onglet Actions sur cette action.
   Panel.jsx écoute l'événement ; ActionsPage.jsx connaît les identifiants.
   ========================================= */

export const OPEN_ACTION = 'pn-open-action'
export const openAction = (id, params = {}) => window.dispatchEvent(new CustomEvent(OPEN_ACTION, { detail: { id, params } }))
