import { useEffect, useState } from 'react'
import { ArrowDownToLine, ArrowUpRight, RefreshCw, Smartphone, ChevronDown } from 'lucide-react'
import signature from '../assets/outside-signature.png'
import { qrImage, walletRequest, downloadBlob, downloadCard } from '../lib/customerWallet'
import './CustomerWallet.css'
export default function CustomerWallet() {
  const [token]=useState(()=>window.location.hash.slice(1))
  const [card,setCard]=useState(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [attempt,setAttempt]=useState(0)
  useEffect(()=>{
    const meta=document.createElement('meta');meta.name='robots';meta.content='noindex,nofollow';document.head.appendChild(meta)
    return ()=>meta.remove()
  },[])
  useEffect(()=>{
    let cancelled=false
    setError('');setBusy(true)
    walletRequest(token).then(data=>{if(!cancelled)setCard(data)}).catch(e=>{if(!cancelled){setCard(null);setError(e.message)}}).finally(()=>{if(!cancelled)setBusy(false)})
    return ()=>{cancelled=true}
  },[token,attempt])
  async function save(type) {
    setBusy(true);setError('')
    try {
      if(type==='image') await downloadCard(card,signature)
      else {
        const result=await walletRequest(token,type)
        if(type==='apple') downloadBlob(result,'Outside.pkpass')
        else if(typeof result.url==='string' && result.url.startsWith('https://pay.google.com/gp/v/save/')) window.location.assign(result.url)
        else throw new Error('Lien Wallet invalide.')
      }
    } catch(e) {setError(e.message)}
    finally {setBusy(false)}
  }
  return <main className="customer-wallet"><div className="customer-wallet-inner">
    <header className="wallet-page-header"><span>OUTSIDE / KAIROUAN</span><span className="wallet-test-label">EN TEST</span></header>
    <div className="wallet-intro"><span className="wallet-eyebrow">YOUR EVERYDAY ESCAPE</span><h1>Your daily.<br/><em>Your Outside.</em></h1><p>Vos pauses préférées, au même endroit.</p></div>
    {error && <p role="alert">{error}</p>}
    {!card && !busy && <p>Demandez votre lien personnel à l’équipe Outside. Un ancien lien peut avoir été remplacé.</p>}
    {card && <><section className="customer-wallet-card" aria-label="Carte fidélité Outside">
      <div className="wallet-card-face"><div className="wallet-card-orbit" aria-hidden="true"/><span className="wallet-member-pill">YOUR EVERYDAY CARD</span>
        <div className="wallet-logo-window"><img className="customer-wallet-brand" width="500" height="500" src={signature} alt="Outside · Your everyday escape"/></div>
        <div className="wallet-member"><small>UNE CARTE. VOTRE PAUSE.</small><h2>{card.name}</h2></div>
        <div className="wallet-card-bottom"><span>COFFEE · COOKIES · GOOD DAYS</span><ArrowUpRight size={22} aria-hidden="true"/></div>
      </div>
      <div className="wallet-stats"><div><strong><span>{card.points}</span> points de test</strong><small>Les pauses qui comptent.</small></div><div><strong><span>{card.visits}</span> visite{card.visits!==1?'s':''}</strong><small>Et plein de bons moments.</small></div></div>
      <div className="wallet-scan"><div className="wallet-scan-heading"><span className="wallet-eyebrow">SCAN. SIP. REPEAT.</span><span className="wallet-scan-dot" aria-hidden="true"/></div>
        <img className="customer-wallet-qr" src={qrImage(card.code)} alt={`QR code fidélité ${card.code}`}/><p className="customer-wallet-code">{card.code}</p>
        <p>Un petit scan avant votre prochaine pause.</p><small>Présentez ce QR code à la caisse.</small>
      </div>
    </section>
    <button className="wallet-primary" disabled={busy} onClick={()=>save('image')}><ArrowDownToLine size={19} aria-hidden="true"/><span>Télécharger ma carte en image</span><ArrowUpRight size={18} aria-hidden="true"/></button>
    <div className="wallet-native-buttons"><button disabled={busy || !card.available?.apple} onClick={()=>save('apple')}><Smartphone size={17} aria-hidden="true"/>Apple Wallet{!card.available?.apple && <small>Bientôt</small>}</button>
      <button disabled={busy || !card.available?.google} onClick={()=>save('google')}><Smartphone size={17} aria-hidden="true"/>Google Wallet{!card.available?.google && <small>Bientôt</small>}</button></div>
    <div className="wallet-update"><span>Actualisé le {new Date(card.updatedAt).toLocaleString('fr-TN')}</span><button aria-label="Actualiser mes points" disabled={busy} onClick={()=>setAttempt(value=>value+1)}><RefreshCw size={15} aria-hidden="true"/>{busy?'Chargement…':'Actualiser'}</button></div>
    <p className="customer-wallet-small">Seuls les tickets synchronisés sont comptés. Les points à jour se consultent sur cette page.</p>
    </>}
    {!card && <button className="wallet-primary" disabled={busy} onClick={()=>setAttempt(value=>value+1)}>{busy?'Chargement…':'Réessayer'}</button>}
    <details className="wallet-help"><summary>Ma carte, partout avec moi<ChevronDown size={16} aria-hidden="true"/></summary><p>Gardez votre lien personnel dans vos favoris. La carte en image permet de présenter votre QR code sans Internet. Les boutons Apple/Google seront disponibles après activation ; leurs cartes servent à vous identifier en caisse.</p></details>
    <footer className="wallet-footer"><span>YOUR EVERYDAY ESCAPE.</span><p>Programme en test · points sans valeur monétaire.<br/>Récompenses à définir.</p><small>Ce lien est personnel. Pour le remplacer, demandez à l’équipe Outside.</small></footer>
  </div></main>
}
