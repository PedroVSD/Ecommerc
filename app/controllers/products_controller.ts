import type { HttpContext } from '@adonisjs/core/http'
import Product from '#models/product'
import { productValidator, reviewValidator } from '#validators/product_validator'
import app from '@adonisjs/core/services/app'
import { cuid } from '@adonisjs/core/helpers'
import env from '#start/env'
import { DateTime } from 'luxon'
import Review from '#models/review'
import fs from 'node:fs/promises'
import path from 'node:path'
import OrderItem from '#models/order_item'
import db from '@adonisjs/lucid/services/db'

export default class ProductsController {
  async index({ view, request }: HttpContext) {
    let page = Number(request.input('page', 1))
    if (!Number.isFinite(page) || page < 1) page = 1
    if (page > 1000) page = 1000
    const q = String(request.input('q') || '')
      .trim()
      .slice(0, 100)

    const query = Product.query().orderBy('id', 'desc')
    if (q) {
      const escaped = q.replace(/[%_\\]/g, '\\$&')
      query.where((b) => b.whereLike('name', `%${escaped}%`).orWhereLike('genre', `%${escaped}%`))
    }
    const products = await query.paginate(page, 20)

    // Vendas e avaliações dos produtos desta página
    const ids = products.all().map((p) => p.id)
    const [salesRows, ratingRows] = ids.length
      ? await Promise.all([
          db
            .from('order_items')
            .join('orders', 'orders.id', 'order_items.order_id')
            .where('orders.status', 'paid')
            .whereIn('order_items.product_id', ids)
            .groupBy('order_items.product_id')
            .select('order_items.product_id')
            .sum('order_items.quantity as sold'),
          db
            .from('reviews')
            .whereIn('product_id', ids)
            .groupBy('product_id')
            .select('product_id')
            .avg('rating as avg')
            .count('* as n'),
        ])
      : [[], []]
    const sales: Record<number, number> = {}
    for (const row of salesRows) sales[row.product_id] = Number(row.sold) || 0
    const ratings: Record<number, { avg: number; count: number }> = {}
    for (const row of ratingRows) {
      ratings[row.product_id] = { avg: Math.round(Number(row.avg) * 10) / 10, count: Number(row.n) }
    }

    const [count, sold, revenue, avgPrice] = await Promise.all([
      db.from('products').count('* as n').first(),
      db
        .from('order_items')
        .join('orders', 'orders.id', 'order_items.order_id')
        .where('orders.status', 'paid')
        .sum('order_items.quantity as n')
        .first(),
      db.from('orders').where('status', 'paid').sum('total_amount as n').first(),
      db.from('products').avg('price as n').first(),
    ])
    const stats = {
      products: Number(count?.n ?? 0),
      sold: Number(sold?.n) || 0,
      revenue: Number(revenue?.n) || 0,
      avgPrice: Number(avgPrice?.n) || 0,
    }

    return view.render('pages/products/list', { products, q, sales, ratings, stats })
  }

  async create({ view }: HttpContext) {
    return view.render('pages/products/create')
  }

