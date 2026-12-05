import fs from 'fs'
import path from 'path'
import vm from 'vm'

function worker(fetch) {
  const handlers = {}
  const cached = { body: 'app shell' }
  const cache = { addAll: jest.fn().mockResolvedValue() }
  const context = {
    URL, Response: class {},
    self: { location: { origin:'https://outside.test' }, addEventListener:(name, fn) => {handlers[name]=fn}, skipWaiting:jest.fn(),clients:{claim:jest.fn()} },
    caches: { open: jest.fn().mockResolvedValue(cache), match:jest.fn().mockResolvedValue(cached) },
    fetch,
  }
  vm.runInNewContext(fs.readFileSync(path.resolve('public/caisse-sw.js'),'utf8'), context)
  return { handlers, cached, cache }
}

test.each(['/caisse','/caisse/','/caisse-test'])('le rechargement hors ligne de %s utilise la page enregistrée', async route => {
  const {handlers,cached}=worker(jest.fn().mockRejectedValue(new Error('offline')))
  let response
  handlers.fetch({request:{url:`https://outside.test${route}`,method:'GET',mode:'navigate'},respondWith:value=>{response=value}})
  expect(await response).toBe(cached)
})

test('les API et les autres pages ne sont pas interceptées', () => {
  const {handlers}=worker(jest.fn())
  const respondWith=jest.fn()
  handlers.fetch({request:{url:'https://outside.test/rest/v1/profiles',method:'GET'},respondWith})
  handlers.fetch({request:{url:'https://outside.test/finance',method:'GET',mode:'navigate'},respondWith})
  expect(respondWith).not.toHaveBeenCalled()
})

test('la préparation met en cache uniquement la page et les ressources statiques locales', async () => {
  const {handlers,cache}=worker(jest.fn())
  let done
  const port={postMessage:jest.fn()}
  handlers.message({data:{type:'CACHE_CAISSE',urls:['https://outside.test/static/js/app.js','https://outside.test/rest/v1/profiles','https://external.test/static/foo.js']},ports:[port],waitUntil:promise=>{done=promise}})
  await done
  expect(cache.addAll).toHaveBeenCalledWith(['/index.html','https://outside.test/static/js/app.js'])
  expect(port.postMessage).toHaveBeenCalledWith({ok:true})
})
