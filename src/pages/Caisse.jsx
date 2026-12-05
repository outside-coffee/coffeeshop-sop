import { useEffect, useState, useRef } from 'react'
import { Coffee, Search, ShoppingBag, Receipt, Plus, Minus, X, Banknote, CreditCard, Trash2, Edit2 } from 'lucide-react'
import './Caisse.css'
import PrintTicket from './PrintTicket'
import { promotionTotals, promotionLabel } from '../lib/caissePromotions'
import outsideLogo from '../assets/outside-logo.png'
import outsideSymbol from '../assets/outside-symbol.png'
import LoyaltyPanel from './LoyaltyPanel'
import CustomerCardScanner from './CustomerCardScanner'
import { earnedPoints, enqueueLoyalty } from '../lib/loyalty'
import { useAuth } from '../hooks/useAuth'
import { OFFLINE_ACCESS, CATALOGUE_CACHE, readLocal, saveLocal, prepareOffline } from '../lib/caisseOffline'
import { supabase } from '../lib/supabase'
import { buildProductAliasMap } from '../lib/productAliases'
import { rankProducts } from '../lib/caisseRanking'
import { format, parseISO, subDays } from 'date-fns'

const money = value => `${(value / 1000).toLocaleString('fr-TN', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} DT`

const FAMILY_COLORS = ['#dbe9e3','#eee0cf','#e4dff0','#f0dfda','#dbe7f0','#ece8c9','#d5e8e8','#efdae3','#e5e9d8','#dfdcce','#dce0f0','#e8d5c7']
function familyColor(category, products) {
  const families = [...new Set(products.map(product => product.category))].sort()
  return FAMILY_COLORS[Math.max(0, families.indexOf(category)) % FAMILY_COLORS.length]
}

