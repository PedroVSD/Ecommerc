// app/Controllers/Http/ProductsController.ts
import type { HttpContext } from '@adonisjs/core/http'
import Product from '#models/product'
import { productValidator } from '#validators/product_validator'

export default class ProductsController {
  /**
   * Mostra a lista de todos os produtos.
   */
  /*O list se refere ao show, mas quando tento acessar a rota /list, o servidor reclama que não tem o método show, sendo que o método é index.
  Quando muda para o show, funciona, mas quando salvo o produto fala que não tem o index. */
  async index({ view }: HttpContext) {
    const products = await Product.all()
    return view.render('pages/products/list', { products })
  }

  /**
   * Mostra o formulário para criar um novo produto.
   */
  async create({ view }: HttpContext) {
    return view.render('pages/products/create')
  }

  /**
   * Salva o novo produto no banco.
   */
  async store({ request, response }: HttpContext) {
    const payload = await request.validateUsing(productValidator)
    await Product.create(payload)
    return response.redirect().toRoute('products.index')
  }

  /**
   * Mostra o formulário para editar um produto existente.
   */
  async edit({ params, view }: HttpContext) {
    // findOrFail busca o produto ou retorna erro 404 se não encontrar
    const product = await Product.findOrFail(params.id)
    return view.render('pages/products/create', { product })
  }

  /**
   * Atualiza um produto no banco.
   */
  async update({ params, request, response }: HttpContext) {
    const product = await Product.findOrFail(params.id)
    const payload = await request.validateUsing(productValidator)

    product.merge(payload) // 'merge' atualiza as propriedades do objeto
    await product.save() // 'save' persiste as alterações no banco

    return response.redirect().toRoute('products.index')
  }

  /**
   * Deleta um produto.
   */
  async destroy({ params, response }: HttpContext) {
    const product = await Product.findOrFail(params.id)
    await product.delete()
    return response.redirect().toRoute('products.index')
  }
//Mostra o produto detalhado
  async show({ params, view }: HttpContext){
    const product = await Product.findOrFail(params.id)
    return view.render('pages/products/show', {product})
  }
}
