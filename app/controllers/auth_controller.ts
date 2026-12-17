import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'
import { loginValidator } from '#validators/login'
import CartService from '#services/cart_service'
import LoginThrottle from '#services/login_throttle'

export default class AuthController {
  async showLogin({ view }: HttpContext) {
    return view.render('pages/Users/login')
  }

  async login({ request, auth, response, session }: HttpContext) {
    const { email, password } = await request.validateUsing(loginValidator)
    const ip = request.ip()

    const minutes = LoginThrottle.blockedFor(ip, email)
    if (minutes > 0) {
      session.flash('error', `Muitas tentativas. Tente de novo em ${minutes} min.`)
      return response.redirect().back()
    }

    let user: User
    try {
      user = await User.verifyCredentials(email, password)
    } catch {
      LoginThrottle.fail(ip, email)
      session.flash('error', 'E-mail ou senha inválidos.')
      return response.redirect().back()
    }

    LoginThrottle.reset(ip, email)
    await auth.use('web').login(user)
    await CartService.mergeGuestCart(session, user.id)
    return response.redirect().toRoute('home')
  }

  async logout({ auth, response }: HttpContext) {
    await auth.use('web').logout()
    return response.redirect().toRoute('auth.showLogin')
  }
}
