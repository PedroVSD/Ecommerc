import type { HttpContext } from '@adonisjs/core/http'
import Cart from '#models/cart'
import CartItem from '#models/cart_item'
import Product from '#models/product'

export const MAX_ITEM_QUANTITY = 99

type GuestCartItem = { productId: number; quantity: number }

export default class CartService {
  /**
   * Move os itens do carrinho de visitante (sessão) para o carrinho do
   * usuário no banco. Chamado logo após login ou cadastro, para que os
   * itens adicionados antes de entrar na conta não se percam.
   */
  static async mergeGuestCart(session: HttpContext['session'], userId: number) {
    const guestItems: GuestCartItem[] = session.get('cart', [])
    if (!Array.isArray(guestItems) || guestItems.length === 0) return

    const ids = guestItems.map((item) => Number(item.productId)).filter(Number.isFinite)
    const products = await Product.query().whereIn('id', ids).select('id')
    const validIds = new Set(products.map((product) => product.id))

    const cart = await Cart.firstOrCreate({ userId })

    for (const item of guestItems) {
      const productId = Number(item.productId)
      const quantity = Math.floor(Number(item.quantity))
      if (!validIds.has(productId) || !(quantity > 0)) continue

      const existing = await CartItem.query()
        .where('cart_id', cart.id)
        .where('product_id', productId)
        .first()

      if (existing) {
        existing.quantity = Math.min(MAX_ITEM_QUANTITY, existing.quantity + quantity)
        await existing.save()
      } else {
        await CartItem.create({
          cartId: cart.id,
          productId,
          quantity: Math.min(MAX_ITEM_QUANTITY, quantity),
        })
      }
    }

    session.forget('cart')
  }
}
