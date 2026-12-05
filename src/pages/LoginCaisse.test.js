import React,{act} from 'react'
import {createRoot} from 'react-dom/client'
import {MemoryRouter,Routes,Route} from 'react-router-dom'
import LoginPage from './Login'
import {useAuth} from '../hooks/useAuth'
import {supabase} from '../lib/supabase'
jest.mock('../hooks/useAuth',()=>({useAuth:jest.fn()}))
jest.mock('../lib/supabase',()=>({supabase:{rpc:jest.fn()}}))
global.IS_REACT_ACT_ENVIRONMENT=true
let root,container
beforeEach(()=>{container=document.createElement('div');document.body.appendChild(container);root=createRoot(container)})
afterEach(()=>{act(()=>root.unmount());container.remove()})
test('la connexion PIN de caisse ouvre directement la caisse, sans lien vers le SOP',async()=>{
 const signIn=jest.fn().mockResolvedValue({error:null});useAuth.mockReturnValue({signIn})
 supabase.rpc.mockResolvedValue({data:[{id:'12345678-example',name:'Test',fake_email:'test@example.test'}]})
 await act(async()=>root.render(<MemoryRouter initialEntries={['/caisse/connexion']}><Routes><Route path="/caisse/connexion" element={<LoginPage caisse/>}/><Route path="/caisse" element={<p>Caisse ouverte</p>}/><Route path="/" element={<p>SOP</p>}/></Routes></MemoryRouter>))
 expect(container.textContent).toContain('Connexion caisse')
 expect(container.querySelector('a')).toBeNull()
 act(()=>{const select=container.querySelector('select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(select,'12345678-example');select.dispatchEvent(new Event('change',{bubbles:true}))})
 act(()=>container.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})))
 for(const digit of ['1','2','3','4']) await act(async()=>[...container.querySelectorAll('button')].find(el=>el.textContent===digit).click())
 expect(signIn).toHaveBeenCalledWith('test@example.test','PIN_1234_12345678')
 expect(container.textContent).toBe('Caisse ouverte')
})
