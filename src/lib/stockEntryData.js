import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

export const stockToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone:'Africa/Tunis' }).format(new Date())
export const stockKey = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()
export const displayQuantity = value => Number(value).toLocaleString('fr-FR',{maximumFractionDigits:3})
export const displayStockDate = value => value ? value.split('-').reverse().join('/') : '—'

async function allRows(buildQuery) {
  const result = []
  for (let offset=0; ; offset+=1000) {
    const { data,error } = await buildQuery().range(offset,offset+999)
    if (error) throw error
    result.push(...(data || []))
    if (!data || data.length<1000) return result
  }
}

export function useStockCatalog() {
  const [catalog,setCatalog] = useState({ items:[],formats:[],loading:true,error:'' })
  const [attempt,setAttempt] = useState(0)
  useEffect(()=>{
    let cancelled=false
    setCatalog(previous=>({...previous,loading:true,error:''}))
    Promise.all([
      allRows(()=>supabase.from('stock_items').select('id,name,category,unit,matiere_ref,active').order('category').order('name').order('id')),
      allRows(()=>supabase.from('matiere_formats').select('id,matiere,label,poids,prix,actif').order('poids').order('id')),
    ]).then(([items,formats])=>{if(!cancelled) setCatalog({items,formats,loading:false,error:''})})
      .catch(()=>{if(!cancelled) setCatalog({items:[],formats:[],loading:false,error:'Impossible de charger les articles et leurs formats.'})})
    return ()=>{cancelled=true}
  },[attempt])
  return {...catalog,retry:()=>setAttempt(value=>value+1)}
}

const formatKey = format => `${stockKey(format.label).replace(/\s/g,'')}|${Number(format.size)}`

// Collapse equivalent catalogue rows without deleting historical format IDs.
export function uniqueStockFormats(formats) {
  const unique=new Map()
  for(const format of formats) {
    const key=formatKey(format), previous=unique.get(key)
    if(!previous) unique.set(key,{...format})
    else if(format.count!=null) previous.count=Number(previous.count || 0)+Number(format.count)
  }
  return [...unique.values()]
}

export function formatsFor(item,catalogFormats,snapshot) {
  const current = catalogFormats.filter(format=>format.actif && Number(format.poids)>0 && stockKey(format.matiere)===stockKey(item.matiere_ref || item.name))
    .map(format=>({id:format.id,label:format.label,size:Number(format.poids),price:format.prix == null ? null : Number(format.prix)}))
  const previous = snapshot?.formats || []
  return uniqueStockFormats([...previous.map(format=>({...format,price:current.find(live=>live.id===format.id)?.price ?? null})),...current.filter(format=>!previous.some(old=>old.id===format.id))])
}

export function quantityDraft(entry) {
  if (!entry) return {counts:{},loose:''}
  if (!entry.formats) return {counts:{},loose:String(entry.quantity ?? '')}
  return {counts:Object.fromEntries(uniqueStockFormats(entry.formats.formats).map(format=>[format.id,String(format.count)])),loose:entry.formats.loose ? String(entry.formats.loose) : ''}
}

export function quantityPayload(draft,formats) {
  const counts=Object.entries(draft.counts).filter(([,count])=>count!=='').map(([id,count])=>({id:Number(id),count:Number(count)}))
  const loose=draft.loose==='' ? 0 : Number(draft.loose)
  const valid=Number.isFinite(loose) && loose>=0 && counts.every(line=>Number.isFinite(line.count) && line.count>=0 && formats.some(format=>format.id===line.id))
  const total=counts.reduce((sum,line)=>sum+line.count*(formats.find(format=>format.id===line.id)?.size || 0),loose)
  return {counts,loose,total,valid:valid && Number.isFinite(total)}
}

export function stockFormatSummary(row) {
  if (!row.formats) return `${displayQuantity(row.quantity)} ${row.unit} · formats non renseignés`
  const parts=uniqueStockFormats(row.formats.formats).filter(format=>Number(format.count)>0).map(format=>`${displayQuantity(format.count)} × ${format.label}`)
  if (Number(row.formats.loose)>0) parts.push(`${displayQuantity(row.formats.loose)} ${row.unit} en complément`)
  return parts.length ? parts.join(' + ') : `0 ${row.unit}`
}

export function stockEntryStatus(row) {
  if (!row.formats) return 'Formats à vérifier'
  if (row.kind==='purchase' && !(Number(row.price)>0)) return 'Montant à vérifier'
  if (row.kind==='inventory' && row.expected==null) return 'Stock théorique indisponible'
  if (row.kind==='inventory' && Math.abs(Number(row.variance))>=0.001) return 'Écart à examiner'
  return 'Saisie complète'
}

export async function fetchStockEntries(from,to,kind='all',offset=0,limit=50) {
  const {data,error}=await supabase.rpc('get_employee_stock_entries',{p_from:from,p_to:to,p_kind:kind,p_offset:offset,p_limit:limit})
  if (error) throw error
  return data || {rows:[],total:0}
}

export async function fetchInventoryDate(date) {
  const rows=[]
  let page
  do {
    page=await fetchStockEntries(date,date,'inventory',rows.length,1000)
    rows.push(...page.rows)
  } while (rows.length<page.total && page.rows.length)
  return rows
}

export function useStockSubmission(rpc,onSuccess) {
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const [uncertain,setUncertain]=useState(false)
  const lock=useRef(false)
  const pending=useRef(null)
  async function submit(values) {
    if (lock.current) return
    pending.current=pending.current || {...values,p_request_id:crypto.randomUUID()}
    lock.current=true; setSaving(true); setError('')
    let confirmed=false
    try {
      const {error:saveError}=await supabase.rpc(rpc,pending.current)
      if (saveError) {
        if (saveError.code) {pending.current=null;setUncertain(false);setError(saveError.message);return}
        throw saveError
      }
      pending.current=null;setUncertain(false);confirmed=true
    } catch (_) {
      setUncertain(true)
      setError('Réponse non reçue. Réessayez le même enregistrement pour vérifier son résultat.')
    } finally {lock.current=false;setSaving(false)}
    if (confirmed) await onSuccess()
  }
  return {saving,error,uncertain,submit}
}
