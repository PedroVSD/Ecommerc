import type Stripe from 'stripe'
import db from '@adonisjs/lucid/services/db'
import Cart from '#models/cart'
import CartItem from '#models/cart_item'
import Coupon from '#models/coupon'
import CouponUsage from '#models/coupon_usage'
import Order from '#models/order'
import OrderItem from '#models/order_item'
import Product from '#models/product'

type PaidItem = { productId: number; quantity: number; unitPrice: number }

export default class OrderService {
  /**
   * Cria o pedido a partir de uma sessão de checkout paga no Stripe.
   *
   * Os itens, o cupom e o total vêm da própria sessão do Stripe (o que foi
   * realmente cobrado), nunca do carrinho atual, que pode ter mudado depois.
   *
   * É idempotente: tanto o retorno do usuário (/checkout/success) quanto o
   * webhook chamam este método, e só um pedido é criado por sessão.
   *
   * Retorna `null` se o pagamento ainda não foi confirmado.
   */
  static async fulfillCheckoutSession(stripe: Stripe, sessionId: string): Promise<Order | null> {
    const existing = await Order.findBy('stripe_session_id', sessionId)
    if (existing) return existing

    const checkout = await stripe.checkout.sessions.retrieve(sessionId)
    if (checkout.payment_status !== 'paid') return null

    const userId = Number(checkout.metadata?.user_id ?? checkout.client_reference_id)
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error(`Sessão ${sessionId} sem usuário associado`)
    }

    const items = await this.paidItems(stripe, sessionId)
    const couponId = Number(checkout.metadata?.coupon_id) || null
    const total = (checkout.amount_total ?? 0) / 100

    try {
      return await db.transaction(async (trx) => {
        const order = await Order.create(
          { userId, stripeSessionId: sessionId, status: 'paid', totalAmount: total },
          { client: trx }
        )

        for (const item of items) {
          await OrderItem.create(
            {
              orderId: order.id,
              productId: item.productId,
              quantity: item.quantity,
              priceAtPurchase: item.unitPrice,
            },
            { client: trx }
          )
        }

        if (couponId) {
          const alreadyUsed = await CouponUsage.query({ client: trx })
            .where('coupon_id', couponId)
            .where('user_id', userId)
            .first()

          // O pagamento já foi feito: se por corrida o cupom já consta como
          // usado, não falha o pedido, apenas não registra o uso de novo.
          if (!alreadyUsed) {
            await CouponUsage.create({ couponId, userId, orderId: order.id }, { client: trx })
            await Coupon.query({ client: trx }).where('id', couponId).increment('used_count', 1)
          }
        }

        // Tira do carrinho só o que foi comprado (o usuário pode ter
        // adicionado outros itens enquanto pagava).
        const cart = await Cart.query({ client: trx }).where('user_id', userId).first()
        if (cart) {
          for (const item of items) {
            const cartItem = await CartItem.query({ client: trx })
              .where('cart_id', cart.id)
              .where('product_id', item.productId)
              .first()
            if (!cartItem) continue

            cartItem.quantity -= item.quantity
            if (cartItem.quantity <= 0) await cartItem.delete()
            else await cartItem.save()
          }
        }

        return order
      })
    } catch (error) {
      // Corrida entre o webhook e o retorno do usuário: o outro já criou o pedido.
      const order = await Order.findBy('stripe_session_id', sessionId)
      if (order) return order
      throw error
    }
  }

  /** Lê os itens cobrados na sessão, com o preço unitário pago e o id do produto. */
  private static async paidItems(stripe: Stripe, sessionId: string): Promise<PaidItem[]> {
    const lineItems = await stripe.checkout.sessions.listLineItems(sessionId, {
      limit: 100,
      expand: ['data.price.product'],
    })

    const items = lineItems.data
      .map((line) => {
        const product = line.price?.product
        const productId =
          product && typeof product === 'object' && !product.deleted
            ? Number(product.metadata?.product_id)
            : Number.NaN
        const quantity = line.quantity ?? 1
        return { productId, quantity, unitPrice: (line.amount_subtotal ?? 0) / 100 / quantity }
      })
      .filter((item) => Number.isInteger(item.productId) && item.productId > 0)

    // Ignora produtos que foram apagados do catálogo entre o pagamento e agora
    const existing = await Product.query()
      .whereIn(
        'id',
        items.map((i) => i.productId)
      )
      .select('id')
    const existingIds = new Set(existing.map((p) => p.id))
    return items.filter((item) => existingIds.has(item.productId))
  }
}
