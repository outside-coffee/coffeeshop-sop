import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabase'
import {promotionLabel} from '../lib/caissePromotions'
import {tunisDate} from '../lib/promoCodes'
import './PromoCodes.css'
const blank=()=>({code:'',label:'',type:'percent',value:'',scope:'all',active:false,start_date:'',end_date:''})
export default function PromoCodes() {
 const [codes,setCodes]=useState([]),[families,setFamilies]=useState([]),[form,setForm]=useState(null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[message,setMessage]=useState('')
 async function load(){
  const rows=[]
  for(let offset=0;;offset+=500){const {data,error}=await supabase.from('promo_codes').select('*').order('code').range(offset,offset+499);if(error)throw error;rows.push(...(data || []));if(!data || data.length<500)break}
  setCodes(rows)
 }
 useEffect(()=>{
  async function start(){try{await load();const rows=[];for(let offset=0;;offset+=500){const {data,error}=await supabase.from('produits').select('famille').eq('actif',true).order('id_produit').range(offset,offset+499);if(error)throw error;rows.push(...(data || []));if(!data || data.length<500)break}setFamilies([...new Set(rows.map(p=>p.famille?.trim()).filter(Boolean))].sort())}catch(_){setMessage('Chargement impossible. Actualisez la page pour réessayer.')}finally{setLoading(false)}}
  start()
 },[])
 function change(key,value){setForm(previous=>({...previous,[key]:value}))}
 async function save(event){
  event.preventDefault();if(busy)return
  const text=String(form.value).trim().replace(',','.'),value=Number(text),code=form.code.trim().toUpperCase()
  if(!/^[A-Z0-9_-]{2,30}$/.test(code)||!form.label.trim()||!/^\d+(?:\.\d{1,3})?$/.test(text)||value<=0||(form.type==='percent'&&value>100)||form.start_date&&form.end_date&&form.start_date>form.end_date){setMessage('Vérifiez le code, la remise et les dates.');return}
  const payload={code,label:form.label.trim(),type:form.type,value,scope:form.scope,active:form.active,start_date:form.start_date || null,end_date:form.end_date || null}
  setBusy(true);setMessage('')
  try{const response=form.id?await supabase.from('promo_codes').update(payload).eq('id',form.id):await supabase.from('promo_codes').insert(payload);if(response.error)throw response.error;await load();setForm(null);setMessage('Code promo enregistré. Il sera proposé aux caisses lors du prochain chargement de la liste.')}catch(e){setMessage(e.code==='23505'?'Ce code existe déjà.':'Enregistrement impossible. Vérifiez les champs ou la connexion.')}finally{setBusy(false)}
 }
 async function toggle(code){setBusy(true);setMessage('');try{const {error}=await supabase.from('promo_codes').update({active:!code.active}).eq('id',code.id);if(error)throw error;await load()}catch(_){setMessage('Modification impossible. Réessayez.')}finally{setBusy(false)}}
 const today=tunisDate()
 return <div className="promo-management"><header className="page-header"><div><h1 className="page-title">Codes promo</h1><p className="page-subtitle">Créez les offres ici. La caisse sélectionne un code et applique la remise.</p></div><button className="btn btn-primary" disabled={loading || busy} onClick={()=>{setForm(blank());setMessage('')}}>Nouveau code promo</button></header>
  {message && <p role="status">{message}</p>}{loading && <p>Chargement…</p>}
  {form && <form className="card promo-code-form" onSubmit={save}><h2>{form.id?'Modifier le code':'Créer un code promo'}</h2><div className="promo-form-grid"><label>Code<input className="form-input" required maxLength={30} pattern="[A-Za-z0-9_-]{2,30}" value={form.code} onChange={e=>change('code',e.target.value.toUpperCase())}/></label><label>Libellé<input className="form-input" required maxLength={60} value={form.label} onChange={e=>change('label',e.target.value)}/></label><label>Type<select className="form-input" value={form.type} onChange={e=>change('type',e.target.value)}><option value="percent">Pourcentage (%)</option><option value="amount">Montant (DT)</option></select></label><label>Valeur<input className="form-input" required inputMode="decimal" value={form.value} onChange={e=>change('value',e.target.value)}/></label><label>Produits concernés<select className="form-input" value={form.scope} onChange={e=>change('scope',e.target.value)}><option value="all">Tout le ticket</option>{[...new Set([...families,...codes.map(c=>c.scope).filter(s=>s!=='all')])].sort().map(family=><option key={family} value={family}>{family}</option>)}</select></label><label>Début (facultatif)<input className="form-input" type="date" value={form.start_date} onChange={e=>change('start_date',e.target.value)}/></label><label>Fin incluse (facultatif)<input className="form-input" type="date" value={form.end_date} onChange={e=>change('end_date',e.target.value)}/></label><label className="promo-active"><input type="checkbox" checked={form.active} onChange={e=>change('active',e.target.checked)}/>Code actif</label></div><p>Dates inclusives, heure de Tunisie. Une seule remise par ticket. Les caisses hors connexion utilisent leur dernière liste enregistrée.</p><div className="promo-code-actions"><button className="btn btn-primary" disabled={busy}>Enregistrer le code</button><button className="btn" type="button" disabled={busy} onClick={()=>setForm(null)}>Annuler</button></div></form>}
  {!loading && !codes.length && <div className="card">Aucun code promo créé.</div>}
  <div className="promo-code-list">{codes.map(code=><article className="card" key={code.id}><div><strong>{code.code}</strong><h2>{code.label}</h2><p>{promotionLabel(code)}</p><small>{!code.active?'Désactivé':code.start_date&&code.start_date>today?'À venir':code.end_date&&code.end_date<today?'Expiré':'Actif'} · {code.start_date || 'Sans début'} → {code.end_date || 'Sans fin'}</small></div><div className="promo-code-actions"><button className="btn" disabled={busy} onClick={()=>{setForm({...code,value:String(code.value),start_date:code.start_date || '',end_date:code.end_date || ''});setMessage('')}}>Modifier {code.code}</button><button className="btn" disabled={busy} onClick={()=>toggle(code)}>{code.active?'Désactiver':'Activer'} {code.code}</button></div></article>)}</div>
 </div>
}
