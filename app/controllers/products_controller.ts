// app/Controllers/Http/ProductsController.ts
import type { HttpContext } from '@adonisjs/core/http'
import Product from '#models/product'
import { productValidator } from '#validators/product_validator'
import app from '@adonisjs/core/services/app' 
import { cuid } from '@adonisjs/core/helpers'
import env from '#start/env'
import Review from '#models/review'

export default class ProductsController {

  /*O list se refere ao show, mas quando tento acessar a rota /list, o servidor reclama que não tem o método show, sendo que o método é index.
  Quando muda para o show, funciona, mas quando salvo o produto fala que não tem o index. */
  async index({ view, request }: HttpContext) {
    const page = request.input('page', 1)
    
    const limit = 20

    const products = await Product.query()
      .orderBy('id', 'desc')
      .paginate(page, limit)

    return view.render('pages/products/list', { products })
  }

  async create({ view }: HttpContext) {
    return view.render('pages/products/create')
  }

  async store({ request, response, session }: HttpContext) {

    const payload = await request.validateUsing(productValidator)
    const imageFile = request.file('image', {
      size: '2mb',
      extnames: ['jpg', 'png', 'jpeg', 'webp']
    })

    const apiImageUrl = request.input('api_image_url')

    let finalImage = null

    if (imageFile) {
      if (!imageFile.isValid) {
        session.flash('error', 'Imagem inválida ou muito grande (Max 2MB)')
        return response.redirect().back()
      }
      const imageName = `${cuid()}.${imageFile.extname}`
      await imageFile.move(app.makePath('public/uploads'), {
        name: imageName
      })
      finalImage = imageName
    
    } else if (apiImageUrl) {
      finalImage = apiImageUrl
    }

    await Product.create({
      ...payload,
      image: finalImage
    })

    session.flash('success', 'Produto criado com sucesso!')
    return response.redirect().toRoute('products.index')
  }


  async edit({ params, view }: HttpContext) {
    const product = await Product.findOrFail(params.id)
    return view.render('pages/products/create', { product })
  }

  async update({ params, request, response, session }: HttpContext) {
    const product = await Product.findOrFail(params.id)
    const payload = await request.validateUsing(productValidator)

    const imageFile = request.file('image', {
      size: '2mb',
      extnames: ['jpg', 'png', 'jpeg', 'webp']
    })
    
    const apiImageUrl = request.input('api_image_url')

    if (imageFile) {
      if (!imageFile.isValid) {
        session.flash('error', 'Imagem inválida')
        return response.redirect().back()
      }
      const imageName = `${cuid()}.${imageFile.extname}`
      await imageFile.move(app.makePath('public/uploads'), {
        name: imageName
      })
      product.image = imageName
    
    } else if (apiImageUrl) {
      product.image = apiImageUrl
    }

    product.merge(payload)
    await product.save()

    session.flash('success', 'Produto atualizado com sucesso!')
    return response.redirect().toRoute('products.index')
  }

  async destroy({ params, response }: HttpContext) {
    const product = await Product.findOrFail(params.id)
    await product.delete()
    return response.redirect().toRoute('products.index')
  }
  async show({ params, view }: HttpContext){
    const product = await Product.findOrFail(params.id)

    return view.render('pages/products/show', {product})
  }

public async detail({ params, view, auth }: HttpContext) {
    await auth.check()

    const product = await Product.findOrFail(params.id)
    
    await product.load('reviews', (loader) => {
      loader.preload('user')
      loader.orderBy('created_at', 'desc')
    })

    return view.render('pages/products/detail', { 
      product
    })
  }


  public async searchGame({ request, response }: HttpContext) {
    const name = request.input('name')
    const apiKey = env.get('RAWG_API_KEY')

    if (!name) return response.badRequest({ error: 'Nome é obrigatório' })

    try {
      const apiResponse = await fetch(`https://api.rawg.io/api/games?key=${apiKey}&search=${name}&page_size=1`)
      const data = await apiResponse.json()

      if (!data.results || data.results.length === 0) {
        return response.notFound({ error: 'Jogo não encontrado' })
      }

      const game = data.results[0]

      return response.json({
        name: game.name,
        image: game.background_image,
        description: `Lançado em: ${game.released}. Avaliação: ${game.rating}/5. Gêneros: ${game.genres.map((g: any) => g.name).join(', ')}.`,
        platforms: game.platforms.map((p: any) => p.platform.name)
      })

    } catch (error) {
      return response.internalServerError({ error: 'Erro ao conectar com RAWG' })
    }
  }

  async search({ request, response, view }: HttpContext) {
    const term = request.input('q')
    const genre = request.input('genre')
    const page = request.input('page', 1)
    const limit = 20

    if (!term && !genre) {
      return response.redirect().toRoute('home') 
    }

    const query = Product.query().orderBy('id', 'desc')

    if (term) {
      query.where((q) => {
        q.where('name', 'LIKE', `%${term}%`)
         .orWhere('description', 'LIKE', `%${term}%`)
      })
    }

    if (genre) {
      query.where('genre', genre)
    }

    const products = await query.paginate(page, limit)

    return view.render('pages/search', { products, term, genre })
  }

  async liveSearch({ request, response }: HttpContext) {
    const term = request.input('q')

    if (!term) {
      return response.json([])
    }

    const products = await Product.query()
      .where('name', 'LIKE', `%${term}%`)
      .limit(5)

    return response.json(products)
  }

  public async filterByGenre({ params, view }: HttpContext) {
    const genreName = params.name

    const products = await Product.query()
      .whereRaw('LOWER(genre) = ?', [genreName.toLowerCase()])
      .orderBy('name', 'asc')

    if (products.length === 0) {
      const fallback = await Product.query()
        .whereLike('genre', `%${genreName}%`)
        .orWhere('description', 'LIKE', `%${genreName}%`)
        .orderBy('name', 'asc')

      return view.render('pages/products/genre', {
        products: fallback,
        genre: genreName
      })
    }

    return view.render('pages/products/genre', {
      products,
      genre: genreName
    })
  }


public async storeReview({ params, request, response, auth, session }: HttpContext) {
    const user = auth.user!
    const productId = params.id
    const data = request.only(['rating', 'comment'])

    if (!data.rating) {
      session.flash('error', 'Por favor, escolha uma nota de 1 a 5.')
      return response.redirect().back()
    }

    await Review.create({
      userId: user.id,
      productId: Number(productId),
      rating: Number(data.rating),
      comment: data.comment,
    })

    session.flash('success', 'Obrigado pela sua avaliação!')
    return response.redirect().back()
  }
}
