import { useEffect, useState } from 'react'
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
    <img className="customer-wallet-brand" width="500" height="500" src={signature} alt="Outside · Your everyday escape"/>
    <h1>Ma carte fidélité</h1><p>Votre pause Outside, vos points.</p>
    {error && <p role="alert">{error}</p>}
    {!card && !busy && <p>Demandez votre lien personnel à l’équipe Outside. Un ancien lien peut avoir été remplacé.</p>}
    {card && <><section className="customer-wallet-card" aria-label="Carte fidélité Outside">
      <h2>{card.name}</h2><strong>{card.points} points de test</strong><p>{card.visits} visite{card.visits!==1?'s':''} enregistrée{card.visits!==1?'s':''}</p>
      <img className="customer-wallet-qr" src={qrImage(card.code)} alt={`QR code fidélité ${card.code}`}/><p className="customer-wallet-code">{card.code}</p>
      <small>Présentez ce QR code à la caisse.</small>
    </section><p className="customer-wallet-small">Mis à jour le {new Date(card.updatedAt).toLocaleString('fr-TN')} · seuls les tickets synchronisés sont comptés.</p>
      <button disabled={busy} onClick={()=>save('image')}>Télécharger ma carte en image</button>
      <button disabled={busy || !card.available?.apple} onClick={()=>save('apple')}>Ajouter à Apple Wallet{!card.available?.apple?' · bientôt':''}</button>
      <button disabled={busy || !card.available?.google} onClick={()=>save('google')}>Ajouter à Google Wallet{!card.available?.google?' · bientôt':''}</button>
      {(!card.available?.apple || !card.available?.google) && <p className="customer-wallet-small">Les intégrations Wallet attendent leur configuration émetteur. Votre carte en image est utilisable en caisse.</p>}
      <p className="customer-wallet-small">Les cartes Apple/Google servent à vous identifier en caisse. Consultez vos points à jour sur cette page.</p>
    </>}
    <button disabled={busy} onClick={()=>setAttempt(value=>value+1)}>{busy?'Chargement…':'Actualiser mes points'}</button>
    <p className="customer-wallet-small">Programme en test · points sans valeur monétaire · récompenses à définir.</p>
    <p className="customer-wallet-small">Gardez ce lien personnel. Pour le remplacer, demandez à l’équipe Outside.</p>
    <details><summary>Garder ma carte sur mon téléphone</summary><p>Enregistrez cette page dans vos favoris, ou téléchargez la carte en image pour présenter votre QR code sans Internet.</p></details>
  </div></main>
}
