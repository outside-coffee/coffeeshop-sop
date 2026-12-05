import React, {act} from 'react'
import {createRoot} from 'react-dom/client'
import {MemoryRouter, useLocation} from 'react-router-dom'
import {AppRoutes} from './App'
import {useAuth} from './hooks/useAuth'
jest.mock('./hooks/useAuth',()=>({useAuth:jest.fn(),hasRole:profile=>['barista','manager','admin'].includes(profile?.role)}))
jest.mock('./lib/supabase',()=>({supabase:{}}))
jest.mock('./pages/Caisse',()=>()=> <p>Catalogue de caisse</p>)
jest.mock('./pages/Login',()=>props=> <p>{props.caisse?'Connexion caisse':'Connexion SOP'}</p>)
jest.mock('./components/Sidebar',()=>()=> <nav>Navigation SOP</nav>)
global.IS_REACT_ACT_ENVIRONMENT=true
let root,container
beforeEach(()=>{container=document.createElement('div');document.body.appendChild(container);root=createRoot(container)})
afterEach(()=>{act(()=>root.unmount());container.remove();jest.restoreAllMocks()})
function Location(){return <output>{useLocation().pathname}</output>}
function render(auth,path='/caisse'){
 useAuth.mockReturnValue(auth)
 act(()=>root.render(<MemoryRouter initialEntries={[path]}><AppRoutes/><Location/></MemoryRouter>))
}
test('la caisse redirige un visiteur vers sa connexion dédiée sans navigation SOP',()=>{
 render({user:null,loading:false})
 expect(container.textContent).toContain('Connexion caisse')
 expect(container.querySelector('output').textContent).toBe('/caisse/connexion')
 expect(container.textContent).not.toContain('Navigation SOP')
})
test.each(['admin','manager','barista','cashier'])('la caisse autonome est accessible au profil actif %s',role=>{
 render({user:{id:'staff'},profile:{name:'Test',role,actif:true},loading:false})
 expect(container.textContent).toContain('Catalogue de caisse')
 expect(container.textContent).not.toContain('Navigation SOP')
 expect(container.textContent).not.toContain('Connexion SOP')
})
test.each([{role:'barista',actif:false},{role:'unknown',actif:true},null])('un profil non autorisé ne voit pas la caisse',profile=>{
 render({user:{id:'staff'},profile,loading:false})
 expect(container.textContent).toContain('Compte non autorisé')
 expect(container.textContent).not.toContain('Catalogue de caisse')
})
test('ancien lien redirigé sans navigation SOP et déconnexion disponible dans la caisse',async()=>{
 const signOut=jest.fn().mockResolvedValue();jest.spyOn(window,'confirm').mockReturnValue(true)
 render({user:{id:'staff'},profile:{name:'Test',role:'barista',actif:true},loading:false,signOut},'/caisse-test')
 expect(container.querySelector('output').textContent).toBe('/caisse')
 expect(container.textContent).not.toContain('Navigation SOP')
 await act(async()=>[...container.querySelectorAll('button')].find(el=>el.textContent==='Se déconnecter').click())
 expect(signOut).toHaveBeenCalledTimes(1)
})

test('un compte caisse envoyé vers le SOP revient à la caisse',()=>{
 render({user:{id:'staff'},profile:{name:'Caisse matin',role:'cashier',actif:true},loading:false},'/')
 expect(container.querySelector('output').textContent).toBe('/caisse')
 expect(container.textContent).not.toContain('Navigation SOP')
})
