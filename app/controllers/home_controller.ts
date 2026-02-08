import type { HttpContext } from '@adonisjs/core/http'
import { platform } from 'os'
import { title } from 'process'
import Product from '#models/product'
import env from '#start/env'

let imagesCache: Record<string, string> = {}

export default class HomeController {
    public async index({ view, request, response, auth }: HttpContext) {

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

      // Buscar imagens na RAWG
      await Promise.all(destaques.map(async (game) => {
      
        if (imagesCache[game.title]) {
          game.image = imagesCache[game.title]
          // console.log(`Usando cache para: ${game.title}`) // Teste da imagem vindo da API
          return
        }

        // Busca na API se a img não estiver no cache
        try {
          const response = await fetch(`https://api.rawg.io/api/games?key=${apiKey}&search=${encodeURIComponent(game.title)}&page_size=1`)
          const data = await response.json()

          if (data.results && data.results.length > 0) {
            const imageUrl = data.results[0].background_image
            
            game.image = imageUrl

            imagesCache[game.title] = imageUrl
          }
        } catch (error) {
          console.error(`Erro ao buscar na API: ${game.title}`)
        }
      }))
      const ofertas = await Product.query()
        .orderBy('price', 'asc')
        .limit(4)

      const maisVendidos = await Product.query()
        .orderBy('createdAt', 'asc')
        .limit(4)
    return view.render('pages/home', { destaques, ofertas, maisVendidos })
  }
}