import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../icons'
import Artwork from './Artwork'
import RichText from './RichText'

/* =========================================
   RÈGLEMENT : catégories dans l'ordre, puis articles dans l'ordre
   Le texte vient du bot (GET /api/rules), rien n'est écrit ici.
   ========================================= */

const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const isCover = (page, i) => i === 0 && !page.short

const articlesOf = (rule) => rule.pages.map((page, i) => ({ ...page, key: `${rule.id}-${i}` })).filter((page, i) => !isCover(page, i))
// Texte d'accueil de la catégorie, sans son grand titre (déjà affiché)
const coverOf = (rule) => (isCover(rule.pages[0], 0) ? rule.pages[0].blocks.join('\n\n').replace(/^# .*\n?/, '').trim() : '')

const countOf = (rule) => {
  const n = articlesOf(rule).length
  return `${n} ${n > 1 ? 'articles' : 'article'}`
}

const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })

// banner : dans le panel, le bandeau du menu Wiki remplace le titre
export function RulesHome({ rules, onOpen, banner = false }) {
  const [query, setQuery] = useState('')
  const words = plain(query).split(/\s+/).filter(Boolean)
  const all = useMemo(
    () => rules.flatMap((rule) => articlesOf(rule).map((article) => ({ rule, article, text: plain(`${rule.title} ${article.kicker} ${article.title} ${article.blocks.join(' ')}`) }))),
    [rules],
  )
  const found = words.length ? all.filter((a) => words.every((w) => a.text.includes(w))) : null

  return (
    <>
      {!banner && (
        <header className="pn-portal-head">
          <h1 className="pn-title pn-title-sm">Règlement</h1>
          <p>Toutes les règles du serveur, par catégorie et dans l’ordre.</p>
        </header>
      )}
      <label className="pn-search pn-rules-search">
        <Icon name="search" size={18} />
        <input className="pn-input" type="search" value={query} placeholder="Chercher une règle : otage, masque, moto…" aria-label="Chercher dans le règlement" onChange={(e) => setQuery(e.target.value)} />
      </label>

      {found ? (
        <ul className="pn-rules-found">
          {found.map(({ rule, article }) => (
            <li key={article.key}>
              <button type="button" style={{ '--tone': rule.color }} onClick={() => onOpen(rule.id, article.key)}>
                <small>{rule.title}</small>
                <strong>{article.title}</strong>
              </button>
            </li>
          ))}
          {!found.length && <li className="pn-empty">Aucune règle ne contient ces mots. Essaie un mot plus court.</li>}
        </ul>
      ) : (
        <ul className="pn-rule-cards">
          {rules.map((rule) => (
            <li key={rule.id}>
              <button type="button" className="pn-rule-card" style={{ '--tone': rule.color }} onClick={() => onOpen(rule.id)}>
                <Artwork name={rule.id} />
                <span className="pn-rule-card-text">
                  <strong>{rule.title}</strong>
                  <small>{countOf(rule)}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export function RuleCategory({ rules, id, target, onOpen, onBack }) {
  const at = rules.findIndex((r) => r.id === id)
  const rule = rules[at]
  const articles = articlesOf(rule)
  const cover = coverOf(rule)
  const [current, setCurrent] = useState(target || articles[0]?.key)
  const list = useRef(null)

  useEffect(() => {
    if (target) document.getElementById(target)?.scrollIntoView({ block: 'start' })
  }, [target])

  // L'article qu'on lit reste repéré dans le sommaire
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && setCurrent(e.target.id)), { rootMargin: '-18% 0px -72% 0px' })
    list.current.querySelectorAll('.pn-article').forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [id])

  const previous = rules[at - 1]
  const next = rules[at + 1]
  return (
    <div className="pn-rule" style={{ '--tone': rule.color }}>
      <button type="button" className="pn-ghost-button pn-portal-back" onClick={onBack}>
        <Icon name="chevron" size={16} className="pn-flip" /> Toutes les catégories
      </button>
      <header className="pn-hero is-short">
        <Artwork name={rule.id} />
        <div className="pn-hero-text">
          <h1>{rule.title}</h1>
          <p>{countOf(rule)}</p>
        </div>
      </header>

      <div className="pn-rule-read">
        <nav className="pn-rule-toc" aria-label="Articles">
          {articles.map((a) => (
            <button key={a.key} type="button" className={current === a.key ? 'is-active' : ''} onClick={() => go(a.key)}>
              {a.title}
            </button>
          ))}
        </nav>
        <div className="pn-rule-list" ref={list}>
          {cover && (
            <div className="pn-article-cover">
              <RichText source={cover} />
            </div>
          )}
          {articles.map((a) => (
            <article key={a.key} id={a.key} className="pn-article">
              <h2>
                <small>{a.kicker}</small>
                {a.title}
              </h2>
              {a.blocks.map((block, i) => (
                <div key={i} className="pn-article-block">
                  <RichText source={block} />
                </div>
              ))}
            </article>
          ))}
          <div className="pn-rule-next">
            {previous && (
              <button type="button" className="pn-ghost-button" onClick={() => onOpen(previous.id)}>
                <Icon name="chevron" size={16} className="pn-flip" /> {previous.title}
              </button>
            )}
            {next && (
              <button type="button" className="pn-button" onClick={() => onOpen(next.id)}>
                {next.title} <Icon name="chevron" size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
