import { Link, Navigate } from 'react-router-dom'
import { useAuth, hasRole } from '../hooks/useAuth'
import { Spinner } from '../components/UI'
import { PurchaseEntryForm, InventoryEntryForm } from './StockEntryForms'
import StockEntryReview from './StockEntryReview'


export default function EmployeeStockEntry({ mode }) {
  const { user, profile, loading, signOut } = useAuth()
  if (loading) return <Spinner size={32}/>
  if (!user) return <Navigate to="/employes/saisie/connexion" replace />
  if (!hasRole(profile,'barista') || profile?.actif === false) return <p role="alert">Compte non autorisé. <button onClick={signOut}>Se déconnecter</button></p>
  return <div className="employee-entry">
    <header><strong>Outside · Saisie</strong><button className="btn btn-outline" onClick={signOut}>Se déconnecter</button></header>
    <nav aria-label="Saisie employés"><Link className={mode==='achats'?'selected':''} to="/employes/achats">Saisir un achat</Link><Link className={mode==='inventaire'?'selected':''} to="/employes/inventaire">Faire l’inventaire</Link><Link className={mode==='controle'?'selected':''} to="/employes/saisies">Vérifier les saisies</Link></nav>
    <main><h1>{mode==='achats'?'Saisir un achat':mode==='inventaire'?'Faire l’inventaire':'Vérifier les saisies'}</h1>{mode==='achats'?<PurchaseEntryForm/>:mode==='inventaire'?<InventoryEntryForm/>:<StockEntryReview/>}</main>
  </div>
}