  async store({ request, response, session }: HttpContext) {
    const payload = await request.validateUsing(productValidator)
    const imageFile = request.file('image', {
      size: '2mb',
      extnames: ['jpg', 'png', 'jpeg', 'webp'],
    })

    let apiImageUrl: string | null = request.input('api_image_url')
    if (apiImageUrl) {
      try {
        const url = new URL(apiImageUrl)
        if (!['http:', 'https:'].includes(url.protocol)) apiImageUrl = null
      } catch {
        apiImageUrl = null
      }
    }

    let finalImage: string | null = null

    if (imageFile) {
      if (!imageFile.isValid) {
        session.flash(
          'error',
          imageFile.errors[0]?.message || 'Imagem inválida ou muito grande (Max 2MB)'
        )
        return response.redirect().back()
      }
      const ext = (imageFile.extname || '').toLowerCase()
      if (!ext || !['jpg', 'png', 'jpeg', 'webp'].includes(ext)) {
        session.flash('error', 'Extensão de imagem não permitida.')
        return response.redirect().back()
      }
      const imageName = `${cuid()}.${ext}`
      await imageFile.move(app.makePath('public/uploads'), {
        name: imageName,
      })
      finalImage = imageName
    } else if (apiImageUrl) {
      finalImage = apiImageUrl
    }

    await Product.create({
      name: payload.name,
      price: payload.price,
      platform: payload.platform,
      description: payload.description ?? null,
      genre: payload.genre ?? null,
      image: finalImage,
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
      extnames: ['jpg', 'png', 'jpeg', 'webp'],
    })

    let apiImageUrl: string | null = request.input('api_image_url')
    if (apiImageUrl) {
      try {
        const url = new URL(apiImageUrl)
        if (!['http:', 'https:'].includes(url.protocol)) apiImageUrl = null
      } catch {
        apiImageUrl = null
      }
    }

    const oldImage = product.image

    if (imageFile) {
      if (!imageFile.isValid) {
        session.flash('error', imageFile.errors[0]?.message || 'Imagem inválida')
        return response.redirect().back()
      }
      const ext = (imageFile.extname || '').toLowerCase()
      if (!ext || !['jpg', 'png', 'jpeg', 'webp'].includes(ext)) {
        session.flash('error', 'Extensão de imagem não permitida.')
        return response.redirect().back()
      }
      const imageName = `${cuid()}.${ext}`
      await imageFile.move(app.makePath('public/uploads'), {
        name: imageName,
      })
      product.image = imageName
      // Remove imagem local antiga
      if (oldImage && !oldImage.startsWith('http')) {
        try {
          await fs.unlink(path.join(app.makePath('public/uploads'), oldImage))
        } catch {}
      }
    } else if (apiImageUrl) {
      product.image = apiImageUrl
      if (oldImage && !oldImage.startsWith('http')) {
        try {
          await fs.unlink(path.join(app.makePath('public/uploads'), oldImage))
        } catch {}
      }
    }

    product.merge({
      name: payload.name,
      price: payload.price,
      platform: payload.platform,
      description: payload.description ?? null,
      genre: payload.genre ?? null,
    })
    await product.save()

    session.flash('success', 'Produto atualizado com sucesso!')
    return response.redirect().toRoute('products.index')
  }

  async destroy({ params, response, session }: HttpContext) {
    const product = await Product.findOrFail(params.id)

    // Produto que já foi vendido não pode sumir, senão os pedidos perdem a referência
    const sold = await OrderItem.query().where('product_id', product.id).first()
    if (sold) {
      session.flash('error', `"${product.name}" já foi vendido e não pode ser excluído.`)
      return response.redirect().toRoute('products.index')
    }

    const oldImage = product.image
    await product.delete()
    if (oldImage && !oldImage.startsWith('http')) {
      try {
        await fs.unlink(path.join(app.makePath('public/uploads'), oldImage))
      } catch {}
    }
    session.flash('success', 'Produto excluído.')
    return response.redirect().toRoute('products.index')
  }
  async show({ params, view }: HttpContext) {
    const product = await Product.findOrFail(params.id)

    return view.render('pages/products/show', { product })
  }

  public async detail({ params, view }: HttpContext) {
    const product = await Product.findOrFail(params.id)

    await product.load('reviews', (loader) => {
      loader.preload('user')
      loader.orderBy('created_at', 'desc')
    })

    // Carrossel "Relacionados" — mesmo gênero ou plataforma, fallback aleatório
    let relacionados: any[] = []
    try {
      const q = Product.query().whereNot('id', product.id).limit(8)
      if (product.genre) q.where('genre', product.genre)
      relacionados = await q.orderBy('created_at', 'desc')
      if (relacionados.length < 4) {
        const extra = await Product.query()
          .whereNot('id', product.id)
          .whereNotIn(
            'id',
            relacionados.map((r) => r.id)
          )
          .orderByRaw('RANDOM()')
          .limit(8 - relacionados.length)
        relacionados = [...relacionados, ...extra]
      }
    } catch {
      relacionados = []
    }

    // Screenshots RAWG para carrossel da galeria
    let screenshots: string[] = []
    const apiKey = env.get('RAWG_API_KEY')
    if (apiKey && product.name) {
      try {
        const ctrl = new AbortController()
        const to = setTimeout(() => ctrl.abort(), 4000)
        const search = await fetch(
          `https://api.rawg.io/api/games?key=${apiKey}&search=${encodeURIComponent(product.name)}&page_size=1`,
          { signal: ctrl.signal }
        )
        clearTimeout(to)
        if (search.ok) {
          const data: any = await search.json()
          const game = data.results?.[0]
          if (game?.id) {
            const ctrl2 = new AbortController()
            const to2 = setTimeout(() => ctrl2.abort(), 4000)
            const ss = await fetch(
              `https://api.rawg.io/api/games/${game.id}/screenshots?key=${apiKey}`,
              { signal: ctrl2.signal }
            )
            clearTimeout(to2)
            if (ss.ok) {
              const ssData: any = await ss.json()
              screenshots = (ssData.results || [])
                .slice(0, 6)
                .map((r: any) => r.image)
                .filter(Boolean)
            }
            // fallback usa background_image_additional
            if (screenshots.length === 0 && game.background_image_additional)
              screenshots = [game.background_image_additional]
          }
        }
      } catch {}
    }

    return view.render('pages/products/detail', {
      product,
      relacionados,
      screenshots,
    })
  }

