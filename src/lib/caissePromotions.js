export function promotionTotals(items, promo) {
  const subtotal = items.reduce((sum,item)=>sum+item.price*item.quantity,0)
  if (!promo) return { subtotal, discount:0, total:subtotal, valid:true }
  const basis = items.filter(item=>promo.scope==='all' || item.category===promo.scope).reduce((sum,item)=>sum+item.price*item.quantity,0)
  const text = String(promo.value).trim().replace(',','.')
  const value = Number(text)
  const validNumber = /^\d+(?:\.\d{1,3})?$/.test(text) && Number.isFinite(value)
  const discount = promo.type==='percent' ? Math.round(basis*value/100) : Math.round(value*1000)
  const valid = validNumber && ['percent','amount'].includes(promo.type) && value>0 && (promo.type!=='percent' || value<=100) && Number.isSafeInteger(discount) && discount<=basis && basis>0
  return { subtotal, discount:valid?discount:0, total:valid?subtotal-discount:subtotal, valid }
}
export function promotionLabel(promo) {
  if(!promo) return ''
  return `${promo.code ? `${promo.code} · ` : ''}${promo.label?.trim() || 'Promotion'} · ${promo.value}${promo.type==='percent'?' %':' DT'}${promo.scope==='all'?'':` · ${promo.scope}`}`
}
