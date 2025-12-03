import type { HttpContext } from '@adonisjs/core/http'
import { platform } from 'os'
import { title } from 'process'

export default class HomeController {
    public async index({ view, request, response, auth }: HttpContext) {

      await auth.check()
    
    // 1. Dados do Slide Principal (Hero)
    // No futuro, isso virá do banco (ex: Product.query().where('is_featured', true)...)
    const destaques = [
      {
        id: 1,
        title: 'God of War: Ragnarök',
        description: 'O Fimbulwinter já começou. Junte-se a Kratos e Atreus em uma jornada mítica.',
        price: '299,90',
        image: 'godofwar_hero.webp', // Sua imagem de fundo
        link: '#'
      },
      {
        id: 2,
        title: 'Red dead redemption 2',
        description: 'Retorne como V, um mercenário cibernético, e embarque em uma missão de espionagem e intriga.',
        price: '159,90',
        image: 'reddead2.jpg', // Usando uma que você já tem para testar
        link: '#'
      },
      {
        id: 3,
        title: 'Battlefiled 6',
        description: 'Sinta o jogo. A experiência mais realista de futebol com as maiores estrelas do mundo.',
        price: '349,90',
        image: 'battlefield6.png', // Usando uma que você já tem para testar
        link: '#'
      }
    ]

    // 2. Dados das Ofertas
    const ofertas = [
      {
        title: 'Cyberpunk 2077',
        platform: 'PC, PS5, Xbox',
        price: '119,90',
        oldPrice: '299,90',
        discount: '60',
        image: 'cyberpunk2077.png' 
      },
      {
        title: 'Grand Theft Auto V',
        platform: 'Multiplataforma',
        price: '89,90',
        oldPrice: '149,90',
        discount: '40',
        image: 'gta5.png'
      }
    ]

    // 3. Dados dos Mais Vendidos
    const maisVendidos = [
      {
        title: 'EA SPORTS FC 26',
        platform: 'PS5, Xbox, PC',
        price: '350,00',
        image: 'fifa26.jpeg'
      },
      {
        title: 'Minecraft',
        platform: 'Todas',
        price: '49,90',
        image: 'minecraft.png'
      },
      {
        title: 'Elden Ring',
        platform: 'PS5, Xbox',
        price: '249,90',
        image: 'eldenring.jpg'
      },
      {
        title: 'The Wither 3',
        platform: 'PC, PS5, Xbox',
        price: '70,00',
        image: 'thewitcher3.jpg'
      }
    ]

    // Envia tudo para a View 'home'
    return view.render('pages/home', { destaques, ofertas, maisVendidos })
  }
}