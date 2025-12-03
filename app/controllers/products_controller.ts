// app/Controllers/Http/ProductsController.ts
import type { HttpContext } from '@adonisjs/core/http'
import Product from '#models/product'
import { productValidator } from '#validators/product_validator'
import app from '@adonisjs/core/services/app' 
import { cuid } from '@adonisjs/core/helpers'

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
  async store({ request, response, session }: HttpContext) {
    const payload = await request.validateUsing(productValidator)

    // 2. Lógica de Upload da Imagem
    const image = request.file('image', {
      size: '2mb',
      extnames: ['jpg', 'png', 'jpeg', 'webp']
    })

    let imageName = null

    if (image) {
      if (!image.isValid) {
        // Se a imagem for inválida (tamanho ou tipo errado)
        session.flash('error', 'Imagem inválida ou muito grande (Max 2MB)')
        return response.redirect().back()
      }

      // Gera nome único: kjuh87y87h.jpg
      imageName = `${cuid()}.${image.extname}`

      // Move para public/uploads
      await image.move(app.makePath('public/uploads'), {
        name: imageName
      })
    }

    // 3. Salva no banco (junta os dados do validador + o nome da imagem)
    await Product.create({
      ...payload,
      image: imageName
    })
    session.flash('success', 'Produto criado com sucesso!')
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
  async update({ params, request, response, session }: HttpContext) {
    const product = await Product.findOrFail(params.id)
    const payload = await request.validateUsing(productValidator)

    // 1. Verifica se o usuário enviou UMA NOVA imagem
    const image = request.file('image', {
      size: '2mb',
      extnames: ['jpg', 'png', 'jpeg', 'webp']
    })

    // Se enviou imagem, processa ela
    if (image) {
      if (!image.isValid) {
        session.flash('error', 'Imagem inválida ou muito grande')
        return response.redirect().back()
      }

      const imageName = `${cuid()}.${image.extname}`
      
      await image.move(app.makePath('public/uploads'), {
        name: imageName
      })

      // Atualiza a propriedade image do produto com o novo nome
      product.image = imageName
    }

    // 2. Atualiza o resto dos dados (nome, preço, etc)
    product.merge(payload)
    
    // 3. Salva tudo
    await product.save()

    session.flash('success', 'Produto atualizado com sucesso!')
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
