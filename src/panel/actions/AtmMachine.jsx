import { useCallback, useEffect, useState } from 'react'
import buckmeLogo from '../../assets/buckme/buckme-icon.png'
import { formatMoney } from '../../apps/Buckme/buckmeService'
import { Icon } from '../icons'
import { atmLogout, atmMove, atmState, atmTransactions, atmUnlock } from '../panelApi'

/* =========================================
   ATM BUCKME (remplace l'ancienne commande /atm, mêmes règles)
   Écrans : code → comptes → menu du compte → montant / transactions
   Le code, les comptes et les règles (solde, gel, plafond, liquide)
   sont ceux du bot : rien n'est calculé ici.
   ========================================= */

// Montants proposés par les flèches (on peut aussi taper le montant)
const STEPS = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 250000, 500000, 1000000]

const when = (at) =>
  new Date(at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

function Screen({ theme = 'buckme', title, balance, children, footer }) {
  return (
    <div className={`pn-atm is-${theme}`}>
      <div className="pn-atm-bezel">
        <div className="pn-atm-screen">
          <header className="pn-atm-head">
            <img src={buckmeLogo} alt="Buckme" />
            <strong>{title}</strong>
            <span>{balance != null ? formatMoney(balance) : ''}</span>
          </header>
          <div className="pn-atm-body">{children}</div>
          <footer className="pn-atm-foot">{footer}</footer>
        </div>
      </div>
    </div>
  )
}

export default function AtmMachine({ onQuit, onCashChange }) {
  const [state, setState] = useState(null)
  const [session, setSession] = useState(null)
  const [data, setData] = useState(null)
  const [step, setStep] = useState('pin')
  const [accountKey, setAccountKey] = useState(null)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    atmState().then(setState).catch((e) => setState({ error: e.message }))
  }, [])

  // Déconnexion en quittant la page
  useEffect(() => () => session && atmLogout(session).catch(() => {}), [session])

  const expired = useCallback((e) => {
    if (!e.expired) return false
    setSession(null)
    setStep('pin')
    setMessage({ error: true, text: e.message })
    return true
  }, [])

  const quit = () => {
    if (session) atmLogout(session).catch(() => {})
    setSession(null)
    onQuit()
  }

  if (!state) return <p className="pn-loading">Connexion au distributeur…</p>

  const blocked = state.error || !state.hasPhone || !state.hasPin || !state.hasAccount
  if (blocked && step === 'pin' && !session) {
    const text = state.error
      ? state.error
      : !state.hasPhone
        ? 'Tu n’as pas encore de compte Buckme : crée d’abord ton personnage.'
        : !state.hasPin
          ? 'Tu n’as pas encore de code ATM. Choisis-le dans ton téléphone : app Buckme, rubrique « Code ATM ».'
          : 'Tu n’as aucun compte ouvert (Buckme, Buckme Pro ou Buck Me Imperial). Va voir un banquier.'
    return (
      <Screen title="Distributeur" footer={<button type="button" className="pn-atm-btn is-solid" onClick={quit}>Quitter</button>}>
        <p className="pn-atm-lead">{text}</p>
      </Screen>
    )
  }

  if (!session) {
    return (
      <PinScreen
        lockedMinutes={state.lockedMinutes}
        message={message}
        onQuit={quit}
        onUnlock={async (pin) => {
          try {
            const out = await atmUnlock(pin)
            setSession(out.session)
            setData(out)
            setMessage(null)
            setStep('accounts')
            return null
          } catch (e) {
            if (e.lockedMinutes) setState((s) => ({ ...s, lockedMinutes: e.lockedMinutes }))
            return e.message
          }
        }}
      />
    )
  }

  const accounts = data.accounts
  const account = accounts.find((a) => a.key === accountKey)
  const theme = account ? (account.key === 'savings' ? 'buckme' : account.key) : 'buckme'

  const changed = (out) => {
    setData(out)
    onCashChange?.(out.cash)
  }

  if (step === 'accounts' || !account) {
    const total = accounts.reduce((n, a) => n + a.balance, 0)
    return (
      <Screen
        title="Vos comptes"
        balance={total}
        footer={<button type="button" className="pn-atm-btn is-solid" onClick={quit}>Quitter</button>}
      >
        <p className="pn-atm-lead">Sélectionnez un compte</p>
        <div className="pn-atm-list">
          {accounts.map((a) => (
            <button
              key={a.key}
              type="button"
              className="pn-atm-row"
              onClick={() => {
                setAccountKey(a.key)
                setMessage(null)
                setStep('menu')
              }}
            >
              <span>
                <strong>{a.label}</strong>
                <small>N° {a.number.match(/.{1,2}/g).join(' ')}{a.frozen ? ' · gelé' : ''}</small>
              </span>
              <b>{formatMoney(a.balance)}</b>
            </button>
          ))}
        </div>
        <p className="pn-atm-note">Liquide sur toi : {formatMoney(data.cash * 100)}</p>
      </Screen>
    )
  }

  if (step === 'menu') {
    return (
      <Screen
        theme={theme}
        title={account.label}
        balance={account.balance}
        footer={
          <>
            <button type="button" className="pn-atm-btn is-solid" onClick={() => { setMessage(null); setStep('accounts') }}>
              Mes comptes
            </button>
            <button type="button" className="pn-atm-btn is-solid" onClick={quit}>
              Quitter
            </button>
          </>
        }
      >
        <p className="pn-atm-lead">Sélectionnez l’une des options suivantes</p>
        <div className="pn-atm-menu">
          {account.cash && (
            <>
              <button type="button" className="pn-atm-btn" onClick={() => { setMessage(null); setStep('deposit') }}>
                Dépôt
              </button>
              <button type="button" className="pn-atm-btn" onClick={() => { setMessage(null); setStep('withdraw') }}>
                Retrait
              </button>
            </>
          )}
          <button type="button" className="pn-atm-btn" onClick={() => { setMessage(null); setStep('history') }}>
            Transactions
          </button>
        </div>
        {!account.cash && <p className="pn-atm-note">Le livret se consulte ici. Pour y placer de l’argent, passe par l’app Buckme.</p>}
        {message && <p className={`pn-atm-msg ${message.error ? 'is-error' : ''}`}>{message.text}</p>}
        <p className="pn-atm-note">{account.holder} · liquide sur toi : {formatMoney(data.cash * 100)}</p>
      </Screen>
    )
  }

  if (step === 'withdraw' || step === 'deposit') {
    const withdraw = step === 'withdraw'
    const limit = Math.min(data.maxDollars, withdraw ? Math.floor(account.balance / 100) : data.cash)
    return (
      <AmountScreen
        key={step}
        theme={theme}
        account={account}
        withdraw={withdraw}
        limit={limit}
        onBack={() => setStep('menu')}
        onConfirm={async (dollars) => {
          try {
            const out = await atmMove(session, { account: account.key, withdraw, dollars })
            changed(out)
            setMessage({ text: out.message })
            setStep('menu')
            return null
          } catch (e) {
            if (expired(e)) return null
            return e.message
          }
        }}
      />
    )
  }

  return <HistoryScreen theme={theme} session={session} account={account} onBack={() => setStep('menu')} onExpired={expired} />
}

