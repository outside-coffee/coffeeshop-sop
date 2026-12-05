import { useEffect, useRef, useState } from 'react'
import { X, SwitchCamera } from 'lucide-react'
import jsQR from 'jsqr'
import { supabase } from '../lib/supabase'

export function cardCodeFromQR(value) {
  const code = typeof value === 'string' ? value.trim().toUpperCase() : ''
  return /^OUT-[A-F0-9]{16}$/.test(code) ? code : null
}
export function cameraError(error) {
  if (['NotAllowedError', 'SecurityError'].includes(error?.name)) return 'Caméra non autorisée. Autorisez-la dans les réglages du navigateur, puis réessayez.'
  if (error?.name === 'NotFoundError') return 'Aucune caméra trouvée sur cet appareil.'
  if (error?.name === 'NotReadableError') return 'Caméra occupée. Fermez les autres applications qui l’utilisent, puis réessayez.'
  return 'Impossible de démarrer la caméra. Vous pouvez rechercher le client par téléphone ou code OUT-….'
}
export default function CustomerCardScanner({ onSelect, onClose }) {
  const videoRef = useRef(null)
  const dialogRef = useRef(null)
  const callbacks = useRef({ onSelect, onClose })
  callbacks.current = { onSelect, onClose }
  const [facing, setFacing] = useState('environment')
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('Ouverture de la caméra…')
  useEffect(() => {
    const previousFocus = document.activeElement
    const keyboard = event => {
      if (event.key === 'Escape') callbacks.current.onClose()
      if (event.key === 'Tab') {
        const controls = [...dialogRef.current.querySelectorAll('button:not(:disabled)')]
        const first = controls[0], last = controls[controls.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
      }
    }
    document.addEventListener('keydown', keyboard)
    dialogRef.current.querySelector('button')?.focus()
    return () => { document.removeEventListener('keydown', keyboard); previousFocus?.focus?.() }
  }, [])
  useEffect(() => {
    let cancelled = false, stream, timer
    const video = videoRef.current
    const stop = () => {
      clearTimeout(timer)
      stream?.getTracks().forEach(track => track.stop())
      if (video) video.srcObject = null
    }
    const pause = () => {
      if (!document.hidden) return
      cancelled = true; stop()
      setError('Caméra arrêtée pendant que la page était masquée. Touchez Réessayer pour reprendre.')
    }
    async function found(value) {
      stop()
      const code = cardCodeFromQR(value)
      if (!code) {
        setError('Ce QR n’est pas une carte Outside. Scannez le QR de la carte client, pas son lien de partage.')
        return
      }
      setStatus('Carte détectée · recherche du client…')
      try {
        const { data, error: lookupError } = await supabase.from('loyalty_customers').select('id,name,card_code').eq('card_code', code).maybeSingle()
        if (cancelled) return
        if (lookupError) { setError('Client non vérifié. Vérifiez la connexion puis réessayez, ou recherchez son téléphone.'); return }
        if (!data) { setError('Carte Outside introuvable. Vérifiez le code avec le client.'); return }
        callbacks.current.onSelect(data)
      } catch (_) { if (!cancelled) setError('Recherche indisponible. Réessayez en ligne.') }
    }
    async function start() {
      setError(''); setStatus('Ouverture de la caméra…')
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Caméra indisponible dans ce navigateur. Ouvrez la caisse en HTTPS dans Chrome ou Safari.'); return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } } })
        if (cancelled) { stop(); return }
        video.srcObject = stream
        await video.play()
        if (cancelled) return
        setStatus('Placez le QR de la carte client dans le cadre.')
        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d', { willReadFrequently: true })
        if (!context) throw new Error('Canvas unavailable')
        const scan = () => {
          if (cancelled) return
          if (video.readyState >= 2 && video.videoWidth && video.videoHeight) {
            try {
              const ratio = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight))
              canvas.width = Math.round(video.videoWidth * ratio); canvas.height = Math.round(video.videoHeight * ratio)
              context.drawImage(video, 0, 0, canvas.width, canvas.height)
              const frame = context.getImageData(0, 0, canvas.width, canvas.height)
              const result = jsQR(frame.data, frame.width, frame.height, { inversionAttempts: 'attemptBoth' })
              if (result?.data) { found(result.data); return }
            } catch (_) { stop(); setError('Lecture caméra interrompue. Réessayez ou recherchez le client.'); return }
          }
          timer = setTimeout(scan, 180)
        }
        scan()
      } catch (failure) { stop(); if (!cancelled) setError(cameraError(failure)) }
    }
    document.addEventListener('visibilitychange', pause)
    start()
    return () => { cancelled = true; stop(); document.removeEventListener('visibilitychange', pause) }
  }, [facing, attempt])
  return <div className="pos-overlay"><section className="pos-dialog pos-scanner" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="pos-scan-title">
    <button className="pos-close" aria-label="Fermer le scanner" onClick={onClose}><X/></button>
    <h2 id="pos-scan-title">Scanner une carte</h2>
    <p>Scannez le QR code présenté par le client pour le rattacher à cette commande.</p>
    <div className="pos-camera-frame"><video ref={videoRef} autoPlay muted playsInline aria-label="Caméra de lecture QR"/><span aria-hidden="true"/></div>
    {error ? <p role="alert">{error}</p> : <p role="status">{status}</p>}
    <div className="pos-ticket-actions"><button className="btn" onClick={()=>setFacing(value=>value==='environment'?'user':'environment')}><SwitchCamera size={18}/>Changer de caméra</button>{error && <button className="btn" onClick={()=>setAttempt(value=>value+1)}>Réessayer</button>}</div>
    <small>Images traitées sur cet appareil, sans enregistrement. Une connexion est nécessaire pour retrouver le client.</small>
    <button className="btn" onClick={onClose}>Fermer et rechercher manuellement</button>
  </section></div>
}
