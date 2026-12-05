const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }
export function nativeAvailability(env) {
  return {
    google: ['GOOGLE_WALLET_ISSUER_ID','GOOGLE_WALLET_CLASS_ID','GOOGLE_WALLET_SERVICE_EMAIL','GOOGLE_WALLET_PRIVATE_KEY','WALLET_PUBLIC_ORIGIN'].every(key=>!!env(key)),
    apple: ['APPLE_WALLET_PASS_TYPE_ID','APPLE_WALLET_TEAM_ID','APPLE_WALLET_SIGNER_CERT','APPLE_WALLET_SIGNER_KEY','APPLE_WALLET_WWDR','APPLE_WALLET_ICON_BASE64'].every(key=>!!env(key)),
  }
}
export function createWalletHandler({ env, fetcher = fetch, cryptoApi = crypto, nativePass }) {
  const json = (body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}})
  return async request => {
    if(request.method==='OPTIONS') return new Response(null,{status:204,headers:cors})
    if(request.method!=='POST') return json({error:'Méthode refusée.'},405)
    try {
      const raw=await request.text()
      if(raw.length>2048) return json({error:'Requête trop longue.'},413)
      const { token, action='card' }=JSON.parse(raw)
      if(typeof token!=='string' || !/^[0-9a-f]{64}$/.test(token)) return json({error:'Carte introuvable ou lien remplacé.'},404)
      if(!['card','google','apple'].includes(action)) return json({error:'Action inconnue.'},400)
      const digest=await cryptoApi.subtle.digest('SHA-256',new TextEncoder().encode(token))
      const hash=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('')
      const base=env('SUPABASE_URL'), key=env('SUPABASE_SERVICE_ROLE_KEY')
      if(!base || !key) throw new Error('Backend not configured')
      const headers={apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'}
      async function rest(path,options={}) {
        const response=await fetcher(`${base}/rest/v1/${path}`,{...options,headers})
        if(!response.ok) throw new Error('Database error')
        return response.json()
      }
      const links=await rest(`loyalty_wallet_links?token_hash=eq.${hash}&select=customer_id`)
      if(!links.length) return json({error:'Carte introuvable ou lien remplacé.'},404)
      const id=links[0].customer_id
      const clients=await rest(`loyalty_customers?id=eq.${encodeURIComponent(id)}&select=name,card_code`)
      if(!clients.length) return json({error:'Carte introuvable ou lien remplacé.'},404)
      const summary=await rest('rpc/get_loyalty_wallet_summary',{method:'POST',body:JSON.stringify({p_customer_id:id})})
      const card={name:clients[0].name,code:clients[0].card_code,points:Number(summary.points),visits:Number(summary.visits),test:true,updatedAt:new Date().toISOString()}
      const available=nativeAvailability(env)
      if(action==='card') return json({...card,available})
      if(!available[action]) return json({error:`${action==='apple'?'Apple':'Google'} Wallet n’est pas encore configuré pour Outside.`},503)
      return await nativePass(action,card,env,cors)
    } catch (_) { return json({error:'Carte temporairement indisponible. Réessayez.'},503) }
  }
}
