import qrcode from 'qrcode-generator'
export function qrImage(value) {
  const qr=qrcode(0,'M');qr.addData(value);qr.make();return qr.createDataURL(6,4)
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
  const canvas=document.createElement('canvas');canvas.width=900;canvas.height=1200
  const ctx=canvas.getContext('2d');ctx.fillStyle='#203a43';ctx.fillRect(0,0,900,1200)
  ctx.drawImage(brand,150,-60,600,600);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='32px sans-serif'
  ctx.fillText(card.name,450,470,800);ctx.font='24px sans-serif';ctx.fillText('CARTE FIDÉLITÉ · TEST',450,525)
  ctx.drawImage(qr,250,575,400,400);ctx.fillText(card.code,450,1025)
  ctx.font='22px sans-serif';ctx.fillText('Présentez ce QR code à la caisse.',450,1090)
  ctx.fillText('Points à jour sur votre lien personnel.',450,1130)
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
  if(!blob) throw new Error('Téléchargement impossible.')
  downloadBlob(blob,'Outside-carte-fidelite.png')
}
