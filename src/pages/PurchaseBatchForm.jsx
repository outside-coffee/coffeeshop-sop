import { useState } from 'react'
import { Spinner } from '../components/UI'
import StockFormatQuantity from '../components/StockFormatQuantity'
import { StockInvoiceInput } from '../components/StockInvoice'
import { usePurchaseSubmission } from '../hooks/usePurchaseSubmission'
import { useStockCatalog,formatsFor,quantityDraft,quantityPayload,stockToday,displayQuantity } from '../lib/stockEntryData'

export default function PurchaseBatchForm() {
  const catalog=useStockCatalog()
  const [lines,setLines]=useState([]),[query,setQuery]=useState(''),[date,setDate]=useState(stockToday),[supplier,setSupplier]=useState('')
  const [file,setFile]=useState(null),[fileVersion,setFileVersion]=useState(0),[error,setError]=useState(''),[saved,setSaved]=useState(false)
  const submission=usePurchaseSubmission('save_employee_purchase_batch',async()=>{setLines([]);setQuery('');setDate(stockToday());setSupplier('');setFile(null);setFileVersion(v=>v+1);setSaved(true)})
  const blocked=submission.saving || submission.uncertain
  function toggle(itemId,selected) {
    setSaved(false);setError('')
    setLines(old=>selected ? old.some(line=>line.item_id===itemId) ? old : [...old,{id:crypto.randomUUID(),item_id:itemId,quantity:quantityDraft(),price:''}] : old.filter(line=>line.item_id!==itemId))
  }
  function update(itemId,values) {setSaved(false);setLines(old=>old.map(line=>line.item_id===itemId ? {...line,...values} : line))}
  async function save(event) {
    event.preventDefault();setError('')
    const entries=lines.map(line=>{
      const item=catalog.items.find(i=>i.id===line.item_id), payload=quantityPayload(line.quantity,formatsFor(item,catalog.formats))
      return {id:line.id,item_id:item.id,counts:payload.counts,loose:payload.loose,price:Number(line.price),valid:payload.valid && payload.total>0 && line.price!=='' && Number.isFinite(Number(line.price)) && Number(line.price)>=0}
    })
    if(lines.length>100){setError('Sélectionnez au maximum 100 matières par achat.');return}
    if(!date || !entries.length || entries.some(line=>!line.valid)){setError('Sélectionnez des matières et indiquez une quantité positive et le montant total de chaque ligne.');return}
    await submission.submit({p_date:date,p_fournisseur:supplier.trim() || null,p_entries:entries.map(({valid,...values})=>values)},file)
  }
  if(catalog.loading) return <Spinner/>
  if(catalog.error) return <p role="alert">{catalog.error} <button onClick={catalog.retry}>Réessayer</button></p>
  return <form className="card purchase-entry purchase-batch" onSubmit={save}>
    {(error || submission.error) && <p role="alert">{error || submission.error}</p>}
    {saved && <p className="entry-success" role="status">Achat enregistré avec toutes ses matières.</p>}
    <fieldset disabled={blocked}>
      <label htmlFor="purchase-date">Date de réception</label><input required id="purchase-date" className="form-input" type="date" value={date} onChange={e=>{setDate(e.target.value);setSaved(false)}}/>
      <label htmlFor="purchase-supplier">Fournisseur (facultatif)</label><input id="purchase-supplier" className="form-input" maxLength={200} value={supplier} onChange={e=>{setSupplier(e.target.value);setSaved(false)}}/>
      <label htmlFor="purchase-search">Rechercher des matières</label><input id="purchase-search" className="form-input" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Lait, café, sucre…"/>
      <p className="stock-entry-hint">Cochez les matières reçues, puis saisissez leurs formats et montants ci-dessous.</p>
      <div className="stock-material-picker" role="group" aria-label="Matières reçues">{catalog.items.filter(item=>item.active && item.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(item=><label key={item.id} className="stock-material-option"><input type="checkbox" disabled={lines.length>=100 && !lines.some(line=>line.item_id===item.id)} checked={lines.some(line=>line.item_id===item.id)} onChange={e=>toggle(item.id,e.target.checked)}/><span>{item.name}</span></label>)}</div>
      <p className="stock-entry-hint">{lines.length} matière(s) sélectionnée(s)</p>
      {lines.map(line=>{
        const item=catalog.items.find(i=>i.id===line.item_id),prefix=`purchase-${item.id}`
        return <section className="stock-count-card" key={item.id}><div className="stock-purchase-line-header"><h2>{item.name}</h2><button type="button" className="btn btn-outline" onClick={()=>toggle(item.id,false)}>Retirer</button></div><StockFormatQuantity item={item} formats={formatsFor(item,catalog.formats)} value={line.quantity} onChange={quantity=>update(item.id,{quantity})} prefix={prefix}/><label htmlFor={`${prefix}-price`}>Montant total pour {item.name} (DT)</label><input required id={`${prefix}-price`} className="form-input" type="number" min="0" step="0.001" value={line.price} onChange={e=>update(item.id,{price:e.target.value})}/></section>
      })}
      {!!lines.length && <p className="stock-purchase-total">Total de l’achat : {displayQuantity(lines.reduce((sum,line)=>sum+(Number(line.price) || 0),0))} DT</p>}
      <StockInvoiceInput key={fileVersion} file={file} onChange={setFile} disabled={blocked}/>
    </fieldset>
    <button className="btn btn-primary" disabled={submission.saving || !lines.length}>{submission.saving?'Enregistrement…':submission.uncertain?'Réessayer le même achat':`Enregistrer l’achat · ${lines.length} matière(s)`}</button>
  </form>
}
