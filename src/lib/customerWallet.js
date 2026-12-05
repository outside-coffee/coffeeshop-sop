import qrcode from 'qrcode-generator'
export function qrImage(value) {
  const qr=qrcode(0,'M');qr.addData(value);qr.make();return qr.createDataURL(6,24)
}
export async function newWalletLink(customerId,client,origin=window.location.origin,cryptoApi=window.crypto) {
  const token=Array.from(cryptoApi.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join('')
  const digest=await cryptoApi.subtle.digest('SHA-256',new TextEncoder().encode(token))
  const token_hash=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('')
  const {error}=await client.from('loyalty_wallet_links').upsert({customer_id:customerId,token_hash},{onConflict:'customer_id'})
  if(error) throw new Error('Impossible de créer le lien client.')
  return `${origin}/ma-carte#${token}`
}
export async function walletRequest(token,action='card') {
  const response=await fetch(`${process.env.REACT_APP_SUPABASE_URL}/functions/v1/customer-wallet`,{
    method:'POST',headers:{'Content-Type':'application/json',apikey:process.env.REACT_APP_SUPABASE_ANON_KEY},
    body:JSON.stringify({token,action}),cache:'no-store',referrerPolicy:'no-referrer',
  })
  if(!response.ok) {
    const data=await response.json().catch(()=>({}))
    throw new Error(data.error || 'Carte indisponible. Réessayez.')
  }
  return action==='apple' ? response.blob() : response.json()
}
export function downloadBlob(blob,filename) {
  const url=URL.createObjectURL(blob),link=document.createElement('a')
  link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
export async function downloadCard(card,logo) {
  const load=src=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=src})
  const [brand,qr]=await Promise.all([load(logo),load(qrImage(card.code))])
  const canvas=document.createElement('canvas');canvas.width=900;canvas.height=1280
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#f6f1e8';ctx.fillRect(0,0,900,1280)
  ctx.fillStyle='#203a43';ctx.fillRect(0,0,900,510)
  ctx.strokeStyle='#d7e3bb35';ctx.lineWidth=2
  for(const radius of [135,180,225]) { ctx.beginPath();ctx.arc(925,190,radius,0,Math.PI*2);ctx.stroke() }
  ctx.fillStyle='#d7e3bb';ctx.fillRect(60,45,280,42)
  ctx.fillStyle='#203a43';ctx.font='bold 17px sans-serif';ctx.fillText('YOUR EVERYDAY CARD',78,73)
  ctx.drawImage(brand,55,50,450,450)
  ctx.fillStyle='#d6ddd9';ctx.font='17px sans-serif';ctx.fillText('UNE CARTE. VOTRE PAUSE.',60,350)
  ctx.fillStyle='#fff';ctx.font='38px sans-serif';ctx.fillText(card.name,60,404,760)
  ctx.strokeStyle='#ffffff30';ctx.beginPath();ctx.moveTo(60,440);ctx.lineTo(840,440);ctx.stroke()
  ctx.fillStyle='#d7e3bb';ctx.font='16px sans-serif';ctx.fillText('COFFEE · COOKIES · GOOD DAYS',60,480)
  ctx.fillStyle='#203a43';ctx.textAlign='center';ctx.font='bold 21px sans-serif';ctx.fillText('SCAN. SIP. REPEAT.',450,572)
  ctx.fillStyle='#fff';ctx.fillRect(220,600,460,460)
  ctx.imageSmoothingEnabled=false;ctx.drawImage(qr,240,620,420,420)
  ctx.fillStyle='#203a43';ctx.font='23px monospace';ctx.fillText(card.code,450,1100)
  ctx.font='23px sans-serif';ctx.fillText('Un petit scan avant votre prochaine pause.',450,1150)
  ctx.fillStyle='#6b756d';ctx.font='18px sans-serif';ctx.fillText('Points à jour sur votre lien personnel · carte de test',450,1195)
  ctx.fillStyle='#a64d28';ctx.font='bold 18px sans-serif';ctx.fillText('YOUR EVERYDAY ESCAPE.',450,1245)
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
  if(!blob) throw new Error('Téléchargement impossible.')
  downloadBlob(blob,'Outside-carte-fidelite.png')
}
