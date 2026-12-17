import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    // 1. Tabela do Carrinho (Dono)
    this.schema.createTable('carts', (table) => {
      table.increments('id')
      // O usuário pode ser nulo (se for visitante, salvamos na sessão ainda)
      table.integer('user_id').unsigned().references('users.id').onDelete('CASCADE').nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })

    // 2. Tabela dos Itens (Jogos dentro do carrinho)
    this.schema.createTable('cart_items', (table) => {
      table.increments('id')
      table.integer('cart_id').unsigned().references('carts.id').onDelete('CASCADE')
      table.integer('product_id').unsigned().references('products.id').onDelete('CASCADE')
      table.integer('quantity').defaultTo(1)
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable('cart_items')
    this.schema.dropTable('carts')
  }
}
