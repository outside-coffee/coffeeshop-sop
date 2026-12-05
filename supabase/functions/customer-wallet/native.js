export async function nativePass(action,card,env,cors) {
  if(action==='google') {
    const {SignJWT,importPKCS8}=await import('npm:jose@6.3.0')
    const key=await importPKCS8(env('GOOGLE_WALLET_PRIVATE_KEY').replace(/\\n/g,'\n'),'RS256')
    const issuer=env('GOOGLE_WALLET_ISSUER_ID')
    const jwt=await new SignJWT({typ:'savetowallet',origins:[new URL(env('WALLET_PUBLIC_ORIGIN')).origin],payload:{loyaltyObjects:[{
      id:`${issuer}.${card.code.replace(/-/g,'_')}`,classId:env('GOOGLE_WALLET_CLASS_ID'),state:'ACTIVE',accountId:card.code,
      barcode:{type:'QR_CODE',value:card.code,alternateText:card.code},
      textModulesData:[{id:'test',header:'CARTE DE TEST',body:'Outside · Your everyday escape. Points et récompenses à consulter sur votre carte web.'}],
    }]}}).setProtectedHeader({alg:'RS256'}).setIssuer(env('GOOGLE_WALLET_SERVICE_EMAIL')).setAudience('google').setIssuedAt().setExpirationTime('10m').sign(key)
    return new Response(JSON.stringify({url:`https://pay.google.com/gp/v/save/${jwt}`}),{headers:{...cors,'Content-Type':'application/json'}})
  }
  const {PKPass}=await import('npm:passkit-generator@3.7.0')
  const {Buffer}=await import('node:buffer')
  const pem=key=>env(key).replace(/\\n/g,'\n')
  const icon=Buffer.from(env('APPLE_WALLET_ICON_BASE64'),'base64')
  const pass=new PKPass({'icon.png':icon,'icon@2x.png':icon},{wwdr:pem('APPLE_WALLET_WWDR'),signerCert:pem('APPLE_WALLET_SIGNER_CERT'),signerKey:pem('APPLE_WALLET_SIGNER_KEY'),signerKeyPassphrase:env('APPLE_WALLET_KEY_PASSPHRASE') || undefined},{
    formatVersion:1,passTypeIdentifier:env('APPLE_WALLET_PASS_TYPE_ID'),teamIdentifier:env('APPLE_WALLET_TEAM_ID'),serialNumber:card.code,
    organizationName:'Outside',description:'Outside · Fidélité · TEST',logoText:'Outside',backgroundColor:'rgb(32,58,67)',foregroundColor:'rgb(255,255,255)',labelColor:'rgb(238,221,204)',
  })
  pass.type='storeCard'
  pass.primaryFields.push({key:'member',label:'CARTE DE TEST',value:'Outside coffee shop'})
  pass.secondaryFields.push({key:'code',label:'VOTRE CARTE',value:card.code})
  pass.backFields.push({key:'info',label:'Votre fidélité',value:'Présentez ce QR code à la caisse. Consultez vos points de test à jour sur votre carte web personnelle. Aucune valeur monétaire.'})
  pass.setBarcodes({format:'PKBarcodeFormatQR',message:card.code,messageEncoding:'iso-8859-1',altText:card.code})
  return new Response(new Uint8Array(pass.getAsBuffer()),{headers:{...cors,'Content-Type':'application/vnd.apple.pkpass','Content-Disposition':'attachment; filename="Outside.pkpass"'}})
}
