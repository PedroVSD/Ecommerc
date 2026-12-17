import { defineConfig } from 'vite'
import adonisjs from '@adonisjs/vite/client'

export default defineConfig({
  plugins: [
    adonisjs({
      /**
       * Entrypoints of your application. Each entrypoint will
       * result in a separate bundle.
       */
      entrypoints: [
        'resources/css/app.css',
        'resources/css/admin.css',
        'resources/css/home.css',
        'resources/css/preview.css',
        'resources/css/paleta-home-test.css',
        'resources/css/header.css',
        'resources/css/account.css',
        'resources/js/app.js',
        'resources/js/carrinho.js',
        'resources/js/busca.js',
        'resources/js/tema.js',
        'resources/js/wishlist.js',
        'resources/js/genre-filter.js',
      ],

      /**
       * Paths to watch and reload the browser on file change
       */
      reload: ['resources/views/**/*.edge'],
    }),
  ],
})
