import React,{act} from 'react'
import {createRoot} from 'react-dom/client'
import {CaisseView} from './Caisse'
import {supabase} from '../lib/supabase'
jest.mock('../lib/supabase',()=>({supabase:{from:jest.fn()}}))
global.IS_REACT_ACT_ENVIRONMENT=true
let root,container,maybeSingle
const code={id:'id',code:'TEST',type:'percent',value:10,scope:'all',active:true,updated_at:'v1'}
const products=[{id:'p',name:'Espresso',price:5000,category:'COFFEE'}]
beforeEach(()=>{
 localStorage.clear();Object.defineProperty(navigator,'onLine',{configurable:true,value:true})
 localStorage.setItem('outside-caisse-session-v1-local',JSON.stringify({cart:[{...products[0],quantity:1}],promo:code}))
 maybeSingle=jest.fn();supabase.from.mockReturnValue({select:()=>({eq:()=>({eq:()=>({maybeSingle})})})})
 container=document.createElement('div');document.body.appendChild(container);root=createRoot(container);act(()=>root.render(<CaisseView products={products}/>))
})
afterEach(()=>{act(()=>root.unmount());container.remove()})
const button=text=>[...container.querySelectorAll('button')].find(el=>el.textContent.includes(text))
function open(){act(()=>button('Encaisser en test').click());act(()=>button('Exact').click())}
test('un code désactivé avant le paiement ne crée pas de ticket',async()=>{
 maybeSingle.mockResolvedValue({data:null,error:null});open()
 await act(async()=>button('Valider le paiement').click())
 expect(container.textContent).toContain('désactivé')
 expect(JSON.parse(localStorage.getItem('outside-caisse-session-v1-local')).history).toHaveLength(0)
})
test('fermer le paiement pendant la vérification annule sa validation',async()=>{
 let resolve;maybeSingle.mockReturnValue(new Promise(done=>{resolve=done}));open()
 act(()=>button('Valider le paiement').click())
 act(()=>container.querySelector('[aria-label="Fermer le paiement"]').click())
 await act(async()=>resolve({data:code,error:null}))
 expect(JSON.parse(localStorage.getItem('outside-caisse-session-v1-local')).history).toHaveLength(0)
})
