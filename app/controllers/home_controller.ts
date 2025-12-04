import type { HttpContext } from '@adonisjs/core/http'
import { platform } from 'os'
import { title } from 'process'
import Product from '#models/product'

export default class HomeController {
    public async index({ view, request, response, auth }: HttpContext) {

      await auth.check()
    
    // 1. DESTAQUES (Mantendo fixo/estático como você pediu)
    // Isso garante que o carrossel fique bonito com as imagens de banner
      const destaques = [
        {
          id: 999, // IDs fictícios só pro link não quebrar
          title: 'God of War: Ragnarök',
          description: 'O Fimbulwinter já começou. Junte-se a Kratos e Atreus em uma jornada mítica.',
          price: '299,90',
          image: 'godofwar_hero.webp', // Certifique-se que essa imagem está na pasta public/images/capajogos ou onde o hero busca
          link: '#'
        },
        {
          id: 998,
          title: 'Red Dead Redemption 2',
          description: 'Retorne como Arthur Morgan e a gangue Van der Linde.',
          price: '159,90',
          image: 'reddead2.jpg',
          link: '#'
        },
        {
          id: 997,
          title: 'Battlefield 2042',
          description: 'Um jogo de tiro em primeira pessoa que marca o retorno à guerra total.',
          price: '349,90',
          image: 'battlefield6.png',
          link: '#'
        }
      ]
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