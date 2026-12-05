import { createWalletHandler } from './handler.js'
import { nativePass } from './native.js'
Deno.serve(createWalletHandler({env:(key:string)=>Deno.env.get(key),nativePass}))
