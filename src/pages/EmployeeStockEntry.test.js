import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import EmployeeStockEntry from './EmployeeStockEntry'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'

jest.mock('../lib/supabase',()=>({supabase:{from:jest.fn(),rpc:jest.fn(),storage:{from:jest.fn()}}}))
jest.mock('../hooks/useAuth',()=>({useAuth:jest.fn(),hasRole:profile=>['barista','manager','admin'].includes(profile?.role)}))
global.IS_REACT_ACT_ENVIRONMENT=true
let root,container
beforeEach(()=>{
  jest.clearAllMocks()
  Object.defineProperty(global,'crypto',{configurable:true,value:{randomUUID:jest.fn().mockImplementationOnce(()=> 'line-1').mockImplementationOnce(()=> 'line-2').mockReturnValue('request-1')}})
  useAuth.mockReturnValue({user:{id:'employee'},profile:{role:'barista',actif:true},loading:false,signOut:jest.fn()})
  supabase.from.mockImplementation(table=>{const builder={select:()=>builder,order:()=>builder,range:()=>Promise.resolve({data:table==='stock_items'?[{id:'milk',name:'Lait',unit:'L',active:true}]:[{id:1,matiere:'Lait',label:'Bouteille',poids:1,actif:true},{id:2,matiere:'Lait',label:'Bouteille',poids:1,actif:true}],error:null})};return builder})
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
test('un employé retrouve seulement les trois parcours de saisie',async()=>{
  await act(async()=>root.render(<MemoryRouter><EmployeeStockEntry mode="achats"/></MemoryRouter>))
  expect(container.querySelectorAll('nav a')).toHaveLength(3)
  expect(container.textContent).not.toContain('Finance')
})
test('une réponse perdue permet de réessayer le même achat sans nouveau numéro',async()=>{
  supabase.rpc.mockRejectedValueOnce(new Error('Network')).mockResolvedValueOnce({error:null})
  await act(async()=>root.render(<MemoryRouter><EmployeeStockEntry mode="achats"/></MemoryRouter>))
  act(()=>container.querySelector('input[type=checkbox]').click());fill('purchase-milk-format-1','2');fill('purchase-milk-price','3.500')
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

test('l’inventaire par date distingue le zéro des articles non comptés',async()=>{
  supabase.rpc.mockImplementation(name=>Promise.resolve(name==='get_employee_stock_entries'?{data:{rows:[],total:0},error:null}:{error:null}))
  await act(async()=>root.render(<MemoryRouter><EmployeeStockEntry mode="inventaire"/></MemoryRouter>))
  expect(container.querySelector('#inventory-date').type).toBe('date')
  expect(container.textContent).not.toContain('Semaine')
  await submit()
  expect(supabase.rpc).toHaveBeenCalledTimes(1)
  fill('inventory-milk-format-1','0')
  await submit()
  const saved=supabase.rpc.mock.calls.find(([name])=>name==='save_employee_inventory_date')
  expect(saved[1].p_entries).toEqual([{item_id:'milk',counts:[{id:1,count:0}],loose:0,entry_id:null,revision:null}])
  expect(container.querySelector('[role="status"]').textContent).toContain('Inventaire enregistré')
})

test('le tableau filtre les dates et permet de corriger les formats d’un achat',async()=>{
  const row={kind:'purchase',id:'receipt',item_id:'milk',date:'2026-12-19',name:'Lait',unit:'L',quantity:2,price:7,supplier:'',formats:{formats:[{id:1,label:'Bouteille',size:1,count:2}],loose:0},revision:3,can_edit:true}
  supabase.rpc.mockResolvedValue({data:{rows:[row],total:1},error:null})
  await act(async()=>root.render(<MemoryRouter><EmployeeStockEntry mode="controle"/></MemoryRouter>))
  expect(container.querySelector('table').textContent).toContain('2 × Bouteille')
  expect(container.querySelector('table').textContent).toContain('Saisie complète')
  await act(async()=>{container.querySelector('table button').click()})
  fill('purchase-format-1','3')
  await submit()
  expect(supabase.rpc.mock.calls.find(([name])=>name==='save_employee_purchase_entry')[1]).toMatchObject({p_entry_id:'receipt',p_revision:3,p_counts:[{id:1,count:3}]})
})

test('plusieurs matières sont enregistrées ensemble avec une facture commune',async()=>{
  supabase.from.mockImplementation(table=>{const builder={select:()=>builder,order:()=>builder,range:()=>Promise.resolve({data:table==='stock_items'?[{id:'milk',name:'Lait',unit:'L',active:true},{id:'coffee',name:'Café',unit:'g',active:true}]:[{id:1,matiere:'Lait',label:'Bouteille',poids:1,actif:true},{id:2,matiere:'Café',label:'1kg',poids:1000,actif:true},{id:3,matiere:'Café',label:'1kg',poids:1000,actif:true}],error:null})};return builder})
  const upload=jest.fn().mockResolvedValue({data:{},error:null})
  supabase.storage.from.mockReturnValue({upload})
  supabase.rpc.mockRejectedValueOnce(new Error('Network')).mockResolvedValueOnce({error:null})
  await act(async()=>root.render(<MemoryRouter><EmployeeStockEntry mode="achats"/></MemoryRouter>))
  act(()=>{container.querySelectorAll('input[type=checkbox]').forEach(input=>input.click())})
  fill('purchase-milk-format-1','2');fill('purchase-milk-price','7')
  fill('purchase-coffee-format-2','1');fill('purchase-coffee-price','35')
  expect(container.querySelector('#purchase-coffee-format-3')).toBeNull()
  expect(container.textContent).toContain('42 DT')
  const input=container.querySelector('#purchase-invoice'),file=new File(['invoice'],'facture.pdf',{type:'application/pdf'})
  act(()=>{Object.defineProperty(input,'files',{value:[file],configurable:true});input.dispatchEvent(new Event('change',{bubbles:true}))})
  await submit()
  expect(upload).toHaveBeenCalledTimes(1)
  await submit()
  expect(upload).toHaveBeenCalledTimes(1)
  expect(supabase.rpc.mock.calls[0]).toEqual(supabase.rpc.mock.calls[1])
  const [name,args]=supabase.rpc.mock.calls[0]
  expect(name).toBe('save_employee_purchase_batch')
  expect(args.p_entries).toHaveLength(2)
  expect(args.p_entries[1]).toMatchObject({item_id:'coffee',counts:[{id:2,count:1}],price:35})
  expect(args.p_invoice).toMatch(/^employee-purchases\/employee\/.*\.pdf$/)
})

test('un échec d’import de facture empêche l’enregistrement de l’achat',async()=>{
  supabase.storage.from.mockReturnValue({upload:jest.fn().mockRejectedValue(new Error('Network'))})
  await act(async()=>root.render(<MemoryRouter><EmployeeStockEntry mode="achats"/></MemoryRouter>))
  act(()=>container.querySelector('input[type=checkbox]').click())
  fill('purchase-milk-format-1','2');fill('purchase-milk-price','7')
  const input=container.querySelector('#purchase-invoice')
  act(()=>{Object.defineProperty(input,'files',{value:[new File(['invoice'],'facture.pdf',{type:'application/pdf'})]});input.dispatchEvent(new Event('change',{bubbles:true}))})
  await submit()
  expect(supabase.rpc).not.toHaveBeenCalled()
  expect(container.querySelector('[role=alert]').textContent).toContain('Facture non importée')
})
