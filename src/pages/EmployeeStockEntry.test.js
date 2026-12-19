import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import EmployeeStockEntry from './EmployeeStockEntry'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'

jest.mock('../lib/supabase',()=>({supabase:{from:jest.fn(),rpc:jest.fn()}}))
jest.mock('../hooks/useAuth',()=>({useAuth:jest.fn(),hasRole:profile=>['barista','manager','admin'].includes(profile?.role)}))
global.IS_REACT_ACT_ENVIRONMENT=true
let root,container
beforeEach(()=>{
  jest.clearAllMocks()
  Object.defineProperty(global,'crypto',{configurable:true,value:{randomUUID:jest.fn().mockReturnValue('purchase-1')}})
  useAuth.mockReturnValue({user:{id:'employee'},profile:{role:'barista',actif:true},loading:false,signOut:jest.fn()})
  supabase.from.mockReturnValue({select:()=>({eq:()=>({order:()=>({order:()=>Promise.resolve({data:[{id:'milk',name:'Lait',unit:'L'}],error:null})})})})})
  container=document.createElement('div');document.body.appendChild(container);root=createRoot(container)
})
afterEach(()=>{act(()=>root.unmount());container.remove()})
const fill=(id,value)=>act(()=>{
  const field=container.querySelector('#'+id)
  const prototype=field.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(prototype,'value').set.call(field,value)
  field.dispatchEvent(new Event(field.tagName==='SELECT'?'change':'input',{bubbles:true}))
})
const submit=()=>act(async()=>container.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})))
test('un employé retrouve seulement les deux parcours de saisie',async()=>{
  await act(async()=>root.render(<MemoryRouter><EmployeeStockEntry mode="achats"/></MemoryRouter>))
  expect(container.querySelectorAll('nav a')).toHaveLength(2)
  expect(container.textContent).not.toContain('Finance')
})
test('une réponse perdue permet de réessayer le même achat sans nouveau numéro',async()=>{
  supabase.rpc.mockRejectedValueOnce(new Error('Network')).mockResolvedValueOnce({error:null})
  await act(async()=>root.render(<MemoryRouter><EmployeeStockEntry mode="achats"/></MemoryRouter>))
  fill('purchase-item','milk');fill('purchase-qty','2');fill('purchase-price','3.500')
  await submit()
  expect(container.querySelector('fieldset').disabled).toBe(true)
  await submit()
  expect(supabase.rpc.mock.calls[0]).toEqual(supabase.rpc.mock.calls[1])
  expect(container.querySelector('[role="status"]').textContent).toContain('Achat enregistré')
})
test('un compte caisse ne peut pas ouvrir la saisie employés',async()=>{
  useAuth.mockReturnValue({user:{id:'cashier'},profile:{role:'cashier'},loading:false})
  await act(async()=>root.render(<MemoryRouter><EmployeeStockEntry mode="achats"/></MemoryRouter>))
  expect(container.querySelector('[role="alert"]').textContent).toContain('Compte non autorisé')
  expect(supabase.from).not.toHaveBeenCalled()
})
