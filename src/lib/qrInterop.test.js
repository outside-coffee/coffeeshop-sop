import qrcode from 'qrcode-generator'
import jsQR from 'jsqr'
test('le décodeur caméra lit le format QR généré par la carte Outside',()=>{
 const code='OUT-0123456789ABCDEF', qr=qrcode(0,'M');qr.addData(code);qr.make()
 const scale=8,quiet=4,size=(qr.getModuleCount()+quiet*2)*scale
 const pixels=new Uint8ClampedArray(size*size*4).fill(255)
 for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
  const row=Math.floor(y/scale)-quiet,col=Math.floor(x/scale)-quiet
  if(row>=0 && col>=0 && row<qr.getModuleCount() && col<qr.getModuleCount() && qr.isDark(row,col)) {
   const offset=(y*size+x)*4;pixels[offset]=0;pixels[offset+1]=0;pixels[offset+2]=0
  }
 }
 expect(jsQR(pixels,size,size)?.data).toBe(code)
})
