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
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root.render(<CaisseView products={products} />))
})
afterEach(() => { act(() => root.unmount()); container.remove() })
const button = text => [...container.querySelectorAll('button')].find(element => element.textContent.includes(text))
const click = element => act(() => element.click())

test('la reprise conserve les articles et évite de remplacer une commande courante', () => {
  click(button('Double espresso'))
  click(button('Mettre en attente'))
  click(button('Espresso'))
  click(button('En attente'))
  expect(button('Reprendre').disabled).toBe(true)
  click(button('Produits'))
  click(container.querySelector('[aria-label="Retirer un Espresso"]'))
  click(button('En attente'))
  click(button('Reprendre'))
  expect(container.querySelector('[aria-label="Panier"]').textContent).toContain('Double espresso')
  expect(container.querySelector('[aria-label="Panier"]').textContent).toContain('Commande #1')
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
