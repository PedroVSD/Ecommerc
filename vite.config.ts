import { defineConfig } from 'vite'
import adonisjs from '@adonisjs/vite/client'

export default defineConfig({
  plugins: [
    adonisjs({
      /**
       * Entrypoints of your application. Each entrypoint will
       * result in a separate bundle.
       */
       entrypoints: ['resources/css/app.css'
                   , 'resources/js/app.js'
                   , 'resources/css/perfil.css'
                   , 'resources/css/list.css'
                   , 'resources/css/main.css'
                   , 'resources/css/admin.css'
                   , 'resources/css/home.css'
                   , 'resources/css/preview.css'
                   , 'resources/css/paleta-home-test.css'
                   , 'resources/js/carrinho.js'
                   , 'resources/js/busca.js'
                   , 'resources/js/tema.js'
                   , 'resources/js/wishlist.js'
                   ],

      /**
       * Paths to watch and reload the browser on file change
       */
      reload: ['resources/views/**/*.edge'],
    }),
  ],
})
