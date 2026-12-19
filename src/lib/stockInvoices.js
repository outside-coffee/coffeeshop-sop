import { supabase } from './supabase'

const extensions={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'}
export function validateStockInvoice(file) {
  if(!file) return ''
  if(!extensions[file.type]) return 'Choisissez une photo JPG, PNG ou WebP, ou un PDF.'
  if(file.size>10*1024*1024) return 'La facture doit faire au maximum 10 Mo.'
  if(!file.size) return 'Ce fichier est vide.'
  return ''
}
export function stockInvoicePath(userId,file) {
  return `employee-purchases/${userId}/${crypto.randomUUID()}.${extensions[file.type]}`
}
export async function uploadStockInvoice(path,file) {
  const {error}=await supabase.storage.from('factures').upload(path,file,{upsert:false,contentType:file.type})
  // The immutable random path is retained for retries after a lost upload response.
  if(error && !['409','Duplicate'].includes(String(error.statusCode || error.code))) throw error
  if(error) {
    const result=await supabase.storage.from('factures').createSignedUrl(path,60)
    if(result.error || !result.data?.signedUrl) throw result.error || new Error('Facture introuvable')
  }
  return path
}
export async function getStockInvoiceUrl(path) {
  const {data,error}=await supabase.storage.from('factures').createSignedUrl(path,300)
  if(error || !data?.signedUrl) throw error || new Error('Facture indisponible')
  return data.signedUrl
}
