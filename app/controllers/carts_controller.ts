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
        const target = request.input('target') // Captura o destino (se houver)

        // 1. Busca o carrinho atual da sessão
        let cart = session.get('cart', [])

        // 2. Verifica se o produto já está no carrinho
        const index = cart.findIndex((item: any) => item.productId == productId)

        if (index > -1) {
            // Se já existe, apenas aumenta a quantidade
            cart[index].quantity += 1
        } else {
            // Se não existe, adiciona como novo item
            cart.push({ productId: parseInt(productId), quantity: 1 })
        }

        // 3. Salva o carrinho atualizado na sessão
        session.put('cart', cart)
        session.flash('success', 'Produto adicionado ao carrinho!')

        // 4. Lógica de Redirecionamento
        // Se o botão clicado foi "Comprar Agora", vai direto para o Checkout (Carrinho)
        if (target === 'checkout') {
            return response.redirect().toRoute('cart.index')
        }

        // Caso contrário (botão do carrinho ou via AJAX), volta para a página anterior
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

    async updateQuantity({ params, session, response }: HttpContext) {
        const productId = parseInt(params.id)
        const action = params.action // 'inc' (aumentar) ou 'dec' (diminuir)

        let cart = session.get('cart', [])

        // Encontra o item no array
        const itemIndex = cart.findIndex((item: any) => item.productId === productId)

        if (itemIndex > -1) {
            if (action === 'inc') {
                // Aumenta
                cart[itemIndex].quantity += 1
            } else if (action === 'dec') {
                // Diminui
                cart[itemIndex].quantity -= 1

                // Se chegar a zero, remove do carrinho
                if (cart[itemIndex].quantity <= 0) {
                    cart.splice(itemIndex, 1)
                }
            }
        }

        // Salva o carrinho atualizado
        session.put('cart', cart)

        // Recarrega a página para atualizar os preços
        return response.redirect().back()
    }
}