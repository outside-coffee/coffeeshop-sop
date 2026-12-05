import { readLocal, saveLocal } from './caisseOffline'

test('la sauvegarde locale conserve le panier et les tickets et ignore les données corrompues', () => {
  expect(saveLocal('caisse-test', { cart:[{id:'LATTE',quantity:2}],history:[{number:1}],nextNumber:2 })).toBe(true)
  expect(readLocal('caisse-test', {}).cart[0].quantity).toBe(2)
  localStorage.setItem('caisse-test','broken json')
  expect(readLocal('caisse-test', {})).toEqual({})
})
