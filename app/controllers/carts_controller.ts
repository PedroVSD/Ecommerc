import type { HttpContext } from '@adonisjs/core/http'
import Product from '#models/product'
import Cart from '#models/cart'
import CartItem from '#models/cart_item'
import Coupon from '#models/coupon'
import { MAX_ITEM_QUANTITY } from '#services/cart_service'

export default class CartController {
  private async getOrCreateUserCart(userId: number) {
    //Procura se há um carrinho existente
    let cart = await Cart.query()
      .where('user_id', userId)
      .preload('items', (query) => {
        query.preload('product') //Carrega os produtos junto
      })
      .first()

    // Se não tiver, cria um
    if (!cart) {
      cart = await Cart.create({ userId })
    }

    return cart
  }

  // 1. Exibi o Carrinho
  async index({ session, view, auth }: HttpContext) {
    let products: any[] = []

    if (auth.isAuthenticated) {
      const cart = await this.getOrCreateUserCart(auth.user!.id)

      // Mapa dos dados para o BD, e volta o formato que a View espera
      if (cart.items) {
        products = cart.items.map((item) => {
          return {
            ...item.product.serialize(),
            quantity: item.quantity,
            total: item.product.price * item.quantity,
            id: item.productId,
          }
        })
      }
    } else {
      // Parte do (Visitante)
      const cartItems = session.get('cart', [])

      if (cartItems.length > 0) {
        const ids = cartItems.map((item: any) => item.productId)
        const productsDb = await Product.query().whereIn('id', ids)

        products = productsDb.map((product) => {
          const item = cartItems.find((i: any) => i.productId === product.id)
          return {
            ...product.serialize(),
            quantity: item.quantity,
            total: product.price * item.quantity,
          }
        })
      }
    }

    const subtotal = products.reduce((acc: number, item: any) => acc + item.total, 0)

    // Cupom aplicado
    let appliedCoupon: Coupon | null = null
    let discount = 0
    const couponData = session.get('applied_coupon', null)
    if (couponData?.id) {
      const coupon = await Coupon.find(couponData.id)
      if (coupon && coupon.isUsable()) {
        appliedCoupon = coupon
        discount = coupon.calculateDiscount(subtotal)
      } else {
        session.forget('applied_coupon')
      }
    }

    const total = Math.max(0, subtotal - discount)

    return view.render('pages/cart', { products, subtotal, discount, total, appliedCoupon })
  }

  async add({ request, session, response, auth }: HttpContext) {
    const productId = Number.parseInt(request.input('productId'))
    const target = request.input('target')
    const wantsJson = request.accepts(['html', 'json']) === 'json'

    // Responde em JSON para o JavaScript (carrinho.js) e com redirect para formulários comuns
    const fail = (message: string, status = 400) => {
      if (wantsJson) return response.status(status).json({ error: message })
      session.flash('error', message)
      return response.redirect().back()
    }

    if (!productId || Number.isNaN(productId)) return fail('Produto inválido.')

    const product = await Product.find(productId)
    if (!product) return fail('Produto não encontrado.', 404)

    if (auth.isAuthenticated) {
      const cart = await this.getOrCreateUserCart(auth.user!.id)

      const existingItem = await CartItem.query()
        .where('cart_id', cart.id)
        .where('product_id', productId)
        .first()

      if (existingItem) {
        if (existingItem.quantity >= MAX_ITEM_QUANTITY) return fail('Quantidade máxima atingida.')
        existingItem.quantity += 1
        await existingItem.save()
      } else {
        await CartItem.create({
          cartId: cart.id,
          productId: productId,
          quantity: 1,
        })
      }
    } else {
      let cart = session.get('cart', [])
      const index = cart.findIndex((item: any) => Number(item.productId) === productId)

      if (index > -1) {
        if (cart[index].quantity >= MAX_ITEM_QUANTITY) return fail('Quantidade máxima atingida.')
        cart[index].quantity += 1
      } else {
        cart.push({ productId, quantity: 1 })
      }
      session.put('cart', cart)
    }

    if (wantsJson) return response.json({ ok: true, message: 'Produto adicionado ao carrinho!' })

    session.flash('success', 'Produto adicionado!')

    if (target === 'checkout') {
      return response.redirect().toRoute('cart.index')
    }
    return response.redirect().back()
  }

  async updateQuantity({ params, request, session, response, auth }: HttpContext) {
    const productId = Number.parseInt(params.id)
    const action = request.input('action') || params.action

    if (!productId || Number.isNaN(productId) || !['inc', 'dec'].includes(action)) {
      session.flash('error', 'Ação inválida.')
      return response.redirect().back()
    }

    if (auth.isAuthenticated) {
      const cart = await this.getOrCreateUserCart(auth.user!.id)
      const item = await CartItem.query()
        .where('cart_id', cart.id)
        .where('product_id', productId)
        .first()

      if (item) {
        if (action === 'inc') {
          if (item.quantity >= MAX_ITEM_QUANTITY) {
            session.flash('error', 'Quantidade máxima atingida.')
            return response.redirect().back()
          }
          item.quantity += 1
        }
        if (action === 'dec') item.quantity -= 1

        if (item.quantity <= 0) await item.delete()
        else await item.save()
      }
    } else {
      let cart = session.get('cart', [])
      const itemIndex = cart.findIndex((item: any) => item.productId === productId)

      if (itemIndex > -1) {
        if (action === 'inc') {
          if (cart[itemIndex].quantity >= MAX_ITEM_QUANTITY) {
            session.flash('error', 'Quantidade máxima atingida.')
            return response.redirect().back()
          }
          cart[itemIndex].quantity += 1
        }
        if (action === 'dec') cart[itemIndex].quantity -= 1

        if (cart[itemIndex].quantity <= 0) cart.splice(itemIndex, 1)
      }
      session.put('cart', cart)
    }

    return response.redirect().back()
  }

  async remove({ params, session, response, auth }: HttpContext) {
    const productId = Number.parseInt(params.id)

    if (!productId || Number.isNaN(productId)) {
      session.flash('error', 'Produto inválido.')
      return response.redirect().back()
    }

    if (auth.isAuthenticated) {
      const cart = await this.getOrCreateUserCart(auth.user!.id)
      await CartItem.query().where('cart_id', cart.id).where('product_id', productId).delete()
    } else {
      let cart = session.get('cart', [])
      cart = cart.filter((item: any) => Number(item.productId) !== productId)
      session.put('cart', cart)
    }

    return response.redirect().back()
  }
}
