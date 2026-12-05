import outsideLogo from '../assets/outside-logo.png'
import outsideSymbol from '../assets/outside-symbol.png'
import outsideSignature from '../assets/outside-signature.png'

export const OFFLINE_ACCESS = 'outside-caisse-access-v1'
export const CATALOGUE_CACHE = 'outside-caisse-catalogue-v1'

export function readLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) || fallback } catch (_) { return fallback }
}

export function saveLocal(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true } catch (_) { return false }
}

export async function prepareOffline() {
  if (!('serviceWorker' in navigator)) throw new Error('Navigateur incompatible')
  await navigator.serviceWorker.register('/caisse-sw.js')
  const registration = await navigator.serviceWorker.ready
  const urls = [...new Set([...performance.getEntriesByType('resource').map(entry => entry.name), ...[outsideLogo, outsideSymbol, outsideSignature].map(path => new URL(path, window.location.origin).href)])]
    .filter(url => new URL(url).origin === window.location.origin && new URL(url).pathname.startsWith('/static/'))
  if (!urls.some(url => new URL(url).pathname.endsWith('.js'))) throw new Error('Fichiers indisponibles')
  await new Promise((resolve, reject) => {
    const channel = new MessageChannel()
    const timer = setTimeout(() => reject(new Error('Préparation interrompue')), 15000)
    channel.port1.onmessage = event => {
      clearTimeout(timer)
      channel.port1.close()
      if (event.data.ok) resolve()
      else reject(new Error('Cache indisponible'))
    }
    registration.active.postMessage({ type: 'CACHE_CAISSE', urls }, [channel.port2])
  })
}
