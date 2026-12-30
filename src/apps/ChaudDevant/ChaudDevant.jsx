/* =========================================
   CHAUD DEVANT ! — JEU (After Store)
   -----------------------------------------
   Tino livre des pizzas en scooter dans les bouchons du front de mer.
   Règles et 3D : livreurGame.js ; objets : livreurModels.js.
   ========================================= */

import RunnerApp from '../games/RunnerApp'
import { createLivreurGame } from './livreurGame'

const RULES = [
  ['↔', 'Glisse sur le côté pour changer de voie'],
  ['↕', 'Glisse en haut pour sauter, en bas pour te baisser'],
  ['🍕', 'Livre sur les zones jaunes, frôle les voitures pour un bonus'],
]
const dollars = (n) => `${n.toLocaleString('fr-FR')} $`

const Hud = ({ lives, heat }) => (
  <div className="rn-chips">
    <span className={`rn-chip ${lives === 1 ? 'is-alert' : ''}`}>
      {lives} pizza{lives > 1 ? 's' : ''}
    </span>
    <span className="rn-chip">
      Chaleur
      <span className="rn-gauge"><i style={{ transform: `scaleX(${heat})` }} /></span>
    </span>
  </div>
)

export default function ChaudDevant({ onBack, onStatusBarLight }) {
  return (
    <RunnerApp
      theme="livreur"
      title={<>Chaud<br />devant !</>}
      tagline="Trois pizzas, un scooter, zéro frein."
      rules={RULES}
      bestKey="afterphone.livreur.best"
      format={dollars}
      create={createLivreurGame}
      Hud={Hud}
      onBack={onBack}
      onStatusBarLight={onStatusBarLight}
    />
  )
}
