import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Garante no banco que só existe um pedido por sessão de pagamento do Stripe,
 * mesmo se o retorno do usuário e o webhook chegarem ao mesmo tempo.
 */
export default class extends BaseSchema {
  protected tableName = 'orders'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.unique(['stripe_session_id'])
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropUnique(['stripe_session_id'])
    })
  }
}
