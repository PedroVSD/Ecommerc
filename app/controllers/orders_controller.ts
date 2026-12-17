import type { HttpContext } from '@adonisjs/core/http'
import Order from '#models/order'

export default class OrdersController {
  async index({ view, auth }: HttpContext) {
    const user = auth.user!

    // Busca os pedidos do usuário, carregando os itens e os produtos dentro dos itens
    const orders = await Order.query()
      .where('user_id', user.id)
      .preload('items', (query) => {
        query.preload('product')
      })
      .orderBy('created_at', 'desc')

    const paid = orders.filter((o) => o.status === 'paid')
    const summary = {
      orders: orders.length,
      spent: paid.reduce((acc, o) => acc + Number(o.totalAmount), 0),
      games: paid.reduce((acc, o) => acc + o.items.reduce((n, i) => n + i.quantity, 0), 0),
      since: orders.length ? orders[orders.length - 1].createdAt : null,
    }

    return view.render('pages/orders/history', { orders, summary })
  }
}
