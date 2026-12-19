import { supabase } from './supabase'
import { validateStockInvoice,uploadStockInvoice } from './stockInvoices'
jest.mock('./supabase',()=>({supabase:{storage:{from:jest.fn()}}}))
test('les factures sont limitées aux images et PDF de 10 Mo',()=>{
  expect(validateStockInvoice({type:'application/pdf',size:100})).toBe('')
  expect(validateStockInvoice({type:'image/jpeg',size:100})).toBe('')
  expect(validateStockInvoice({type:'text/html',size:100})).not.toBe('')
  expect(validateStockInvoice({type:'image/png',size:11*1024*1024})).not.toBe('')
})
test('une réponse perdue d’upload permet de retrouver le même fichier',async()=>{
  const upload=jest.fn().mockResolvedValue({error:{statusCode:'409'}}),createSignedUrl=jest.fn().mockResolvedValue({data:{signedUrl:'https://example.test/temporary'},error:null})
  supabase.storage.from.mockReturnValue({upload,createSignedUrl})
  const file={type:'application/pdf'}
  expect(await uploadStockInvoice('employee-purchases/actor/file.pdf',file)).toBe('employee-purchases/actor/file.pdf')
  expect(upload).toHaveBeenCalledWith('employee-purchases/actor/file.pdf',file,{upsert:false,contentType:'application/pdf'})
  expect(createSignedUrl).toHaveBeenCalledTimes(1)
})
