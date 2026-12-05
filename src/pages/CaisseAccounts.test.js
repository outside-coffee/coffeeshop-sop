import React,{act} from 'react'
import {createRoot} from 'react-dom/client'
import CaisseAccounts from './CaisseAccounts'
import {useAuth} from '../hooks/useAuth'
import {supabase} from '../lib/supabase'
jest.mock('../hooks/useAuth',()=>({useAuth:jest.fn()}))
jest.mock('../lib/supabase',()=>({supabase:{from:jest.fn()}}))
global.IS_REACT_ACT_ENVIRONMENT=true
let root,container
beforeEach(()=>{jest.clearAllMocks();container=document.createElement('div');document.body.appendChild(container);root=createRoot(container)})
afterEach(()=>{act(()=>root.unmount());container.remove()})
test('la configuration du compte matin passe par la création serveur sans stocker son PIN dans le navigateur',async()=>{
 const createCaisseAccount=jest.fn().mockResolvedValue({error:null})
 useAuth.mockReturnValue({createCaisseAccount,resetUserPin:jest.fn()})
 supabase.from.mockReturnValue({select:()=>({eq:()=>({order:()=>Promise.resolve({data:[],error:null})})})})
 await act(async()=>root.render(<CaisseAccounts onClose={jest.fn()}/>))
 const input=container.querySelector('[aria-label="PIN caisse matin"]')
 act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'4321');input.dispatchEvent(new Event('input',{bubbles:true}))})
 await act(async()=>container.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})))
 expect(createCaisseAccount).toHaveBeenCalledWith('matin','4321')
 expect(input.value).toBe('')
 expect(container.textContent).toContain('PIN enregistré')
})
