import { useEffect, useState } from 'react'
import PurchaseBatchForm from './PurchaseBatchForm'
import { StockInvoiceInput } from '../components/StockInvoice'
import { usePurchaseSubmission } from '../hooks/usePurchaseSubmission'
import { Spinner } from '../components/UI'
import StockFormatQuantity from '../components/StockFormatQuantity'
import { useStockCatalog, formatsFor, quantityDraft, quantityPayload, stockToday, fetchInventoryDate, useStockSubmission } from '../lib/stockEntryData'

export function PurchaseEntryForm(props) { return props.entry ? <PurchaseEntryEditForm {...props}/> : <PurchaseBatchForm/> }

function PurchaseEntryEditForm({ entry, onSaved }) {
  const catalog=useStockCatalog()
  const [form,setForm]=useState({item:entry?.item_id || '',price:entry?.price ?? '',supplier:entry?.supplier || '',date:entry?.date || stockToday()})
  const [file,setFile]=useState(null)
  const [quantity,setQuantity]=useState(()=>quantityDraft(entry))
  const [query,setQuery]=useState(''), [validation,setValidation]=useState(''), [saved,setSaved]=useState(false)
  const submission=usePurchaseSubmission('save_employee_purchase_entry',async()=>{
    if(onSaved) {onSaved();return}
    setForm({item:'',price:'',supplier:'',date:stockToday()});setQuantity(quantityDraft());setQuery('');setSaved(true)
  })
  const item=catalog.items.find(item=>item.id===form.item)
  const formats=item ? formatsFor(item,catalog.formats,item.id===entry?.item_id ? entry.formats : null) : []
  async function save(event) {
    event.preventDefault();setValidation('')
    const payload=quantityPayload(quantity,formats)
    if(!item || !payload.valid || payload.total<=0 || form.price==='' || !Number.isFinite(Number(form.price)) || Number(form.price)<0 || !form.date) {setValidation('Choisissez un article, une quantité positive et un montant total valide.');return}
    await submission.submit({p_item_id:item.id,p_counts:payload.counts,p_loose:payload.loose,p_prix:Number(form.price),p_fournisseur:form.supplier.trim() || null,p_date:form.date,p_entry_id:entry?.id || null,p_revision:entry?.revision ?? null,p_invoice:entry?.invoice || null},file)
  }
  if(catalog.loading) return <Spinner/>
  if(catalog.error) return <p role="alert">{catalog.error} <button onClick={catalog.retry}>Réessayer</button></p>
  return <form className="card purchase-entry" onSubmit={save}>
    {(validation || submission.error) && <p role="alert">{validation || submission.error}</p>}
    {saved && <p className="entry-success" role="status">Achat enregistré.</p>}
    <fieldset disabled={submission.saving || submission.uncertain}>
      <label htmlFor="purchase-search">Rechercher un article</label><input id="purchase-search" className="form-input" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Lait, café, sucre…"/>
      <label htmlFor="purchase-item">Article reçu</label><select required id="purchase-item" className="form-select" value={form.item} onChange={e=>{setForm({...form,item:e.target.value});setQuantity(e.target.value===entry?.item_id ? quantityDraft(entry) : quantityDraft());setSaved(false)}}><option value="">Choisir un article</option>{catalog.items.filter(i=>i.id===form.item || (i.active && i.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()))).map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select>
      {item && <StockFormatQuantity item={item} formats={formats} value={quantity} onChange={setQuantity} prefix="purchase"/>}
      <label htmlFor="purchase-price">Montant total payé (DT)</label><input required id="purchase-price" className="form-input" type="number" min="0" step="0.001" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/>
      <label htmlFor="purchase-date">Date de réception</label><input required id="purchase-date" className="form-input" type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/>
      <label htmlFor="purchase-supplier">Fournisseur (facultatif)</label><input id="purchase-supplier" className="form-input" maxLength={200} value={form.supplier} onChange={e=>setForm({...form,supplier:e.target.value})}/>
      <StockInvoiceInput file={file} onChange={setFile} existing={entry?.invoice} disabled={submission.saving || submission.uncertain}/>
    </fieldset>
    <button className="btn btn-primary" disabled={submission.saving}>{submission.saving?'Enregistrement…':submission.uncertain?'Réessayer le même achat':entry?'Enregistrer la modification':'Enregistrer l’achat'}</button>
  </form>
}

