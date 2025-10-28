/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import router from '@adonisjs/core/services/router'

router.on('/').render('pages/home').as('home')

router.on('/login').render('pages/Users/login').as('login.show')

router.get('/search', '#controllers/search_controller.handle').as('search.handle')

//router.on('/criar-conta').render('pages/criarconta')
//Rotas usuários
const UsersController = () => import('#controllers/Users_controller')
router.get('/criar-conta', [UsersController, 'create']).as('users.create')

router.post('/cadastro', [UsersController, 'store']).as('users.store')


router.group(() => {
    router.get('/contas', [UsersController, 'index']).as('users.index')
    router.get('/user/:id/edit', [UsersController, 'edit']).as('users.edit')
})
router.post('/user/:id', [UsersController, 'update']).as('users.update')
router.delete('/user/:id', [UsersController, 'destroy']).as('users.destroy')

//Rotas produtos
const ProductsController = () => import('#controllers/products_controller')
router.resource('products', ProductsController).as('products')

//Não entendi o porque tem esse handler abaixo para mostrar os produtos, sendo que á configurei no controller.
//Mas se remover ele, não mostra os produtos as slvar o arquivo
//Esse método abaixo se refere ao index do controller
//TENHO QUE CONCERTAR ESSA ROTA


// Rota temporária para contornar problema do method override
router.post('/products/:id', [ProductsController, 'update'])