/* ---------- Code à 4 chiffres ---------- */
function PinScreen({ lockedMinutes, message, onQuit, onUnlock }) {
  const [digits, setDigits] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(message?.text || '')

  const submit = useCallback(async () => {
    if (digits.length !== 4 || busy) return
    setBusy(true)
    const err = await onUnlock(digits)
    setDigits('')
    setBusy(false)
    if (err) setError(err)
  }, [digits, busy, onUnlock])

  useEffect(() => {
    const onKey = (e) => {
      if (/^\d$/.test(e.key)) setDigits((d) => (d.length < 4 ? d + e.key : d))
      else if (e.key === 'Backspace') setDigits((d) => d.slice(0, -1))
      else if (e.key === 'Enter') submit()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [submit])

  const press = (k) => {
    setError('')
    if (k === 'clear') setDigits('')
    else setDigits((d) => (d.length < 4 ? d + k : d))
  }

  return (
    <Screen
      title="Distributeur"
      footer={
        <>
          <button type="button" className="pn-atm-btn is-solid" onClick={onQuit}>
            Quitter
          </button>
          <button type="button" className="pn-atm-btn is-solid" disabled={digits.length !== 4 || busy} onClick={submit}>
            Valider
          </button>
        </>
      }
    >
      <p className="pn-atm-lead">{lockedMinutes ? `Distributeur bloqué encore ${lockedMinutes} min` : 'Tapez votre code à 4 chiffres'}</p>
      <div className="pn-atm-dots" aria-label={`${digits.length} chiffre(s) sur 4`}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={i < digits.length ? 'is-on' : ''} />
        ))}
      </div>
      <div className="pn-atm-keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'ok'].map((k) => (
          <button
            key={k}
            type="button"
            className={`pn-atm-key ${k === 'clear' ? 'is-clear' : ''} ${k === 'ok' ? 'is-ok' : ''}`}
            disabled={busy || (k === 'ok' && digits.length !== 4)}
            onClick={() => (k === 'ok' ? submit() : press(k))}
            aria-label={k === 'clear' ? 'Effacer' : k === 'ok' ? 'Valider' : k}
          >
            {k === 'clear' ? <Icon name="close" size={18} /> : k === 'ok' ? 'OK' : k}
          </button>
        ))}
      </div>
      {error && <p className="pn-atm-msg is-error">{error}</p>}
      <p className="pn-atm-note">Ton code ATM se choisit et se revoit dans ton téléphone (Face ID).</p>
    </Screen>
  )
}

