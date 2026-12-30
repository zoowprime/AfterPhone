import { useCallback, useEffect, useState } from 'react'
import { checkSession, onAuthChange } from './api'
import { onLive, startLive, stopLive } from './live'
import { onRemoteChange, onRemoteReset } from './phoneStorage'
import { notify } from './systemService'
import { isInstalled } from '../apps/AfterStore/storeService'
import { loadBuckme, startBuckmeSync, stopBuckmeSync } from '../apps/Buckme/buckmeService'
import { loadPro } from '../apps/BuckmePro/buckmeProService'

/* =========================================
   CONNEXION D'UN APPAREIL (AfterPhone ou AfterPad)
   Connexion Discord, puis liaison en direct avec le serveur AfterBot.
   auth : 'loading' | 'offline' | 'out' | 'in' ; connect : réessayer.
   ========================================= */

export function usePhoneSession() {
  // 'loading' | 'offline' | 'out' | 'in'
  const [auth, setAuth] = useState('loading')
  const check = useCallback(() => {
    checkSession().then(setAuth).catch(() => setAuth('offline'))
  }, [])
  const connect = useCallback(() => {
    setAuth('loading')
    check()
  }, [check])
  useEffect(() => {
    check()
    return onAuthChange((profile) => setAuth(profile ? 'in' : 'out'))
  }, [check])
  // Sur mobile, la connexion Discord passe souvent par l'app Discord puis
  // revient sur une page déjà ouverte (restaurée sans rechargement) : tant
  // qu'on n'est pas connecté, on revérifie au retour sur la page et toutes
  // les 3 secondes, pour entrer dès que le cookie de session est là.
  useEffect(() => {
    if (auth !== 'out' && auth !== 'offline') return undefined
    const recheck = () => {
      if (document.visibilityState === 'visible') check()
    }
    const timer = setInterval(recheck, 3000)
    window.addEventListener('pageshow', recheck)
    window.addEventListener('focus', recheck)
    document.addEventListener('visibilitychange', recheck)
    return () => {
      clearInterval(timer)
      window.removeEventListener('pageshow', recheck)
      window.removeEventListener('focus', recheck)
      document.removeEventListener('visibilitychange', recheck)
    }
  }, [auth, check])
  // Une fois connecté : liaison en direct avec le serveur (messages, appels,
  // AirDrop, Snapmatic) et Buckme à jour tout seul (virements reçus)
  useEffect(() => {
    if (auth !== 'in') return undefined
    startBuckmeSync()
    startLive()
    const offState = onLive('phoneState', onRemoteChange)
    const offReset = onLive('reset', onRemoteReset)
    const offBank = onLive('bank', () => {
      loadBuckme().catch(() => {})
      loadPro().catch(() => {})
    })
    // Buck Me Imperial : messages du banquier, contrats, cartes, demandes
    const offImperial = onLive('imperialNotice', (data) => {
      if (!isInstalled('buckmeimperial') || !data?.title) return
      notify({ app: 'buckmeimperial', title: data.title, body: data.body || '' })
    })
    // Vitrine : commande prête ou refusée, commande reçue par mon entreprise
    const offVitrine = onLive('vitrine', (data) => {
      if (!isInstalled('vitrine') || !data?.title) return
      notify({ app: 'vitrine', title: data.title, body: data.body || '' })
    })
    // Rydeme : mon chauffeur arrive, course à payer ; nouvelle course pour les chauffeurs
    const offTaxi = onLive('taxi', (data) => {
      if (!isInstalled('rydeme') || !data?.title) return
      notify({ app: 'rydeme', title: data.title, body: data.body || '' })
    })
    return () => {
      offState()
      offReset()
      offTaxi()
      offVitrine()
      offBank()
      offImperial()
      stopLive()
      stopBuckmeSync()
    }
  }, [auth])

  return { auth, connect }
}
