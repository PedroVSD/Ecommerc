import type { HttpContext } from '@adonisjs/core/http'
import type Stripe from 'stripe'
import logger from '@adonisjs/core/services/logger'
import Cart from '#models/cart'
import Coupon from '#models/coupon'
import Order from '#models/order'
import OrderService from '#services/order_service'
import { getStripe, STRIPE_MIN_CHARGE_CENTS } from '#services/stripe_service'
import env from '#start/env'

export default class CheckoutController {
  /** Cria a sessão de pagamento no Stripe e redireciona o usuário para ela. */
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

    // Revalida o cupom aqui: ele pode ter sido aplicado como visitante,
    // ter expirado ou já ter sido usado por este usuário.
    let coupon: Coupon | null = null
    const couponData = session.get('applied_coupon', null)
    if (couponData?.id) {
      const c = await Coupon.find(couponData.id)
      const valid =
        c && c.isUsable() && subtotal >= (c.minPurchase || 0) && !(await c.wasUsedBy(user.id))

      if (!valid) {
        session.forget('applied_coupon')
        session.flash(
          'error',
          'O cupom aplicado não é mais válido para esta compra e foi removido.'
        )
        return response.redirect().toRoute('cart.index')
      }
      coupon = c
    }

    const lineItems = cart.items.map((item) => ({
      price_data: {
        currency: 'brl',
        product_data: {
          name: item.product.name,
          metadata: { product_id: String(item.productId) },
        },
        unit_amount: Math.round(item.product.price * 100),
      },
      quantity: item.quantity,
    }))

    const stripe = getStripe()

    // O desconto vai como cupom do Stripe, assim o valor cobrado é exatamente
    // subtotal − desconto. O Stripe exige um mínimo de R$ 0,50 por cobrança.
    let discounts: Stripe.Checkout.SessionCreateParams.Discount[] | undefined
    if (coupon) {
      const subtotalCents = lineItems.reduce((s, i) => s + i.price_data.unit_amount * i.quantity, 0)
      const discountCents = Math.min(
        Math.round(coupon.calculateDiscount(subtotal) * 100),
        subtotalCents - STRIPE_MIN_CHARGE_CENTS
      )
      if (discountCents > 0) {
        const stripeCoupon = await stripe.coupons.create({
          amount_off: discountCents,
          currency: 'brl',
          duration: 'once',
          max_redemptions: 1,
          name: `Cupom ${coupon.code}`,
        })
        discounts = [{ coupon: stripeCoupon.id }]
      }
    }

    const appUrl = env.get('APP_URL') || `http://${env.get('HOST')}:${env.get('PORT')}`

    const sessionStripe = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: lineItems,
      discounts,
      mode: 'payment',
      success_url: `${appUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/carrinho`,
      customer_email: user.email,
      client_reference_id: String(user.id),
      metadata: {
        user_id: String(user.id),
        coupon_id: coupon ? String(coupon.id) : '',
      },
    })

    if (sessionStripe.url) {
      return response.redirect(sessionStripe.url)
    }

    session.flash('error', 'Não foi possível iniciar o pagamento. Tente novamente.')
    return response.redirect().back()
  }

  /** Retorno do Stripe após o pagamento. */
  async success({ request, response, auth, view, session }: HttpContext) {
    const sessionId = request.input('session_id')
    const user = auth.user!

    if (!sessionId || typeof sessionId !== 'string') {
      session.flash('error', 'Sessão de pagamento inválida.')
      return response.redirect().toRoute('home')
    }

    let order: Order | null
    try {
      order = await OrderService.fulfillCheckoutSession(getStripe(), sessionId)
    } catch (error) {
      logger.error({ err: error, sessionId }, 'Falha ao confirmar pagamento')
      session.flash('error', 'Não foi possível verificar o pagamento. Tente novamente.')
      return response.redirect().toRoute('cart.index')
    }

    if (!order) {
      session.flash('error', 'Pagamento ainda não confirmado.')
      return response.redirect().toRoute('cart.index')
    }

    if (order.userId !== user.id && !user.is_admin) {
      session.flash('error', 'Pedido não pertence a este usuário.')
      return response.redirect().toRoute('home')
    }

    session.forget('applied_coupon')
    return view.render('pages/orders/success', { order })
  }

  /**
   * Webhook do Stripe: garante que o pedido é criado mesmo se o usuário
   * fechar a aba antes de voltar para /checkout/success.
   */
  async webhook({ request, response }: HttpContext) {
    const secret = env.get('STRIPE_WEBHOOK_SECRET')
    if (!secret) {
      return response.serviceUnavailable({ error: 'STRIPE_WEBHOOK_SECRET não configurada' })
    }

    const signature = request.header('stripe-signature')
    const payload = request.raw()
    if (!signature || !payload) {
      return response.badRequest({ error: 'Assinatura ausente' })
    }

    const stripe = getStripe()
    let event: Stripe.Event
    try {
      event = stripe.webhooks.constructEvent(payload, signature, secret)
    } catch {
      return response.badRequest({ error: 'Assinatura inválida' })
    }

    if (
      event.type === 'checkout.session.completed' ||
      event.type === 'checkout.session.async_payment_succeeded'
    ) {
      await OrderService.fulfillCheckoutSession(stripe, event.data.object.id)
    }

    return response.ok({ received: true })
  }
}
