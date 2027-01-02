import { useCallback, useState } from 'react'
import { arrange } from '../tablet/layout'
import { TabletFrame, useNow, useRunner } from '../tablet/Shell'
import { CraftApp, CrewApp } from './FactionApps'
import { GroupsApp, ImportApp, SellApp } from './ManagerApps'
import { AsksApp, OrderApp, WalletApp } from './SupplyApps'
import { arrived, groupHome, landed, managerHome } from './home'
import { ALONE, CROWN, GROUP, MANAGER, MASK } from './layout'

/* =========================================
   LA TABLETTE ILLÉGALE (cadre commun : ../tablet/Shell.jsx)
   Groupe : Fabriquer, Commander, Membres. Sans groupe : invitations et création.
   Gérant : Demandes, Importer, Vendre, Groupes (et son propre groupe), Caisse.
   Rubriques : layout.jsx. Accueil : home.js. Règles : AfterBot src/illegal/.
   ========================================= */

const COLORS = { group: { '--job-a': '#2fe3ce', '--job-b': '#8b3fd6' }, manager: { '--job-a': '#ff8f5c', '--job-b': '#c22e5e' } }

// asPlayer : le staff en mode test voit la tablette comme un joueur (sans les écrans du gérant)
export default function Tablet({ data, onClose, onChanged, asPlayer = false }) {
  const now = useNow()
  const runner = useRunner(onChanged)
  const [playerView, setPlayerView] = useState(asPlayer)
  const [cart, setCart] = useState({}) // la commande en préparation, gardée d'un écran à l'autre
  const manager = data.manager && !playerView
  const { faction } = data
  const addToCart = useCallback((lines) => setCart((c) => lines.reduce((all, l) => ({ ...all, [l.itemId]: (all[l.itemId] || 0) + l.lack }), c)), [])

  const supply = data.supply || []
  const badges = {
    asks: supply.filter((o) => ['requested', 'paid'].includes(o.status)).length,
    import: (data.orders || []).filter((o) => landed(o, now)).length,
    order: faction?.can.manage ? faction.orders.filter((o) => o.status === 'quoted' || arrived(o, now)).length : 0,
    crew: (data.invites || []).length,
  }
  const mine = faction ? ['craft', 'order', 'crew'] : ['crew']
  const ids = manager ? ['asks', 'import', 'sell', 'groups', 'wallet', ...mine] : mine
  const sections = arrange(manager ? MANAGER : faction ? GROUP : ALONE, ids.map((id) => ({ id, label: id, badge: badges[id] })))

  return (
    <TabletFrame label="Tablette" name={manager ? 'Réseau privé' : faction?.name || 'Réseau privé'} role={manager ? 'Gérant' : faction?.myRoleLabel || 'Sans groupe'}
      icon={manager ? CROWN : MASK} colors={manager ? COLORS.manager : COLORS.group} tour="illegal" data={data} sections={sections} runner={runner} now={now} onClose={onClose}
      home={({ show }) => (manager ? managerHome : groupHome)({ data, now, run: runner.run, show })}
      extra={data.test && data.manager && <button type="button" onClick={() => setPlayerView((v) => !v)}>{playerView ? 'Voir en gérant' : 'Voir en joueur'}</button>}>
      {({ open, show, run, preset }) => (
        <>
          {open === 'craft' && <CraftApp data={data} run={run} preset={preset} onOrder={(lines) => { addToCart(lines); show('order', {}) }} />}
          {open === 'order' && <OrderApp faction={faction} now={now} run={run} cart={cart} setCart={setCart} preset={preset} />}
          {open === 'crew' && <CrewApp data={data} run={run} />}
          {open === 'asks' && <AsksApp data={data} now={now} run={run} />}
          {open === 'import' && <ImportApp data={data} now={now} run={run} />}
          {open === 'sell' && <SellApp data={data} run={run} />}
          {open === 'groups' && <GroupsApp data={data} run={run} />}
          {open === 'wallet' && <WalletApp data={data} run={run} />}
        </>
      )}
    </TabletFrame>
  )
}
