import { useEffect, useState } from 'react'
import { ConfirmDialog, Dialog } from '../common/Dialog'
import PlayerPicker from '../common/PlayerPicker'
import { Icon } from '../icons'
import { bankAddBanker, bankBankerAction, bankBankers, bankMyCode, bankPlayers } from '../panelApi'
import { formatWhen } from '../staff/staffText'

/* =========================================
   BANQUIERS
   C'est l'équipe de l'entreprise « banque ». Son patron est Directeur d'office.
   Le patron et le staff choisissent le rang de chacun ; le staff peut aussi embaucher ici :
     Conseiller : consulte les dossiers, le journal et les formules
     Banquier senior : + toutes les opérations sur les comptes
     Directeur : + modifie les formules
   Le banquier reçoit aussi un code pour l'espace banquier de l'app Buck Me Imperial.
   ========================================= */

const ROLE_HELP = {
  conseiller: 'Consulte les dossiers, le journal et les formules.',
  senior: 'Ouvre, gèle, crédite, débite, gère Pro et Impérial.',
  directeur: 'Tout, plus la modification des formules.',
}

function BankBankers({ access, staff, onToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState(null)
  const [code, setCode] = useState(null)
  const [codeMine, setCodeMine] = useState(false)

  const load = () =>
    bankBankers()
      .then(setData)
      .catch((e) => setError(e.message))
  useEffect(() => {
    load()
  }, [])

  const done = (out) => {
    setCodeMine(dialog?.kind === 'mine')
    setDialog(null)
    onToast(out.message)
    if (out.code) setCode(out.code)
    load()
  }

  if (error) return <div className="pn-notice"><p>{error}</p></div>
  if (!data) return <p className="pn-loading">Chargement…</p>
  const manage = access.can.bankers

  return (
    <>
      <div className="pn-staff-card">
        <header>
          <h3>
            <Icon name="shield" size={20} />
            Équipe de la banque
          </h3>
          {(!staff || manage) && (
            <div className="pn-staff-card-actions">
              {staff ? (
                <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'add' })}>
                  <Icon name="plus" size={16} /> Ajouter un banquier
                </button>
              ) : (
                <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'mine' })}>
                  <Icon name="lock" size={16} /> Mon code
                </button>
              )}
            </div>
          )}
        </header>
        <p className="pn-muted pn-staff-hint">{staff ? 'Un banquier ajouté ici est embauché dans l’entreprise de la banque.' : 'Le patron embauche avec les candidatures et choisit le rang de chacun.'}</p>
        {data.bankers.length === 0 ? (
          <p className="pn-muted pn-empty-line">Aucun banquier pour le moment.</p>
        ) : (
          <ul className="pn-bank-bankers">
            {data.bankers.map((b) => (
              <li key={b.id}>
                <span className="pn-player-names">
                  <strong>{b.name}</strong>
                  <small>
                    {b.roleLabel} · {b.phone} · depuis le {formatWhen(b.addedAt)}
                    {b.addedBy && ` (par ${b.addedBy})`}
                  </small>
                </span>
                {manage && !b.boss && (
                  <span className="pn-staff-buttons">
                    <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'role', banker: b })}>
                      Rang
                    </button>
                    <button type="button" className="pn-mini" onClick={() => setDialog({ kind: 'code', banker: b })}>
                      Code
                    </button>
                    <button type="button" className="pn-mini is-danger" onClick={() => setDialog({ kind: 'remove', banker: b })}>
                      Retirer
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {dialog?.kind === 'add' && <AddBanker roles={data.roles} onDone={done} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'role' && (
        <RoleDialog
          banker={dialog.banker}
          roles={data.roles}
          onClose={() => setDialog(null)}
          onConfirm={async (role) => done(await bankBankerAction(dialog.banker.id, 'role', { role }))}
        />
      )}
      {dialog?.kind === 'code' && (
        <ConfirmDialog
          title="Nouveau code banquier"
          icon="lock"
          confirmLabel="Générer"
          onClose={() => setDialog(null)}
          onConfirm={async () => done(await bankBankerAction(dialog.banker.id, 'code'))}
        >
          <p>Un nouveau code pour l’espace banquier de l’app part en MP à {dialog.banker.name}. L’ancien ne marchera plus.</p>
        </ConfirmDialog>
      )}
      {dialog?.kind === 'mine' && (
        <ConfirmDialog
          title="Mon code banquier"
          icon="lock"
          confirmLabel="Recevoir un code"
          onClose={() => setDialog(null)}
          onConfirm={async () => done(await bankMyCode())}
        >
          <p>Il ouvre l’Espace banquier de Buck Me Imperial sur ton téléphone. Ton ancien code ne marchera plus.</p>
        </ConfirmDialog>
      )}
      {dialog?.kind === 'remove' && (
        <ConfirmDialog
          title="Retirer ce banquier"
          icon="trash"
          tone="danger"
          confirmLabel="Retirer"
          motif="optional"
          onClose={() => setDialog(null)}
          onConfirm={async (note) => done(await bankBankerAction(dialog.banker.id, 'remove', { note }))}
        >
          <p>{dialog.banker.name} quitte l’équipe de la banque et n’a plus accès à ses outils, ni à l’espace banquier de l’app.</p>
        </ConfirmDialog>
      )}
      {code && (
        <Dialog
          title="Code banquier"
          icon="lock"
          onClose={() => setCode(null)}
          footer={
            <button type="button" className="pn-button" onClick={() => setCode(null)}>
              C’est noté
            </button>
          }
        >
          <p>{codeMine ? 'Tes MP sont fermés. Note ce code :' : 'Les MP de ce joueur sont fermés. Donne-lui ce code en privé :'}</p>
          <p className="pn-staff-code">{code}</p>
        </Dialog>
      )}
    </>
  )
}

function RolePicker({ roles, value, onChange }) {
  return (
    <div className="pn-bank-roles">
      {roles.map((r) => (
        <button key={r.id} type="button" className={`pn-bank-role ${value === r.id ? 'is-active' : ''}`} onClick={() => onChange(r.id)}>
          <strong>{r.label}</strong>
          <small>{ROLE_HELP[r.id]}</small>
        </button>
      ))}
    </div>
  )
}

function AddBanker({ roles, onDone, onClose }) {
  const [player, setPlayer] = useState(null)
  const [role, setRole] = useState('conseiller')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const add = async () => {
    setBusy(true)
    setError('')
    try {
      onDone(await bankAddBanker(player.id, role))
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <Dialog
      title="Ajouter un banquier"
      icon="plus"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="pn-ghost-button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="pn-button" onClick={add} disabled={busy || !player}>
            {busy ? 'Un instant…' : player ? `Ajouter ${player.rpName}` : 'Choisis un joueur'}
          </button>
        </>
      }
    >
      <PlayerPicker
        load={bankPlayers}
        selectedId={player?.id}
        onPick={setPlayer}
        placeholder="Nom RP, numéro 555…"
        empty="Aucun joueur avec un téléphone."
      />
      <span className="pn-input-label">Rang</span>
      <RolePicker roles={roles} value={role} onChange={setRole} />
      {error && (
        <p className="pn-dialog-error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  )
}

function RoleDialog({ banker, roles, onConfirm, onClose }) {
  const [role, setRole] = useState(banker.role)
  return (
    <ConfirmDialog title={`Rang de ${banker.name}`} icon="shield" confirmLabel="Changer" onClose={onClose} onConfirm={() => onConfirm(role)}>
      <RolePicker roles={roles} value={role} onChange={setRole} />
    </ConfirmDialog>
  )
}

export default BankBankers
