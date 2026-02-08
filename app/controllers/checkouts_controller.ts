import type { HttpContext } from '@adonisjs/core/http'
import Cart from '#models/cart'
import Order from '#models/order'
import OrderItem from '#models/order_item'
import env from '#start/env'
import Stripe from 'stripe'

export default class CheckoutController {
  
  // Inicializa o Stripe
  private stripe = new Stripe(env.get('STRIPE_SECRET_KEY')!, {
    apiVersion: '2023-10-16',
  })

  /**Redireciona para o Stripe)*/
  async createSession({ auth, response, session }: HttpContext) {
    const user = auth.user!

    const cart = await Cart.query()
      .where('user_id', user.id)
      .preload('items', (q) => q.preload('product'))
      .first()

    if (!cart || cart.items.length === 0) {
      session.flash('error', 'Seu carrinho está vazio.')
      return response.redirect().back()
    }

    // Cria a lista de itens no formato do Stripe
    const lineItems = cart.items.map((item) => {
      return {
        price_data: {
          currency: 'brl',
          product_data: {
            name: item.product.name,
            // Imagens precisam ser URLs públicas (na internet). 
            // Localhost não aparece no Stripe, mas não quebra o fluxo.
            // images: [`http://seusite.com/uploads/${item.product.image}`], 
          },
          // Stripe usa centavos (R$ 10,00 vira 1000)
          unit_amount: Math.round(item.product.price * 100), 
        },
        quantity: item.quantity,
      }
    })

    const sessionStripe = await this.stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: lineItems,
      mode: 'payment',
      // URLs de retorno (Sucesso ou Cancelamento)
      // Ajuste o localhost:3333 se sua porta for diferente
      success_url: `http://localhost:3333/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `http://localhost:3333/carrinho`,
      customer_email: user.email,
    })
    if (sessionStripe.url) {
        return response.redirect(sessionStripe.url)
    }
    
    return response.redirect().back()
  }

  async success({ request, response, auth, view }: HttpContext) {
    const sessionId = request.input('session_id')
    const user = auth.user!

    const cart = await Cart.query()
        .where('user_id', user.id)
        .preload('items', (q) => q.preload('product'))
        .first()
    if (!cart) {
        const existingOrder = await Order.findBy('stripe_session_id', sessionId)
        if (existingOrder) {
            return view.render('pages/orders/success', { order: existingOrder })
        }
        return response.redirect().toRoute('home')
    }

    const total = cart.items.reduce((acc, item) => acc + (item.product.price * item.quantity), 0)

    const order = await Order.create({
        userId: user.id,
        stripeSessionId: sessionId,
        status: 'paid', // Em produção, usaríamos Webhooks para confirmar o 'paid'
        totalAmount: total
    })

    for (const item of cart.items) {
        await OrderItem.create({
            orderId: order.id,
            productId: item.productId,
            quantity: item.quantity,
            priceAtPurchase: item.product.price
        })
    }
    await cart.delete()
    return view.render('pages/orders/success', { order })
  }
}