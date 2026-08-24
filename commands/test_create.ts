import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import User from '#models/user'
import { DateTime } from 'luxon'
import hash from '@adonisjs/core/services/hash'

export default class TestCreate extends BaseCommand {
  static commandName = 'test:create'
  static description = 'Test user creation and login'
  static options: CommandOptions = { startApp: true }

  async run() {
    const email = `test_${Date.now()}@test.com`
    const password = 'admin123'
    this.logger.info(`Creating ${email}`)
    const user = await User.create({
      name: 'Teste',
      email,
      password,
      birthDate: DateTime.fromJSDate(new Date('2000-01-01')),
    })
    this.logger.success(`Created id=${user.id} email=${user.email} pwHashed=${user.password.slice(0,20)}`)

    // Try verify
    try {
      const verified = await User.verifyCredentials(email, password)
      this.logger.success(`Verify OK for ${verified.email}`)
    } catch (e:any) {
      this.logger.error(`Verify FAIL ${e.message}`)
    }

    // Try hash verify directly
    const ok = await hash.verify(user.password, password)
    this.logger.info(`hash.verify direct: ${ok}`)

    // Try find
    const found = await User.findBy('email', email)
    this.logger.info(`Found again: ${found?.email}`)
  }
}
