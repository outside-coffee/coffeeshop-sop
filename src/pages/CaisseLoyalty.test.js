import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { CaisseView } from './Caisse'
import { supabase } from '../lib/supabase'
jest.mock('../lib/supabase',()=>({supabase:{from:jest.fn()}}))
global.IS_REACT_ACT_ENVIRONMENT=true
let root,container
const key='outside-caisse-session-v1-local'
const products=[{id:'espresso',name:'Espresso',category:'CLASSIC COFFEE',price:3500}]
const button=text=>[...container.querySelectorAll('button')].find(el=>el.textContent.includes(text))
const click=el=>act(()=>el.click())
const saved=()=>JSON.parse(localStorage.getItem(key))
beforeEach(()=>{
 localStorage.clear();localStorage.setItem(key,JSON.stringify({customerId:'client'}))
 Object.defineProperty(navigator,'onLine',{configurable:true,value:false})
 Object.defineProperty(global,'crypto',{configurable:true,value:{randomUUID:()=> '11111111-1111-4111-8111-111111111111'}})
 container=document.createElement('div');document.body.appendChild(container);root=createRoot(container)
 act(()=>root.render(<CaisseView products={products}/>))
})
afterEach(()=>{act(()=>root.unmount());container.remove();Object.defineProperty(navigator,'onLine',{configurable:true,value:true})})
function checkout(){click(button('Encaisser en test'));click(button('Exact'));click(button('Valider le paiement'))}
test('fidélité hors connexion : un seul identifiant, correction et annulation puis reprise sans doublon',async()=>{
 click(button('Espresso'));checkout()
 expect(saved().loyaltyOutbox).toHaveLength(1)
 expect(saved().loyaltyOutbox[0].customer_id).toBe('client')
 expect(container.querySelector('.pos-receipt').textContent).toContain('3 points de test')
 click(button('Modifier le ticket'))
 click(container.querySelector('[aria-label="Ajouter un Espresso"]'))
 click(button('Enregistrer la modification'));click(button('Exact'));click(button('Confirmer la modification'))
 expect(saved().history).toHaveLength(1)
 expect(saved().loyaltyOutbox).toHaveLength(1)
 expect(saved().loyaltyOutbox[0].total_millimes).toBe(7000)
 jest.spyOn(window,'confirm').mockReturnValue(true)
 click(button('Supprimer le ticket'));window.confirm.mockRestore()
 expect(saved().history).toHaveLength(0)
 expect(saved().loyaltyOutbox[0].voided).toBe(true)
 const upsert=jest.fn().mockResolvedValue({error:null})
 supabase.from.mockReturnValue({upsert})
 Object.defineProperty(navigator,'onLine',{configurable:true,value:true})
 await act(async()=>window.dispatchEvent(new Event('online')))
 expect(upsert).toHaveBeenCalledTimes(1)
 expect(upsert.mock.calls[0][0].voided).toBe(true)
 expect(saved().loyaltyOutbox).toHaveLength(0)
})
test('sérialise la correction derrière une requête déjà en vol',async()=>{
 let resolveFirst
 const upsert=jest.fn().mockImplementationOnce(()=>new Promise(resolve=>{resolveFirst=resolve})).mockResolvedValue({error:null})
 supabase.from.mockReturnValue({upsert})
 await act(async()=>{Object.defineProperty(navigator,'onLine',{configurable:true,value:true});window.dispatchEvent(new Event('online'))})
 click(button('Espresso'));checkout()
 expect(upsert).toHaveBeenCalledTimes(1)
 click(button('Modifier le ticket'));click(container.querySelector('[aria-label="Ajouter un Espresso"]'))
 click(button('Enregistrer la modification'));click(button('Exact'));click(button('Confirmer la modification'))
 expect(upsert).toHaveBeenCalledTimes(1)
 await act(async()=>resolveFirst({error:null}))
 expect(upsert).toHaveBeenCalledTimes(2)
 expect(upsert.mock.calls[1][0].total_millimes).toBe(7000)
 expect(saved().loyaltyOutbox).toHaveLength(0)
})
