import type { HttpContext } from '@adonisjs/core/http'
import Product from '#models/product'
import env from '#start/env'

type CacheEntry = { url: string; expires: number }
let imagesCache: Record<string, CacheEntry> = {}
const CACHE_TTL_MS = 1000 * 60 * 60 // 1 hora

export default class HomeController {
  public async index({ view }: HttpContext) {
    const apiKey = env.get('RAWG_API_KEY')

    // Imagens estáticas para preview (sem depender só da RAWG) — 7 itens para carrossel dinâmico
    let destaques: {
      id: number | null
      title: string
      description: string
      price: string
      image: string
    }[] = [
      {
        id: 101,
        title: 'God of War: Ragnarök',
        description: 'O Fimbulwinter já começou. Junte-se a Kratos e Atreus.',
        price: '299,90',
        image:
          'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=1600&auto=format&fit=crop&q=80',
      },
      {
        id: 9,
        title: 'Red Dead Redemption 2',
        description: 'Retorne como Arthur Morgan e a gangue Van der Linde.',
        price: '159,90',
        image:
          'https://images.unsplash.com/photo-1493711662062-fa541adb3fc8?w=1600&auto=format&fit=crop&q=80',
      },
      {
        id: 102,
        title: 'Battlefield 2042',
        description: 'Um jogo de tiro em primeira pessoa que marca o retorno à guerra total.',
        price: '349,90',
        image:
          'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=1600&auto=format&fit=crop&q=80',
      },
      {
        id: 103,
        title: 'Elden Ring',
        description: 'Levante-se, Maculado, e seja guiado pela graça.',
        price: '349,90',
        image:
          'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1600&auto=format&fit=crop&q=80',
      },
      {
        id: 104,
        title: 'Cyberpunk 2077: Phantom Liberty',
        description: 'Entre em Night City. Torne-se uma lenda cyberpunk.',
        price: '199,90',
        image:
          'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1600&auto=format&fit=crop&q=80',
      },
      {
        id: 105,
        title: 'The Witcher 3: Wild Hunt',
        description: 'Torne-se Geralt de Rívia, o maior caçador de monstros.',
        price: '99,90',
        image:
          'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=1600&auto=format&fit=crop&q=80',
      },
      {
        id: 106,
        title: 'Horizon Forbidden West',
        description: 'Explore terras distantes e enfrente máquinas colossais.',
        price: '279,90',
        image:
          'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=1600&auto=format&fit=crop&q=80',
      },
    ]

    // Buscar imagens na RAWG (apenas se não for estática de preview)
    if (apiKey) {
      await Promise.all(
        destaques.map(async (game) => {
          // Mantém imagem estática do preview se já for Unsplash
          if (game.image && game.image.includes('unsplash.com')) return
          const cached = imagesCache[game.title]
          if (cached && cached.expires > Date.now()) {
            game.image = cached.url
            return
          }

          try {
            const controller = new AbortController()
            const timeout = setTimeout(() => controller.abort(), 4000)
            const resp = await fetch(
              `https://api.rawg.io/api/games?key=${apiKey}&search=${encodeURIComponent(game.title)}&page_size=1`,
              { signal: controller.signal }
            )
            clearTimeout(timeout)
            if (!resp.ok) return
            const data: any = await resp.json()

            if (data.results && data.results.length > 0 && data.results[0].background_image) {
              const imageUrl: string = data.results[0].background_image
              game.image = imageUrl
              imagesCache[game.title] = { url: imageUrl, expires: Date.now() + CACHE_TTL_MS }
            }
          } catch (error) {
            console.error(`Erro ao buscar na API: ${game.title}`)
          }
        })
      )
    }
    // Liga cada destaque ao produto real do catálogo (mesmo nome); sem produto, o link vai para a busca
    const catalogo = await Product.query().whereIn(
      'name',
      destaques.map((d) => d.title)
    )
    const porNome = new Map(catalogo.map((p) => [p.name.toLowerCase(), p]))
    destaques = destaques.map((d) => {
      const product = porNome.get(d.title.toLowerCase())
      return product
        ? {
            ...d,
            id: product.id,
            price: product.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
          }
        : { ...d, id: null }
    })

    const ofertas = await Product.query().orderBy('price', 'asc').limit(4)
    const maisVendidos = await Product.query().orderBy('createdAt', 'asc').limit(4)
    const lancamentos = await Product.query().orderBy('created_at', 'desc').limit(4)

    // Mais avaliados via média de reviews
    const maisAvaliados = await Product.query()
      .withCount('reviews')
      .preload('reviews')
      .orderBy('created_at', 'desc')
      .limit(8)
      .then((products) =>
        products
          .map((p) => {
            const avg = p.reviews.length
              ? p.reviews.reduce((a, r) => a + r.rating, 0) / p.reviews.length
              : 0
            return { product: p, avg, count: p.reviews.length }
          })
          .sort((a, b) => b.avg - a.avg || b.count - a.count)
          .slice(0, 4)
          .map((x) => x.product)
      )
      .catch(() => maisVendidos)

    return view.render('pages/home', {
      destaques,
      ofertas,
      maisVendidos,
      lancamentos,
      maisAvaliados,
    })
  }
}
