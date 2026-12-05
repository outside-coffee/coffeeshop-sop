export function normalizePhone(value) {
  const digits = value.replace(/\D/g, '')
  const normalized = digits.startsWith('00216') ? digits.slice(2) : digits.length === 8 ? `216${digits}` : digits
  if (!/^216\d{8}$/.test(normalized)) throw new Error('Saisissez un numéro tunisien de 8 chiffres.')
  return normalized
}
export function earnedPoints(total, step = 1000) {
  return Number.isSafeInteger(total) && total >= 0 && Number.isSafeInteger(step) && step >= 100 && step <= 100000 ? Math.floor(total / step) : 0
}
export function loyaltyPayload(ticket, voided = false) {
  return { id: ticket.loyaltyId, customer_id: ticket.customerId || null, ticket_number: ticket.number,
    total_millimes: ticket.total, step_millimes: ticket.pointsStep || 1000,
    occurred_at: ticket.occurredAt, items: ticket.items.map(({name, quantity, price}) => ({name, quantity, price})), voided }
}
// Last state per ticket wins: retries never add points a second time.
export function enqueueLoyalty(queue, ticket, voided = false) {
  if (!ticket.loyaltyId) return queue
  return [...queue.filter(entry => entry.id !== ticket.loyaltyId), loyaltyPayload(ticket, voided)]
}
export function loyaltySummary(tickets) {
  const active = tickets.filter(ticket => !ticket.voided)
  return { points: active.reduce((sum,ticket) => sum + ticket.points,0), visits: active.length,
    total: active.reduce((sum,ticket) => sum + ticket.total_millimes,0) }
}
