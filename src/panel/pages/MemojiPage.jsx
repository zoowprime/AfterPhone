import { Suspense, lazy, useEffect, useState } from 'react'
import { deleteMemoji, loadMemoji, saveMemoji } from '../panelApi'
import './MemojiPage.css'

/* =========================================
   MON MEMOJI (ouvert depuis l'accueil)
   L'éditeur 3D n'est chargé que quand on ouvre cette page.
   ========================================= */

const MemojiEditor = lazy(() => import('../../memoji/MemojiEditor'))

function MemojiPage({ onBack, onChange }) {
  const [memoji, setMemoji] = useState(null) // { config, url, kind }
  const [error, setError] = useState(null)
  const load = () => {
    setError(null)
    loadMemoji().then(setMemoji).catch((e) => setError(e.message))
  }
  useEffect(load, [])

  const save = async (next) => onChange((await saveMemoji(next)).url)
  const remove = async () => onChange((await deleteMemoji()).url)

  const waiting = <p className="pn-loading">Chargement de l’éditeur…</p>
  return (
    <section className="pn-page pn-memoji-page">
      <header className="pn-memoji-head">
        <h1 className="pn-title">Mon Memoji</h1>
        <p>Il s’affiche à côté de ton nom et devient ta photo de profil sur After Phone.</p>
      </header>
      {error && (
        <div className="pn-notice">
          <p>{error}</p>
          <button type="button" className="pn-button" onClick={load}>Réessayer</button>
        </div>
      )}
      {!error && !memoji && waiting}
      {memoji && (
        <div className="pn-memoji-box">
          <Suspense fallback={waiting}>
            <MemojiEditor initial={memoji.config} onSave={save} onDelete={remove} onBack={onBack} />
          </Suspense>
        </div>
      )}
    </section>
  )
}

export default MemojiPage
