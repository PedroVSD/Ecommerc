/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import router from '@adonisjs/core/services/router'
import UsersController from '#controllers/Users_controller'
import Product from '#models/product'
router.on('/').render('pages/home').as('home')

router.on('/login').render('pages/Users/login').as('login.show')

router.get('/search', '#controllers/search_controller.handle').as('search.handle')

//router.on('/criar-conta').render('pages/criarconta')

//const UsersController = () => import('#controllers\Users_controller.ts')
router.get('/criar-conta', [UsersController, 'create'])

router.resource('/Users', UsersController).as('Users')

//Tem que fazer as rotas usando o controller dos usuários

const ProductsController = () => import('#controllers/products_controller')
router.resource('products', ProductsController).as('products')

router.get('/check-products', async () => {
  return Product.all()
})

// Rota temporária para contornar problema do method override
router.post('/products/:id', [ProductsController, 'update'])