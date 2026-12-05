import {promotionTotals} from './caissePromotions'
const items=[{id:'coffee',price:3500,quantity:1,category:'COFFEE'},{id:'cookie',price:7000,quantity:2,category:'COOKIESIDE'}]
test('remise en pourcentage limitée aux cookies et calcul en millimes',()=>{
 expect(promotionTotals(items,{type:'percent',value:'30',scope:'COOKIESIDE'})).toEqual({subtotal:17500,discount:4200,total:13300,valid:true})
})
test('montant en DT, virgule et centimes/millimes acceptés',()=>{
 expect(promotionTotals(items,{type:'amount',value:'2,125',scope:'all'}).total).toBe(15375)
})
test.each([{type:'percent',value:'101',scope:'all'},{type:'amount',value:'18',scope:'all'},{type:'percent',value:'-10',scope:'all'},{type:'percent',value:'10',scope:'ABSENT'},{type:'amount',value:'2.1234',scope:'all'}])('refuse une remise invalide sans total négatif',promo=>{
 expect(promotionTotals(items,promo)).toMatchObject({total:17500,discount:0,valid:false})
})
test('100 % est possible et retirer la promotion restaure le sous-total',()=>{
 expect(promotionTotals(items,{type:'percent',value:'100',scope:'all'}).total).toBe(0)
 expect(promotionTotals(items,null)).toEqual({subtotal:17500,discount:0,total:17500,valid:true})
})
