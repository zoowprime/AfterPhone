import { useState } from 'react'
import { estateBuy, estateListing, estateNotice } from '../panelApi'
import { Empty, Glyph, Group, Segments, Sheet, Switch, day, usd } from '../tablet/ui'
import PropertyImage from './PropertyImage'
import { Facts, PropertyGrid, facts, friday } from './parts'

/* =========================================
   APPS « NOS BIENS » ET « GOUVERNEMENT »
   Nos biens    : ce que l'agence possède, libre ou loué ; annonce, prix, fin de bail.
   Gouvernement : les biens de l'État, que la direction achète avec la caisse.
   ========================================= */

const stateOf = (p) => (p.lease ? (p.lease.late ? 'Loyer en retard' : 'Loué') : p.free ? 'Libre' : 'Facture en cours')

export function HoldingsApp({ data, companyId, run, onStart, onState }) {
  const [tab, setTab] = useState('all')
  const [openId, setOpenId] = useState(null)
  const rented = data.properties.filter((p) => p.lease)
  const list = tab === 'all' ? data.properties : data.properties.filter((p) => Boolean(p.lease) === (tab === 'rented'))
  const p = data.properties.find((x) => x.id === openId)
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Nos biens</h1>
          <p>{rented.length ? `${usd(rented.reduce((s, x) => s + x.lease.rent, 0))} de loyers par semaine` : 'Aucune location en cours'}</p>
        </div>
        <Segments value={tab} onChange={setTab} options={[{ id: 'all', label: 'Tous' }, { id: 'free', label: 'Libres' }, { id: 'rented', label: 'Loués', count: rented.filter((x) => x.lease.late).length }]} />
      </header>
      <PropertyGrid list={list} types={data.types} onOpen={setOpenId}
        foot={(x) => (
          <>
            {x.lease ? `${usd(x.lease.rent)} par semaine` : usd(x.sale)}
            <em className={x.free ? 'is-in' : ''}>{stateOf(x)}</em>
          </>
        )}
        empty={tab === 'all'
          ? <Empty title="L’agence n’a pas encore de bien">{data.me.isLead ? <button type="button" className="dt-button" onClick={onState}>Acheter au gouvernement</button> : 'La direction doit en acheter au gouvernement.'}</Empty>
          : <Empty title={tab === 'free' ? 'Aucun bien libre' : 'Aucun bien loué'} />} />
      {p && <HoldingSheet key={p.id} p={p} data={data} companyId={companyId} run={run} onStart={onStart} onClose={() => setOpenId(null)} />}
    </>
  )
}

function HoldingSheet({ p, data, companyId, run, onStart, onClose }) {
  const { isLead } = data.me
  const l = p.lease
  return (
    <Sheet label={p.name} onClose={onClose} wide>
      <div className="dt-hero">
        <PropertyImage p={p} alt={p.name} eager />
      </div>
      <div className="dt-sheet-body">
        <div className="dt-title">
          <span>
            <small>{p.area}</small>
            <h2>{p.name}</h2>
          </span>
          <strong>{stateOf(p)}</strong>
        </div>
        <Facts list={[...facts(p), ['À l’agence depuis', day(p.since)]]} />
        {l && (
          <Group title="Location" note={l.ending ? `${l.byAgency ? 'L’agence met' : 'Le locataire met'} fin au bail : le bien se libère le ${friday(l.paidUntil)}.` : 'Le loyer est prélevé tout seul chaque vendredi, et reste le même pendant tout le bail.'}>
            <div className="dt-row">
              <span className="dt-row-text">
                <strong>{l.tenant}</strong>
                <small>Locataire depuis le {day(l.startedAt)}</small>
              </span>
              <strong>{usd(l.rent)}</strong>
            </div>
            <div className="dt-row">
              <span className="dt-row-text">{l.late ? 'Loyer en retard, fin du bail le' : 'Payé jusqu’au'}</span>
              <span className={l.late ? 'dt-state is-pending' : 'dt-muted'}>{friday(l.late ? l.graceEnd : l.paidUntil)}</span>
            </div>
            {isLead && (!l.ending || l.byAgency) && (
              <div className="dt-row">
                <button type="button" className={`dt-link ${l.ending ? '' : 'is-red'}`} onClick={() => run(() => estateNotice(companyId, p.id, !l.ending))}>
                  {l.ending ? 'Garder ce locataire' : 'Mettre fin au bail vendredi'}
                </button>
              </div>
            )}
          </Group>
        )}
        {p.free && !p.hidden && (p.forSale || p.forRent) && (
          <div className="dt-buttons">
            {p.forSale && <button type="button" className="dt-button" onClick={() => onStart('buy', p.id)}>Vendre, {usd(p.sale)}</button>}
            {p.forRent && <button type="button" className={`dt-button ${p.forSale ? 'is-soft' : ''}`} onClick={() => onStart('rent', p.id)}>Louer, {usd(p.rent)} par semaine</button>}
          </div>
        )}
        {p.hidden && <p className="dt-note">Ce bien est suspendu par le gouvernement : il n’est plus proposé.</p>}
        {isLead && <EditListing p={p} max={data.textMax} onSave={(body) => run(() => estateListing(companyId, p.id, body))} />}
      </div>
    </Sheet>
  )
}