export function InventoryEntryForm({ entry,onSaved }) {
  const catalog=useStockCatalog()
  const [date,setDate]=useState(entry?.date || stockToday()), [query,setQuery]=useState('')
  const [rows,setRows]=useState([]),[drafts,setDrafts]=useState({}),[dirty,setDirty]=useState({})
  const [loading,setLoading]=useState(true),[loadFailed,setLoadFailed]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false),[reload,setReload]=useState(0)
  useEffect(()=>{
    let cancelled=false;setLoading(true);setLoadFailed(false);setError('');setDrafts({});setDirty({})
    const load=entry ? Promise.resolve([entry]) : fetchInventoryDate(date)
    load.then(data=>{if(!cancelled){setRows(data);setLoading(false)}}).catch(()=>{if(!cancelled){setError('Impossible de charger cet inventaire.');setLoadFailed(true);setLoading(false)}})
    return ()=>{cancelled=true}
  },[date,entry,reload])
  const submission=useStockSubmission('save_employee_inventory_date',async()=>{if(onSaved){onSaved();return}setReload(v=>v+1);setSaved(true)})
  async function save(event) {
    event.preventDefault();setError('')
    const entries=Object.keys(dirty).map(id=>{
      const item=catalog.items.find(i=>i.id===id), row=rows.find(r=>r.item_id===id)
      const payload=quantityPayload(drafts[id],formatsFor(item,catalog.formats,row?.formats))
      return {item_id:id,counts:payload.counts,loose:payload.loose,entry_id:row ? Number(row.id) : null,revision:row?.revision ?? null,valid:payload.valid && (drafts[id].loose!=='' || Object.values(drafts[id].counts).some(value=>value!==''))}
    })
    if(!entries.length || entries.some(e=>!e.valid)){setError('Saisissez au moins un article. Pour chaque ligne modifiée, mettez 0 si le stock est vide.');return}
    await submission.submit({p_date:date,p_entries:entries.map(({valid,...values})=>values)})
  }
  if(catalog.loading) return <Spinner/>
  const blocked=submission.saving || submission.uncertain
  const items=catalog.items.filter(i=>entry ? i.id===entry.item_id : i.active || rows.some(r=>r.item_id===i.id)).filter(i=>i.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
  return <form className="card purchase-entry inventory-date-entry" onSubmit={save}>
    {(error || catalog.error || submission.error) && <p role="alert">{error || catalog.error || submission.error} <button type="button" onClick={()=>{catalog.retry();setReload(v=>v+1)}} disabled={blocked}>Recharger</button></p>}
    {saved && <p className="entry-success" role="status">Inventaire enregistré.</p>}
    <label htmlFor="inventory-date">Date de l’inventaire</label><input required disabled={blocked} id="inventory-date" className="form-input" type="date" value={date} onChange={e=>{if(!Object.keys(dirty).length || window.confirm('Changer la date et abandonner les quantités non enregistrées ?')){setDate(e.target.value);setSaved(false)}}}/>
    <p className="stock-entry-hint">Stock compté en fin de journée. Laissez vide un article non compté ; saisissez 0 pour un stock vide.</p>
    {!entry && <><label htmlFor="inventory-search">Rechercher un article</label><input id="inventory-search" className="form-input" value={query} onChange={e=>setQuery(e.target.value)}/></>}
    {loading ? <Spinner/> : !loadFailed && items.map(item=>{
      const row=rows.find(r=>r.item_id===item.id), value=drafts[item.id] || quantityDraft(row), readonly=!!row && !row.can_edit
      return <section className="stock-count-card" key={item.id}><h2>{item.name}</h2><p className="stock-entry-hint">{dirty[item.id]?'À enregistrer':row?'Déjà enregistré':'Non compté'}{readonly?' · Modification réservée à l’auteur ou au responsable':''}</p><StockFormatQuantity item={item} formats={formatsFor(item,catalog.formats,row?.formats)} value={value} disabled={blocked || readonly || !!catalog.error} prefix={`inventory-${item.id}`} onChange={value=>{setDrafts(old=>({...old,[item.id]:value}));setDirty(old=>({...old,[item.id]:true}));setSaved(false)}}/></section>
    })}
    <button className="btn btn-primary" disabled={submission.saving || loading || loadFailed || !!catalog.error}>{submission.saving?'Enregistrement…':submission.uncertain?'Réessayer le même inventaire':`Enregistrer ${Object.keys(dirty).length} article(s)`}</button>
  </form>
}
