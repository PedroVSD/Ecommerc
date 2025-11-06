import type { HttpContext } from '@adonisjs/core/http'
//import hash from '@adonisjs/core/services/hash'
import User from '#models/user'
import { loginValidator } from '#validators/login'

export default class AuthController {
    async login({ request, auth, response, session }: HttpContext) {
        // Validate request and extract credentials
        const { email, password } = await request.validateUsing(loginValidator)

        try {
            // 1. Tenta verificar as credenciais
            const user = await User.verifyCredentials(email, password)

            // 2. SE DER CERTO: Loga e redireciona
            await auth.use('web').login(user)
            return response.redirect().toRoute('products.index')

        } catch (error) {
            // 3. SE DER ERRADO: Volta para a página anterior
            session.flash('error', 'E-mail ou senha inválidos.')
            return response.redirect().back() // <-- FOI ISSO QUE ACONTECEU
        }
    }
}