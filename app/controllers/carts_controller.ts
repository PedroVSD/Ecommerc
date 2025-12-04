// app/controllers/cart_controller.ts
import type { HttpContext } from '@adonisjs/core/http'
import Product from '#models/product'

export default class CartController {

    // Exibe o carrinho
    async index({ session, view }: HttpContext) {
        const cartItems = session.get('cart', [])

        if (cartItems.length === 0) {
            return view.render('pages/cart', { products: [], total: 0 })
        }

        const ids = cartItems.map((item: any) => item.productId)
        const productsDb = await Product.query().whereIn('id', ids)

        const products = productsDb.map((product) => {
            const item = cartItems.find((i: any) => i.productId === product.id)
            return {
                ...product.serialize(),
                quantity: item.quantity,
                total: product.price * item.quantity
            }
        })

        const total = products.reduce((acc, item) => acc + item.total, 0)

        return view.render('pages/cart', { products, total })
    }

    // Adiciona ao carrinho
    async add({ request, session, response }: HttpContext) {
        const productId = request.input('productId')
        let cart = session.get('cart', [])

        session.put('cart', cart)
        // Procura se já tem o produto no carrinho
        const index = cart.findIndex((item: any) => item.productId == productId)

        if (index > -1) {
            cart[index].quantity += 1
        } else {
            cart.push({ productId: parseInt(productId), quantity: 1 })
        }

        session.put('cart', cart)
        session.flash('success', 'Produto adicionado!')

        session.flash('success', 'Produto adicionado!') // Mensagem para o modo sem JS
        return response.redirect().back()
    }

    // Remove do carrinho
    async remove({ params, session, response }: HttpContext) {
        const productId = params.id
        let cart = session.get('cart', [])

        cart = cart.filter((item: any) => item.productId != productId)
        session.put('cart', cart)

        return response.redirect().back()
    }
}