import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import CustomerCardScanner, { cardCodeFromQR } from './CustomerCardScanner'
import jsQR from 'jsqr'
import { supabase } from '../lib/supabase'
jest.mock('jsqr',()=>jest.fn())
jest.mock('../lib/supabase',()=>({supabase:{from:jest.fn()}}))
global.IS_REACT_ACT_ENVIRONMENT=true
let root,container,stop,getUserMedia,maybeSingle,eq,onSelect,onClose
const code='OUT-0123456789ABCDEF'
beforeEach(()=>{
 jest.clearAllMocks();stop=jest.fn();onSelect=jest.fn();onClose=jest.fn()
 getUserMedia=jest.fn().mockResolvedValue({getTracks:()=>[{stop}]})
 Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia}})
 jest.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue()
 Object.defineProperty(HTMLMediaElement.prototype,'readyState',{configurable:true,get:()=>2})
 Object.defineProperty(HTMLVideoElement.prototype,'videoWidth',{configurable:true,get:()=>640})
 Object.defineProperty(HTMLVideoElement.prototype,'videoHeight',{configurable:true,get:()=>480})
 jest.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({drawImage:jest.fn(),getImageData:()=>({data:new Uint8ClampedArray(4),width:1,height:1})})
 maybeSingle=jest.fn().mockResolvedValue({data:{id:'client',name:'Test',card_code:code},error:null})
 eq=jest.fn().mockReturnValue({maybeSingle});supabase.from.mockReturnValue({select:()=>({eq})})
 jsQR.mockReturnValue(null)
 container=document.createElement('div');document.body.appendChild(container);root=createRoot(container)
})
afterEach(()=>{act(()=>root.unmount());container.remove();jest.restoreAllMocks()})
const render=()=>act(async()=>root.render(<CustomerCardScanner onSelect={onSelect} onClose={onClose}/>))
test('la lecture rattache une seule fois le client correspondant et coupe la caméra',async()=>{
 jsQR.mockReturnValue({data:code});await render()
 expect(eq).toHaveBeenCalledWith('card_code',code)
 expect(onSelect).toHaveBeenCalledTimes(1)
 expect(onSelect).toHaveBeenCalledWith({id:'client',name:'Test',card_code:code})
 expect(stop).toHaveBeenCalled()
 expect(getUserMedia.mock.calls[0][0].audio).toBe(false)
})
test('refus de permission expliqué sans recherche client',async()=>{
 getUserMedia.mockRejectedValue({name:'NotAllowedError'});await render()
 expect(container.querySelector('[role=alert]').textContent).toContain('non autorisée')
 expect(supabase.from).not.toHaveBeenCalled()
})
test('un QR de lien ou étranger ne déclenche aucune requête ni rattachement',async()=>{
 jsQR.mockReturnValue({data:'https://example.com/ma-carte#secret'});await render()
 expect(container.querySelector('[role=alert]').textContent).toContain('pas une carte Outside')
 expect(supabase.from).not.toHaveBeenCalled();expect(onSelect).not.toHaveBeenCalled();expect(stop).toHaveBeenCalled()
})
test('une carte inconnue ne rattache aucun client',async()=>{
 jsQR.mockReturnValue({data:code});maybeSingle.mockResolvedValue({data:null,error:null});await render()
 expect(container.querySelector('[role=alert]').textContent).toContain('introuvable')
 expect(onSelect).not.toHaveBeenCalled()
})
test('une permission accordée après fermeture ne laisse pas la caméra ouverte',async()=>{
 let resolve;getUserMedia.mockReturnValue(new Promise(done=>{resolve=done}));await render()
 act(()=>root.unmount());root=createRoot(container)
 await act(async()=>resolve({getTracks:()=>[{stop}]}))
 expect(stop).toHaveBeenCalled();expect(onSelect).not.toHaveBeenCalled()
})
test('fermer le scanner appelle le parent et le démontage libère la caméra',async()=>{
 await render();act(()=>container.querySelector('[aria-label="Fermer le scanner"]').click())
 expect(onClose).toHaveBeenCalledTimes(1)
 act(()=>root.unmount());root=createRoot(container);expect(stop).toHaveBeenCalled()
})
test('codes Outside normalisés, QR invalides refusés',()=>{
 expect(cardCodeFromQR(' out-0123456789abcdef ')).toBe(code)
 expect(cardCodeFromQR('OUT-123')).toBeNull()
 expect(cardCodeFromQR(null)).toBeNull()
})
