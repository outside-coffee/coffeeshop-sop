import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { CaisseView } from './Caisse'

jest.mock('../lib/supabase', () => ({ supabase: {} }))
const products = [
  { id: 'espresso', name: 'Espresso', category: 'CLASSIC COFFEE', price: 3500 },
  { id: 'double', name: 'Double espresso', category: 'CLASSIC COFFEE', price: 4500 },
  { id: 'bomb', name: 'Choco Bomb', category: 'COOKIESIDE', price: 7000 },
  { id: 'invalid', name: 'Sans prix', category: 'EXTRA', price: null },
]

global.IS_REACT_ACT_ENVIRONMENT = true
let container, root
beforeEach(() => {
  localStorage.clear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root.render(<CaisseView products={products} />))
})
afterEach(() => { act(() => root.unmount()); container.remove() })
const button = text => [...container.querySelectorAll('button')].find(element => element.textContent.includes(text))
const click = element => act(() => element.click())

test('les commandes en attente sont retirées et le panier est restauré après réouverture', () => {
  click(button('Double espresso'))
  expect(button('En attente')).toBeUndefined()
  expect(button('Mettre en attente')).toBeUndefined()
  act(() => root.unmount())
  root = createRoot(container)
  act(() => root.render(<CaisseView products={products} />))
  expect(container.querySelector('[aria-label="Panier"]').textContent).toContain('Double espresso')
})

test('le paiement exact crée un seul ticket avec le bon total et vide le panier', () => {
  click(button('Double espresso'))
  click(button('Encaisser en test'))
  expect(button('Valider le paiement').disabled).toBe(true)
  click(button('Exact'))
  click(button('Valider le paiement'))
  expect(container.querySelector('[role="dialog"]').textContent).toContain('Ticket #1')
  expect(container.querySelector('[role="dialog"]').textContent).toContain('4,500')
  click(button('Retour à la caisse'))
  expect(button('Encaisser en test').disabled).toBe(true)
  click(button('Tickets'))
  expect(container.querySelectorAll('.pos-ticket-button')).toHaveLength(1)
})

test('fermer le paiement conserve la commande', () => {
  click(button('Choco Bomb'))
  click(button('Encaisser en test'))
  click(container.querySelector('[aria-label="Fermer le paiement"]'))
  expect(container.querySelector('[aria-label="Panier"]').textContent).toContain('Choco Bomb')
  expect(button('Encaisser en test').disabled).toBe(false)
})


test('les familles proviennent du catalogue et un prix absent bloque l’ajout', () => {
  expect(button('COOKIESIDE')).toBeDefined()
  expect(button('EXTRA')).toBeDefined()
  expect(button('Sans prix').disabled).toBe(true)
})


function createTicket() {
  click(button('Double espresso'))
  click(button('Encaisser en test'))
  click(button('Exact'))
  click(button('Valider le paiement'))
}

test('modifier un ticket remplace le ticket et recalcule le total sans doublon', () => {
  createTicket()
  click(button('Modifier le ticket'))
  click(container.querySelector('[aria-label="Ajouter un Double espresso"]'))
  click(button('Enregistrer la modification'))
  click(button('Exact'))
  click(button('Confirmer la modification'))
  expect(container.querySelector('[role="dialog"]').textContent).toContain('9,000')
  expect(container.querySelector('[role="dialog"]').textContent).toContain('Ticket #1')
  click(button('Retour à la caisse'))
  click(button('Tickets'))
  expect(container.querySelectorAll('.pos-ticket-button')).toHaveLength(1)
})

test('annuler une modification conserve le ticket original', () => {
  createTicket()
  click(button('Modifier le ticket'))
  click(container.querySelector('[aria-label="Ajouter un Double espresso"]'))
  click(button('Annuler la modification'))
  click(button('Tickets'))
  expect(container.querySelector('.pos-ticket-button').textContent).toContain('4,500')
})

test('supprimer demande confirmation et retire le ticket du total local', () => {
  createTicket()
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false)
  click(button('Supprimer le ticket'))
  expect(container.querySelector('[role="dialog"]')).not.toBeNull()
  confirm.mockReturnValue(true)
  click(button('Supprimer le ticket'))
  click(button('Tickets'))
  expect(container.querySelectorAll('.pos-ticket-button')).toHaveLength(0)
  expect(container.querySelector('.pos-session').textContent).toBe('0 tickets')
  confirm.mockRestore()
})

test('une promo réduit le total, reste sur le ticket et se recalcule après modification',()=>{
 click(button('Choco Bomb'));click(button('Appliquer une promo'))
 const input=container.querySelector('[aria-labelledby="pos-promo-title"] input[inputmode="decimal"]')
 act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'30');input.dispatchEvent(new Event('input',{bubbles:true}))})
 click(button('Appliquer la promotion'))
 expect(container.querySelector('.pos-checkout').textContent).toContain('4,900')
 click(button('Encaisser en test'));click(button('Exact'));click(button('Valider le paiement'))
 expect(container.querySelector('.pos-receipt').textContent).toContain('Remise')
 expect(document.querySelector('.pos-print-ticket').textContent).toContain('4.900 DT')
 const print=jest.spyOn(window,'print').mockImplementation(()=>{})
 click(button('Imprimer le ticket'));expect(print).toHaveBeenCalledTimes(1);print.mockRestore()
 click(button('Modifier le ticket'));click(container.querySelector('[aria-label="Ajouter un Choco Bomb"]'))
 expect(container.querySelector('.pos-checkout').textContent).toContain('9,800')
 click(button('Retirer la promo'))
 expect(container.querySelector('.pos-checkout').textContent).toContain('14,000')
})
