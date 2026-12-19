import { useRef, useState } from 'react'
import { useAuth } from './useAuth'
import { useStockSubmission } from '../lib/stockEntryData'
import { stockInvoicePath,uploadStockInvoice,validateStockInvoice } from '../lib/stockInvoices'

export function usePurchaseSubmission(rpc,onSuccess) {
  const {user}=useAuth()
  const submission=useStockSubmission(rpc,onSuccess)
  const [uploading,setUploading]=useState(false),[error,setError]=useState('')
  const lock=useRef(false), attachment=useRef(null)
  async function submit(values,file) {
    if(lock.current) return
    lock.current=true;setError('')
    try {
      let invoice=values.p_invoice || null
      if(file) {
        const problem=validateStockInvoice(file)
        if(problem) {setError(problem);return}
        if(!user?.id) {setError('Reconnectez-vous avant d’importer une facture.');return}
        if(attachment.current?.file!==file) attachment.current={file,path:stockInvoicePath(user.id,file),uploaded:false}
        if(!attachment.current.uploaded) {
          setUploading(true)
          try {await uploadStockInvoice(attachment.current.path,file);attachment.current.uploaded=true}
          catch(_) {setError('Facture non importée. Aucun achat enregistré. Réessayez.');return}
          finally {setUploading(false)}
        }
        invoice=attachment.current.path
      }
      await submission.submit({...values,p_invoice:invoice})
    } finally {lock.current=false}
  }
  return {...submission,saving:uploading || submission.saving,error:error || submission.error,submit}
}
