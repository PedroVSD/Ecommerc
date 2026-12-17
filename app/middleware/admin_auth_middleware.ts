import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

export default class AdminAuthMiddleware {
  async handle({ auth, response, session }: HttpContext, next: NextFn) {
    const user = auth.user

    if (!user || !user.is_admin) {
      session.flash('error', 'Acesso negado. Área restrita a administradores.')
      return response.redirect().toRoute('home')
    }
    return next()
  }
}
