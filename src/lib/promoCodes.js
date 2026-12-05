import { supabase } from './supabase'
import { readLocal,saveLocal } from './caisseOffline'
export const PROMO_CACHE='outside-caisse-promo-codes-v1'
export function tunisDate(now=new Date()) {
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Tunis',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now)
 const part=name=>parts.find(p=>p.type===name).value
 return `${part('year')}-${part('month')}-${part('day')}`
}
export function usableCode(promo,date=tunisDate()) {
 return !!promo?.id && !!promo.code && promo.active===true && (!promo.start_date || promo.start_date<=date) && (!promo.end_date || promo.end_date>=date)
}
export async function loadPromoCodes(online=navigator.onLine) {
 if(!online) {
  const cached=readLocal(PROMO_CACHE,null)
  if(!cached) throw new Error('Aucun code enregistré. Connectez la caisse pour charger les codes promo.')
  return {...cached,offline:true,rows:cached.rows.filter(row=>usableCode(row))}
 }
 const rows=[]
 for(let offset=0;;offset+=500) {
  const {data,error}=await supabase.from('promo_codes').select('*').eq('active',true).order('code').range(offset,offset+499)
  if(error)throw new Error('Codes promo indisponibles. Réessayez en ligne.')
  rows.push(...(data || []));if(!data || data.length<500)break
 }
 const snapshot={rows:rows.filter(row=>usableCode(row)),savedAt:new Date().toISOString()}
 saveLocal(PROMO_CACHE,snapshot)
 return {...snapshot,offline:false}
}
export async function validatePromoCode(promo,online=navigator.onLine) {
 if(!promo)return
 if(!usableCode(promo))throw new Error('Ce code n’est plus valide. Retirez-le ou sélectionnez un autre code.')
 let current
 if(online){
  const {data,error}=await supabase.from('promo_codes').select('*').eq('id',promo.id).eq('active',true).maybeSingle()
  if(error)throw new Error('Vérification du code impossible. Réessayez ou retirez le code pour encaisser.')
  current=data
 }else current=readLocal(PROMO_CACHE,{rows:[]}).rows.find(row=>row.id===promo.id)
 if(!usableCode(current) || current.updated_at!==promo.updated_at || current.code!==promo.code || current.type!==promo.type || Number(current.value)!==Number(promo.value) || current.scope!==promo.scope)throw new Error('Code modifié ou désactivé. Sélectionnez à nouveau un code valide.')
}
