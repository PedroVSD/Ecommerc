import type { HttpContext } from '@adonisjs/core/http'
import { platform } from 'os'
import { title } from 'process'
import Product from '#models/product'
import env from '#start/env'

let imagesCache: Record<string, string> = {}

export default class HomeController {
    public async index({ view, request, response, auth }: HttpContext) {

      await auth.check()
    
    // 1. DESTAQUES (Mantendo fixo/estático como você pediu)
    // Isso garante que o carrossel fique bonito com as imagens de banner
      const apiKey = env.get('RAWG_API_KEY') // Sua chave RAWG

    // 1. Lista base dos destaques (Sem a imagem fixa, ou com uma de fallback)
    // Dica: Use nomes exatos para a busca da API ser precisa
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

      // 2. Buscar imagens na RAWG dinamicamente
      // Usamos Promise.all para fazer as 3 buscas ao mesmo tempo (mais rápido)
      await Promise.all(destaques.map(async (game) => {
      
        // 1. Verifica se já temos essa imagem no cache
        if (imagesCache[game.title]) {
          game.image = imagesCache[game.title]
          // console.log(`Usando cache para: ${game.title}`) // Descomente para testar
          return // Pula a busca na API
        }

        // 2. Se não tem no cache, busca na API
        try {
          const response = await fetch(`https://api.rawg.io/api/games?key=${apiKey}&search=${encodeURIComponent(game.title)}&page_size=1`)
          const data = await response.json()

          if (data.results && data.results.length > 0) {
            const imageUrl = data.results[0].background_image
            
            // Salva no objeto do jogo
            game.image = imageUrl
            
            // Salva no Cache para a próxima vez
            imagesCache[game.title] = imageUrl
          }
        } catch (error) {
          console.error(`Erro ao buscar na API: ${game.title}`)
        }
      }))
    // 2. Ofertas
    // Exemplo: Pega 4 jogos ordenados pelo preço (do mais barato para o mais caro)
      const ofertas = await Product.query()
        .orderBy('price', 'asc')
        .limit(4)

    // 3. Mais Vendidos
    // Como ainda não temos histórico de vendas, vou pegar 4 jogos aleatórios 
    // ou simplesmente os 4 primeiros para preencher a seção.
    // Dica: No futuro você pode criar uma coluna 'is_bestseller' no banco.
      const maisVendidos = await Product.query()
        .orderBy('createdAt', 'asc') // Ordem inversa dos destaques só pra variar
        .limit(4)

    // Envia tudo para a View 'home'
    return view.render('pages/home', { destaques, ofertas, maisVendidos })
  }
}