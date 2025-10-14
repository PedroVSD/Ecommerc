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

router.on('/').render('pages/home')

router.on('/login').render('pages/login')

//router.on('/criar-conta').render('pages/criarconta')

//const UsersController = () => import('#controllers\Users_controller.ts')
router.get('/criar-conta', [UsersController, 'create'])

router.resource('/Users', UsersController).as('Users')