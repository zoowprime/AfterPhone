import './Lock.css'

/* Cadenas qui s'ouvre et se ferme : toujours affiché dans la page, c'est « closed »
   qui lance l'animation (rien ne bouge au premier affichage). */
export default function Lock({ closed, className = '' }) {
  return (
    <span className={`pn-lock ${closed ? 'is-closed' : ''} ${className}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path className="pn-lock-shackle" d="M8.2 11V8a3.8 3.8 0 0 1 7.6 0v3" />
        <rect x="5" y="11" width="14" height="9.5" rx="2.6" fill="currentColor" />
      </svg>
    </span>
  )
}
