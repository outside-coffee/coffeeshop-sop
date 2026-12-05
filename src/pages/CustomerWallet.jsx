import { useEffect, useState } from 'react'
import { ArrowDownToLine, ArrowUpRight, RefreshCw, Smartphone, QrCode, Home, Info, Gift, Coffee, Star, ArrowLeft } from 'lucide-react'
import signature from '../assets/outside-signature.png'
import { qrImage, walletRequest, downloadBlob, downloadCard } from '../lib/customerWallet'
import './CustomerWallet.css'
export default function CustomerWallet() {
  const [token]=useState(()=>window.location.hash.slice(1))
  const [card,setCard]=useState(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [attempt,setAttempt]=useState(0)
  const [view,setView]=useState('home')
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
  const logo = <svg className="wallet-logo" viewBox="0 130 500 250" role="img" aria-label="Outside · Your everyday escape"><title>Outside · Your everyday escape</title><image href={signature} width="500" height="500"/></svg>
  return <main className="customer-wallet"><div className="customer-wallet-inner">
    <header className="wallet-hero"><div className="wallet-brand-row">{logo}<span className="wallet-test-label">EN TEST</span></div>
      <div className="wallet-greeting"><span className="wallet-eyebrow">VOTRE EVERYDAY ESCAPE</span><h1>{card ? `Bonjour, ${card.name}.` : 'Bienvenue chez Outside.'}</h1><p>Une petite pause. Un bon moment.</p></div>
    </header>
    <div className="wallet-sheet">
    {error && <p role="alert">{error}</p>}
    {!card && !busy && <p>Demandez votre lien personnel à l’équipe Outside. Un ancien lien peut avoir été remplacé.</p>}
    {card && <>
      {view==='home' && <section className="customer-wallet-card" aria-label="Carte fidélité Outside">
        <div className="wallet-balance-heading"><span className="wallet-eyebrow">MES POINTS</span><button className="wallet-icon-button" aria-label="Actualiser mes points" disabled={busy} onClick={()=>setAttempt(value=>value+1)}><RefreshCw size={18}/></button></div>
        <div className="wallet-balance"><strong><span>{card.points}</span> points de test</strong><Star size={34} aria-hidden="true"/></div>
        <div className="wallet-balance-caption"><span>{card.visits} visite{card.visits!==1?'s':''} enregistrée{card.visits!==1?'s':''}</span><span>Outside · Kairouan</span></div>
        <button className="wallet-primary" onClick={()=>setView('qr')}><QrCode size={20} aria-hidden="true"/>Présenter ma carte<ArrowUpRight size={18} aria-hidden="true"/></button>
        <div className="wallet-benefits"><div><span className="wallet-tile-icon"><Gift size={20} aria-hidden="true"/></span><h2>Mes récompenses</h2><p>À définir</p><small>Le programme est en test.</small></div><div><span className="wallet-tile-icon"><Coffee size={20} aria-hidden="true"/></span><h2>Mes pauses</h2><p>{card.visits} visite{card.visits!==1?'s':''}</p><small>Vos tickets synchronisés.</small></div></div>
        <div className="wallet-section-heading"><h2>Ma carte, partout avec moi</h2><Smartphone size={18} aria-hidden="true"/></div>
        <button className="wallet-download-card" disabled={busy} onClick={()=>save('image')}><span><small>OUTSIDE · FIDÉLITÉ</small><strong>Télécharger ma carte en image</strong><span>{card.code}</span></span><ArrowDownToLine size={22} aria-hidden="true"/></button>
        <div className="wallet-native-buttons"><button disabled={busy || !card.available?.apple} onClick={()=>save('apple')}><Smartphone size={16} aria-hidden="true"/>Apple Wallet{!card.available?.apple && <small>Bientôt</small>}</button><button disabled={busy || !card.available?.google} onClick={()=>save('google')}><Smartphone size={16} aria-hidden="true"/>Google Wallet{!card.available?.google && <small>Bientôt</small>}</button></div>
        <p className="wallet-update">Actualisé le {new Date(card.updatedAt).toLocaleString('fr-TN')}</p>
      </section>}
      {view==='qr' && <section className="wallet-scan" aria-label="Mon QR code"><button className="wallet-back" onClick={()=>setView('home')}><ArrowLeft size={17} aria-hidden="true"/>Ma carte</button><span className="wallet-eyebrow">SCAN. SIP. REPEAT.</span><h2>Votre prochaine pause<br/>commence ici.</h2><div className="wallet-qr-frame"><img className="customer-wallet-qr" src={qrImage(card.code)} alt={`QR code fidélité ${card.code}`}/></div><p className="customer-wallet-code">{card.code}</p><p>Présentez ce QR code à la caisse.</p><small>Votre code reste le même à chaque visite.</small><button className="wallet-primary" disabled={busy} onClick={()=>save('image')}><ArrowDownToLine size={18} aria-hidden="true"/>Télécharger ma carte en image</button></section>}
      {view==='info' && <section className="wallet-info" aria-label="Informations fidélité"><span className="wallet-eyebrow">BON À SAVOIR</span><h2>Votre fidélité Outside.</h2><div><h3>Vos points</h3><p>Les points de test correspondent aux tickets rattachés à votre carte et synchronisés par l’équipe. Le barème est encore en essai.</p></div><div><h3>Vos récompenses</h3><p>Les récompenses restent à définir. Aucun avantage ni palier n’est activé pour le moment.</p></div><div><h3>Votre carte sur téléphone</h3><p>L’image téléchargée permet de présenter votre QR code sans Internet. Consultez les points à jour sur cette page.</p><p>Apple Wallet et Google Wallet seront disponibles après leur activation. Ces cartes servent à vous identifier en caisse.</p></div><div><h3>Votre lien personnel</h3><p>Gardez-le dans vos favoris. Pour le remplacer, demandez à l’équipe Outside.</p></div></section>}
    </>}
    {!card && <button className="wallet-primary" disabled={busy} onClick={()=>setAttempt(value=>value+1)}>{busy?'Chargement…':'Réessayer'}</button>}
    <footer className="wallet-footer"><span>YOUR EVERYDAY ESCAPE.</span><p>Programme en test · points sans valeur monétaire.</p></footer>
    </div>
    {card && <nav className="wallet-bottom-nav" aria-label="Navigation fidélité">{[{id:'home',label:'Ma carte',icon:Home},{id:'qr',label:'Mon QR',icon:QrCode},{id:'info',label:'Infos',icon:Info}].map(item=><button key={item.id} aria-pressed={view===item.id} onClick={()=>setView(item.id)} className={view===item.id?'active':''}><item.icon size={21} aria-hidden="true"/><span>{item.label}</span></button>)}</nav>}
  </div></main>
}
