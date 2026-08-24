/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
*/

import router from '@adonisjs/core/services/router'
import { middleware } from '#start/kernel'

// Imports (Lazy Loading)
const UsersController = () => import('#controllers/Users_controller')
const ProductsController = () => import('#controllers/products_controller')
const AuthController = () => import('#controllers/auth_controller')
const HomeController = () => import('#controllers/home_controller')
const CartController = () => import('#controllers/carts_controller')
const CheckoutController = () => import('#controllers/checkouts_controller')
const OrdersController = () => import('#controllers/orders_controller')
const CouponsController = () => import('#controllers/coupons_controller')
const WishlistsController = () => import('#controllers/wishlists_controller')

// ==========================================
// 1. ROTAS PÚBLICAS (Qualquer um acessa)
// ==========================================

// Home
router.get('/', [HomeController, 'index']).as('home')
// Busca
router.get('/api/live-search', [ProductsController, 'liveSearch']).as('products.search')
router.get('/search', [ProductsController, 'search']).as('products.search.tela')
//Rota para buscar dados dos jogos (admin only - protege cota da RAWG)
router.get('/api/search-game', [ProductsController, 'searchGame']).use([middleware.auth(), middleware.admin()])

// qualquer um possa ver o jogo, sem login.
router.get('/products/:id', [ProductsController, 'detail']).as('products.detail')
router.get('/api/products/:id/sales', [ProductsController, 'salesChart']).as('products.sales')

// Login e Cadastro
router.get('/login', [AuthController, 'showLogin']).as('auth.showLogin')
router.post('/login', [AuthController, 'login']).as('auth.login')
router.get('/criar-conta', [UsersController, 'create']).as('users.create')
router.post('/cadastro', [UsersController, 'store']).as('users.store')

router.get('/genre/:name', [ProductsController, 'filterByGenre']).as('products.genre')

// ==========================================
// 2. ROTAS DE USUÁRIO COMUM (Precisa estar logado)
// ==========================================
router.group(() => {
  
  // Logout
  router.post('/logout', [AuthController, 'logout']).as('auth.logout')

  // Editar o PRÓPRIO perfil
  // (O usuário comum acessa isso, mas o Admin também pode acessar)
  router.get('/user/:id/edit', [UsersController, 'edit']).as('users.edit')
  router.post('/user/:id', [UsersController, 'update']).as('users.update')
  // Deletar usuários
  router.post('/user/:id/delete', [UsersController, 'destroy']).as('users.destroy')

}).use(middleware.auth())


// ==========================================
 // 3. ROTAS DE ADMINISTRADOR (Acesso Restrito)
 // ==========================================
 // Aqui está o que você pediu: Só admin entra aqui.
 router.group(() => {

   // --- GESTÃO DE PRODUTOS ---
   // Como você pediu: Acesso total (lista, criar, editar) SÓ para admin.
   router.resource('products', ProductsController).as('products')
   
   // Rota extra para update (caso seu HTML use POST)
   router.post('/products/:id', [ProductsController, 'update']).as('products.update.post')

   // --- GESTÃO DE CONTAS ---
   // Visualizar todas as contas
   router.get('/contas', [UsersController, 'index']).as('users.index')

   // --- CUPONS ---
   router.get('/cupons', [CouponsController, 'index']).as('coupons.index')
   router.get('/cupons/criar', [CouponsController, 'create']).as('coupons.create')
   router.post('/cupons', [CouponsController, 'store']).as('coupons.store')
   router.post('/cupons/:id/delete', [CouponsController, 'destroy']).as('coupons.destroy')

 }).prefix('/admin').use([middleware.auth(), middleware.admin()]) 
// ^^^ AQUI A MÁGICA: Verifica Login E Verifica se é Admin

//Rota do carrinho + cupom - permite visitante (sessão) e logado (DB) - silent auth checa sem bloquear
router.group(() => {
  router.get('/', [CartController, 'index']).as('cart.index')     // Ver o carrinho
  router.post('/add', [CartController, 'add']).as('cart.add')     // Adicionar item
  router.post('/remove/:id', [CartController, 'remove']).as('cart.remove') // Remover item
  router.post('/update/:id', [CartController, 'updateQuantity']).as('cart.update')
  router.post('/cupom/aplicar', [CouponsController, 'apply']).as('coupon.apply')
  router.post('/cupom/remover', [CouponsController, 'remove']).as('coupon.remove')
}).prefix('/carrinho').use(middleware.silent())

// Wishlist - check é público (retorna false se não logado) para não deslogar ao verificar
router.get('/wishlist/check/:id', [WishlistsController, 'check']).as('wishlist.check')
router.group(() => {
  router.get('/', [WishlistsController, 'index']).as('wishlist.index')
  router.post('/toggle/:id', [WishlistsController, 'toggle']).as('wishlist.toggle')
  router.post('/remove/:id', [WishlistsController, 'destroy']).as('wishlist.remove')
}).prefix('/wishlist').use(middleware.auth())

//Rotas do stripe
router.group(() => {
    // Rota que redireciona para o Stripe (POST)
    router.post('/create-session', [CheckoutController, 'createSession']).as('checkout.create')
    
    // Rota de retorno de Sucesso (GET)
    router.get('/success', [CheckoutController, 'success']).as('checkout.success')
    
}).prefix('/checkout').use(middleware.auth()) // Protegido por login

//Rotas do histórico dos pedidos
router.get('/meus-pedidos', [OrdersController, 'index']).as('orders.history').use(middleware.auth())


// Adicione esta rota (protegida por auth)
router.post('/products/:id/reviews', [ProductsController, 'storeReview'])
      .as('products.reviews.store')
      .use(middleware.auth())