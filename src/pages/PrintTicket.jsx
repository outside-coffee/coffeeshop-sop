import { createPortal } from 'react-dom'
import { promotionLabel } from '../lib/caissePromotions'
import './PrintTicket.css'
const money=value=>`${(value/1000).toFixed(3)} DT`
export default function PrintTicket({ticket,paper=80}) {
  if(!ticket) return null
  return createPortal(<article className="pos-print-ticket" style={{width:paper===58?'52mm':'72mm'}}>
    <header><h1>Outside</h1><p>YOUR EVERYDAY ESCAPE</p><strong>TICKET DE TEST · NON FISCAL</strong><p>#{ticket.number} · {ticket.occurredAt?new Date(ticket.occurredAt).toLocaleString('fr-TN',{timeZone:'Africa/Tunis'}):ticket.time}</p><p>{ticket.operator || 'Caisse Outside'} · {ticket.service}</p></header>
    <table><thead><tr><th>Article</th><th>Total</th></tr></thead><tbody>{ticket.items.map(item=><tr key={item.id}><td>{item.quantity} × {item.name}<small>{money(item.price)} / unité</small></td><td>{money(item.price*item.quantity)}</td></tr>)}</tbody></table>
    {!!ticket.discount && <><p className="pos-print-row"><span>Sous-total</span><span>{money(ticket.subtotal)}</span></p><p>{promotionLabel(ticket.promo)}</p><p className="pos-print-row"><span>Remise</span><span>−{money(ticket.discount)}</span></p></>}
    <p className="pos-print-row pos-print-total"><strong>Total</strong><strong>{money(ticket.total)}</strong></p><p>{ticket.payment}{ticket.payment==='Espèces' && ` · Rendu ${money(ticket.change)}`}</p>
    {ticket.note && <p>Note : {ticket.note}</p>}<footer>Merci pour votre pause Outside.<br/>Ticket de simulation — aucun paiement réel.</footer>
  </article>,document.body)
}
