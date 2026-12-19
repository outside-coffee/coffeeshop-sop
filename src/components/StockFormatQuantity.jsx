import { displayQuantity, quantityPayload } from '../lib/stockEntryData'

export default function StockFormatQuantity({ item,formats,value,onChange,disabled=false,prefix }) {
  const quantity=quantityPayload(value,formats)
  function setCount(id,count) { onChange({...value,counts:{...value.counts,[id]:count}}) }
  return <div className="stock-format-quantity">
    {formats.map(format=><div className="stock-format-line" key={format.id}>
      <label htmlFor={`${prefix}-format-${format.id}`}><strong>{format.label}</strong><span>{displayQuantity(format.size)} {item.unit}</span></label>
      <div className="stock-counter">
        <button type="button" disabled={disabled} aria-label={`Retirer un ${format.label}`} onClick={()=>setCount(format.id,String(Math.max(0,Number(value.counts[format.id] || 0)-1)))}>−</button>
        <input id={`${prefix}-format-${format.id}`} type="number" min="0" step="any" inputMode="decimal" disabled={disabled} placeholder="0" value={value.counts[format.id] ?? ''} onChange={event=>setCount(format.id,event.target.value)}/>
        <button type="button" disabled={disabled} aria-label={`Ajouter un ${format.label}`} onClick={()=>setCount(format.id,String(Number(value.counts[format.id] || 0)+1))}>+</button>
      </div>
    </div>)}
    {formats.length ? <details open={value.loose!==''}><summary>Reste ou quantité en {item.unit}</summary><label className="stock-loose-label" htmlFor={`${prefix}-loose`}>Quantité supplémentaire ({item.unit})</label><input id={`${prefix}-loose`} className="form-input" type="number" min="0" step="any" inputMode="decimal" disabled={disabled} value={value.loose} onChange={event=>onChange({...value,loose:event.target.value})}/></details>
      : <><label htmlFor={`${prefix}-loose`}>Quantité ({item.unit})</label><input id={`${prefix}-loose`} className="form-input" type="number" min="0" step="any" inputMode="decimal" disabled={disabled} value={value.loose} onChange={event=>onChange({...value,loose:event.target.value})}/><p className="stock-entry-hint">Aucun format disponible pour cet article.</p></>}
    <p className="stock-quantity-total">Total · {quantity.valid ? `${displayQuantity(quantity.total)} ${item.unit}` : 'Quantité à corriger'}</p>
  </div>
}
