import type { HttpContext } from '@adonisjs/core/http'
import Wishlist from '#models/wishlist'
import Product from '#models/product'

export default class WishlistsController {
  async index({ view, auth }: HttpContext) {
    const user = auth.user!
    const items = await Wishlist.query()
      .where('user_id', user.id)
      .preload('product')
      .orderBy('created_at', 'desc')

    const products = items.map((i) => i.product)
    return view.render('pages/wishlist', { products, items })
  }

  async toggle({ request, params, response, session, auth }: HttpContext) {
    const user = auth.user!
    const productId = Number(params.id)
    const wantsJson = request.header('accept')?.includes('application/json') || request.header('x-requested-with') === 'XMLHttpRequest'

    if (!Number.isFinite(productId)) {
      if (wantsJson) return response.status(400).json({ error: 'Produto inválido.' })
      session.flash('error', 'Produto inválido.')
      return response.redirect().back()
    }

    const product = await Product.find(productId)
    if (!product) {
      if (wantsJson) return response.status(404).json({ error: 'Produto não encontrado.' })
      session.flash('error', 'Produto não encontrado.')
      return response.redirect().back()
    }

    const existing = await Wishlist.query()
      .where('user_id', user.id)
      .where('product_id', productId)
      .first()

    let inWishlist: boolean
    let message: string
    if (existing) {
      await existing.delete()
      inWishlist = false
      message = `${product.name} removido da wishlist.`
      session.flash('success', message)
    } else {
      await Wishlist.create({ userId: user.id, productId })
      inWishlist = true
      message = `${product.name} adicionado à wishlist!`
      session.flash('success', message)
    }

    if (wantsJson) {
      return response.json({ inWishlist, message, productId })
    }

    return response.redirect().back()
  }

  async destroy({ params, response, session, auth }: HttpContext) {
    const user = auth.user!
    const productId = Number(params.id)
    await Wishlist.query().where('user_id', user.id).where('product_id', productId).delete()
    session.flash('success', 'Removido da wishlist.')
    return response.redirect().back()
  }

  // API para checar se está na wishlist (usado no frontend)
  async check({ params, auth, response }: HttpContext) {
    if (!auth.user) return response.json({ inWishlist: false })
    const productId = Number(params.id)
    const exists = await Wishlist.query()
      .where('user_id', auth.user.id)
      .where('product_id', productId)
      .first()
    return response.json({ inWishlist: !!exists })
  }
}
