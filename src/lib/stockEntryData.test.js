import { formatsFor,quantityDraft,quantityPayload,stockFormatSummary,stockEntryStatus } from './stockEntryData'
jest.mock('./supabase',()=>({supabase:{}}))
const item={name:'Lait',unit:'L',matiere_ref:'Lait'}
const formats=[{id:1,matiere:'Lait',label:'Bouteille',poids:1,actif:true},{id:2,matiere:'Lait',label:'Pack',poids:6,actif:true},{id:3,matiere:'Sucre',label:'Sac',poids:10,actif:true}]
test('plusieurs formats et un reste se convertissent dans l’unité du stock',()=>{
  const available=formatsFor(item,formats)
  expect(available).toHaveLength(2)
  expect(quantityPayload({counts:{1:'2',2:'1.5'},loose:'0.25'},available)).toEqual({counts:[{id:1,count:2},{id:2,count:1.5}],loose:.25,total:11.25,valid:true})
  expect(quantityPayload({counts:{1:'-1'},loose:''},available).valid).toBe(false)
})
test('un ancien format conserve sa taille après modification du catalogue',()=>{
  const snapshot={formats:[{id:1,label:'Ancienne bouteille',size:.5,count:4}],loose:0}
  const available=formatsFor(item,formats,snapshot)
  expect(quantityPayload(quantityDraft({formats:snapshot}),available).total).toBe(2)
  expect(stockFormatSummary({formats:snapshot,unit:'L'})).toContain('4 × Ancienne bouteille')
})
test('les saisies historiques restent en unité de base sans inventer des formats',()=>{
  expect(quantityDraft({quantity:8,formats:null})).toEqual({counts:{},loose:'8'})
  expect(stockEntryStatus({kind:'inventory',quantity:8,formats:null})).toBe('Formats à vérifier')
  expect(quantityDraft()).toEqual({counts:{},loose:''})
  expect(quantityDraft({quantity:0,formats:null})).toEqual({counts:{},loose:'0'})
})

test('deux formats identiques du catalogue n’affichent qu’un compteur',()=>{
  const duplicate={...formats[0],id:99,label:' Bouteille '}
  const available=formatsFor(item,[...formats,duplicate])
  expect(available.filter(f=>f.size===1)).toHaveLength(1)
})
test('fusionner les compteurs historiques identiques conserve la quantité totale',()=>{
  const snapshot={formats:[{id:1,label:'Bouteille',size:1,count:2},{id:99,label:' Bouteille ',size:1,count:3}],loose:.5}
  const available=formatsFor(item,[...formats,{...formats[0],id:99}],snapshot)
  expect(available.filter(f=>f.size===1)).toHaveLength(1)
  expect(quantityPayload(quantityDraft({formats:snapshot}),available).total).toBe(5.5)
})
