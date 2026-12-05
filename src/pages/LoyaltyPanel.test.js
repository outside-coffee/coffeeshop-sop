import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import LoyaltyPanel from './LoyaltyPanel'
import { supabase } from '../lib/supabase'
jest.mock('../lib/supabase',()=>({supabase:{from:jest.fn()}}))
global.IS_REACT_ACT_ENVIRONMENT=true
let root,container
beforeEach(()=>{container=document.createElement('div');document.body.appendChild(container);root=createRoot(container);jest.clearAllMocks()})
afterEach(()=>{act(()=>root.unmount());container.remove()})
const button=text=>[...container.querySelectorAll('button')].find(el=>el.textContent.includes(text))
const input=(el,value)=>act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}))})
test('inscription avec accord explicite et rattachement au ticket',async()=>{
 const customer={id:'client',name:'Test',phone:'21622123456'}
 const single=jest.fn().mockResolvedValue({data:customer,error:null})
 const insert=jest.fn().mockReturnValue({select:()=>({single})})
 supabase.from.mockReturnValue({insert})
 const onSelect=jest.fn()
 act(()=>root.render(<LoyaltyPanel online onSelect={onSelect}/>))
 act(()=>button('Nouveau client').click())
 const fields=container.querySelectorAll('.loyalty-form input')
 input(fields[0],'Test');input(fields[1],'22 123 456')
 expect(fields[2].required).toBe(true)
 expect(fields[3].checked).toBe(false)
 act(()=>fields[2].click())
 await act(async()=>container.querySelector('.loyalty-form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})))
 expect(insert).toHaveBeenCalledWith({name:'Test',phone:'21622123456',enrollment_accepted:true,marketing_opt_in:false})
 expect(onSelect).toHaveBeenCalledWith(customer)
})
test('hors connexion ne charge ni ne crée de client',()=>{
 act(()=>root.render(<LoyaltyPanel online={false} onSelect={jest.fn()}/>))
 expect(button('Nouveau client').disabled).toBe(true)
 expect(button('Rechercher').disabled).toBe(true)
 expect(supabase.from).not.toHaveBeenCalled()
})
