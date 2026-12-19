import { useEffect, useState } from 'react'
import { getStockInvoiceUrl,validateStockInvoice } from '../lib/stockInvoices'

export function StockInvoiceLink({path}) {
  const [url,setUrl]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(false)
  useEffect(()=>{setUrl('');setError('')},[path])
  useEffect(()=>{if(!url) return;const timer=setTimeout(()=>setUrl(''),240000);return ()=>clearTimeout(timer)},[url])
  if(!path) return null
  return <span className="stock-invoice-link">{url ? <a href={url} target="_blank" rel="noreferrer">Ouvrir la facture</a> : <button type="button" className="btn btn-outline" disabled={loading} onClick={async()=>{setLoading(true);setError('');try{setUrl(await getStockInvoiceUrl(path))}catch(_){setError('Facture indisponible. Réessayez.')}finally{setLoading(false)}}}>{loading?'Chargement…':'Voir la facture'}</button>}{error && <small role="alert">{error}</small>}</span>
}

export function StockInvoiceInput({file,onChange,existing,disabled=false}) {
  const [error,setError]=useState('')
  return <div className="stock-invoice-input"><label htmlFor="purchase-invoice">Importer une facture (facultatif)</label><p className="stock-entry-hint">Photo JPG, PNG, WebP ou PDF · 10 Mo maximum. La pièce jointe sera liée aux matières de cet achat.</p><input disabled={disabled} id="purchase-invoice" className="form-input" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={event=>{const selected=event.target.files?.[0] || null,problem=validateStockInvoice(selected);setError(problem);if(problem){event.target.value='';onChange(null)}else onChange(selected)}}/>{file && <p>{file.name} <button type="button" disabled={disabled} onClick={()=>{onChange(null);document.getElementById('purchase-invoice').value=''}}>Retirer la sélection</button></p>}{error && <p role="alert">{error}</p>}{existing && <p>Facture actuelle : <StockInvoiceLink path={existing}/></p>}</div>
}
