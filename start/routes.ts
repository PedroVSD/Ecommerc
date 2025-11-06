/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import router from '@adonisjs/core/services/router'
import { middleware } from '#start/kernel'

router.get('/', async ({ view, auth }) => {
  // Esta é a linha mágica que faltava.
  // Ela verifica a sessão e carrega o usuário logado (se houver).
  await auth.check() 
  
  // Agora o objeto 'auth' está populado e será enviado para a view.
  return view.render('pages/home') 
}).as('home')

//router.on('/login').render('pages/Users/login').as('login.show')

router.get('/search', '#controllers/search_controller.handle').as('search.handle')

//router.on('/criar-conta').render('pages/criarconta')

//Rotas usuários
const UsersController = () => import('#controllers/Users_controller')
router.get('/criar-conta', [UsersController, 'create']).as('users.create')

router.post('/cadastro', [UsersController, 'store']).as('users.store')


router.group(() => {
    //router.get('/contas', [UsersController, 'index']).as('users.index')
    router.get('/user/:id/edit', [UsersController, 'edit']).as('users.edit')
})
router.post('/user/:id', [UsersController, 'update']).as('users.update')
router.delete('/user/:id', [UsersController, 'destroy']).as('users.destroy')

//Rotas produtos
const ProductsController = () => import('#controllers/products_controller')
//router.resource('products', ProductsController).as('products')

//Rotas autenticação
const AuthController = () => import('#controllers/auth_controller')

router.get('/login', [AuthController, 'showLogin']).as('auth.showLogin')

router.post('/login', [AuthController, 'login']).as('auth.login')

router
  .group(() => {
    // Rotas de Produtos
    router.resource('products', ProductsController).as('products')
    
    // Rotas de Perfil
    //router.get('/profile', [UsersController, 'profile']).as('users.profile') // (Exemplo de rota)

    // Rota de Logout
    router.post('/logout', [AuthController, 'logout']).as('auth.logout')
    
    // Rota para listar contas
    router.get('/contas', [UsersController, 'index']).as('users.index')
  })
  .use(middleware.auth())

// Rota temporária para contornar problema do method override
router.post('/products/:id', [ProductsController, 'update'])