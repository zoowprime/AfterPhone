import { Component } from 'react'
import { Icon } from './icons'

/* =========================================
   FILET DE SÉCURITÉ DES PAGES DU PANEL
   Si une page plante, on affiche un message lisible avec « Retour »
   au lieu d'un écran vide. La navigation reste utilisable.
   ========================================= */

class PanelErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('❌ Panel : erreur dans la page', error, info?.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <section className="pn-page">
        <div className="pn-crash">
          <Icon name="ban" size={34} />
          <h1>Oups, cette page a rencontré un problème.</h1>
          <p>Réessaie dans un instant. Si ça recommence, préviens le staff avec ce message :</p>
          <code>{String(this.state.error?.message || this.state.error)}</code>
          <button
            type="button"
            className="pn-button"
            onClick={() => {
              this.setState({ error: null })
              this.props.onBack?.()
            }}
          >
            <Icon name="home" size={18} />
            Retour
          </button>
        </div>
      </section>
    )
  }
}

export default PanelErrorBoundary
