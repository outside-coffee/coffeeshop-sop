import { canonicalProductName, normalizeProductKey } from './productAliases'

export function rankProducts(products, sales, aliases) {
  const quantities = new Map()
  for (const sale of sales) {
    if (sale.numtable === 32 || (sale.numtable === 22 && sale.date_vente < '2026-03-19')) continue
    const name = normalizeProductKey(canonicalProductName(sale.produit, aliases))
    const quantity = Number(sale.qte)
    if (Number.isFinite(quantity)) quantities.set(name, (quantities.get(name) || 0) + quantity)
  }
  return [...products].sort((a, b) => {
    const quantityA = quantities.get(normalizeProductKey(canonicalProductName(a.name, aliases))) || 0
    const quantityB = quantities.get(normalizeProductKey(canonicalProductName(b.name, aliases))) || 0
    return quantityB - quantityA || a.name.localeCompare(b.name, 'fr') || a.id.localeCompare(b.id)
  })
}
