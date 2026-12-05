import {useEffect,useState} from 'react'
import {X} from 'lucide-react'
import {loadPromoCodes} from '../lib/promoCodes'
import {promotionTotals,promotionLabel} from '../lib/caissePromotions'
export default function PromoSelector({cart,promo,online,onApply,onClose}) {
 const [codes,setCodes]=useState([]),[selected,setSelected]=useState(promo?.id || ''),[busy,setBusy]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[attempt,setAttempt]=useState(0)
 useEffect(()=>{
  let cancelled=false;setBusy(true);setError('')
  loadPromoCodes(online).then(result=>{if(cancelled)return;setCodes(result.rows);setNotice(result.offline?`Hors connexion · liste du ${new Date(result.savedAt).toLocaleString('fr-TN')}`:'Codes disponibles chargés depuis le SOP.')}).catch(e=>{if(!cancelled)setError(e.message)}).finally(()=>{if(!cancelled)setBusy(false)})
  return ()=>{cancelled=true}
 },[online,attempt])
 const chosen=codes.find(code=>code.id===selected)
 const eligible=chosen && promotionTotals(cart,chosen).valid
 return <div className="pos-overlay"><section className="pos-dialog" role="dialog" aria-modal="true" aria-labelledby="pos-promo-title"><button className="pos-close" aria-label="Fermer la promotion" onClick={onClose}><X/></button><h2 id="pos-promo-title">Code promo</h2><p>Choisissez un code créé dans le SOP.</p>{notice && <p className="pos-notice">{notice}</p>}{busy && <p role="status">Chargement des codes…</p>}{error && <p role="alert">{error}</p>}{!busy && !error && <><label className="pos-note">Code promo<select aria-label="Code promo" value={selected} onChange={event=>setSelected(event.target.value)}><option value="">Sélectionner un code</option>{codes.map(code=><option key={code.id} value={code.id} disabled={!promotionTotals(cart,code).valid}>{code.code} · {code.label}{!promotionTotals(cart,code).valid?' · panier non éligible':''}</option>)}</select></label>{!codes.length && <p>Aucun code actif disponible. Les codes se gèrent dans le SOP.</p>}{chosen && <p>{promotionLabel(chosen)}</p>}{chosen && !eligible && <p role="alert">Ce code ne s’applique pas au panier actuel.</p>}</>}<button className="pos-pay" disabled={busy || !!error || !eligible} onClick={()=>onApply({...chosen})}>Appliquer le code</button><button className="btn" disabled={busy} onClick={()=>setAttempt(value=>value+1)}>Actualiser les codes</button></section></div>
}
