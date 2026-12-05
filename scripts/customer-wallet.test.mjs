import { test } from 'node:test'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { createWalletHandler } from '../supabase/functions/customer-wallet/handler.js'
const token='a'.repeat(64)
const req=(body,method='POST')=>new Request('https://outside.test/wallet',{method,...(method==='POST'?{body:JSON.stringify(body)}:{})})
function fixture(options={}) {
 const calls=[]
 const handler=createWalletHandler({cryptoApi:webcrypto,env:key=>({SUPABASE_URL:'https://test.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'server-secret',...options.env}[key]),fetcher:async(url,settings)=>{
  calls.push({url,settings})
  if(options.fail) return new Response('{}',{status:500})
  const data=url.includes('loyalty_wallet_links')?(options.noLink?[]:[{customer_id:'customer'}]):url.includes('loyalty_customers')?[{name:'Test',card_code:'OUT-123'}]:{points:17,visits:2}
  return Response.json(data)
 },nativePass:options.nativePass})
 return {handler,calls}
}
test('la carte retourne seulement les champs nécessaires et ne met rien en cache',async()=>{
 const {handler,calls}=fixture()
 const response=await handler(req({token}))
 assert.equal(response.status,200)
 const data=await response.json()
 assert.equal(data.points,17);assert.equal(data.code,'OUT-123')
 assert.deepEqual(data.available,{google:false,apple:false})
 assert.equal(data.phone,undefined);assert.equal(data.customer_id,undefined)
 assert.equal(response.headers.get('cache-control'),'no-store')
 assert.ok(!calls[0].url.includes(token))
 assert.equal(calls[0].settings.headers.Authorization,'Bearer server-secret')
})
test('refuse le code carte public et les liens remplacés',async()=>{
 const {handler,calls}=fixture()
 assert.equal((await handler(req({token:'OUT-123'}))).status,404)
 assert.equal(calls.length,0)
 const missing=fixture({noLink:true})
 assert.equal((await missing.handler(req({token}))).status,404)
 assert.equal(missing.calls.length,1)
})
test('méthodes, taille et erreur base restent contrôlées',async()=>{
 const {handler}=fixture()
 assert.equal((await handler(req(null,'GET'))).status,405)
 assert.equal((await handler(req({token:'a'.repeat(3000)}))).status,413)
 assert.equal((await fixture({fail:true}).handler(req({token}))).status,503)
})
test('aucun faux téléchargement quand les identifiants Apple/Google manquent',async()=>{
 for(const action of ['apple','google']) {
  const response=await fixture().handler(req({token,action}))
  assert.equal(response.status,503)
  assert.match((await response.json()).error,/pas encore configuré/)
 }
})

test('lien personnel aléatoire : seule son empreinte est enregistrée, et QR généré localement',async()=>{
 const {newWalletLink,qrImage}=await import('../src/lib/customerWallet.js')
 const records=[]
 const client={from:()=>({upsert:async value=>{records.push(value);return {error:null}}})}
 const first=await newWalletLink('client',client,'https://outside.test',webcrypto)
 const second=await newWalletLink('client',client,'https://outside.test',webcrypto)
 assert.notEqual(first,second)
 assert.match(first,/^https:\/\/outside.test\/ma-carte#[0-9a-f]{64}$/)
 assert.notEqual(records[0].token_hash,first.split('#')[1])
 assert.equal(records[0].customer_id,'client')
 assert.match(qrImage('OUT-123'),/^data:image\/gif;base64,/)
})
