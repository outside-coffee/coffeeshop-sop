import React,{act} from 'react'
import {createRoot} from 'react-dom/client'
import PromoCodes from './PromoCodes'
import {supabase} from '../lib/supabase'
jest.mock('../lib/supabase',()=>({supabase:{from:jest.fn()}}))
global.IS_REACT_ACT_ENVIRONMENT=true
let root,container,insert
beforeEach(()=>{jest.clearAllMocks();container=document.createElement('div');document.body.appendChild(container);root=createRoot(container);insert=jest.fn().mockResolvedValue({error:null});supabase.from.mockImplementation(table=>table==='promo_codes'?{select:()=>({order:()=>({range:()=>Promise.resolve({data:[],error:null})})}),insert}:{select:()=>({eq:()=>({order:()=>({range:()=>Promise.resolve({data:[{famille:'COOKIESIDE'}],error:null})})})})})})
afterEach(()=>{act(()=>root.unmount());container.remove()})
const fill=(input,value)=>act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}))})
test('un manager peut préparer un code sans activation automatique',async()=>{
 await act(async()=>root.render(<PromoCodes/>))
 act(()=>[...container.querySelectorAll('button')].find(el=>el.textContent==='Nouveau code promo').click())
 const fields=container.querySelectorAll('.promo-code-form input')
 fill(fields[0],'cookie30');fill(fields[1],'Cookies');fill(fields[2],'30')
 await act(async()=>container.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})))
 expect(insert).toHaveBeenCalledWith({code:'COOKIE30',label:'Cookies',type:'percent',value:30,scope:'all',active:false,start_date:null,end_date:null})
})
