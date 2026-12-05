import { normalizePhone, earnedPoints, enqueueLoyalty, loyaltySummary } from './loyalty'
test('normalise les téléphones tunisiens et refuse les entrées invalides',()=>{
  expect(normalizePhone('22 123 456')).toBe('21622123456')
  expect(normalizePhone('+216 22 123 456')).toBe('21622123456')
  expect(normalizePhone('00216 22 123 456')).toBe('21622123456')
  expect(()=>normalizePhone('123')).toThrow()
})
test('arrondit par ticket, avec le barème de test enregistré',()=>{
  expect(earnedPoints(7500)).toBe(7)
  expect(earnedPoints(7500,2000)).toBe(3)
  expect(earnedPoints(-1000)).toBe(0)
  expect(earnedPoints(7500,0)).toBe(0)
})
test('modification puis suppression hors connexion remplace une opération sans doubler les points',()=>{
  const ticket={loyaltyId:'uuid',customerId:'client',number:1,total:7500,pointsStep:1000,occurredAt:'2026-12-05T10:00:00Z',items:[]}
  let queue=enqueueLoyalty([],ticket)
  queue=enqueueLoyalty(queue,{...ticket,total:15000})
  expect(queue).toHaveLength(1)
  expect(queue[0].total_millimes).toBe(15000)
  queue=enqueueLoyalty(queue,{...ticket,total:15000},true)
  expect(queue).toHaveLength(1)
  expect(loyaltySummary([{...queue[0],points:15}])).toEqual({points:0,visits:0,total:0})
  expect(enqueueLoyalty(queue,{number:2})).toBe(queue)
})
