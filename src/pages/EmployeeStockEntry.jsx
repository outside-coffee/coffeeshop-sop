import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth, hasRole } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'
import { Spinner } from '../components/UI'
import { TabInventaire } from './Stock'

const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone:'Africa/Tunis' }).format(new Date())

export default function EmployeeStockEntry({ mode }) {
  const { user, profile, loading, signOut } = useAuth()
  if (loading) return <Spinner size={32}/>
  if (!user) return <Navigate to="/employes/saisie/connexion" replace />
  if (!hasRole(profile,'barista') || profile?.actif === false) return <p role="alert">Compte non autorisé. <button onClick={signOut}>Se déconnecter</button></p>
  return <div className="employee-entry">
    <header><strong>Outside · Saisie</strong><button className="btn btn-outline" onClick={signOut}>Se déconnecter</button></header>
    <nav aria-label="Saisie employés"><Link className={mode==='achats'?'selected':''} to="/employes/achats">Saisir un achat</Link><Link className={mode==='inventaire'?'selected':''} to="/employes/inventaire">Faire l’inventaire</Link></nav>
    <main><h1>{mode==='achats'?'Saisir un achat':'Faire l’inventaire'}</h1>{mode==='achats'?<PurchaseForm/>:<TabInventaire isManager profile={profile} simple/>}</main>
  </div>
}

function PurchaseForm() {
  const [items,setItems] = useState([])
  const [loading,setLoading] = useState(true)
  const [query,setQuery] = useState('')
  const [form,setForm] = useState({ item:'', qty:'', price:'', supplier:'', date:today() })
  const [saving,setSaving] = useState(false)
  const [error,setError] = useState('')
  const [saved,setSaved] = useState(false)
  const requestId = useRef(crypto.randomUUID())
  const lock = useRef(false)
  const pending = useRef(null)
  const selected = items.find(item=>item.id===form.item)
  const change = (key,value) => { setForm(previous=>({...previous,[key]:value})); setSaved(false) }
  async function load() {
    setLoading(true); setError('')
    const { data,error:loadError } = await supabase.from('stock_items').select('id,name,category,unit').eq('active',true).order('category').order('name')
    if (loadError) setError('Impossible de charger les articles. Réessayez.')
    else setItems(data || [])
    setLoading(false)
  }
  useEffect(()=>{ load() },[])
  async function save(event) {
    event.preventDefault()
    if (lock.current) return
    const values = { p_request_id:requestId.current,p_item_id:form.item,p_qty:Number(form.qty),p_prix:Number(form.price),p_fournisseur:form.supplier.trim() || null,p_date:form.date }
    if (!selected || !Number.isFinite(values.p_qty) || values.p_qty<=0 || form.price==='' || !Number.isFinite(values.p_prix) || values.p_prix<0 || !form.date) {
      setError('Choisissez un article, une quantité positive et un montant total valide.'); return
    }
    // A retry sends the same purchase after a lost response.
    lock.current=true; setSaving(true); setError('')
    pending.current = pending.current || values
    try {
      const { error:saveError } = await supabase.rpc('record_employee_purchase',pending.current)
      if (saveError) {
        if (saveError.code) { pending.current=null; setError('Achat refusé : '+saveError.message); return }
        throw saveError
      }
      requestId.current=crypto.randomUUID(); pending.current=null
      setSaved(true); setForm({item:'',qty:'',price:'',supplier:'',date:today()}); setQuery('')
    } catch (saveError) { setError('Enregistrement non confirmé. Réessayez pour vérifier et enregistrer le même achat une seule fois.') }
    finally { lock.current=false; setSaving(false) }
  }
  if (loading) return <Spinner size={28}/>
  return <form className="card purchase-entry" onSubmit={save}>
    {error && <p role="alert">{error}</p>}
    {saved && <p className="entry-success" role="status">Achat enregistré. Vous pouvez saisir le suivant.</p>}
    {!items.length && <button className="btn" type="button" onClick={load}>Recharger les articles</button>}
    <fieldset disabled={saving || !!pending.current}>
      <label htmlFor="purchase-search">Rechercher un article</label><input id="purchase-search" className="form-input" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Lait, café, sucre…"/>
      <label htmlFor="purchase-item">Article reçu</label><select required id="purchase-item" className="form-select" value={form.item} onChange={event=>change('item',event.target.value)}><option value="">Choisir un article</option>{items.filter(item=>item.id===form.item || item.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(item=><option key={item.id} value={item.id}>{item.name} · {item.unit}</option>)}</select>
      <label htmlFor="purchase-qty">Quantité reçue {selected ? '('+selected.unit+')' : ''}</label><input required id="purchase-qty" className="form-input" type="number" min="0.001" step="any" inputMode="decimal" value={form.qty} onChange={event=>change('qty',event.target.value)}/>
      <label htmlFor="purchase-price">Montant total payé (DT)</label><input required id="purchase-price" className="form-input" type="number" min="0" step="0.001" inputMode="decimal" value={form.price} onChange={event=>change('price',event.target.value)}/>
      <label htmlFor="purchase-date">Date de réception</label><input required id="purchase-date" className="form-input" type="date" value={form.date} onChange={event=>change('date',event.target.value)}/>
      <label htmlFor="purchase-supplier">Fournisseur (facultatif)</label><input id="purchase-supplier" className="form-input" maxLength={200} value={form.supplier} onChange={event=>change('supplier',event.target.value)}/>
    </fieldset>
    <button className="btn btn-primary" type="submit" disabled={saving || !items.length}>{saving?'Enregistrement…':pending.current?'Réessayer le même achat':'Enregistrer l’achat'}</button>
  </form>
}
