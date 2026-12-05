import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth, hasRole } from '../hooks/useAuth'
import { Spinner } from '../components/UI'
import { OFFLINE_ACCESS } from '../lib/caisseOffline'
import Caisse from './Caisse'
import './CaisseWorkspace.css'
import CaisseAccounts from './CaisseAccounts'

export function CaisseWorkspace({ offline = false }) {
  const { profile, signOut } = useAuth()
  const [accountsOpen, setAccountsOpen] = useState(false)
  const [locked, setLocked] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const previous = document.title
    document.title = 'Outside · Caisse'
    const reconnect = () => { if (offline) window.location.reload() }
    window.addEventListener('online', reconnect)
    return () => { document.title = previous; window.removeEventListener('online', reconnect) }
  }, [offline])
  async function leave() {
    if (!window.confirm('Fermer la session de caisse ? Les tickets de test restent enregistrés sur cet appareil.')) return
    if (offline) {
      localStorage.removeItem(OFFLINE_ACCESS)
      setLocked(true)
      return
    }
    setLeaving(true); setError('')
    try { await signOut() }
    catch (_) { setError('Déconnexion impossible. Réessayez.'); setLeaving(false) }
  }
  if (locked) return <CaisseOfflineBlocked />
  return <div className="caisse-workspace">
    <Caisse />
    {accountsOpen && profile?.role === 'admin' && <CaisseAccounts onClose={()=>setAccountsOpen(false)}/>}
    <footer className="caisse-session-tools"><span>{offline ? 'Session locale · hors connexion' : `Session de caisse · ${profile?.name || 'Outside'}`}</span>{!offline && profile?.role === 'admin' && <button className="btn" onClick={()=>setAccountsOpen(true)}>Comptes caisse</button>}<button className="btn" disabled={leaving} onClick={leave}>{offline ? 'Verrouiller la caisse' : 'Se déconnecter'}</button>{error && <p role="alert">{error}</p>}</footer>
  </div>
}
export function CaisseOfflineBlocked() {
  useEffect(() => {
    const reconnect = () => window.location.reload()
    window.addEventListener('online', reconnect)
    return () => window.removeEventListener('online', reconnect)
  }, [])
  return <div className="caisse-access-message"><h1>Outside · Caisse</h1><p>Une connexion Internet est nécessaire pour ouvrir une session.</p><p>Connectez cet appareil pour retrouver la connexion dédiée à la caisse.</p></div>
}
export default function CaisseAccess() {
  const { user, profile, loading, signOut } = useAuth()
  if (loading) return <Spinner size={32}/>
  if (!user) return <Navigate to="/caisse/connexion" replace/>
  if ((!hasRole(profile, 'barista') && profile?.role !== 'cashier') || profile?.actif === false) return <div className="caisse-access-message"><h1>Outside · Caisse</h1><p role="alert">Compte non autorisé.</p><button className="btn" onClick={signOut}>Se déconnecter</button></div>
  return <CaisseWorkspace />
}
