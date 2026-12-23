import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import Performance from './Performance'
import { supabase } from '../lib/supabase'
jest.mock('../lib/supabase',()=>({supabase:{from:jest.fn()}}))
global.IS_REACT_ACT_ENVIRONMENT=true
let container,root,ranges
beforeEach(()=>{
  ranges=[]
  supabase.from.mockImplementation(table=>{
    let from
    const query={select:()=>query,eq:()=>Promise.resolve({data:[]}),gte:(key,value)=>{from=value;ranges.push(value);return query},lte:()=>query,range:()=>Promise.resolve({data:[{produit:'Latte',qte:1,prix_unitaire:from.startsWith('2025')?5:10,id_ticket_compact:from,numtable:1,date_vente:from,heure:'10:00:00'}]}),then:resolve=>Promise.resolve({data:[]}).then(resolve)}
    return query
  })
  container=document.createElement('div');document.body.appendChild(container);root=createRoot(container)
})
afterEach(()=>{act(()=>root.unmount());container.remove()})
test('la comparaison reprend les dates N−1 et affiche l’évolution des KPI',async()=>{
  act(()=>root.render(<Performance/>))
  const fields=container.querySelectorAll('input[type=date]')
  act(()=>fields.forEach((field,index)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,index?'2026-12-20':'2026-12-19');field.dispatchEvent(new Event('input',{bubbles:true}))}))
  await act(async()=>[...container.querySelectorAll('button')].find(button=>button.textContent.includes('Analyser')).click())
  expect(ranges).toEqual(['2026-12-19','2025-12-19'])
  expect(container.textContent).toContain('100.0% vs N−1')
  expect(container.textContent).toContain('19 déc. 2025')
})
test('les erreurs de chargement affichent un message et permettent de réessayer',async()=>{
  supabase.from.mockReturnValue({select:()=>({gte:()=>({lte:()=>({range:()=>Promise.resolve({error:{message:'unavailable'}})})})})})
  act(()=>root.render(<Performance/>))
  await act(async()=>[...container.querySelectorAll('button')].find(button=>button.textContent.includes('Analyser')).click())
  expect(container.querySelector('[role=alert]').textContent).toContain('Réessayez')
  expect([...container.querySelectorAll('button')].find(button=>button.textContent.includes('Analyser')).disabled).toBe(false)
})