  public async searchGame({ request, response }: HttpContext) {
    const name = String(request.input('name') || '').trim()
    const apiKey = env.get('RAWG_API_KEY')

    if (!apiKey) {
      return response.internalServerError({ error: 'RAWG_API_KEY não configurada' })
    }
    if (!name || name.length < 2 || name.length > 100) {
      return response.badRequest({ error: 'Nome é obrigatório (2-100 caracteres)' })
    }

    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 5000)
      const apiResponse = await fetch(
        `https://api.rawg.io/api/games?key=${apiKey}&search=${encodeURIComponent(name)}&page_size=1`,
        { signal: controller.signal }
      )
      clearTimeout(timeout)

      if (!apiResponse.ok) {
        return response.internalServerError({ error: 'Erro ao consultar RAWG' })
      }
      const data: any = await apiResponse.json()

      if (!data.results || data.results.length === 0) {
        return response.notFound({ error: 'Jogo não encontrado' })
      }

      const game = data.results[0]

      return response.json({
        name: String(game.name || '').slice(0, 150),
        image: game.background_image || null,
        description: `Lançado em: ${game.released || 'N/A'}. Avaliação: ${game.rating ?? 'N/A'}/5. Gêneros: ${Array.isArray(game.genres) ? game.genres.map((g: any) => g.name).join(', ') : 'N/A'}.`,
        platforms: Array.isArray(game.platforms)
          ? game.platforms.map((p: any) => p.platform.name)
          : [],
      })
    } catch (error: any) {
      if (error.name === 'AbortError') {
        return response.internalServerError({ error: 'Timeout ao conectar com RAWG' })
      }
      return response.internalServerError({ error: 'Erro ao conectar com RAWG' })
    }
  }

  async search({ request, response, view }: HttpContext) {
    const rawTerm = String(request.input('q') || '')
      .trim()
      .slice(0, 100)
    const rawGenre = String(request.input('genre') || '')
      .trim()
      .slice(0, 50)
    const rawPlatform = String(request.input('platform') || '')
      .trim()
      .slice(0, 30)
    const priceMinRaw = request.input('price_min')
    const priceMaxRaw = request.input('price_max')
    const priceMin =
      priceMinRaw !== undefined && priceMinRaw !== '' && priceMinRaw !== null
        ? Number(priceMinRaw)
        : Number.NaN
    const priceMax =
      priceMaxRaw !== undefined && priceMaxRaw !== '' && priceMaxRaw !== null
        ? Number(priceMaxRaw)
        : Number.NaN
    const sort = String(request.input('sort') || 'latest').trim()
    let page = Number(request.input('page', 1))
    if (!Number.isFinite(page) || page < 1) page = 1
    if (page > 1000) page = 1000
    const limit = 20

    const term = rawTerm || null
    const genre = rawGenre || null
    const platform = rawPlatform || null

    const hasFilter =
      term ||
      genre ||
      platform ||
      Number.isFinite(priceMin) ||
      Number.isFinite(priceMax) ||
      (sort && sort !== 'latest')
    // Se for apenas ver todos sem filtro, mostra tudo ordenado em vez de redirecionar
    if (
      !hasFilter &&
      !term &&
      !genre &&
      !platform &&
      !Number.isFinite(priceMin) &&
      !Number.isFinite(priceMax)
    ) {
      // permite sort=latest mostrar todos
      if (!sort || sort === 'latest') {
        // se nenhum filtro, mostra página de busca vazia com todos? Redireciona para home apenas se realmente sem query
        // Para ver todos, vamos permitir: não redireciona se houver sort explícito
        const hasAnyQuery = request.qs() && Object.keys(request.qs()).length > 0
        if (!hasAnyQuery) return response.redirect().toRoute('home')
      }
    }

    const query = Product.query()

    if (term) {
      const escaped = term.replace(/[%_\\]/g, '\\$&')
      query.where((q) => {
        q.whereLike('name', `%${escaped}%`).orWhereLike('description', `%${escaped}%`)
      })
    }

    if (genre) query.where('genre', genre)
    if (platform) query.whereLike('platform', `%${platform}%`)
    if (Number.isFinite(priceMin)) query.where('price', '>=', priceMin)
    if (Number.isFinite(priceMax)) query.where('price', '<=', priceMax)

    if (sort === 'price_asc') query.orderBy('price', 'asc')
    else if (sort === 'price_desc') query.orderBy('price', 'desc')
    else if (sort === 'name_asc') query.orderBy('name', 'asc')
    else query.orderBy('id', 'desc')

    const products = await query.paginate(page, limit)

    return view.render('pages/search', {
      products,
      term,
      genre,
      platform,
      priceMin: Number.isFinite(priceMin) ? priceMin : '',
      priceMax: Number.isFinite(priceMax) ? priceMax : '',
      sort,
    })
  }

  async liveSearch({ request, response }: HttpContext) {
    const term = String(request.input('q') || '')
      .trim()
      .slice(0, 100)

    if (!term || term.length < 2) {
      return response.json([])
    }

    const escaped = term.replace(/[%_\\]/g, '\\$&')
    const products = await Product.query().whereLike('name', `%${escaped}%`).limit(5)

    return response.json(products)
  }

  public async filterByGenre({ params, view }: HttpContext) {
    const raw = String(params.name || '')
      .trim()
      .slice(0, 50)
    if (!raw) {
      return view.render('pages/products/genre', { products: [], genre: '' })
    }
    const genreName = raw

    const products = await Product.query()
      .whereRaw('LOWER(genre) = ?', [genreName.toLowerCase()])
      .orderBy('name', 'asc')

    if (products.length === 0) {
      const escaped = genreName.replace(/[%_\\]/g, '\\$&')
      const fallback = await Product.query()
        .whereLike('genre', `%${escaped}%`)
        .orWhereLike('description', `%${escaped}%`)
        .orderBy('name', 'asc')

      return view.render('pages/products/genre', {
        products: fallback,
        genre: genreName,
      })
    }

    return view.render('pages/products/genre', {
      products,
      genre: genreName,
    })
  }

  /** Unidades vendidas por mês nos últimos 12 meses (somente pedidos reais). */
  public async salesChart({ params, response }: HttpContext) {
    const productId = Number(params.id)
    if (!Number.isFinite(productId)) return response.badRequest({ error: 'ID inválido' })
    const product = await Product.find(productId)
    if (!product) return response.notFound({ error: 'Produto não encontrado' })

    const monthNames = [
      'Jan',
      'Fev',
      'Mar',
      'Abr',
      'Mai',
      'Jun',
      'Jul',
      'Ago',
      'Set',
      'Out',
      'Nov',
      'Dez',
    ]
    const start = DateTime.now().startOf('month').minus({ months: 11 })
    const months = Array.from({ length: 12 }, (_, i) => start.plus({ months: i }))
    const labels = months.map((m) => `${monthNames[m.month - 1]}/${String(m.year).slice(2)}`)
    const data = Array(12).fill(0)

    const items = await OrderItem.query()
      .where('product_id', productId)
      .whereHas('order', (q) =>
        q.where('status', 'paid').where('created_at', '>=', start.toSQL({ includeOffset: false })!)
      )
      .preload('order')

    for (const item of items) {
      const created = item.order.createdAt
      const index = (created.year - start.year) * 12 + (created.month - start.month)
      if (index >= 0 && index < 12) data[index] += item.quantity
    }

    const avg = data.reduce((a, b) => a + b, 0) / 12
    return response.json({ labels, data, avg: Math.round(avg * 10) / 10, product: product.name })
  }

  public async storeReview({ params, request, response, auth, session }: HttpContext) {
    const user = auth.user!
    const productId = Number(params.id)
    if (!Number.isFinite(productId)) {
      session.flash('error', 'Produto inválido.')
      return response.redirect().back()
    }

    const product = await Product.find(productId)
    if (!product) {
      session.flash('error', 'Produto não encontrado.')
      return response.redirect().back()
    }

    const payload = await request.validateUsing(reviewValidator)

    // Anti-spam: verifica se já avaliou (permite apenas 1 por produto, ou limite de tempo)
    const existing = await Review.query()
      .where('user_id', user.id)
      .where('product_id', productId)
      .first()
    if (existing) {
      session.flash('error', 'Você já avaliou este produto.')
      return response.redirect().back()
    }

    await Review.create({
      userId: user.id,
      productId,
      rating: payload.rating,
      comment: payload.comment ?? null,
    })

    session.flash('success', 'Obrigado pela sua avaliação!')
    return response.redirect().back()
  }
}
