import { rankProducts } from './caisseRanking'
test('cumule les alias, exclut la consommation personnelle et classe les invendus après les ventes', () => {
  const products = [{ id:'a', name:'Latte' }, { id:'b', name:'Cookie' }, { id:'c', name:'Eau' }]
  const sales = [
    { produit:'latte vanille', qte:2, date_vente:'2026-12-05', numtable:null },
    { produit:'Latte', qte:1, date_vente:'2026-12-05', numtable:1 },
    { produit:'Cookie', qte:2, date_vente:'2026-12-05', numtable:1 },
    { produit:'Cookie', qte:99, date_vente:'2026-12-05', numtable:32 },
  ]
  expect(rankProducts(products, sales, {'LATTE VANILLE':'Latte'}).map(p=>p.id)).toEqual(['a','b','c'])
  expect(products[0].id).toBe('a')
})
test('départage les égalités par nom', () => {
  expect(rankProducts([{id:'b',name:'Zeste'},{id:'a',name:'Café'}], [], {}).map(p=>p.id)).toEqual(['a','b'])
})
