import { BaseSeeder } from '@adonisjs/lucid/seeders'
import Product from '#models/product'
import env from '#start/env'

export default class extends BaseSeeder {
  async run() {
    const apiKey = env.get('RAWG_API_KEY')

    // CONFIGURAÇÕES DA META
    const totalGamesWanted = 100 // <--- QUANTOS JOGOS VOCÊ QUER NO TOTAL
    const pageSize = 40 // Máximo que a RAWG costuma aceitar por vez

    const myPlatforms = ['PC', 'Playstation 5', 'Xbox Series X/S', 'Nintendo Switch']

    console.log(`🎮 Iniciando download de ${totalGamesWanted} jogos da RAWG...`)

    let page = 1
    let gamesProcessed = 0

    // LOOP: Enquanto não processamos o total desejado...
    while (gamesProcessed < totalGamesWanted) {
      try {
        console.log(`🔄 Buscando página ${page}...`)

        // Busca a página atual
        const response = await fetch(
          `https://api.rawg.io/api/games?key=${apiKey}&page_size=${pageSize}&page=${page}`
        )
        const data: any = await response.json()

        // Se não vier nada ou der erro na API, para o loop
        if (!data.results || data.results.length === 0) {
          console.log('⚠️ Fim dos resultados da API ou erro.')
          break
        }

        console.log(`   --> Processando ${data.results.length} jogos desta página...`)

        for (const game of data.results) {
          // Se já atingimos a meta no meio da página, paramos
          if (gamesProcessed >= totalGamesWanted) break

          // Lógica de Preço e Plataforma
          const randomPrice = (Math.random() * (350 - 50) + 50).toFixed(2)
          const platforms = [
            myPlatforms[Math.floor(Math.random() * myPlatforms.length)],
            myPlatforms[Math.floor(Math.random() * myPlatforms.length)],
          ]
          const uniquePlatforms = [...new Set(platforms)]

          // Salva no Banco
          await Product.updateOrCreate(
            { name: game.name },
            {
              name: game.name,
              price: Number.parseFloat(randomPrice),
              image: game.background_image, // URL da API
              genre: game.genres && game.genres.length > 0 ? game.genres[0].name : 'Outros',
              description: `Um sucesso lançado em ${game.released}. Avaliação média: ${game.rating}/5.`,
              platform: uniquePlatforms,
            }
          )

          gamesProcessed++ // Conta +1 jogo processado
        }

        // Vai para a próxima página na próxima volta do loop
        page++
      } catch (error) {
        console.error('❌ Erro na página ' + page, error)
        break // Sai do loop em caso de erro grave
      }
    }

    console.log(`✅ CONCLUÍDO! Total de ${gamesProcessed} jogos salvos/atualizados.`)
  }
}
