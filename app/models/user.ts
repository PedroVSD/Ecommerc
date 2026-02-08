import { DateTime } from 'luxon'
import hash from '@adonisjs/core/services/hash'
import { BaseModel, beforeSave, column } from '@adonisjs/lucid/orm'
export default class User extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare name: string

  @column()
  declare email: string

  @column({ serializeAs: null }) // Oculta a senha em respostas JSON
  declare password: string

  @column.date()
  declare birthDate: DateTime | null

  @column()
  declare is_admin: boolean

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @beforeSave()
  public static async hashPassword(user: User) {
    if (user.$dirty.password) {
      user.password = await hash.make(user.password)
    }
  }

  static async verifyCredentials(email: string, password: string): Promise<User> {
    const user = await User.findByOrFail('email', email)

    if (await hash.verify(user.password, password)) {
      return user
    }
    throw new Error('E-mail ou senha inválidos.')
  }
}