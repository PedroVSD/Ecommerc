import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'coupons'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('code').notNullable().unique()
      table.enum('discount_type', ['percent', 'fixed']).notNullable().defaultTo('percent')
      table.decimal('discount_value', 10, 2).notNullable()
      table.decimal('min_purchase', 10, 2).nullable().defaultTo(0)
      table.integer('max_uses').nullable()
      table.integer('used_count').defaultTo(0)
      table.timestamp('expires_at').nullable()
      table.boolean('is_active').defaultTo(true)
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })

    this.schema.createTable('coupon_usages', (table) => {
      table.increments('id')
      table.integer('coupon_id').unsigned().references('coupons.id').onDelete('CASCADE')
      table.integer('user_id').unsigned().references('users.id').onDelete('CASCADE')
      table.integer('order_id').unsigned().references('orders.id').onDelete('SET NULL').nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.unique(['coupon_id', 'user_id'])
    })
  }

  async down() {
    this.schema.dropTable('coupon_usages')
    this.schema.dropTable(this.tableName)
  }
}
