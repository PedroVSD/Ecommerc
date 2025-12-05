import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    // 1. Tabela de PEDIDOS (O cabeçalho da nota fiscal)
    this.schema.createTable('orders', (table) => {
      table.increments('id')
      table.integer('user_id').unsigned().references('users.id').onDelete('CASCADE')
      
      table.string('stripe_session_id').nullable() // ID para confirmar o pagamento depois
      table.string('status').defaultTo('pending') // 'pending', 'paid', 'failed'
      table.decimal('total_amount', 10, 2)
      
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })

    // 2. Tabela de ITENS DO PEDIDO (Os produtos da nota)
    this.schema.createTable('order_items', (table) => {
      table.increments('id')
      table.integer('order_id').unsigned().references('orders.id').onDelete('CASCADE')
      table.integer('product_id').unsigned().references('products.id')
      
      table.integer('quantity')
      table.decimal('price_at_purchase', 10, 2) // Importante: Salva o preço que foi pago no dia!
      
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable('order_items')
    this.schema.dropTable('orders')
  }
}