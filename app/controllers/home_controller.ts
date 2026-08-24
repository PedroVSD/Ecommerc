import type { HttpContext } from '@adonisjs/core/http'
import Product from '#models/product'
import env from '#start/env'

type CacheEntry = { url: string; expires: number }
let imagesCache: Record<string, CacheEntry> = {}
const CACHE_TTL_MS = 1000 * 60 * 60 // 1 hora

export default class HomeController {
    public async index({ view, auth }: HttpContext) {

      await auth.check()
      const apiKey = env.get('RAWG_API_KEY') // Sua chave RAWG

      let destaques = [
        {
          id: 101, // ID do produto no SEU banco (para o link funcionar)
          title: 'God of War: Ragnarök',
          description: 'O Fimbulwinter já começou. Junte-se a Kratos e Atreus.',
          price: '299,90',
          image: 'default_hero.jpg' // Será substituída pela API
        },
        {
          id: 9,
          title: 'Red Dead Redemption 2',
          description: 'Retorne como Arthur Morgan e a gangue Van der Linde.',
          price: '159,90',
          image: 'default_hero.jpg'
        },
        {
          id: 102,
          title: 'Battlefield 2042',
          description: 'Um jogo de tiro em primeira pessoa que marca o retorno à guerra total.',
          price: '349,90',
          image: 'default_hero.jpg'
        }
      ]

      // Buscar imagens na RAWG com cache TTL e timeout
      if (apiKey) {
        await Promise.all(
          destaques.map(async (game) => {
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
      const ofertas = await Product.query()
        .orderBy('price', 'asc')
        .limit(4)

      const maisVendidos = await Product.query()
        .orderBy('createdAt', 'asc')
        .limit(4)
    return view.render('pages/home', { destaques, ofertas, maisVendidos })
  }
}