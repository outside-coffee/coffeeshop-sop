import { useState } from 'react'
import './Caisse.css'

// Catalogue de démonstration issu de la carte, à valider avant usage réel.
const PRODUCTS = [
  { id: 'espresso', name: 'Espresso', category: 'Cafés', price: 3500 },
  { id: 'double', name: 'Double espresso', category: 'Cafés', price: 4500 },
  { id: 'frappe', name: 'Frappuccino Speculoos', category: 'Boissons fraîches', price: 8500 },
  { id: 'citron', name: 'Citronnade', category: 'Boissons fraîches', price: 5500 },
  { id: 'white', name: 'White Speculoos', category: 'Cookies', price: 7000 },
  { id: 'bomb', name: 'Choco Bomb', category: 'Cookies', price: 7000 },
  { id: 'pistache', name: 'Choco Pistachio', category: 'Cookies', price: 7500 },
  { id: 'nutella', name: 'Nutella Street', category: 'Cookies', price: 7000 },
]
const money = value => `${(value / 1000).toLocaleString('fr-TN', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} DT`

export default function Caisse() {
  const [cart, setCart] = useState([])
  const [category, setCategory] = useState('Tous')
  const [search, setSearch] = useState('')
  const [service, setService] = useState('Sur place')
  const [payment, setPayment] = useState('Espèces')
  const [received, setReceived] = useState('')
  const [receipt, setReceipt] = useState(null)
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const cash = Math.round(Number(received.replace(',', '.')) * 1000)
  const canPay = cart.length > 0 && (payment !== 'Espèces' || (received.trim() !== '' && Number.isFinite(cash) && cash >= total))

  function change(product, delta) {
    setReceipt(null)
    setCart(previous => {
      const existing = previous.find(item => item.id === product.id)
      if (!existing) return delta > 0 ? [...previous, { ...product, quantity: 1 }] : previous
      return previous.map(item => item.id === product.id ? { ...item, quantity: item.quantity + delta } : item).filter(item => item.quantity > 0)
    })
  }

  function checkout() {
    if (!canPay) return
    setReceipt({ items: cart, total, service, payment, change: payment === 'Espèces' ? cash - total : 0 })
    setCart([])
    setReceived('')
  }

  return <div className="pos-page">
    <header><h1>Caisse <span className="pos-test">Test</span></h1><p>Simulation uniquement · Catalogue de démonstration · Aucun paiement réel</p></header>
    {receipt && <section className="pos-receipt" role="status">
      <h2>Ticket de test terminé</h2>
      <p>{receipt.service} · {receipt.payment}</p>
      {receipt.items.map(item => <div key={item.id}>{item.quantity} × {item.name} — {money(item.price * item.quantity)}</div>)}
      <p><strong>Total {money(receipt.total)}</strong>{receipt.payment === 'Espèces' && ` · Monnaie ${money(receipt.change)}`}</p>
      <button className="btn" onClick={() => setReceipt(null)}>Fermer le ticket</button>
    </section>}
    <div className="pos-layout">
      <section aria-label="Produits">
        <input className="form-input" aria-label="Rechercher un produit" placeholder="Rechercher un café, un cookie…" value={search} onChange={event => setSearch(event.target.value)} />
        <div className="pos-categories">{['Tous', 'Cafés', 'Boissons fraîches', 'Cookies'].map(value => <button key={value} aria-pressed={category === value} className={`btn ${category === value ? 'btn-primary' : ''}`} onClick={() => setCategory(value)}>{value}</button>)}</div>
        <div className="pos-products">{PRODUCTS.filter(product => (category === 'Tous' || category === product.category) && product.name.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map(product => <button className="pos-product" key={product.id} onClick={() => change(product, 1)}><span>{product.name}</span><strong>{money(product.price)}</strong><small>+ Ajouter</small></button>)}</div>
        {!PRODUCTS.some(product => (category === 'Tous' || category === product.category) && product.name.toLocaleLowerCase().includes(search.toLocaleLowerCase())) && <p>Aucun produit trouvé.</p>}
      </section>
      <section className="pos-cart" aria-label="Panier">
        <h2>Commande</h2>
        <label>Service<select className="form-input" value={service} onChange={event => setService(event.target.value)}><option>Sur place</option><option>À emporter</option></select></label>
        {!cart.length && <p className="pos-empty">Touchez un produit pour commencer.</p>}
        {cart.map(item => <div className="pos-line" key={item.id}><div><strong>{item.name}</strong><div>{money(item.price * item.quantity)}</div></div><div className="pos-quantity"><button aria-label={`Retirer un ${item.name}`} onClick={() => change(item, -1)}>−</button><span>{item.quantity}</span><button aria-label={`Ajouter un ${item.name}`} onClick={() => change(item, 1)}>+</button></div></div>)}
        {!!cart.length && <button className="btn" onClick={() => { if (window.confirm('Vider cette commande de test ?')) { setCart([]); setReceived('') } }}>Vider le panier</button>}
        <div className="pos-total"><span>Total</span><strong>{money(total)}</strong></div>
        <label>Paiement<select className="form-input" value={payment} onChange={event => setPayment(event.target.value)}><option>Espèces</option><option>Carte (simulation)</option></select></label>
        {payment === 'Espèces' && <label>Montant reçu (DT)<input className="form-input" inputMode="decimal" placeholder="0,000" value={received} onChange={event => setReceived(event.target.value)} /></label>}
        {payment === 'Espèces' && cart.length > 0 && received !== '' && <p>{Number.isFinite(cash) && cash >= total ? `Monnaie à rendre ${money(cash - total)}` : 'Le montant reçu doit couvrir le total.'}</p>}
        <button className="btn btn-primary pos-pay" disabled={!canPay} onClick={checkout}>Valider le ticket de test</button>
        <small>Les tickets disparaissent en quittant cette page.</small>
      </section>
    </div>
  </div>
}
