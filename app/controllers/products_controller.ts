// app/Controllers/Http/ProductsController.ts
import type { HttpContext } from '@adonisjs/core/http'
import Product from '#models/product'
import { productValidator } from '#validators/product_validator'
import app from '@adonisjs/core/services/app' 
import { cuid } from '@adonisjs/core/helpers'
import env from '#start/env'
import Review from '#models/review'

export default class ProductsController {
  /**
   * Mostra a lista de todos os produtos.
   */
  /*O list se refere ao show, mas quando tento acessar a rota /list, o servidor reclama que não tem o método show, sendo que o método é index.
  Quando muda para o show, funciona, mas quando salvo o produto fala que não tem o index. */
  async index({ view, request }: HttpContext) {
    // 1. Pega a página da URL (se não tiver, assume 1)
    const page = request.input('page', 1)
    
    // 2. Define o limite por página
    const limit = 20

    // 3. Busca paginado (Adicionei orderBy para os novos aparecerem primeiro)
    const products = await Product.query()
      .orderBy('id', 'desc')
      .paginate(page, limit)

    // O Adonis passa o objeto de paginação para a view automaticamente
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
    // Valida os dados (mas permite image ser nula no validator se for usar a API)
    // Se seu validator obriga 'image', você terá que ajustá-lo ou validar manualmente aqui.
    const payload = await request.validateUsing(productValidator)

    // 1. Tenta pegar o arquivo de upload
    const imageFile = request.file('image', {
      size: '2mb',
      extnames: ['jpg', 'png', 'jpeg', 'webp']
    })

    // 2. Pega a URL da API (campo hidden do formulário)
    const apiImageUrl = request.input('api_image_url')

    let finalImage = null

    // LÓGICA DE DECISÃO:
    if (imageFile) {
      if (!imageFile.isValid) {
        session.flash('error', 'Imagem inválida ou muito grande (Max 2MB)')
        return response.redirect().back()
      }
      // Gera nome e salva no disco
      const imageName = `${cuid()}.${imageFile.extname}`
      await imageFile.move(app.makePath('public/uploads'), {
        name: imageName
      })
      finalImage = imageName // Salva o nome do arquivo (ex: "ck...jpg")
    
    } else if (apiImageUrl) {
      // Se não tem arquivo, usa a URL da API direto
      finalImage = apiImageUrl // Salva a URL completa (ex: "https://media.rawg...")
    }

    // 3. Salva no banco
    await Product.create({
      ...payload,
      image: finalImage // Pode ser nome de arquivo OU url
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

    const imageFile = request.file('image', {
      size: '2mb',
      extnames: ['jpg', 'png', 'jpeg', 'webp']
    })
    
    const apiImageUrl = request.input('api_image_url')

    // Se enviou arquivo novo, processa e substitui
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
      // Se não enviou arquivo, mas mandou nova URL da API, atualiza
      // (Útil se o usuário editou e clicou em "Auto-Preencher" de novo)
      product.image = apiImageUrl
    }

    // Atualiza o resto
    product.merge(payload)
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

public async detail({ params, view, auth }: HttpContext) {
    
    // 1. O PULO DO GATO: Verifica silenciosamente se tem usuário logado
    // Isso popula o 'auth.user' para a View usar no @if(auth.user)
    await auth.check()

    const product = await Product.findOrFail(params.id)
    
    // 2. Carrega os comentários e quem fez
    await product.load('reviews', (loader) => {
      loader.preload('user')
      loader.orderBy('created_at', 'desc') // Mais recentes primeiro
    })

    // 3. Lógica da Wishlist (para o coração funcionar)

    // 4. Renderiza a página detail.edge
    return view.render('pages/products/detail', { 
      product
    })
  }


  public async searchGame({ request, response }: HttpContext) {
    const name = request.input('name')
    const apiKey = env.get('RAWG_API_KEY')

    if (!name) return response.badRequest({ error: 'Nome é obrigatório' })

    try {
      // Busca na API
      const apiResponse = await fetch(`https://api.rawg.io/api/games?key=${apiKey}&search=${name}&page_size=1`)
      const data = await apiResponse.json()

      if (!data.results || data.results.length === 0) {
        return response.notFound({ error: 'Jogo não encontrado' })
      }

      const game = data.results[0] // Pega o primeiro resultado (o mais provável)

      // Mapeia os dados para facilitar no frontend
      return response.json({
        name: game.name,
        image: game.background_image,
        description: `Lançado em: ${game.released}. Avaliação: ${game.rating}/5. Gêneros: ${game.genres.map((g: any) => g.name).join(', ')}.`,
        // Tenta adivinhar a plataforma principal baseada no nome
        platforms: game.platforms.map((p: any) => p.platform.name)
      })

    } catch (error) {
      return response.internalServerError({ error: 'Erro ao conectar com RAWG' })
    }
  }

// app/controllers/products_controller.ts

  async search({ request, response, view }: HttpContext) {
    const term = request.input('q')
    const genre = request.input('genre') // <--- Pega o gênero da URL
    const page = request.input('page', 1)
    const limit = 20

    // Se não tem busca nem filtro, volta pra home
    if (!term && !genre) {
      return response.redirect().toRoute('home') 
    }

    const query = Product.query().orderBy('id', 'desc')

    // 1. Filtro por Nome (Barra de busca)
    if (term) {
      query.where((q) => {
        q.where('name', 'LIKE', `%${term}%`)
         .orWhere('description', 'LIKE', `%${term}%`)
      })
    }

    // 2. Filtro por Gênero (Botões da Home)
    if (genre) {
      query.where('genre', genre)
    }

    const products = await query.paginate(page, limit)

    // 3. IMPORTANTE: Retorna a VIEW, não JSON
    return view.render('pages/search', { products, term, genre })
  }

  async liveSearch({ request, response }: HttpContext) {
    const term = request.input('q')

    if (!term) {
      return response.json([])
    }

    // Busca no banco (Limitado a 5 resultados para o dropdown)
    const products = await Product.query()
      .where('name', 'LIKE', `%${term}%`)
      .limit(5)

    return response.json(products)
  }

  public async filterByGenre({ params, view }: HttpContext) {
    const genreName = params.name

    // 1) Try case-insensitive exact match on the `genre` column
    const products = await Product.query()
      .whereRaw('LOWER(genre) = ?', [genreName.toLowerCase()])
      .orderBy('name', 'asc')

    // 2) If nothing was found, fallback to partial matches in `genre` or `description`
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
    // Como a rota tem middleware.auth(), o user já existe aqui
    const user = auth.user!
    const productId = params.id
    const data = request.only(['rating', 'comment'])

    // Validação simples
    if (!data.rating) {
      session.flash('error', 'Por favor, escolha uma nota de 1 a 5.')
      return response.redirect().back() // Volta para a página do produto
    }

    // Salva no banco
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
