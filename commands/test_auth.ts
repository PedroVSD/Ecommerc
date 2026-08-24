import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import User from '#models/user'

export default class TestAuth extends BaseCommand {
  static commandName = 'test:auth'
  static description = 'Test auth login'
  static options: CommandOptions = { startApp: true }

  async run() {
    const user = await User.findByOrFail('email', 'admin@email.com')
    this.logger.info(`Found user ${user.email} id=${user.id}`)

    // Simulate HttpContext auth
    const { default: authManager } = await import('@adonisjs/auth/services/main')
    this.logger.info(`authManager: ${!!authManager}`)

    // Try to get auth from container
    try {
      const ctx = await this.app.container.make('auth')
      this.logger.info(`ctx auth: ${!!ctx}`)
    } catch (e:any) {
      this.logger.error(`container auth error ${e.message}`)
    }

    // Just test User.verifyCredentials
    try {
      const verified = await User.verifyCredentials('admin@email.com', 'ademir')
      this.logger.success(`verifyCredentials OK ${verified.email}`)
    } catch (e:any) {
      this.logger.error(`verifyCredentials FAIL ${e.message}`)
    }
  }
}
