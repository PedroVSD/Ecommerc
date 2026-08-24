import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'users'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('avatar').nullable()
      table.string('phone', 20).nullable()
      table.string('address').nullable()
      table.string('city').nullable()
      table.string('bio', 500).nullable()
      table.timestamp('email_verified_at').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('avatar')
      table.dropColumn('phone')
      table.dropColumn('address')
      table.dropColumn('city')
      table.dropColumn('bio')
      table.dropColumn('email_verified_at')
    })
  }
}
