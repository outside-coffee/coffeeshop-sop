import { useState } from 'react'
import { newWalletLink, qrImage } from '../lib/customerWallet'
import './CustomerWallet.css'
import outsideSignature from '../assets/outside-signature.png'
import { supabase } from '../lib/supabase'
import { normalizePhone, loyaltySummary } from '../lib/loyalty'

const money = value => `${(value/1000).toFixed(3)} DT`
export default function LoyaltyPanel({ onSelect, online, refreshKey, onScan }) {
  const [walletLink,setWalletLink] = useState('')
  const [query,setQuery] = useState('')
  const [customers,setCustomers] = useState([])
  const [customer,setCustomer] = useState(null)
  const [tickets,setTickets] = useState([])
  const [form,setForm] = useState(null)
  const [busy,setBusy] = useState(false)
  const [historyLoaded,setHistoryLoaded] = useState(false)
  const [message,setMessage] = useState('')
  const summary = loyaltySummary(tickets)
  async function search(event) {
    event?.preventDefault()
    if (!online || busy) return
    setBusy(true); setMessage(''); setCustomer(null)
    try {
      const safe = query.trim().replace(/[^\p{L}\p{N} +\-]/gu,'').slice(0,80)
      let request = supabase.from('loyalty_customers').select('*').order('name').limit(50)
      if (/^[+\d\s]+$/.test(safe) && safe) request = request.ilike('phone', `%${safe.replace(/\D/g,'')}%`)
      else if (safe.toUpperCase().startsWith('OUT-')) request = request.eq('card_code',safe.toUpperCase())
      else if (safe) request = request.ilike('name',`%${safe}%`)
      const {data,error} = await request
      if(error) throw error
      setCustomers(data || [])
      if(data?.length === 50) setMessage('50 résultats maximum. Précisez la recherche.')
    } catch (_) { setMessage('CRM indisponible. Réessayez en ligne.') }
    finally { setBusy(false) }
  }
  async function open(client) {
    setBusy(true); setMessage(''); setCustomer(client); setWalletLink(''); setTickets([]); setForm(null); setHistoryLoaded(false)
    try {
      const rows = []
      for(let offset=0;;offset+=500) {
        const {data,error} = await supabase.from('loyalty_test_tickets').select('*').eq('customer_id',client.id).order('occurred_at',{ascending:false}).order('id').range(offset,offset+499)
        if(error) throw error
        rows.push(...(data || [])); if (!data || data.length<500) break
      }
      setTickets(rows); setHistoryLoaded(true)
    } catch (_) { setMessage('Historique indisponible : les points affichés ne sont pas confirmés.') }
    finally { setBusy(false) }
  }
  async function save(event) {
    event.preventDefault()
    if(busy || !online) return
    setBusy(true); setMessage('')
    try {
      const payload = {name:form.name.trim(),phone:normalizePhone(form.phone),marketing_opt_in:form.marketing}
      if (!payload.name) throw new Error('Indiquez le prénom ou le nom du client.')
      const request = form.id ? supabase.from('loyalty_customers').update(payload).eq('id',form.id) : supabase.from('loyalty_customers').insert({...payload,enrollment_accepted:form.accepted})
      const {data,error} = await request.select().single()
      if(error) { if(error.code==='23505') throw new Error('Ce téléphone possède déjà une carte. Recherchez ce client.'); throw new Error('Enregistrement impossible. Réessayez.') }
      setForm(null); setCustomers([data]); setCustomer(null); onSelect(data)
      setMessage('Client enregistré et rattaché à la commande.')
    } catch(error) { setMessage(error.message) }
    finally {setBusy(false)}
  }
  async function shareCard() {
    if (!window.confirm('Créer un nouveau lien personnel ? Tout ancien lien de ce client cessera de fonctionner.')) return
    setBusy(true);setMessage('')
    try { setWalletLink(await newWalletLink(customer.id,supabase)) }
    catch(e) {setMessage(e.message)} finally {setBusy(false)}
  }
  return <div className="loyalty-panel">
    <h2>Clients & fidélité</h2><p className="pos-notice">Points de test · aucune valeur monétaire · récompenses à définir</p>
    {!online && <p role="status">CRM accessible en ligne. Les tickets déjà rattachés seront synchronisés au retour de la connexion.</p>}
    {onScan && <button className="btn" disabled={!online || busy} onClick={onScan}>Scanner une carte</button>}
    <form className="loyalty-search" onSubmit={search}><input aria-label="Rechercher un client" placeholder="Prénom, téléphone ou code OUT-…" value={query} onChange={e=>setQuery(e.target.value)}/><button className="btn" disabled={!online || busy}>Rechercher</button></form>
    <button className="btn" disabled={!online || busy} onClick={()=>{setCustomer(null);setForm({name:'',phone:'',marketing:false,accepted:false})}}>Nouveau client</button>
    {message && <p role="status">{message}</p>}
    {form && <form className="loyalty-form" onSubmit={save}><h3>{form.id?'Modifier le client':'Créer une carte'}</h3>
      <label>Prénom / nom<input required maxLength={80} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
      <label>Téléphone tunisien<input required inputMode="tel" maxLength={20} value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label>
      {!form.id && <label className="loyalty-check"><input type="checkbox" required checked={form.accepted} onChange={e=>setForm({...form,accepted:e.target.checked})}/>Le client accepte son inscription et l’enregistrement de ses achats pour la fidélité.</label>}
      <label className="loyalty-check"><input type="checkbox" checked={form.marketing} onChange={e=>setForm({...form,marketing:e.target.checked})}/>Le client accepte les communications commerciales (facultatif).</label>
      <button className="btn" disabled={busy || !online}>Enregistrer le client</button><button type="button" className="btn" onClick={()=>setForm(null)}>Annuler</button></form>}
    {!form && customers.map(client=><button key={client.id} className="pos-order-card pos-ticket-button" disabled={!online || busy} onClick={()=>open(client)}><strong>{client.name}</strong><span>+{client.phone}</span></button>)}
    {customer && !form && <section aria-label="Fiche client"><div className="loyalty-card"><img className="loyalty-brand-logo" width="500" height="500" src={outsideSignature} alt="Outside · Your everyday escape"/><h3>{customer.name}</h3><strong>{!historyLoaded?'Indisponible ·':summary.points} points de test</strong><p>{customer.card_code}</p><small>Carte interne · points sans valeur monétaire</small></div>
      <p>{historyLoaded ? `${summary.visits} tickets de test · ${money(summary.total)} · ` : 'Historique non confirmé · '}inscrit le {new Date(customer.joined_at).toLocaleDateString('fr-TN')}</p>
      <div className="pos-ticket-actions"><button className="btn" disabled={!online || busy} onClick={()=>onSelect(customer)}>Rattacher à la commande</button><button className="btn" disabled={!online || busy} onClick={()=>open(customer)}>Actualiser les points</button><button className="btn" disabled={!online || busy} onClick={()=>setForm({id:customer.id,name:customer.name,phone:customer.phone,marketing:customer.marketing_opt_in})}>Modifier la fiche</button></div>
      <button className="btn" disabled={!online || busy} onClick={shareCard}>Créer / remplacer le lien client</button>
      {walletLink && <div className="loyalty-share"><p>Faites scanner ce QR code au client pour ouvrir sa carte personnelle. Ce lien donne accès à ses points.</p><img src={qrImage(walletLink)} alt="QR code du lien personnel client"/><input aria-label="Lien personnel client" readOnly value={walletLink} onFocus={event=>event.target.select()}/><a href={walletLink} target="_blank" rel="noopener noreferrer">Ouvrir la carte client</a><button className="btn" onClick={async()=>{try{await navigator.clipboard.writeText(walletLink);setMessage('Lien copié.')}catch(_){setMessage('Sélectionnez le lien pour le copier.')}}}>Copier le lien</button></div>}
      <p className="pos-notice">{refreshKey > 0 ? 'Après synchronisation d’un ticket, actualisez les points.' : 'Historique des tickets synchronisés.'}</p>
      {tickets.map(ticket=><details key={ticket.id}><summary>{new Date(ticket.occurred_at).toLocaleString('fr-TN')} · #{ticket.ticket_number} · {ticket.voided?'Annulé':`${ticket.points} points`} · {money(ticket.total_millimes)}</summary>{ticket.items.map((item,index)=><p key={index}>{item.quantity} × {item.name}</p>)}</details>)}
    </section>}
  </div>
}
