import { useState } from 'react'
import { estateAsk, estateCatalogue } from '../panelApi'
import { Empty, Group, Sheet, usd } from '../tablet/ui'
import PropertyImage from './PropertyImage'
import { Facts, PropertyGrid, facts } from './parts'

/* =========================================
   APP VITRINE : les biens libres, à vendre et à louer
   Client : fiche, prix, et demande à l'agence. Équipe : ce que voient les clients.
   ========================================= */

const price = (p) => [p.sale !== null && usd(p.sale), p.rent !== null && `${usd(p.rent)} par semaine`].filter(Boolean)

export default function CatalogueApp({ data, companyId, client, run, onStart }) {
  const [openId, setOpenId] = useState(null)
  // L'équipe a tous les biens de l'agence : ici, seulement ce qui est proposé
  const list = client ? data.properties : data.properties.filter((p) => p.free && !p.hidden && (p.forSale || p.forRent))
    .map((p) => ({ ...p, sale: p.forSale ? p.sale : null, rent: p.forRent ? p.rent : null }))
  const p = list.find((x) => x.id === openId)
  const asked = data.asked?.includes(openId)
  const ask = async (kind, note) => {
    const body = { kind, propertyId: p.id, price: kind === 'buy' ? p.sale : p.rent, note }
    if (await run(async () => ({ ...(await estateAsk(companyId, body)), view: await estateCatalogue(companyId) }))) setOpenId(null)
  }
  return (
    <>
      <header className="dt-head">
        <div>
          <h1>Biens à vendre et à louer</h1>
          <p>{data.company.name}</p>
        </div>
      </header>
      <PropertyGrid list={list} types={data.types} onOpen={setOpenId}
        foot={(x) => price(x).map((t, i) => <span key={t} className={i ? 'dt-muted' : ''}>{t}</span>)}
        empty={<Empty title="Rien à proposer pour l’instant">{client ? 'L’agence n’a pas de bien libre. Reviens plus tard.' : 'Achète des biens dans l’app Gouvernement, puis mets-les en vente ou en location.'}</Empty>} />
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
              <strong>{price(p)[0]}</strong>
            </div>
            <Facts list={[...facts(p), p.sale !== null && p.rent !== null && ['Loyer', `${usd(p.rent)} par semaine`]].filter(Boolean)} />
            {p.description && <p className="dt-text">{p.description}</p>}
            {client
              ? <Ask key={p.id} p={p} asked={asked} works={data.works} onAsk={ask} />
              : (
                <div className="dt-buttons">
                  {p.sale !== null && <button type="button" className="dt-button" onClick={() => onStart('buy', p.id)}>Vendre</button>}
                  {p.rent !== null && <button type="button" className={`dt-button ${p.sale !== null ? 'is-soft' : ''}`} onClick={() => onStart('rent', p.id)}>Louer</button>}
                </div>
              )}
          </div>
        </Sheet>
      )}
    </>
  )
}

function Ask({ p, asked, works, onAsk }) {
  const [note, setNote] = useState('')
  if (asked) return <p className="dt-note">Ta demande est envoyée. Suis-la dans Actions, « Mes propriétés ».</p>
  return (
    <>
      <Group>
        <label className="dt-row is-column">
          <span>Message pour l’agence</span>
          <textarea rows={2} maxLength={200} value={note} placeholder="Visite, question… (facultatif)" onChange={(e) => setNote(e.target.value)} />
        </label>
      </Group>
      <div className="dt-buttons">
        {p.sale !== null && <button type="button" className="dt-button" onClick={() => onAsk('buy', note)}>Demander à acheter</button>}
        {p.rent !== null && <button type="button" className={`dt-button ${p.sale !== null ? 'is-soft' : ''}`} onClick={() => onAsk('rent', note)}>Demander à louer</button>}
      </div>
      <p className="dt-note">
        Tu ne paies rien maintenant : l’agence prépare ta facture.
        {p.rent !== null && ' En location, la première facture va jusqu’à vendredi, puis le loyer est prélevé chaque vendredi sur ton compte Buckme.'}
        {works && ' Tu travailles ici : c’est un collègue qui devra préparer la facture.'}
      </p>
    </>
  )
}