const digits = (text) => text.replace(/\D/g, '').slice(0, 8)

function EditListing({ p, max, onSave }) {
  const [sale, setSale] = useState(p.ownSale ? String(p.sale) : '')
  const [rent, setRent] = useState(p.ownRent ? String(p.rent) : '')
  const [listing, setListing] = useState(p.listing)
  return (
    <>
      <Group title="Annonce" note="Prix vide : le prix conseillé est affiché.">
        <div className="dt-row">
          <span className="dt-row-text">À vendre</span>
          <Switch on={p.forSale} label="À vendre" onChange={(on) => onSave({ forSale: on })} />
        </div>
        <label className="dt-row">
          <span className="dt-row-text">Prix de vente</span>
          <span className="dt-money"><input inputMode="numeric" value={sale} placeholder={String(p.value)} onChange={(e) => setSale(digits(e.target.value))} />$</span>
        </label>
        <div className="dt-row">
          <span className="dt-row-text">À louer</span>
          <Switch on={p.forRent} label="À louer" onChange={(on) => onSave({ forRent: on })} />
        </div>
        <label className="dt-row">
          <span className="dt-row-text">Loyer par semaine</span>
          <span className="dt-money"><input inputMode="numeric" value={rent} placeholder={String(p.advisedRent)} onChange={(e) => setRent(digits(e.target.value))} />$</span>
        </label>
        <label className="dt-row is-column">
          <span>Description</span>
          <textarea rows={3} maxLength={max} value={listing} placeholder={p.base || 'Vue, voisinage, état…'} onChange={(e) => setListing(e.target.value)} />
        </label>
      </Group>
      <div className="dt-buttons">
        <button type="button" className="dt-button" onClick={() => onSave({ sale: sale ? Number(sale) : null, rent: rent ? Number(rent) : null, listing })}>
          <Glyph name="check" /> Enregistrer
        </button>
      </div>
    </>
  )
}

/* ---------- Gouvernement ---------- */
export function StateApp({ data, companyId, run }) {
  const [openId, setOpenId] = useState(null)
  const p = data.state.find((x) => x.id === openId)
  const till = data.balance === null ? null : data.balance / 100
  const poor = p && till !== null && till < p.cost
  const buy = async () => {
    if (await run(() => estateBuy(companyId, p.id, p.cost))) setOpenId(null)
  }
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Biens du gouvernement</h1>
          <p>{till === null ? 'Seule la direction achète.' : `${usd(Math.floor(till))} dans la caisse`}</p>
        </div>
      </header>
      <PropertyGrid list={data.state} types={data.types} onOpen={setOpenId}
        foot={(x) => <>{usd(x.cost)}<em>valeur {usd(x.value)}</em></>}
        empty={<Empty title="Aucun bien à acheter">Le gouvernement n’a rien à vendre en ce moment.</Empty>} />
      {p && (
        <Sheet label={p.name} onClose={() => setOpenId(null)} wide>
          <div className="dt-hero">
            <PropertyImage p={p} alt={p.name} eager />
          </div>
          <div className="dt-sheet-body">
            <div className="dt-title">
              <span>
                <small>{p.area}</small>
                <h2>{p.name}</h2>
              </span>
              <strong>{usd(p.cost)}</strong>
            </div>
            <Facts list={[...facts(p), ['Valeur', usd(p.value)], ['Loyer conseillé', `${usd(p.advisedRent)} par semaine`]]} />
            {p.description && <p className="dt-text">{p.description}</p>}
            {data.me.isLead && (
              <div className="dt-buttons">
                <button type="button" className="dt-button" disabled={poor} onClick={buy}>{poor ? 'La caisse est trop juste' : `Acheter pour ${usd(p.cost)}`}</button>
              </div>
            )}
            <p className="dt-note">Payé par la caisse de l’agence. Le bien passe tout de suite dans « Nos biens », en vente et en location.</p>
          </div>
        </Sheet>
      )}
    </>
  )
}