export default function Caisse() {
  const { profile } = useAuth()
  const [offlineStatus, setOfflineStatus] = useState(navigator.onLine ? 'Préparation hors connexion…' : 'Hors connexion · catalogue enregistré')
  useEffect(() => {
    if (!profile || profile.actif === false || !['admin', 'manager', 'barista', 'cashier'].includes(profile.role)) return
    saveLocal(OFFLINE_ACCESS, { id: profile.id, operator:profile.name, shift:profile.caisse_shift })
    prepareOffline().then(() => setOfflineStatus('Prête hors connexion')).catch(() => setOfflineStatus('Hors connexion non préparé · réouvrez la page en ligne'))
  }, [profile])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [rankingNotice, setRankingNotice] = useState('')

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        if (!navigator.onLine) {
          const cached = readLocal(CATALOGUE_CACHE, null)
          if (!cached?.products?.length) throw new Error('Catalogue absent')
          setProducts(cached.products)
          setRankingNotice(`Catalogue enregistré le ${new Date(cached.savedAt).toLocaleString('fr-TN')} · classement conservé`)
          return
        }
        const rows = []
        let offset = 0
        while (true) {
          const { data, error: loadError } = await supabase.from('produits')
            .select('id,id_produit,nom_produit,famille,prix')
            .eq('actif', true).order('id_produit').range(offset, offset + 499)
          if (loadError) throw loadError
          if (cancelled) return
          rows.push(...(data || []))
          if (!data || data.length < 500) break
          offset += 500
        }
        if (rows.some(product => !product.id_produit) || new Set(rows.map(product => product.id_produit)).size !== rows.length) {
          throw new Error('Identifiants du catalogue invalides')
        }
        const catalogue = rows.map(product => ({
          id: product.id_produit,
          name: product.nom_produit || product.id_produit || 'Produit sans nom',
          category: product.famille?.trim() || 'Autres',
          price: product.prix == null ? null : Math.round(Number(product.prix) * 1000),
        }))
        let sorted = catalogue
        const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Tunis', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
        const part = name => parts.find(value => value.type === name).value
        const dateTo = `${part('year')}-${part('month')}-${part('day')}`
        const dateFrom = format(subDays(parseISO(dateTo), 6), 'yyyy-MM-dd')
        try {
          const { data: aliases, error: aliasError } = await supabase.from('produit_aliases')
            .select('alias,nom_produit,actif').eq('actif', true)
          if (aliasError) throw aliasError
          const sales = []
          let salesOffset = 0
          while (true) {
            const { data, error: salesError } = await supabase.from('transaction_line')
              .select('produit,qte,numtable,date_vente').gte('date_vente', dateFrom).lte('date_vente', dateTo)
              .order('line_id').range(salesOffset, salesOffset + 499)
            if (salesError) throw salesError
            if (cancelled) return
            sales.push(...(data || []))
            if (!data || data.length < 500) break
            salesOffset += 500
          }
          sorted = rankProducts(catalogue, sales, buildProductAliasMap(aliases || []))
          if (!cancelled) setRankingNotice(`Les plus vendus du ${dateFrom.split('-').reverse().join('/')} au ${dateTo.split('-').reverse().join('/')} · quantités chargées`)
        } catch (_) {
          sorted = [...catalogue].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
          if (!cancelled) setRankingNotice('Classement des ventes indisponible · ordre alphabétique')
        }
        if (!cancelled) {
          setProducts(sorted)
          if (!saveLocal(CATALOGUE_CACHE, { products: sorted, savedAt: new Date().toISOString() })) setOfflineStatus('Stockage local indisponible')
        }
      } catch (_) {
        if (!cancelled) {
          const cached = readLocal(CATALOGUE_CACHE, null)
          if (cached?.products?.length) {
            setProducts(cached.products)
            setRankingNotice(`Connexion indisponible · catalogue du ${new Date(cached.savedAt).toLocaleString('fr-TN')}`)
          } else setError('Impossible de charger le catalogue Outside. Une première connexion est nécessaire.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [attempt])

  if (loading) return <div className="pos-page" role="status">Chargement du catalogue Outside…</div>
  if (error) return <div className="pos-page"><p role="alert">{error}</p><button className="btn btn-primary" onClick={() => setAttempt(value => value + 1)}>Réessayer</button></div>
  if (!products.length) return <div className="pos-page">Aucun produit actif dans le catalogue Outside.</div>
  return <CaisseView products={products} rankingNotice={rankingNotice} offlineStatus={offlineStatus} operator={profile?.name || readLocal(OFFLINE_ACCESS, {}).operator} />
}

export function CaisseView({ products, rankingNotice, offlineStatus, operator }) {
  const storageKey = `outside-caisse-session-v1-${readLocal(OFFLINE_ACCESS, {}).id || 'local'}`
  const [saved] = useState(() => readLocal(storageKey, {}))
  const [storageError, setStorageError] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const [cart, setCart] = useState(saved.cart || [])
  const [category, setCategory] = useState('Tous')
  const [search, setSearch] = useState('')
  const [service, setService] = useState(saved.service || 'Sur place')
  const [note, setNote] = useState(saved.note || '')
  const [promo, setPromo] = useState(saved.promo || null)
  const [promoOpen, setPromoOpen] = useState(false)
  const [promoDraft, setPromoDraft] = useState({type:'percent',value:'',scope:'all',label:''})
  const [promoError, setPromoError] = useState('')
  const [paper, setPaper] = useState(()=>readLocal('outside-caisse-paper-v1',80))
  const [payment, setPayment] = useState('Espèces')
  const [received, setReceived] = useState('')
  const [payOpen, setPayOpen] = useState(false)
  const [history, setHistory] = useState(saved.history || [])
  const [view, setView] = useState('Produits')
  const [receipt, setReceipt] = useState(null)
  const [editingNumber, setEditingNumber] = useState(saved.editingNumber ?? null)
  const [nextNumber, setNextNumber] = useState(saved.nextNumber || 1)
  const [scanOpen, setScanOpen] = useState(false)
  const [customerName, setCustomerName] = useState('')
  const [customerId, setCustomerId] = useState(saved.customerId || null)
  const [pointsStep, setPointsStep] = useState(saved.pointsStep || 1000)
  const [loyaltyOutbox, setLoyaltyOutbox] = useState(saved.loyaltyOutbox || [])
  const [syncError, setSyncError] = useState('')
  const [syncAttempt, setSyncAttempt] = useState(0)
  const [crmRefresh, setCrmRefresh] = useState(0)
  const syncingLoyalty = useRef(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const {subtotal,discount,total,valid:validPromo} = promotionTotals(cart,promo)
  const validCash = /^\d+(?:[.,]\d{1,3})?$/.test(received.trim())
  const cash = validCash ? Math.round(Number(received.replace(',', '.')) * 1000) : 0
  const canPay = cart.length > 0 && validPromo && (payment === 'Carte' || (validCash && cash >= total))
  const visible = products.filter(product => (category === 'Tous' || category === product.category) && product.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()))

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update) }
  }, [])
  useEffect(() => {
    setStorageError(!saveLocal(storageKey, { cart, history, note, service, nextNumber, editingNumber, customerId, pointsStep, loyaltyOutbox, promo }))
  }, [storageKey, cart, history, note, service, nextNumber, editingNumber, customerId, pointsStep, loyaltyOutbox, promo])

  useEffect(() => {
    if (!online || !loyaltyOutbox.length || storageError || syncingLoyalty.current) return
    syncingLoyalty.current = true
    const entry = loyaltyOutbox[0]
    async function sync() {
      try {
        const { error } = await supabase.from('loyalty_test_tickets').upsert(entry, { onConflict: 'id' })
        if (error) throw error
        if (mounted.current) {
          setLoyaltyOutbox(previous => previous.filter(item => item !== entry))
          setSyncError(''); setCrmRefresh(value => value + 1)
          setSyncAttempt(value => value + 1)
        }
      } catch (_) { if (mounted.current) setSyncError('Fidélité non synchronisée. Les opérations restent sur cet appareil.') }
      finally { syncingLoyalty.current = false }
    }
    sync()
  }, [online, loyaltyOutbox, syncAttempt, storageError])

  useEffect(() => { if (!online) setScanOpen(false) }, [online])
  useEffect(() => { if (!cart.length) setPromo(null) }, [cart.length])

  function change(product, delta) {
    setCart(previous => {
      const existing = previous.find(item => item.id === product.id)
      if (!existing) return delta > 0 ? [...previous, { ...product, quantity: 1 }] : previous
      return previous.map(item => item.id === product.id ? { ...item, quantity: item.quantity + delta } : item).filter(item => item.quantity > 0)
    })
  }
  function clearOrder() {
    setCart([])
    setNote('')
    setReceived('')
    setEditingNumber(null)
    setCustomerId(null)
    setCustomerName('')
    setPromo(null)
  }
  function numberOrder() {
    setNextNumber(value => value + 1)
    return nextNumber
  }
  function checkout() {
    if (!canPay) return
    const original = history.find(ticket => ticket.number === editingNumber)
    const ticket = { loyaltyId: original?.loyaltyId || (customerId ? crypto.randomUUID() : null), customerId, pointsStep, occurredAt: original?.occurredAt || new Date().toISOString(), number: editingNumber ?? numberOrder(), items: cart, total, subtotal, discount, promo, operator:original?.operator || operator || 'Caisse Outside', service, note, payment,
      change: payment === 'Espèces' ? cash - total : 0,
      time: original?.time || new Date().toLocaleTimeString('fr-TN', { hour: '2-digit', minute: '2-digit' }) }
    setHistory(previous => editingNumber === null ? [ticket, ...previous] : previous.map(item => item.number === editingNumber ? ticket : item))
    setLoyaltyOutbox(previous => enqueueLoyalty(previous, ticket))
    setReceipt(ticket)
    setPayOpen(false)
    clearOrder()
  }
  function editTicket(ticket) {
    if (cart.length || editingNumber !== null) return
    setCart(ticket.items.map(item => ({ ...item })))
    setService(ticket.service)
    setNote(ticket.note || '')
    setCustomerName('')
    setCustomerId(ticket.customerId || null)
    setPointsStep(ticket.pointsStep || 1000)
    setPromo(ticket.promo || null)
    setEditingNumber(ticket.number)
    setReceipt(null)
    setView('Produits')
  }
  function deleteTicket(ticket) {
    if (!window.confirm(`Supprimer le ticket de test #${ticket.number} ?`)) return
    setHistory(previous => previous.filter(item => item.number !== ticket.number))
    setLoyaltyOutbox(previous => enqueueLoyalty(previous, ticket, true))
    if (editingNumber === ticket.number) clearOrder()
    setReceipt(null)
  }
  function applyPromotion() {
    if (!promotionTotals(cart,promoDraft).valid) {setPromoError('Indiquez une remise valide, sans dépasser le montant des produits concernés.');return}
    setPromo({...promoDraft});setPromoError('');setPromoOpen(false)
  }
  function openPayment() {
    setReceived('')
    setPayment('Espèces')
    setPayOpen(true)
  }
  return <div className="pos-page">
    <header className="pos-header">
      <div className="pos-brand"><div><h1 className="pos-brand-heading">Outside coffee shop</h1><img className="pos-brand-logo" src={outsideLogo} alt="Outside"/><p>Caisse comptoir <span className="pos-test">Mode test</span></p></div></div>
      <div className="pos-session"><strong>{history.length} ticket{history.length !== 1 ? 's' : ''}</strong></div>
    </header>
    {operator && <p className="pos-connection">{operator}</p>}
    <p className="pos-notice">Simulation · Catalogue Outside · Tickets de test enregistrés sur cet appareil</p>
    <p className="pos-connection" role="status">{online ? offlineStatus : 'Hors connexion · mode local'}</p>{storageError && <p role="alert">Sauvegarde locale impossible. Gardez cette page ouverte.</p>}
    <nav className="pos-tabs" aria-label="Vues caisse">{[{name:'Produits',icon:Coffee},{name:'Tickets',icon:Receipt,count:history.length},{name:'Clients',icon:CreditCard}].map(tab => <button key={tab.name} aria-pressed={view===tab.name} className={view===tab.name?'active':''} onClick={()=>setView(tab.name)}><tab.icon size={18}/>{tab.name}{tab.count > 0 && <span>{tab.count}</span>}</button>)}</nav>
    {!!loyaltyOutbox.length && <p className="pos-connection" role="status">{loyaltyOutbox.length} opération(s) fidélité à synchroniser. {syncError}{syncError && <button className="btn" disabled={!online} onClick={()=>setSyncAttempt(value=>value+1)}>Réessayer la synchronisation</button>}</p>}
    <div className="pos-layout">
      <section className="pos-catalogue" aria-label={view}>
        {view === 'Clients' && <LoyaltyPanel online={online} onScan={()=>setScanOpen(true)} refreshKey={crmRefresh} onSelect={client=>{setCustomerId(client.id);setCustomerName(client.name);setView('Produits')}} />}
        {view === 'Produits' && <>
          <div className="pos-search"><Search size={20}/><input aria-label="Rechercher un produit" placeholder="Un café, une boisson, un cookie…" value={search} onChange={event=>setSearch(event.target.value)}/>{search && <button aria-label="Effacer la recherche" onClick={()=>setSearch('')}><X size={18}/></button>}</div>
          <div className="pos-categories">{['Tous', ...Array.from(new Set(products.map(product => product.category))).sort()].map(value=><button key={value} aria-pressed={category===value} style={{ '--family-color': familyColor(value, products) }} className={category===value?'active':''} onClick={()=>setCategory(value)}>{value}</button>)}</div>
          <p className="pos-notice" role="status">{rankingNotice}</p>
          <div className="pos-products">{visible.map(product=>{const quantity=cart.find(item=>item.id===product.id)?.quantity; return <button className={`pos-product ${product.category==='COOKIESIDE'?'cookie':product.category.includes('HOT') || product.category==='CLASSIC COFFEE'?'coffee':'fresh'}`} style={{ '--family-color': familyColor(product.category, products) }} key={product.id} disabled={!Number.isSafeInteger(product.price) || product.price <= 0} onClick={()=>change(product,1)}>
            <div className="pos-product-top"><span>{product.category}</span>{quantity ? <b>{quantity}</b> : <Plus size={19}/>}</div>
            <strong>{product.name}</strong><span className="pos-price">{Number.isSafeInteger(product.price) && product.price > 0 ? money(product.price) : 'Prix à renseigner'}</span>
          </button>})}</div>
          {!visible.length && <div className="pos-empty">Aucun produit trouvé.</div>}
        </>}
        {view==='Tickets' && <><h2>Tickets de test</h2>{!history.length && <div className="pos-empty"><Receipt size={32}/><p>Les tickets validés apparaîtront ici.</p></div>}{history.map(ticket=><button className="pos-order-card pos-ticket-button" key={ticket.number} onClick={()=>setReceipt(ticket)}><span><strong>Ticket #{ticket.number}</strong><small>{ticket.time} · {ticket.service} · {ticket.payment}</small></span><strong>{money(ticket.total)}</strong><Receipt size={20}/></button>)}</>}
      </section>
      <aside id="pos-cart" className="pos-cart" aria-label="Panier">
        <div className="pos-cart-title"><div><small>COMMANDE EN COURS</small><h2>{editingNumber === null ? 'Nouvelle commande' : `Modifier le ticket #${editingNumber}`}</h2></div><ShoppingBag size={24}/></div>
        {editingNumber !== null && <button className="btn" onClick={clearOrder}>Annuler la modification</button>}
        <div className="pos-loyalty"><button className="btn" disabled={!online} onClick={()=>setScanOpen(true)}>Scanner une carte</button><button className="btn" onClick={()=>setView('Clients')}>{customerId ? `${customerName || 'Client fidélité rattaché'} · changer` : 'Ajouter un client fidélité'}</button>{customerId && <><button className="btn" onClick={()=>setCustomerId(null)}>Retirer le client</button><p>{earnedPoints(total,pointsStep)} points de test sur ce ticket</p></>}
        <details><summary>Barème de test</summary><label>DT pour 1 point<input aria-label="DT pour 1 point" type="number" min="0.1" max="100" step="0.1" value={pointsStep/1000} onChange={event=>{const value=Math.round(Number(event.target.value)*1000);if(value>=100 && value<=100000)setPointsStep(value)}}/></label><small>Arrondi inférieur par ticket · récompenses à définir</small></details></div>
        <div className="pos-service">{['Sur place','À emporter'].map(value=><button key={value} aria-pressed={service===value} className={service===value?'active':''} onClick={()=>setService(value)}>{value}</button>)}</div>
        {!cart.length && <div className="pos-empty"><Coffee size={36}/><p>Prêt pour la prochaine commande.</p><small>Touchez un produit pour l’ajouter.</small></div>}
        <div className="pos-lines">{cart.map(item=><div className="pos-line" key={item.id}><div><strong>{item.name}</strong><small>{money(item.price)} / unité</small><div className="pos-quantity"><button aria-label={`Retirer un ${item.name}`} onClick={()=>change(item,-1)}><Minus size={16}/></button><span>{item.quantity}</span><button aria-label={`Ajouter un ${item.name}`} onClick={()=>change(item,1)}><Plus size={16}/></button></div></div><strong>{money(item.price*item.quantity)}</strong></div>)}</div>
        {!!cart.length && <><label className="pos-note">Note pour la préparation<input placeholder="Ex. sans sucre, café allongé…" maxLength={200} value={note} onChange={event=>setNote(event.target.value)}/></label><div className="pos-order-actions"><button aria-label="Vider la commande" onClick={()=>{if(window.confirm('Vider cette commande ?')) clearOrder()}}><Trash2 size={16}/></button></div></>}
        <div className="pos-checkout">{!!cart.length && <div className="pos-promotion"><button className="btn" onClick={()=>{setPromoDraft(promo || {type:'percent',value:'',scope:'all',label:''});setPromoError('');setPromoOpen(true)}}>{promo?'Modifier la promo':'Appliquer une promo'}</button>{promo && <><p>{promotionLabel(promo)}</p><button className="btn" onClick={()=>setPromo(null)}>Retirer la promo</button></>}{!validPromo && <p role="alert">La remise dépasse les produits concernés. Modifiez ou retirez la promo.</p>}</div>}{!!discount && <><p className="pos-price-row"><span>Sous-total</span><span>{money(subtotal)}</span></p><p className="pos-price-row"><span>Remise</span><span>−{money(discount)}</span></p></>}<div className="pos-total"><span>Total</span><strong>{money(total)}</strong></div><button className="pos-pay" disabled={!cart.length || !validPromo} onClick={openPayment}>{editingNumber === null ? 'Encaisser en test' : 'Enregistrer la modification'} <span>{money(total)}</span></button></div>
      </aside>
    </div>
    {!!cart.length && <button className="pos-mobile-cart" onClick={() => document.getElementById('pos-cart')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><ShoppingBag size={18}/><span>Voir le panier · {cart.reduce((sum, item) => sum + item.quantity, 0)} articles</span><strong>{money(total)}</strong></button>}
    {scanOpen && online && <CustomerCardScanner onClose={()=>setScanOpen(false)} onSelect={client=>{setCustomerId(client.id);setCustomerName(client.name);setScanOpen(false);setView('Produits')}}/>}
    {promoOpen && <div className="pos-overlay"><section className="pos-dialog" role="dialog" aria-modal="true" aria-labelledby="pos-promo-title"><button className="pos-close" aria-label="Fermer la promotion" onClick={()=>setPromoOpen(false)}><X/></button><h2 id="pos-promo-title">Promotion</h2><label className="pos-note">Nom de la promo<input maxLength={60} value={promoDraft.label} onChange={e=>setPromoDraft({...promoDraft,label:e.target.value})}/></label><label className="pos-note">Type de remise<select value={promoDraft.type} onChange={e=>setPromoDraft({...promoDraft,type:e.target.value})}><option value="percent">Pourcentage (%)</option><option value="amount">Montant (DT)</option></select></label><label className="pos-note">Valeur de la remise<input inputMode="decimal" value={promoDraft.value} onChange={e=>setPromoDraft({...promoDraft,value:e.target.value})}/></label><label className="pos-note">Produits concernés<select value={promoDraft.scope} onChange={e=>setPromoDraft({...promoDraft,scope:e.target.value})}><option value="all">Tout le ticket</option>{[...new Set(cart.map(item=>item.category))].sort().map(family=><option key={family} value={family}>{family}</option>)}</select></label>{promoError && <p role="alert">{promoError}</p>}<button className="pos-pay" onClick={applyPromotion}>Appliquer la promotion</button></section></div>}
    {payOpen && <div className="pos-overlay"><section className="pos-dialog" role="dialog" aria-modal="true" aria-labelledby="pos-pay-title"><button className="pos-close" aria-label="Fermer le paiement" onClick={()=>setPayOpen(false)}><X/></button><small>ENCAISSEMENT SIMULÉ</small><h2 id="pos-pay-title">{money(total)}</h2><div className="pos-payment-types">{[{name:'Espèces',icon:Banknote},{name:'Carte',icon:CreditCard}].map(method=><button key={method.name} aria-pressed={payment===method.name} className={payment===method.name?'active':''} onClick={()=>setPayment(method.name)}><method.icon/>{method.name}</button>)}</div>
      {payment==='Espèces' && <><label className="pos-note">Montant reçu (DT)<input autoFocus inputMode="decimal" placeholder="0,000" value={received} onChange={event=>setReceived(event.target.value)}/></label><div className="pos-cash-shortcuts">{[...new Set([total,...[10000,20000,50000].filter(amount=>amount>=total)])].map(amount=><button key={amount} onClick={()=>setReceived((amount/1000).toFixed(3))}>{amount===total?'Exact':money(amount)}</button>)}</div><p role="status">{received && !canPay?'Saisissez un montant valide couvrant le total.':`Monnaie à rendre ${money(Math.max(0,cash-total))}`}</p></>}
      <button className="pos-pay" disabled={!canPay} onClick={checkout}>{editingNumber === null ? 'Valider le paiement de test' : 'Confirmer la modification'}</button></section></div>}
    {receipt && <div className="pos-overlay"><section className="pos-dialog pos-receipt" role="dialog" aria-modal="true" aria-labelledby="pos-receipt-title"><button className="pos-close" aria-label="Fermer le ticket" onClick={()=>setReceipt(null)}><X/></button><img className="pos-receipt-logo" src={outsideSymbol} alt="Outside"/><h2 id="pos-receipt-title">Outside · Ticket #{receipt.number}</h2><p>{receipt.customerId ? `${earnedPoints(receipt.total,receipt.pointsStep)} points de test · client rattaché` : 'Sans client fidélité'}</p><p>TEST · {receipt.time} · {receipt.service}</p>{receipt.items.map(item=><div className="pos-receipt-line" key={item.id}><span>{item.quantity} × {item.name}</span><strong>{money(item.price*item.quantity)}</strong></div>)}{receipt.note && <p>{receipt.note}</p>}{!!receipt.discount && <><p className="pos-price-row"><span>Sous-total</span><span>{money(receipt.subtotal)}</span></p><p>{promotionLabel(receipt.promo)}</p><p className="pos-price-row"><span>Remise</span><span>−{money(receipt.discount)}</span></p></>}<div className="pos-total"><span>Total</span><strong>{money(receipt.total)}</strong></div><p>{receipt.payment}{receipt.payment==='Espèces' && ` · Monnaie ${money(receipt.change)}`}</p><p>{receipt.operator || operator}</p><div className="pos-print-controls"><label>Papier<select aria-label="Format papier" value={paper} onChange={e=>{const width=Number(e.target.value);setPaper(width);saveLocal('outside-caisse-paper-v1',width)}}><option value="80">80 mm</option><option value="58">58 mm</option></select></label><button className="btn" onClick={()=>window.print()}>Imprimer le ticket</button></div><div className="pos-ticket-actions"><button className="btn" disabled={cart.length > 0 || editingNumber !== null} onClick={() => editTicket(receipt)}><Edit2 size={16}/>Modifier le ticket</button><button className="btn" onClick={() => deleteTicket(receipt)}><Trash2 size={16}/>Supprimer le ticket</button></div>{(cart.length > 0 || editingNumber !== null) && <p>Terminez ou annulez la commande en cours pour modifier un ticket.</p>}<button className="pos-pay" onClick={()=>setReceipt(null)}>Retour à la caisse</button></section></div>}
    {receipt && <PrintTicket ticket={receipt} paper={paper}/>}
  </div>
}
