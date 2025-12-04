import type { HttpContext } from '@adonisjs/core/http'
import Product from '#models/product'
import Cart from '#models/cart'
import CartItem from '#models/cart_item'

export default class CartController {
  
  // --- AUXILIAR: Pega ou Cria o Carrinho do Usuário Logado ---
  private async getOrCreateUserCart(userId: number) {
    // Procura um carrinho existente
    let cart = await Cart.query().where('user_id', userId).preload('items', (query) => {
        query.preload('product') // Já carrega os produtos junto
    }).first()

    // Se não tiver, cria um
    if (!cart) {
      cart = await Cart.create({ userId })
    }
    
    return cart
  }

  // 1. Exibir Carrinho
  async index({ session, view, auth }: HttpContext) {
    let products = []

    if (auth.isAuthenticated) {
      // --- MODO BANCO DE DADOS (Logado) ---
      const cart = await this.getOrCreateUserCart(auth.user!.id)
      
      // Mapeia os dados do banco para o formato que a View espera
      if (cart.items) {
        products = cart.items.map((item) => {
          return {
            ...item.product.serialize(), // Dados do jogo
            quantity: item.quantity,
            total: item.product.price * item.quantity,
            id: item.productId // Importante para o link de remover funcionar
          }
        })
      }

    } else {
      // --- MODO SESSÃO (Visitante) ---
      const cartItems = session.get('cart', [])
      
      if (cartItems.length > 0) {
        const ids = cartItems.map((item: any) => item.productId)
        const productsDb = await Product.query().whereIn('id', ids)

        products = productsDb.map((product) => {
          const item = cartItems.find((i: any) => i.productId === product.id)
          return {
            ...product.serialize(),
            quantity: item.quantity,
            total: product.price * item.quantity
          }
        })
      }
    }

    const total = products.reduce((acc, item) => acc + item.total, 0)
    return view.render('pages/cart', { products, total })
  }

  // 2. Adicionar Item
  async add({ request, session, response, auth }: HttpContext) {
    const productId = parseInt(request.input('productId'))
    const target = request.input('target')

    if (auth.isAuthenticated) {
      // --- MODO BANCO DE DADOS ---
      const cart = await this.getOrCreateUserCart(auth.user!.id)
      
      // Verifica se o item já existe nesse carrinho
      const existingItem = await CartItem.query()
        .where('cart_id', cart.id)
        .where('product_id', productId)
        .first()

      if (existingItem) {
        existingItem.quantity += 1
        await existingItem.save()
      } else {
        await CartItem.create({
          cartId: cart.id,
          productId: productId,
          quantity: 1
        })
      }

    } else {
      // --- MODO SESSÃO ---
      let cart = session.get('cart', [])
      const index = cart.findIndex((item: any) => item.productId == productId)

      if (index > -1) {
        cart[index].quantity += 1
      } else {
        cart.push({ productId, quantity: 1 })
      }
      session.put('cart', cart)
    }

    session.flash('success', 'Produto adicionado!')
    
    if (target === 'checkout') {
        return response.redirect().toRoute('cart.index')
    }
    return response.redirect().back()
  }

  // 3. Atualizar Quantidade (+/-)
  async updateQuantity({ params, session, response, auth }: HttpContext) {
    const productId = parseInt(params.id)
    const action = params.action

    if (auth.isAuthenticated) {
        // --- MODO BANCO DE DADOS ---
        const cart = await this.getOrCreateUserCart(auth.user!.id)
        const item = await CartItem.query()
            .where('cart_id', cart.id)
            .where('product_id', productId)
            .first()

        if (item) {
            if (action === 'inc') item.quantity += 1
            if (action === 'dec') item.quantity -= 1
            
            if (item.quantity <= 0) await item.delete()
            else await item.save()
        }

    } else {
        // --- MODO SESSÃO ---
        let cart = session.get('cart', [])
        const itemIndex = cart.findIndex((item: any) => item.productId === productId)

        if (itemIndex > -1) {
            if (action === 'inc') cart[itemIndex].quantity += 1
            if (action === 'dec') cart[itemIndex].quantity -= 1
            
            if (cart[itemIndex].quantity <= 0) cart.splice(itemIndex, 1)
        }
        session.put('cart', cart)
    }

    return response.redirect().back()
  }

  // 4. Remover Item
  async remove({ params, session, response, auth }: HttpContext) {
    const productId = parseInt(params.id)

    if (auth.isAuthenticated) {
        // --- MODO BANCO DE DADOS ---
        const cart = await this.getOrCreateUserCart(auth.user!.id)
        await CartItem.query()
            .where('cart_id', cart.id)
            .where('product_id', productId)
            .delete()
    } else {
        // --- MODO SESSÃO ---
        let cart = session.get('cart', [])
        cart = cart.filter((item: any) => item.productId != productId)
        session.put('cart', cart)
    }
    
    return response.redirect().back()
  }
}