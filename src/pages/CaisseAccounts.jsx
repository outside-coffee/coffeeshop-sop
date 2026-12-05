import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabase'
import {useAuth} from '../hooks/useAuth'
export default function CaisseAccounts({onClose}) {
 const {createCaisseAccount,resetUserPin}=useAuth()
 const [accounts,setAccounts]=useState([]),[pins,setPins]=useState({matin:'',soir:''}),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 async function load(){const {data,error}=await supabase.from('profiles').select('id,name,caisse_shift,actif').eq('role','cashier').order('caisse_shift');if(error)throw error;setAccounts(data || [])}
 useEffect(()=>{load().catch(()=>setMessage('Chargement des comptes impossible.'))},[])
 async function save(event,shift){
  event.preventDefault();if(busy)return
  if(!/^\d{4}$/.test(pins[shift])){setMessage('Le PIN doit contenir 4 chiffres.');return}
  setBusy(true);setMessage('')
  try{
   const account=accounts.find(a=>a.caisse_shift===shift)
   const {error}=account?await resetUserPin(account.id,pins[shift]):await createCaisseAccount(shift,pins[shift])
   if(error)throw error
   setPins(previous=>({...previous,[shift]:''}));await load();setMessage(`Caisse ${shift} : PIN enregistré.`)
  }catch(e){setMessage(e.message || 'Enregistrement impossible.')}
  finally{setBusy(false)}
 }
 async function toggle(account){setBusy(true);try{const {error}=await supabase.from('profiles').update({actif:!account.actif}).eq('id',account.id);if(error)throw error;await load()}catch(_){setMessage('Modification impossible.')}finally{setBusy(false)}}
 return <div className="pos-overlay"><section className="pos-dialog" role="dialog" aria-modal="true" aria-labelledby="cash-accounts-title"><h2 id="cash-accounts-title">Comptes caisse</h2><p>Un compte par shift, réservé à la caisse. Les tickets sont séparés par compte sur cet appareil.</p>{['matin','soir'].map(shift=>{const account=accounts.find(a=>a.caisse_shift===shift);return <form key={shift} onSubmit={event=>save(event,shift)}><h3>Caisse {shift}</h3><p>{account?(account.actif?'Compte actif':'Compte désactivé'):'Compte à créer'}</p><label className="pos-note">{account?'Nouveau PIN':'PIN de connexion'}<input aria-label={`PIN caisse ${shift}`} type="password" inputMode="numeric" autoComplete="new-password" pattern="[0-9]{4}" maxLength={4} minLength={4} required value={pins[shift]} onChange={event=>setPins({...pins,[shift]:event.target.value})}/></label><button className="btn" disabled={busy}>{account?'Modifier le PIN':'Créer le compte'}</button>{account && <button className="btn" type="button" disabled={busy} onClick={()=>toggle(account)}>{account.actif?'Désactiver':'Réactiver'}</button>}</form>})}{message && <p role="status">{message}</p>}<button className="pos-pay" disabled={busy} onClick={onClose}>Fermer les comptes caisse</button></section></div>
}
