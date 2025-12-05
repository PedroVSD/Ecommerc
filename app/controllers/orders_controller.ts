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
      .orderBy('created_at', 'desc') // Mais recentes primeiro

    return view.render('pages/orders/history', { orders })
  }
}