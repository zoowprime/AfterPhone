/* =========================================
   COURS, MADO ! — JEU (After Store)
   -----------------------------------------
   Mado, pêcheuse à la retraite, fuit un ouragan sur les pontons de la
   mangrove. Règles et 3D : madoGame.js ; objets : madoModels.js.
   ========================================= */

import RunnerApp from '../games/RunnerApp'
import { createMadoGame } from './madoGame'

const RULES = [
  ['↔', 'Glisse sur le côté pour éviter et prendre les virages'],
  ['↕', 'Glisse en haut pour sauter, en bas pour te baisser'],
  ['⚡', '12 éclairs en bocal chargent la lanterne : un choc pardonné'],
]
const metres = (n) => `${n.toLocaleString('fr-FR')} m`

const Hud = ({ charge, storm }) => (
  <div className="rn-chips">
    <span className={`rn-chip ${charge >= 1 ? 'is-full' : ''}`}>
      Lanterne
      <span className="rn-gauge"><i style={{ transform: `scaleX(${charge})` }} /></span>
    </span>
    <span className={`rn-chip ${storm > 0.5 ? 'is-alert' : ''}`}>
      Ouragan
      <span className="rn-gauge"><i style={{ transform: `scaleX(${storm})` }} /></span>
    </span>
  </div>
)

export default function CoursMado({ onBack, onStatusBarLight }) {
  return (
    <RunnerApp
      theme="mado"
      title={<>Cours,<br />Mado !</>}
      tagline="L’ouragan arrive. Pas Mado."
      rules={RULES}
      bestKey="afterphone.mado.best"
      format={metres}
      create={createMadoGame}
      Hud={Hud}
      onBack={onBack}
      onStatusBarLight={onStatusBarLight}
    />
  )
}
