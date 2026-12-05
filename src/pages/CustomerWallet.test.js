import React, {act} from 'react'
import {createRoot} from 'react-dom/client'
import CustomerWallet from './CustomerWallet'
import {walletRequest,downloadCard} from '../lib/customerWallet'
jest.mock('../lib/customerWallet',()=>({walletRequest:jest.fn(),qrImage:()=> 'data:image/gif;base64,test',downloadCard:jest.fn(),downloadBlob:jest.fn()}))
global.IS_REACT_ACT_ENVIRONMENT=true
let root,container
const card={name:'Test',code:'OUT-123',points:12,visits:2,updatedAt:'2026-12-05T10:00:00Z',available:{google:false,apple:false}}
beforeEach(()=>{jest.clearAllMocks();window.location.hash='a'.repeat(64);container=document.createElement('div');document.body.appendChild(container);root=createRoot(container)})
afterEach(()=>{act(()=>root.unmount());container.remove();window.location.hash=''})
test('carte sans connexion employé, téléchargement image et Wallet non configurés',async()=>{
 walletRequest.mockResolvedValue(card)
 await act(async()=>root.render(<CustomerWallet/>))
 expect(walletRequest).toHaveBeenCalledWith('a'.repeat(64))
 expect(container.textContent).toContain('12 points de test')
 const buttons=[...container.querySelectorAll('button')]
 expect(buttons.find(el=>el.textContent.includes('Apple Wallet')).disabled).toBe(true)
 expect(buttons.find(el=>el.textContent.includes('Google Wallet')).disabled).toBe(true)
 await act(async()=>buttons.find(el=>el.textContent.includes('en image')).click())
 expect(downloadCard).toHaveBeenCalledWith(card,expect.any(String))
})
test('un lien invalide ne montre aucun solde ni bouton de téléchargement',async()=>{
 walletRequest.mockRejectedValue(new Error('Carte introuvable'))
 await act(async()=>root.render(<CustomerWallet/>))
 expect(container.querySelector('[role=alert]').textContent).toContain('Carte introuvable')
 expect(container.querySelector('.customer-wallet-card')).toBeNull()
})

test('la navigation ouvre le QR et les informations sans inventer de récompense',async()=>{
 walletRequest.mockResolvedValue(card)
 await act(async()=>root.render(<CustomerWallet/>))
 const button=text=>[...container.querySelectorAll('button')].find(element=>element.textContent.includes(text))
 act(()=>button('Présenter ma carte').click())
 expect(container.querySelector('[aria-label="Mon QR code"]')).not.toBeNull()
 expect(container.querySelector('img.customer-wallet-qr').alt).toContain('OUT-123')
 act(()=>button('Infos').click())
 expect(container.querySelector('[aria-label="Informations fidélité"]').textContent).toContain('Aucun avantage ni palier')
 act(()=>container.querySelector('.wallet-bottom-nav button').click())
 expect(container.textContent).toContain('12 points de test')
})