/* ---------- Montant (flèches comme sur la vidéo, ou montant tapé) ---------- */
function AmountScreen({ theme, account, withdraw, limit, onBack, onConfirm }) {
  const first = STEPS.filter((s) => s <= limit).find((s) => s >= 100) || Math.min(100, limit)
  const [amount, setAmount] = useState(String(Math.max(first, 0)))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const value = Number(amount) || 0

  const move = (dir) => {
    setError('')
    const options = STEPS.filter((s) => s <= limit)
    if (limit > 0 && !options.includes(limit)) options.push(limit)
    if (!options.length) return
    const next = dir > 0 ? options.find((s) => s > value) : [...options].reverse().find((s) => s < value)
    setAmount(String(next ?? (dir > 0 ? options[options.length - 1] : options[0])))
  }
  const confirm = async () => {
    setBusy(true)
    const err = await onConfirm(value)
    if (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <Screen
      theme={theme}
      title={withdraw ? 'Retrait' : 'Dépôt'}
      balance={account.balance}
      footer={
        <>
          <button type="button" className="pn-atm-btn is-solid" onClick={onBack} disabled={busy}>
            Retour
          </button>
          <button type="button" className="pn-atm-btn is-solid" onClick={confirm} disabled={busy || value < 1 || value > limit}>
            Confirmer
          </button>
        </>
      }
    >
      <p className="pn-atm-lead">Choisissez le montant {withdraw ? 'du retrait' : 'du dépôt'}</p>
      <p className="pn-atm-sub">
        {limit > 0
          ? `Limite autorisée ${formatMoney(limit * 100)}${withdraw ? '' : ' (liquide sur toi)'}`
          : withdraw
            ? 'Solde insuffisant pour un retrait.'
            : 'Tu n’as pas de liquide sur toi.'}
      </p>
      <div className="pn-atm-amount">
        <label>
          <input
            inputMode="numeric"
            value={amount}
            aria-label="Montant en dollars"
            onChange={(e) => {
              setError('')
              setAmount(e.target.value.replace(/[^\d]/g, '').slice(0, 7))
            }}
          />
          <span>$</span>
        </label>
        <div>
          <button type="button" onClick={() => move(-1)} aria-label="Montant plus petit">
            <span className="pn-job-back-arrow">
              <Icon name="chevron" size={20} />
            </span>
          </button>
          <button type="button" onClick={() => move(1)} aria-label="Montant plus grand">
            <Icon name="chevron" size={20} />
          </button>
        </div>
      </div>
      {value > limit && limit > 0 && <p className="pn-atm-msg is-error">Au-dessus de la limite autorisée.</p>}
      {error && <p className="pn-atm-msg is-error">{error}</p>}
    </Screen>
  )
}

/* ---------- Transactions ---------- */
function HistoryScreen({ theme, session, account, onBack, onExpired }) {
  const [list, setList] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    atmTransactions(session, account.key)
      .then((d) => setList(d.transactions))
      .catch((e) => {
        if (!onExpired(e)) setError(e.message)
      })
  }, [session, account.key, onExpired])

  return (
    <Screen
      theme={theme}
      title="Transactions"
      balance={account.balance}
      footer={
        <button type="button" className="pn-atm-btn is-solid" onClick={onBack}>
          Retour
        </button>
      }
    >
      {error && <p className="pn-atm-msg is-error">{error}</p>}
      {!list && !error && <p className="pn-atm-lead">Chargement…</p>}
      {list?.length === 0 && <p className="pn-atm-lead">Aucune opération pour le moment.</p>}
      {list && list.length > 0 && (
        <div className="pn-atm-list is-scroll">
          {list.map((t) => (
            <div key={t.id} className="pn-atm-row is-static">
              <span>
                <strong>{t.label}</strong>
                <small>{when(t.at)}{t.counterpart ? ` · ${t.counterpart}` : ''}</small>
              </span>
              <b className={t.amount < 0 ? 'is-minus' : 'is-plus'}>{formatMoney(t.amount, { sign: true })}</b>
            </div>
          ))}
        </div>
      )}
    </Screen>
  )
}
