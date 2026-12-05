import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import Caisse from './Caisse'
import { supabase } from '../lib/supabase'

jest.mock('../lib/supabase', () => ({ supabase: { from: jest.fn() } }))
global.IS_REACT_ACT_ENVIRONMENT = true
let container, root, query
beforeEach(() => {
  localStorage.clear()
  container = document.createElement('div')
  root = createRoot(container)
  query = { select: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(), order: jest.fn().mockReturnThis(), range: jest.fn() }
  supabase.from.mockReturnValue(query)
})
afterEach(() => act(() => root.unmount()))
test('charge les noms, prix et familles du catalogue actif', async () => {
  query.range.mockResolvedValue({ data: [{ id: null, id_produit: 'COMBO_OUTSIDE', nom_produit: 'Combo Outside', famille: 'OUTSIDE COMBO', prix: '12.5' }] })
  await act(async () => root.render(<Caisse />))
  expect(query.eq).toHaveBeenCalledWith('actif', true)
  expect(container.textContent).toContain('Combo Outside')
  expect(container.textContent).toContain('12,500')
  expect(container.textContent).toContain('OUTSIDE COMBO')
})
test('propose de réessayer après une erreur et recharge le catalogue', async () => {
  query.range.mockResolvedValueOnce({ error: new Error('network') }).mockResolvedValueOnce({ data: [] })
  await act(async () => root.render(<Caisse />))
  expect(container.querySelector('[role="alert"]')).not.toBeNull()
  await act(async () => container.querySelector('button').click())
  expect(container.textContent).toContain('Aucun produit actif')
})


test('des id numériques vides ne confondent pas deux produits de codes distincts', async () => {
  query.range.mockResolvedValue({ data: [
    { id: null, id_produit: 'KINDER', nom_produit: 'Kinder', famille: 'COOKIESIDE', prix: 7 },
    { id: null, id_produit: 'BOMB', nom_produit: 'Choco Bomb', famille: 'COOKIESIDE', prix: 7 },
  ] })
  await act(async () => root.render(<Caisse />))
  const products = container.querySelectorAll('.pos-product')
  act(() => products[0].click())
  act(() => products[1].click())
  expect(container.querySelectorAll('.pos-line')).toHaveLength(2)
  expect(container.querySelector('[aria-label="Panier"]').textContent).toContain('Kinder')
  expect(container.querySelector('[aria-label="Panier"]').textContent).toContain('Choco Bomb')
  expect(query.order).toHaveBeenCalledWith('id_produit')
})


test('la caisse recharge le catalogue enregistré sans réseau', async () => {
  localStorage.setItem('outside-caisse-catalogue-v1', JSON.stringify({ products: [{id:'LATTE',name:'Latte local',category:'CAFES',price:5000}],savedAt:'2026-12-05T08:00:00Z' }))
  Object.defineProperty(navigator, 'onLine', { configurable:true, value:false })
  try {
    await act(async () => root.render(<Caisse />))
    expect(container.textContent).toContain('Latte local')
    expect(container.textContent).toContain('Hors connexion')
  } finally { Object.defineProperty(navigator, 'onLine', { configurable:true, value:true }) }
})
