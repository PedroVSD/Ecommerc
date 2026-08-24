import type { HttpContext } from '@adonisjs/core/http'
import Cart from '#models/cart'
import Order from '#models/order'
import OrderItem from '#models/order_item'
import Coupon from '#models/coupon'
import CouponUsage from '#models/coupon_usage'
import env from '#start/env'
import Stripe from 'stripe'
import db from '@adonisjs/lucid/services/db'

export default class CheckoutController {
  private getStripe() {
    const key = env.get('STRIPE_SECRET_KEY')
    if (!key) {
      throw new Error('STRIPE_SECRET_KEY não configurada no .env')
    }
    return new Stripe(key, {
      apiVersion: '2025-03-31.basil' as any,
    })
  }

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

    const subtotal = cart.items.reduce((acc, it) => acc + it.product.price * it.quantity, 0)

    let discount = 0
    const couponData = session.get('applied_coupon', null)
    if (couponData?.id) {
      const c = await Coupon.find(couponData.id)
      if (c && c.isUsable() && subtotal >= (c.minPurchase || 0)) {
        discount = c.calculateDiscount(subtotal)
      } else {
        session.forget('applied_coupon')
      }
    }

    // Cria a lista de itens com desconto proporcional se houver cupom
    let lineItems = cart.items.map((item) => {
      let unit = Math.round(item.product.price * 100)
      if (discount > 0 && subtotal > 0) {
        const share = (item.product.price * item.quantity) / subtotal
        const itemDiscount = Math.round((discount * share * 100) / item.quantity)
        unit = Math.max(50, unit - itemDiscount) // nunca zera
      }
      return {
        price_data: {
          currency: 'brl',
          product_data: { name: item.product.name },
          unit_amount: unit,
        },
        quantity: item.quantity,
      }
    })

    // Se cupom for 100% (edge), Stripe exige total >0, então deixa sem desconto no Stripe e aplica local
    if (discount > 0 && lineItems.reduce((s, i) => s + i.price_data.unit_amount * i.quantity, 0) <= 0) {
      lineItems = cart.items.map((item) => ({
        price_data: {
          currency: 'brl',
          product_data: { name: item.product.name },
          unit_amount: Math.round(item.product.price * 100),
        },
        quantity: item.quantity,
      }))
    }

    const stripe = this.getStripe()
    const appUrl = env.get('APP_URL') || `http://${env.get('HOST')}:${env.get('PORT')}`

    const sessionStripe = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: lineItems,
      mode: 'payment',
      success_url: `${appUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/carrinho`,
      customer_email: user.email,
    })
    if (sessionStripe.url) {
      return response.redirect(sessionStripe.url)
    }

    return response.redirect().back()
  }

  async success({ request, response, auth, view, session }: HttpContext) {
    const sessionId = request.input('session_id')
    const user = auth.user!

    if (!sessionId || typeof sessionId !== 'string') {
      session.flash('error', 'Sessão de pagamento inválida.')
      return response.redirect().toRoute('home')
    }

    // Idempotência: se pedido já existe, retorna sem recriar
    const existingOrder = await Order.findBy('stripe_session_id', sessionId)
    if (existingOrder) {
      // Garante que o pedido pertence ao usuário logado
      if (existingOrder.userId !== user.id && !user.is_admin) {
        session.flash('error', 'Pedido não pertence a este usuário.')
        return response.redirect().toRoute('home')
      }
      return view.render('pages/orders/success', { order: existingOrder })
    }

    // Verifica efetivamente no Stripe se foi pago
    try {
      const stripe = this.getStripe()
      const stripeSession = await stripe.checkout.sessions.retrieve(sessionId)
      if (stripeSession.payment_status !== 'paid') {
        session.flash('error', 'Pagamento ainda não confirmado.')
        return response.redirect().toRoute('cart.index')
      }
      if (stripeSession.customer_email && stripeSession.customer_email !== user.email) {
        session.flash('error', 'Sessão de pagamento não pertence a este usuário.')
        return response.redirect().toRoute('home')
      }
    } catch (error) {
      session.flash('error', 'Não foi possível verificar o pagamento. Tente novamente.')
      return response.redirect().toRoute('cart.index')
    }

    const cart = await Cart.query()
      .where('user_id', user.id)
      .preload('items', (q) => q.preload('product'))
      .first()

    if (!cart || cart.items.length === 0) {
      session.flash('error', 'Carrinho vazio ou já finalizado.')
      return response.redirect().toRoute('home')
    }

    const subtotal = cart.items.reduce((acc, item) => acc + item.product.price * item.quantity, 0)
    let discount = 0
    let coupon: Coupon | null = null
    const couponData2 = session.get('applied_coupon', null)
    if (couponData2?.id) {
      const c = await Coupon.find(couponData2.id)
      if (c && c.isUsable()) discount = c.calculateDiscount(subtotal), (coupon = c)
    }
    const total = Math.max(0, subtotal - discount)

    const order = await db.transaction(async (trx) => {
      const newOrder = await Order.create(
        {
          userId: user.id,
          stripeSessionId: sessionId,
          status: 'paid',
          totalAmount: total,
        },
        { client: trx }
      )

      for (const item of cart.items) {
        await OrderItem.create(
          {
            orderId: newOrder.id,
            productId: item.productId,
            quantity: item.quantity,
            priceAtPurchase: item.product.price,
          },
          { client: trx }
        )
      }

      if (coupon) {
        await CouponUsage.create(
          { couponId: coupon.id, userId: user.id, orderId: newOrder.id },
          { client: trx }
        )
        coupon.usedCount += 1
        await coupon.useTransaction(trx).save()
        session.forget('applied_coupon')
      }

      await cart.useTransaction(trx).delete()
      return newOrder
    })

    return view.render('pages/orders/success', { order })
  }
}