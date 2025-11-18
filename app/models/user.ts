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

  /**
   * Hook (gatilho) que é disparado ANTES de salvar o usuário.
   * Usamos isso para criptografar a senha.
   */
  @beforeSave()
  public static async hashPassword(user: User) {
    // Se a senha foi modificada (ou é nova)
    if (user.$dirty.password) {
      // Criptografa a senha e a salva de volta no modelo
      user.password = await hash.make(user.password)
    }
  }

  /**
   * Método que o AuthController usa para verificar o login.
   * Ele compara a senha que o usuário digitou com a senha criptografada no banco.
   */
  static async verifyCredentials(email: string, password: string): Promise<User> {
    const user = await User.findByOrFail('email', email)

    // Verifica se a senha bate com o hash
    if (await hash.verify(user.password, password)) {
      return user
    }

    // Se não bater, joga um erro
    throw new Error('E-mail ou senha inválidos.')
  }
}