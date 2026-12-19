import { useEffect, useState } from 'react'
import { StockInvoiceLink } from '../components/StockInvoice'
import { Spinner } from '../components/UI'
import { fetchStockEntries, stockToday, displayStockDate, displayQuantity, stockFormatSummary, stockEntryStatus } from '../lib/stockEntryData'
import { PurchaseEntryForm, InventoryEntryForm } from './StockEntryForms'

export default function StockEntryReview() {
  const [from,setFrom]=useState(()=>stockToday().slice(0,8)+'01'),[to,setTo]=useState(stockToday),[kind,setKind]=useState('all'),[offset,setOffset]=useState(0),[reload,setReload]=useState(0)
  const [data,setData]=useState({rows:[],total:0}),[loading,setLoading]=useState(true),[error,setError]=useState(''),[editing,setEditing]=useState(null)
  useEffect(()=>{
    let cancelled=false;setLoading(true);setError('')
    if(!from || !to || from>to){setError('Choisissez une plage de dates valide.');setLoading(false);return}
    fetchStockEntries(from,to,kind,offset).then(data=>{if(!cancelled)setData(data)}).catch(()=>{if(!cancelled)setError('Impossible de charger les saisies.')}).finally(()=>{if(!cancelled)setLoading(false)})
    return ()=>{cancelled=true}
  },[from,to,kind,offset,reload])
  const change=(setter,value)=>{setter(value);setOffset(0);setEditing(null)}
  return <div className="stock-entry-review"><div className="card stock-review-filters"><label>Du<input className="form-input" type="date" value={from} onChange={e=>change(setFrom,e.target.value)}/></label><label>Au<input className="form-input" type="date" value={to} onChange={e=>change(setTo,e.target.value)}/></label><label>Saisies<select className="form-select" value={kind} onChange={e=>change(setKind,e.target.value)}><option value="all">Achats et inventaires</option><option value="purchase">Achats</option><option value="inventory">Inventaires</option></select></label><button className="btn btn-outline" onClick={()=>setReload(v=>v+1)}>Actualiser</button></div>
    <p className="stock-entry-hint">Les indications signalent les champs ou écarts à examiner. Elles ne valident pas le comptage réel. Un employé peut modifier ses saisies ; un responsable peut toutes les modifier.</p>
    {error && <p role="alert">{error}</p>}
    {loading ? <Spinner/> : !error && <><p>{data.total} saisie(s)</p><div className="card table-wrap"><table><thead><tr>{['Date','Type / article','Formats saisis','Total','Montant / théorique','Contrôle','Facture',''].map((h,i)=><th key={i}>{h}</th>)}</tr></thead><tbody>{data.rows.map(row=><tr key={row.kind+row.id}><td>{displayStockDate(row.date)}</td><td>{row.kind==='purchase'?'Achat':'Inventaire'}<br/><strong>{row.name}</strong>{row.supplier && <small><br/>{row.supplier}</small>}</td><td>{stockFormatSummary(row)}</td><td>{displayQuantity(row.quantity)} {row.unit}</td><td>{row.kind==='purchase'?`${displayQuantity(row.price)} DT`:<>Théorique : {row.expected==null?'—':displayQuantity(row.expected)}<br/>Écart : {row.variance==null?'—':displayQuantity(row.variance)} {row.unit}</>}</td><td>{stockEntryStatus(row)}</td><td>{row.invoice ? <StockInvoiceLink path={row.invoice}/> : '—'}</td><td><button className="btn btn-outline" disabled={!row.can_edit} onClick={()=>setEditing(row)}>Modifier</button></td></tr>)}</tbody></table>{!data.rows.length && <p className="empty-state">Aucune saisie sur cette plage de dates.</p>}</div><div className="stock-review-pagination"><button className="btn btn-outline" disabled={!offset} onClick={()=>setOffset(v=>Math.max(0,v-50))}>Précédent</button><span>{data.total ? offset+1 : 0}–{Math.min(offset+50,data.total)} / {data.total}</span><button className="btn btn-outline" disabled={offset+50>=data.total} onClick={()=>setOffset(v=>v+50)}>Suivant</button></div></>}
    {editing && <section className="stock-review-editor"><h2>Modifier {editing.name}</h2><button className="btn btn-outline" onClick={()=>setEditing(null)}>Fermer</button>{editing.kind==='purchase'?<PurchaseEntryForm key={editing.id} entry={editing} onSaved={()=>{setEditing(null);setReload(v=>v+1)}}/>:<InventoryEntryForm key={editing.id} entry={editing} onSaved={()=>{setEditing(null);setReload(v=>v+1)}}/>}</section>}
  </div>
}
