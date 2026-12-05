import {usableCode,validatePromoCode,loadPromoCodes,PROMO_CACHE,tunisDate} from './promoCodes'
import {supabase} from './supabase'
jest.mock('./supabase',()=>({supabase:{from:jest.fn()}}))
const code={id:'id',code:'TEST',label:'Test',type:'percent',value:10,scope:'all',active:true,start_date:null,end_date:null,updated_at:'v1'}
beforeEach(()=>{localStorage.clear();jest.clearAllMocks()})
test('validité inclusive selon le jour de Tunisie et refus des anciennes remises libres',()=>{
 expect(tunisDate(new Date('2026-12-04T23:30:00Z'))).toBe('2026-12-05')
 expect(usableCode({...code,start_date:'2026-12-05',end_date:'2026-12-05'},'2026-12-05')).toBe(true)
 expect(usableCode({...code,end_date:'2026-12-04'},'2026-12-05')).toBe(false)
 expect(usableCode({...code,active:false})).toBe(false)
 expect(usableCode({type:'percent',value:30,scope:'all'})).toBe(false)
})
test('en ligne, un code désactivé ou modifié bloque la validation',async()=>{
 const maybeSingle=jest.fn().mockResolvedValue({data:{...code,active:false},error:null})
 supabase.from.mockReturnValue({select:()=>({eq:()=>({eq:()=>({maybeSingle})})})})
 await expect(validatePromoCode(code,true)).rejects.toThrow('désactivé')
 maybeSingle.mockResolvedValue({data:{...code,value:20,updated_at:'v2'},error:null})
 await expect(validatePromoCode(code,true)).rejects.toThrow('modifié')
 maybeSingle.mockResolvedValue({data:code,error:null})
 await expect(validatePromoCode(code,true)).resolves.toBeUndefined()
})
test('hors connexion, seuls les codes enregistrés valides peuvent être appliqués',async()=>{
 await expect(loadPromoCodes(false)).rejects.toThrow('Aucun code')
 localStorage.setItem(PROMO_CACHE,JSON.stringify({rows:[code,{...code,id:'disabled',active:false}],savedAt:'2026-12-05T10:00:00Z'}))
 expect((await loadPromoCodes(false)).rows).toEqual([code])
 await expect(validatePromoCode(code,false)).resolves.toBeUndefined()
 await expect(validatePromoCode({...code,id:'unknown'},false)).rejects.toThrow()
})
