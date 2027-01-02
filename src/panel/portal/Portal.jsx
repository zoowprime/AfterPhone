import { useCallback, useEffect, useState } from 'react'
import { Avatar } from '../common/Dialog'
import PanelBackdrop from '../backdrop/PanelBackdrop'
import AfterLogo from '../AfterLogo'
import { Icon } from '../icons'
import Banner from '../nav/Banner'
import { ProjectPage, StatusCard } from './Apply'
import Artwork from './Artwork'
import HallOfFame from './Hall'
import Review from './Review'
import { RuleCategory, RulesHome } from './Rules'
import { Lore } from './Story'
import { loadPortal, loadRules } from './portalApi'
import './Portal.css'

/* =========================================
   ESPACE CANDIDATURE ET WIKI
   - standalone : page entière avec son propre menu, sans les onglets du panel
     (arrivant, recruteur pas whitelisté, ou visiteur pas connecté : règlement, lore et Hall of Fame)
   - sinon : l'onglet Wiki du panel
   ========================================= */

function menuOf(data) {
  return [
    data?.applicant && { id: 'home', label: 'Accueil', icon: 'home' },
    data?.applicant && { id: 'candidature', label: 'Candidature', icon: 'user' },
    data?.review.length > 0 && { id: 'review', label: data.review.length > 1 ? 'Candidatures et dossiers' : 'Candidatures', icon: 'shield', badge: data.waiting },
    { id: 'rules', label: 'Règlement', icon: 'book' },
    { id: 'lore', label: 'Lore', icon: 'globe' },
    { id: 'hall', label: 'Hall of Fame', icon: 'star' },
    data && { id: 'entreprise', label: 'Créer une entreprise', icon: 'briefcase' },
    data && { id: 'groupe', label: 'Créer un groupe', icon: 'users' },
  ].filter(Boolean)
}

export default function Portal({ standalone = false, data: given, onData, start, onSignOut, onLogin, onWaiting }) {
  const [own, setOwn] = useState(null)
  const data = given || own
  const setData = onData || setOwn
  const guest = standalone && !given
  const [rules, setRules] = useState(null)
  const [error, setError] = useState('')
  const [view, setView] = useState(null) // { page, rule?, article? }

  const load = useCallback(() => {
    loadRules()
      .then((r) => {
        setRules(r.rules)
        setError('')
      })
      .catch((e) => setError(e.message))
    if (!standalone) loadPortal().then(setOwn).catch((e) => setError(e.message))
  }, [standalone])
  useEffect(() => load(), [load])

  const menu = menuOf(data)
  const first = start || (data?.applicant ? 'home' : data?.review.length && standalone ? 'review' : 'rules')
  const page = view && menu.some((m) => m.id === view.page) ? view.page : first
  const go = (next, rule = null, article = null) => {
    setView({ page: next, rule, article })
    window.scrollTo({ top: 0 })
  }
  const waiting = useCallback(
    (n) => {
      setData((d) => (d && d.waiting !== n ? { ...d, waiting: n } : d))
      onWaiting?.(n)
    },
    [setData, onWaiting],
  )

  const body = (
    <div className={`pn-portal ${standalone ? 'is-standalone' : ''}`}>
      <aside className="pn-portal-side">
        {standalone && (
          <div className="pn-portal-brand">
            <AfterLogo />
            <strong>After Story</strong>
          </div>
        )}
        <nav className="pn-portal-menu" aria-label="Wiki et candidature">
          {menu.map((m) => (
            <button key={m.id} type="button" className={page === m.id ? 'is-active' : ''} aria-current={page === m.id ? 'page' : undefined} onClick={() => go(m.id)}>
              <Icon name={m.icon} size={20} />
              <span>{m.label}</span>
              {m.badge > 0 && <b>{m.badge}</b>}
            </button>
          ))}
        </nav>
        {standalone && (
          <div className="pn-portal-user">
            {data ? (
              <>
                <Avatar src={data.user.avatar} name={data.user.name} size={36} />
                <span>
                  <strong>{data.user.name}</strong>
                  <small>{data.user.label}</small>
                </span>
                <button type="button" onClick={onSignOut} aria-label="Se déconnecter" title="Se déconnecter">
                  <Icon name="logout" size={18} />
                </button>
              </>
            ) : (
              <button type="button" className="pn-button" onClick={onLogin}>
                Se connecter
              </button>
            )}
          </div>
        )}
      </aside>

      <div className="pn-portal-body" key={`${page}-${view?.rule || ''}`}>
        {error && !['lore', 'hall'].includes(page) && !(rules && (data || guest)) && (
          <div className="pn-notice">
            <p>{error}</p>
            <button type="button" className="pn-ghost-button" onClick={load}>
              Réessayer
            </button>
          </div>
        )}
        {page === 'home' && <Welcome data={data} onGo={go} />}
        {['candidature', 'entreprise', 'groupe'].includes(page) && <ProjectPage key={page} kind={page} data={data} onData={setData} onRules={(id) => go('rules', id)} />}
        {page === 'review' && (
          <>
            <header className="pn-portal-head">
              <h1 className="pn-title pn-title-sm">{data.review.length > 1 ? 'Candidatures et dossiers' : 'Candidatures'}</h1>
              <p>Le joueur reçoit ta réponse et ton commentaire en message privé Discord.</p>
            </header>
            <Review forms={data.forms} commentMax={data.commentMax} onWaiting={waiting} />
          </>
        )}
        {page === 'lore' && <Lore />}
        {page === 'hall' && <HallOfFame />}
        {page === 'rules' && !view?.rule && !standalone && <Banner id="wiki" />}
        {page === 'rules' && !rules && !error && <p className="pn-loading">Chargement…</p>}
        {page === 'rules' &&
          rules &&
          (view?.rule ? (
            <RuleCategory key={view.rule} rules={rules} id={view.rule} target={view.article} onOpen={(id) => go('rules', id)} onBack={() => go('rules')} />
          ) : (
            <RulesHome rules={rules} banner={!standalone} onOpen={(id, article) => go('rules', id, article)} />
          ))}
      </div>
    </div>
  )

  if (!standalone) return body
  return (
    <div className="pn-root pn-portal-root">
      <PanelBackdrop />
      {body}
    </div>
  )
}

// Accueil d'un arrivant : où j'en suis, et quoi faire maintenant
function Welcome({ data, onGo }) {
  const mine = data.applications.find((a) => a.kind === 'candidature' && a.status !== 'withdrawn')
  const form = data.forms.find((f) => f.id === 'candidature')
  return (
    <>
      <header className="pn-hero">
        <Artwork name="accueil" />
        <div className="pn-hero-text">
          <h1>Bienvenue à Leonida</h1>
          <p>Ton histoire commence par une candidature. Le serveur est ouvert à partir de 17 ans.</p>
          <div className="pn-hero-actions">
            <button type="button" className="pn-button" onClick={() => onGo('candidature')}>
              {mine ? 'Voir ma candidature' : 'Déposer ma candidature'}
            </button>
            <button type="button" className="pn-ghost-button" onClick={() => onGo('rules')}>
              Lire le règlement
            </button>
          </div>
        </div>
      </header>
      {mine && <StatusCard application={mine} />}
      <ol className="pn-flow">
        {form.flow.map((s) => (
          <li key={s.title}>
            <strong>{s.title}</strong>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
    </>
  )
}
